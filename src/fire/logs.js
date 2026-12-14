import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { logOutput } from './heat.js';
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
// small bounce and throws a spark burst when it lands on the hot bed. A spent
// log collapses into the coal bed and leaves the grate, freeing its slot
// (§9: logs leave by burning). A surviving log with every slot below it
// emptied then settles down into the freed slot through the same drop
// machinery (DESIGN.md §5.4: "as lower logs burn away, upper logs settle and
// tilt"), keeping its mass/ignition/phase/char. Every animation runs off the
// fixed substep clock, so harness screenshots repeat.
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
  // Spark bursts also feed the GPU ember system (t015): main.js registers a
  // hook that throws embers from the same point; the CPU sparks above stay.
  let burstHook = null;
  function sparkBurst(x, y, z, count = PER_BURST) {
    let b = bursts.find((bb) => !bb.active);
    if (!b) {
      if (bursts.length >= MAX_BURSTS) return;
      b = {};
      bursts.push(b);
    }
    b.active = true;
    b.t = 0;
    b.origin = [x, y, z];
    b.count = Math.min(PER_BURST, count);
    const base0 = bursts.indexOf(b) * PER_BURST;
    for (let i = b.count; i < PER_BURST; i++) {
      sparkCol.fill(0, (base0 + i) * 3, (base0 + i) * 3 + 3);
    }
    if (burstHook) burstHook(x, y, z, b.count);
    b.sparks = [];
    for (let i = 0; i < b.count; i++) {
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
      for (let i = 0; i < b.count; i++) {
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
  // `initial` (preset states): {mass, ignition, settled} — settled logs start
  // resting in their slot instead of dropping in.
  function addLog(initial = null) {
    if (logs.length >= CONFIG.fire.maxLogs) return false; // all three slots full
    // The lowest free slot (bottom slots first, then the top): a spent log
    // leaves its slot when it collapses into the bed, so a lower slot can be
    // free again while higher ones still hold logs.
    const used = new Set(logs.map((l) => l.slot));
    let slot = 0;
    while (used.has(slot)) slot++;
    const s = slots[slot];
    const mats = freshMaterials(slot);
    // CylinderGeometry groups: 0 side, 1 top cap, 2 bottom cap.
    const mesh = new THREE.Mesh(
      makeLogGeometry(slot, LEN, R),
      [mats.side, mats.cap, mats.cap]);
    const settled = !!(initial && initial.settled);
    mesh.position.set(s.x, settled ? s.y : s.y + DROP_H, s.z);
    mesh.rotation.y = s.yaw;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = `log-${slot}`;
    group.add(mesh);
    logs.push({
      slot, mesh, mats,
      x: s.x, z: s.z, restY: s.y, yaw: s.yaw,
      y: settled ? s.y : s.y + DROP_H, vy: 0,
      dropping: !settled, landed: settled,
      mass: initial ? initial.mass : 1,
      ignition: initial ? initial.ignition : 0,
      char: 0, phase: 'catching',
      collapse: -1, nudgeT: -1,
      phaseSeed: slot * 2.4 + 0.7,
    });
    return true;
  }

  const freshColor = new THREE.Color(0xffffff);
  const charColor = new THREE.Color(0x2a1d13);
  const tmpColor = new THREE.Color();

  // Per-log emitter/heat output (shared with H through logOutput).
  function currentRadius(log) {
    return R * (CONFIG.fire.radiusShrink
      + (1 - CONFIG.fire.radiusShrink) * log.mass);
  }

  // ctx: { H, bedGlow, onSpent(log) } from main.js each substep.
  function step(dt, ctx = { H: 0.65, bedGlow: 0.3 }) {
    simTime += dt;
    const burn = CONFIG.fire.burnBase + CONFIG.fire.burnGain * ctx.H;
    const relight = 1 + CONFIG.fire.relight * ctx.bedGlow;
    for (const log of logs) {
      // Drop in with a small settle. The spark burst flies on first contact:
      // the bed is hot under a burning fire.
      if (log.dropping) {
        log.vy -= GRAVITY * dt;
        log.y += log.vy * dt;
        if (log.y <= log.restY) {
          log.y = log.restY;
          if (!log.landed) {
            log.landed = true;
            sparkBurst(log.x, log.y + R * 0.6, log.z);
            // The landing thud (t017, DESIGN.md §5.8), same substep.
            if (ctx.onLand) ctx.onLand(log);
          }
          log.vy = -log.vy * 0.3;
          if (log.vy < 0.3) { log.vy = 0; log.dropping = false; }
        }
      }

      // Burn-down at a rate that rises with H, and ignition (faster onto warm
      // coals: the bed's warmth pre-heats a fresh log).
      const prev = log.phase;
      if (log.phase !== 'spent') {
        log.mass = Math.max(0, log.mass
          - (dt / CONFIG.fire.logDurationSeconds) * burn);
        if (log.ignition < 1) {
          log.ignition = Math.min(1, log.ignition
            + (dt / CONFIG.fire.ignitionSeconds) * relight);
        }
      }
      log.char = Math.min(1, (1 - log.mass) * 1.15);
      log.phase = log.mass <= 0 ? 'spent'
        : log.mass < CONFIG.fire.coalMass ? 'coaling'
          : log.ignition < 1 ? 'catching' : 'burning';

      // Spent: the log collapses into the coal bed (visible shift + spark
      // burst), then crumbles away and leaves the grate — its slot frees for
      // the next log (§9: logs leave by burning; t018 needs the slots to
      // cycle). The materials turn transparent so the collapse can fade out.
      if (prev !== 'spent' && log.phase === 'spent') {
        log.collapse = 0;
        log.mats.side.transparent = true;
        log.mats.cap.transparent = true;
        log.mats.side.needsUpdate = true;
        log.mats.cap.needsUpdate = true;
        sparkBurst(log.x, log.y + R * 0.8, log.z, 20);
        if (ctx.onSpent) ctx.onSpent(log);
      }

      // Visuals: radius shrinks with mass (to ~60%), bark darkens to char,
      // the seams glow with char (coals glow hotter) and crawl slowly.
      const s = CONFIG.fire.radiusShrink
        + (1 - CONFIG.fire.radiusShrink) * log.mass;
      let yOff = 0, tilt = 0, shrink = 1;
      if (log.collapse >= 0) {
        // Collapse into the bed: sink, tilt and crumble over ~1.3 s, fading
        // out over the last stretch so the log is gone when the collapse ends.
        log.collapse = Math.min(1, log.collapse + dt / 1.3);
        const e = log.collapse * log.collapse * (3 - 2 * log.collapse);
        yOff = -0.16 * e; tilt = 0.10 * e; shrink = 1 - 0.40 * e;
        const fade = log.collapse < 0.55 ? 1
          : Math.max(0, 1 - (log.collapse - 0.55) / 0.45);
        log.mats.side.opacity = fade;
        log.mats.cap.opacity = fade;
      }
      if (log.nudgeT >= 0) {
        log.nudgeT += dt;
        const k = Math.min(1, log.nudgeT / 0.6);
        const wv = Math.sin(k * Math.PI);
        yOff -= 0.025 * wv;
        tilt += 0.09 * wv;
        if (k >= 1) log.nudgeT = -1;
      }
      // A log re-slotted into a freed lower slot slides toward its new slot's
      // x/z/yaw while it falls; for a log already in place this is a no-op.
      const ease = Math.min(1, dt * 6);
      log.mesh.position.x += (log.x - log.mesh.position.x) * ease;
      log.mesh.position.z += (log.z - log.mesh.position.z) * ease;
      log.mesh.rotation.y += (log.yaw - log.mesh.rotation.y) * ease;
      log.mesh.scale.set(1, s * shrink, s * shrink);
      log.mesh.position.y = log.y + yOff;
      log.mesh.rotation.z = tilt;
      tmpColor.copy(freshColor).lerp(charColor, log.char);
      log.mats.side.color.copy(tmpColor);
      log.mats.cap.color.copy(tmpColor);
      const bedTerm = log.phase === 'spent' ? 0.9 * ctx.bedGlow : 0;
      const pulse = 0.8 + 0.2 * Math.sin(simTime * 0.9 + log.phaseSeed)
        + 0.1 * Math.sin(simTime * 2.3 + log.phaseSeed * 1.7);
      // The char seams carry the log's glow: scaled by char, phase and H
      // (§5.5), so a burning log reads as glowing cracks over dark char
      // instead of a silhouette against its own flames. A coaling log is a
      // glowing coal; a spent log is a dim ember as it collapses into the bed.
      let sideGlow;
      if (log.phase === 'spent') sideGlow = 0.30 + 0.45 * ctx.H + bedTerm * 0.5;
      else if (log.phase === 'coaling') sideGlow = 1.1 + 0.9 * ctx.H;
      else sideGlow = log.char * (1.6 + 1.8 * ctx.H);
      log.mats.side.emissiveIntensity = sideGlow * pulse;
      // Ends and underside glow like embers (§5.5): a uniform floor on the
      // cut ends so a log's protruding end never reads as a black lump.
      log.mats.cap.emissiveIntensity = (sideGlow * 0.7
        + 0.35 * log.char * ctx.H + bedTerm * 0.6) * pulse;
      log.mats.seam.offset.y = log.phaseSeed * 0.31 + simTime * 0.006;
    }
    // Spent logs that have finished collapsing into the bed leave the grate:
    // their slot frees for the next log (DESIGN.md §9: logs leave by burning;
    // t018's auto mode cycles the slots indefinitely).
    for (let i = logs.length - 1; i >= 0; i--) {
      const l = logs[i];
      if (l.collapse >= 1) {
        group.remove(l.mesh);
        l.mesh.geometry.dispose();
        l.mats.side.dispose();
        l.mats.cap.dispose();
        logs.splice(i, 1);
      }
    }
    // A surviving log with every slot below it emptied (its lower logs spent
    // and collapsed away) settles down into the freed slot (DESIGN.md §5.4:
    // "as lower logs burn away, upper logs settle and tilt"). Only its slot
    // and rest height change — mass, ignition, phase and char stay — and the
    // existing drop machinery lands it with the usual spark burst and thud.
    // The bottom slots rest on the grate itself and never float; a collapsing
    // (spent) log is excluded: it crumbles where it lies.
    const used = new Set(logs.map((l) => l.slot));
    for (const log of logs) {
      if (log.phase === 'spent') continue;
      let restsOn = false, supported = false;
      for (let i = 0; i < slots.length; i++) {
        if (i === log.slot || slots[i].y >= log.restY) continue;
        restsOn = true; // a slot strictly below carries this log
        if (used.has(i)) supported = true;
      }
      if (!restsOn || supported) continue;
      let target = 0;
      while (used.has(target)) target++; // lowest free slot
      const s = slots[target];
      log.slot = target;
      log.mesh.name = `log-${target}`;
      log.x = s.x;
      log.z = s.z;
      log.yaw = s.yaw;
      log.restY = s.y;
      log.vy = 0;
      log.dropping = true;
      log.landed = false;
      used.add(target);
    }
    updateSparks(dt);
  }

  // Emitter inputs for the sim: world position/size and output per burning
  // log (main.js maps them into sim uv). Spent logs emit nothing (the coal
  // bed's own whisper emitter covers them).
  function emitterData() {
    const out = [];
    for (const log of logs) {
      const o = logOutput(log);
      if (o <= 0.002) continue;
      out.push({
        x: log.x, y: log.y, hl: LEN / 2, r: currentRadius(log),
        o, seed: log.phaseSeed,
      });
    }
    return out;
  }

  // A hot point for pops: on a burning log if any, else the coal bed.
  function hotPoint(bedPoint) {
    const hot = logs.filter((l) => l.phase !== 'spent' && l.ignition > 0.3);
    if (hot.length) {
      const l = hot[Math.floor(rng.next() * hot.length)];
      return { x: l.x + rng.range(-0.55, 0.55), y: l.y + R * 0.9, z: l.z };
    }
    return bedPoint || null;
  }

  function shiftSlot() {
    const live = logs.filter((l) => l.phase !== 'spent');
    if (!live.length) return null;
    return live[Math.floor(rng.next() * live.length)].slot;
  }

  function nudge(slot) {
    const l = logs.find((ll) => ll.slot === slot);
    if (l && !l.dropping) l.nudgeT = 0;
  }

  // Per-log fuel summary for the audio graph (t017): total output (what H
  // measures), how many logs are still unspent, and how many are still
  // catching (ignition < 1) — the sustained-hiss driver.
  function fuelInfo() {
    let output = 0;
    let alive = 0;
    let catching = 0;
    for (const l of logs) {
      output += logOutput(l);
      if (l.phase !== 'spent') {
        alive++;
        if (l.ignition < 1) catching++;
      }
    }
    return { output, alive, catching };
  }

  function state() {
    return logs.map((l) => ({
      slot: l.slot,
      phase: l.phase,
      mass: l.mass,
      ignition: l.ignition,
      char: l.char,
      // Current axis-centre height (t023): the settled rest height of the
      // log's slot while it rests, above it while a drop is in flight.
      y: l.y,
    }));
  }

  // The three slot rest positions (t023 check surface): world-space
  // {x, y, z} of a settled log's centre in each slot, indexed by slot.
  function slotInfo() {
    return slots.map((s) => ({ x: s.x, y: s.y, z: s.z }));
  }

  return {
    addLog, step, state, slotInfo, fuelInfo, group, sparkBurst,
    emitterData, hotPoint, shiftSlot, nudge,
    // Route every spark burst (landing, pops, collapses) to the GPU embers.
    setBurstHook(fn) { burstHook = fn; },
  };
}