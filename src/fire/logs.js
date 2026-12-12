import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { noise3, buildBarkTexture, buildSeamTexture, buildEndGrainTexture } from './logtextures.js';

// ---------------------------------------------------------------------------
// Logs and the fuel model (task t006, DESIGN.md §5.4/§5.5).
//
// Three fixed slots on the iron grate (two on the bottom, one across the top):
// each log is a rough irregular cylinder (fixed-seed vertex noise) whose
// radius shrinks to ~60% as `mass` burns away, wearing procedural bark that
// darkens to blocky char with glowing seams as `char` rises. Per-log state:
// mass 1->0, ignition 0->1 over ~25 s, phase catching->burning->coaling->
// spent (coaling below mass ~0.25). Space/L or addLog() drops a log into the
// next free slot (bottom first, ignored when full); it falls, settles with a
// small bounce and throws a spark burst when it lands on the hot bed. Every
// animation runs off the fixed substep clock, so harness screenshots repeat.
// ---------------------------------------------------------------------------

// A rough cylinder: axis along +x, radius noise-displaced by fixed-seed 3D
// value noise (three octaves; the high frequencies in y/z give angular lumpi-
// ness around the circumference, the low one undulates the silhouette).
// Displacement is a pure function of position, so duplicated cap/side
// vertices stay welded.
function makeLogGeometry(slotIndex, len, radius) {
  const g = new THREE.CylinderGeometry(radius, radius * 0.94, len, 16, 8, false);
  g.rotateZ(Math.PI / 2);
  const pos = g.attributes.position;
  const seed = 101 + slotIndex * 37;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (Math.hypot(y, z) < 1e-5) continue; // cap centres stay put
    const n = noise3(x * 1.1 + slotIndex * 7.7, y * 3.0, z * 3.0, seed) * 0.25
      + noise3(x * 2.6 + slotIndex * 3.1, y * 7.5, z * 7.5, seed) * 0.45
      + noise3(x * 6.0 + 2.9, y * 14.0 + 4.1, z * 14.0, seed + 9) * 0.30;
    const s = 1 + (n - 0.5) * 0.30; // ~±15%
    pos.setY(i, y * s);
    pos.setZ(i, z * s);
  }
  g.computeVertexNormals();
  return g;
}

const DROP_H = 0.5;        // how high a placed log starts above its slot
const GRAVITY = 6.5;       // drop acceleration (m/s^2)
const PER_BURST = 16;      // sparks per landing burst
const MAX_BURSTS = 4;      // concurrent bursts

export function createLogs(scene, grate, rng, maxAnisotropy = 1) {
  const barkTex = buildBarkTexture();
  const seamTex = buildSeamTexture();
  const grainTex = buildEndGrainTexture();
  for (const t of [barkTex, seamTex, grainTex]) {
    t.anisotropy = Math.min(4, maxAnisotropy || 1);
  }

  const R = 0.125;         // fresh log radius (m)
  const LEN = 1.5;         // log length
  const cx = (grate.x0 + grate.x1) / 2;
  // Fixed slots: two on the bottom, staggered along x and slightly yawed so
  // both read from the fixed camera, one across the top in their valley.
  const slots = [
    { x: cx - 0.10, y: grate.topY + R, z: grate.midZ - (R + 0.006), yaw: -0.045 },
    { x: cx + 0.10, y: grate.topY + R, z: grate.midZ + (R + 0.006), yaw: 0.045 },
    { x: cx, y: grate.topY + R * 2.7, z: grate.midZ, yaw: 0.012 },
  ];

  const group = new THREE.Group();
  group.name = 'logs';
  scene.add(group);

  const logs = [];
  let simTime = 0;

  function freshMaterials(slotIndex) {
    // Clones share the canvas sources (no extra GPU uploads); each log gets
    // its own repeat/offset so the char seams crawl at different phases.
    // The bark is one tile over the whole log: it wraps seamlessly around u
    // but is not periodic along v, so tiling there would show seams.
    const map = barkTex.clone();
    map.repeat.set(1, 1);
    const seam = seamTex.clone();
    seam.repeat.set(1, 3);
    const side = new THREE.MeshStandardMaterial({
      map,
      roughness: 0.95,
      metalness: 0,
      emissive: new THREE.Color(0xff5a10),
      emissiveMap: seam,
      emissiveIntensity: 0,
    });
    // Cut ends: end grain, charring and glowing at the ends like the sides.
    const cap = new THREE.MeshStandardMaterial({
      map: grainTex.clone(),
      roughness: 0.9,
      metalness: 0,
      emissive: new THREE.Color(0xff5a10),
      emissiveIntensity: 0,
    });
    return { side, cap, seam };
  }

  // ------------------------------------------------------------ spark bursts
  const sparkCount = PER_BURST * MAX_BURSTS;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkCol = new Float32Array(sparkCount * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position',
    new THREE.BufferAttribute(sparkPos, 3).setUsage(THREE.DynamicDrawUsage));
  sparkGeo.setAttribute('color',
    new THREE.BufferAttribute(sparkCol, 3).setUsage(THREE.DynamicDrawUsage));
  const sparkPoints = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
    size: 0.035,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    sizeAttenuation: true,
  }));
  sparkPoints.frustumCulled = false;
  sparkPoints.name = 'log-sparks';
  group.add(sparkPoints);

  const bursts = [];
  function sparkBurst(x, y, z) {
    let b = bursts.find((bb) => !bb.active);
    if (!b) {
      if (bursts.length >= MAX_BURSTS) return;
      b = {};
      bursts.push(b);
    }
    b.active = true;
    b.t = 0;
    b.origin = [x, y, z];
    b.sparks = [];
    for (let i = 0; i < PER_BURST; i++) {
      const a = rng.range(0, Math.PI * 2);
      const rr = rng.range(0.15, 1);
      b.sparks.push({
        vx: Math.cos(a) * rr * 0.7,
        vz: Math.sin(a) * rr * 0.45,
        vy: rng.range(1.1, 2.4),
        life: rng.range(0.45, 0.8),
      });
    }
  }

  function updateSparks(dt) {
    for (let bi = 0; bi < bursts.length; bi++) {
      const b = bursts[bi];
      const base = bi * PER_BURST;
      if (!b.active) {
        for (let i = 0; i < PER_BURST; i++) sparkCol.fill(0, (base + i) * 3, (base + i) * 3 + 3);
        continue;
      }
      b.t += dt;
      let alive = false;
      for (let i = 0; i < PER_BURST; i++) {
        const s = b.sparks[i];
        const k = (base + i) * 3;
        if (b.t >= s.life) {
          sparkCol[k] = sparkCol[k + 1] = sparkCol[k + 2] = 0;
          continue;
        }
        alive = true;
        sparkPos[k] = b.origin[0] + s.vx * b.t;
        sparkPos[k + 1] = b.origin[1] + s.vy * b.t - 2.2 * b.t * b.t;
        sparkPos[k + 2] = b.origin[2] + s.vz * b.t;
        const fade = 1 - b.t / s.life;
        const fl = 0.72 + 0.28 * Math.sin(b.t * 42 + i * 2.1);
        const c = fade * fade * fl * 1.6;
        sparkCol[k] = c;
        sparkCol[k + 1] = c * 0.52;
        sparkCol[k + 2] = c * 0.14;
      }
      if (!alive) b.active = false;
    }
    if (bursts.length) {
      sparkGeo.attributes.position.needsUpdate = true;
      sparkGeo.attributes.color.needsUpdate = true;
    }
  }

  // ------------------------------------------------------------------ public
  function addLog() {
    if (logs.length >= CONFIG.fire.maxLogs) return false; // all three slots full
    const slot = logs.length; // bottom slots first, then the top
    const s = slots[slot];
    const mats = freshMaterials(slot);
    // CylinderGeometry groups: 0 side, 1 top cap, 2 bottom cap.
    const mesh = new THREE.Mesh(
      makeLogGeometry(slot, LEN, R),
      [mats.side, mats.cap, mats.cap]);
    mesh.position.set(s.x, s.y + DROP_H, s.z);
    mesh.rotation.y = s.yaw;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = `log-${slot}`;
    group.add(mesh);
    logs.push({
      slot, mesh, mats,
      x: s.x, z: s.z, restY: s.y,
      y: s.y + DROP_H, vy: 0,
      dropping: true, landed: false,
      mass: 1, ignition: 0, char: 0, phase: 'catching',
      phaseSeed: slot * 2.4 + 0.7,
    });
    return true;
  }

  const freshColor = new THREE.Color(0xffffff);
  const charColor = new THREE.Color(0x2a1d13);
  const tmpColor = new THREE.Color();

  function step(dt) {
    simTime += dt;
    for (const log of logs) {
      // Drop in with a small settle. The spark burst flies on first contact:
      // the bed is always hot here (the t004 grate source runs unconditionally;
      // t007 gates it on H and the coal bed).
      if (log.dropping) {
        log.vy -= GRAVITY * dt;
        log.y += log.vy * dt;
        if (log.y <= log.restY) {
          log.y = log.restY;
          if (!log.landed) {
            log.landed = true;
            sparkBurst(log.x, log.y + R * 0.6, log.z);
          }
          log.vy = -log.vy * 0.3;
          if (log.vy < 0.3) { log.vy = 0; log.dropping = false; }
        }
      }

      // Burn-down at the nominal rate (t007 scales it with H) and ignition.
      if (log.phase !== 'spent') {
        log.mass = Math.max(0, log.mass - dt / CONFIG.fire.logDurationSeconds);
        log.ignition = Math.min(1, log.ignition + dt / CONFIG.fire.ignitionSeconds);
      }
      log.char = Math.min(1, (1 - log.mass) * 1.15);
      log.phase = log.mass <= 0 ? 'spent'
        : log.mass < CONFIG.fire.coalMass ? 'coaling'
          : log.ignition < 1 ? 'catching' : 'burning';

      // Visuals: radius shrinks with mass (to ~60%), bark darkens to char,
      // the seams glow with char (coals glow hotter) and crawl slowly.
      const s = CONFIG.fire.radiusShrink
        + (1 - CONFIG.fire.radiusShrink) * log.mass;
      log.mesh.scale.set(1, s, s);
      log.mesh.position.y = log.y;
      tmpColor.copy(freshColor).lerp(charColor, log.char);
      log.mats.side.color.copy(tmpColor);
      log.mats.cap.color.copy(tmpColor);
      const coalBoost = (log.phase === 'coaling' || log.phase === 'spent') ? 1.7 : 1.0;
      const pulse = 0.8 + 0.2 * Math.sin(simTime * 0.9 + log.phaseSeed)
        + 0.1 * Math.sin(simTime * 2.3 + log.phaseSeed * 1.7);
      log.mats.side.emissiveIntensity = log.char * 1.5 * coalBoost * pulse;
      log.mats.cap.emissiveIntensity = log.char * 0.9 * coalBoost * pulse;
      log.mats.seam.offset.y = log.phaseSeed * 0.31 + simTime * 0.006;
    }
    updateSparks(dt);
  }

  function state() {
    return logs.map((l) => ({
      slot: l.slot,
      phase: l.phase,
      mass: l.mass,
      ignition: l.ignition,
      char: l.char,
    }));
  }

  return { addLog, step, state, group };
}