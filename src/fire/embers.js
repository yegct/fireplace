import * as THREE from 'three';
import { CONFIG } from '../config.js';

import quadVert from './shaders/quad.vert';
import common from './shaders/common.glsl';
import emberUpdateFrag from './shaders/emberUpdate.frag';
import emberDrawVert from './shaders/emberDraw.vert';
import emberDrawFrag from './shaders/emberDraw.frag';

// ---------------------------------------------------------------------------
// The GPU ember particle system (task t015, DESIGN.md §5.5). A few hundred
// to two thousand additive point sprites whose whole state lives in two
// small float ping-pong textures (40x30 = 1200 particles: pos.xyz+age in A,
// vel.xyz+life in B) updated by one shader pass per fixed substep — no
// per-particle CPU work and no readback in the loop.
//
// Embers are born from the hot log surfaces and the coal bed (the CPU feeds
// the birthplaces and a spawn probability that scales with H and the log
// outputs), from spark/pop bursts routed through burst() (four reserved
// particle ranges, force-respawned at the burst point), and a few are born
// as "chimney" particles with a long fast rise that escape up the flue.
// Alive particles ride the sim's velocity field (sampled at their world
// position through the flame planes' world->sim mapping, so they follow the
// draft), drift on a per-particle wobble, twinkle, and cool from orange to
// dark red to nothing (the draw shader ramps the colour by age/life).
//
// The living count for window.__demo.state().emberCount comes from a small
// readback of the A texture's alpha channel (dead particles carry age = -1),
// refreshed on demand — never per frame.
// ---------------------------------------------------------------------------

const W = 40;
const H = 30;
const N = W * H;              // == CONFIG.quality.emberCount[0]
const BURST_SLOTS = 4;
const BURST_RANGE = 64;       // ids [s*64, s*64+64) belong to burst slot s

export function createEmbers(renderer, scene, { firebox, grate, simRes }) {
  const E = CONFIG.fire.embers;
  let [simW, simH] = simRes;
  let pool = N;              // active particles (quality ladder, t016)

  // ------------------------------------------------------- world -> sim map
  // The sim domain covers the firebox opening plus headroom, the same
  // mapping main.js and the flame planes use.
  const fbW = firebox.x1 - firebox.x0;
  const domH = fbW * (simH / simW);

  // ------------------------------------------------------------ state RTs
  // One MRT target per ping-pong half: attachment 0 = pos.xyz+age,
  // attachment 1 = vel.xyz+life (the update pass writes both in one go).
  const rtOpts = {
    type: THREE.FloatType, format: THREE.RGBAFormat,
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
    wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping,
    depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
    count: 2,
  };
  const mkRT = () => new THREE.WebGLRenderTarget(W, H, rtOpts);
  let stateA = mkRT(), stateB = mkRT();

  // ------------------------------------------------------- fullscreen quad
  const quadGeo = new THREE.BufferGeometry();
  quadGeo.setAttribute('position',
    new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  quadGeo.setAttribute('uv',
    new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const quadCam = new THREE.Camera();
  const quadScene = new THREE.Scene();
  const quadMesh = new THREE.Mesh(quadGeo, null);
  quadMesh.frustumCulled = false;
  quadScene.add(quadMesh);

  const U = (v) => ({ value: v });
  const updateMat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: quadVert,
    fragmentShader: common + '\n' + emberUpdateFrag,
    uniforms: {
      uTexel: U(new THREE.Vector2(1 / W, 1 / H)),
      uA: U(null), uB: U(null), uVel: U(null),
      uDt: U(0), uTime: U(0), uTick: U(0),
      uStateRes: U(new THREE.Vector2(W, H)),
      uMapOrigin: U(new THREE.Vector2(firebox.x0, firebox.y0)),
      uMapScale: U(new THREE.Vector2(1 / fbW, 1 / domH)),
      uVelScale: U(new THREE.Vector2(fbW / simW, domH / simH)),
      uCouple: U(E.couple), uDrag: U(E.drag), uRise: U(E.riseSpeed),
      uCool: U(E.coolSeconds),
      uSpawnProb: U(0),
      uBurstLifeLo: U(E.burstLife[0]), uBurstLifeHi: U(E.burstLife[1]),
      uChimney: U(E.chimneyShare),
      uLogW: U(new THREE.Vector3()),
      uLogP: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
      uBed: U(new THREE.Vector4()), uBedW: U(0),
      uBurst: {
        value: [new THREE.Vector4(), new THREE.Vector4(),
                new THREE.Vector4(), new THREE.Vector4()],
      },
      uCeilY: U(firebox.y0 + E.ceiling),
      uZRange: U(new THREE.Vector2(firebox.backZ + 0.04, firebox.frontZ - 0.03)),
      uPool: U(pool),
    },
    depthTest: false, depthWrite: false,
  });
  const u = updateMat.uniforms;

  // Start dead: zero everywhere (age 0 >= life 0 reads as dead). Both MRT
  // attachments must be written, so the clear pass has two outputs.
  const clearMat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: quadVert,
    fragmentShader: 'precision highp float;\n'
      + 'layout(location = 0) out vec4 oA;\nlayout(location = 1) out vec4 oB;\n'
      + 'void main(){ oA = vec4(0.0); oB = vec4(0.0); }',
    depthTest: false, depthWrite: false,
  });
  function pass(material, target) {
    quadMesh.material = material;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCam);
  }
  pass(clearMat, stateA);
  pass(clearMat, stateB);
  renderer.setRenderTarget(null);

  // ------------------------------------------------------------ draw points
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  const drawMat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: emberDrawVert,
    fragmentShader: emberDrawFrag,
    uniforms: {
      uStateA: U(null), uStateB: U(null),
      uStateRes: U(new THREE.Vector2(W, H)),
      uTime: U(0), uViewportH: U(720),
      uSize: U(E.size), uTwinkle: U(Math.PI * 2 * E.twinkleHz),
      uColHot: U(new THREE.Vector3(1.0, 0.72, 0.34)),
      uColMid: U(new THREE.Vector3(1.0, 0.36, 0.07)),
      uColCold: U(new THREE.Vector3(0.42, 0.05, 0.008)),
      uIntensity: U(E.intensity),
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthTest: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, drawMat);
  points.name = 'embers';
  points.frustumCulled = false;      // positions live on the GPU
  points.renderOrder = 14;           // after the soot plane (13)
  scene.add(points);

  // ------------------------------------------------------------ burst queue
  const pending = [null, null, null, null];
  let nextSlot = 0;
  function burst(x, y, z, count = 16) {
    const n = Math.min(BURST_RANGE, Math.round(count * E.burstGain));
    if (n <= 0) return;
    pending[nextSlot] = { x, y, z, n };
    nextSlot = (nextSlot + 1) % BURST_SLOTS;
  }

  // ------------------------------------------------------------ spawn input
  let tick = 0;
  let simTime = 0;
  let aliveEstimate = 0;
  let lastRate = 0;
  let lastProb = 0;

  // ctx: { H, logs (emitterData entries), bedGlow, bedPoint, simVel }
  function update(dt, ctx) {
    simTime += dt;
    tick = (tick + 1) & 255;

    // Birthplaces and the spawn probability (rate scales with H and output).
    let logSum = 0;
    for (let i = 0; i < 3; i++) {
      const e = ctx.logs[i];
      if (e) {
        u.uLogP.value[i].set(e.x, e.y + e.r * 0.7, grate.midZ, e.hl);
        u.uLogW.value.setComponent(i, e.o);
        logSum += e.o;
      } else {
        u.uLogW.value.setComponent(i, 0);
      }
    }
    const bedW = ctx.bedGlow > 0.03 ? 0.35 + 0.65 * ctx.bedGlow : 0;
    u.uBed.value.set(ctx.bedPoint.x, ctx.bedPoint.y, ctx.bedPoint.z, 0);
    u.uBedW.value = bedW;
    const activity = logSum + bedW + 0.03;
    const rate = E.rate * activity * (0.1 + 0.9 * ctx.H);
    lastRate = rate;
    const deadEst = Math.max(80, pool - aliveEstimate);
    lastProb = Math.min(1, rate * dt / deadEst);
    u.uSpawnProb.value = lastProb;

    // Bursts queued since the last substep.
    for (let s = 0; s < BURST_SLOTS; s++) {
      const b = pending[s];
      if (b) u.uBurst.value[s].set(b.x, b.y, b.z, b.n);
      else u.uBurst.value[s].w = 0;
    }

    // One state-update pass (MRT: attachment 0 = pos/age, 1 = vel/life).
    u.uA.value = stateA.textures[0];
    u.uB.value = stateA.textures[1];
    u.uVel.value = ctx.simVel;
    u.uDt.value = dt;
    u.uTime.value = simTime;
    u.uTick.value = tick;
    pass(updateMat, stateB);
    const t = stateA; stateA = stateB; stateB = t;
    for (let s = 0; s < BURST_SLOTS; s++) pending[s] = null;

    // Point the draw material at the fresh state (ping-pong swapped).
    drawMat.uniforms.uStateA.value = stateA.textures[0];
    drawMat.uniforms.uStateB.value = stateA.textures[1];
    drawMat.uniforms.uTime.value = simTime;
    drawMat.uniforms.uViewportH.value = renderer.domElement.height || 720;
  }

  function setViewport() {
    drawMat.uniforms.uViewportH.value = renderer.domElement.height || 720;
  }

  // ------------------------------------------------------------ live count
  const countBuf = new Float32Array(N * 4);
  let countCache = 0;
  let countDirty = true;
  let lastCountT = -1;

  function count(force = false) {
    if (countDirty && (force || simTime - lastCountT >= 0.15)) {
      // Attachment 0 (pos.xyz+age); dead particles carry age = -1. Only the
      // active pool counts (ids beyond it are forced dead by the update pass).
      renderer.readRenderTargetPixels(stateA, 0, 0, W, H, countBuf,
        undefined, 0);
      let c = 0;
      const lim = Math.min(N, pool) * 4;
      for (let i = 3; i < lim; i += 4) {
        if (countBuf[i] >= 0) c++;
      }
      countCache = c;
      aliveEstimate = c;
      countDirty = false;
      lastCountT = simTime;
    }
    return countCache;
  }

  // ------------------------------------------------------ quality hooks
  // The ladder (t016) shrinks the pool: ids beyond it stay dead (the update
  // shader gates them) and are no longer drawn or counted.
  function setPool(n) {
    pool = Math.max(1, Math.min(N, Math.round(n)));
    u.uPool.value = pool;
    geo.setDrawRange(0, pool);
  }

  // The sim resolution moved (ladder step): the world<->sim uv mapping is
  // unchanged (fixed domain aspect), but cells/sec -> m/s rescales.
  function setSimRes(w, h) {
    if (w === simW && h === simH) return;
    simW = w; simH = h;
    u.uVelScale.value.set(fbW / simW, domH / simH);
  }

  // Mark dirty whenever the state moved (every substep).
  const baseUpdate = update;

  function info() {
    return {
      count: count(true),
      capacity: N,
      pool,
      res: [W, H],
      spawnRate: Math.round(lastRate * 10) / 10,
      spawnProb: Math.round(lastProb * 1e4) / 1e4,
      burstSlots: BURST_SLOTS,
      burstRange: BURST_RANGE,
    };
  }

  // Wrap update so the count cache goes stale with the state.
  function updateAndTrack(dt, ctx) {
    baseUpdate(dt, ctx);
    countDirty = true;
  }

  return {
    points,
    update: updateAndTrack,
    burst,
    count,
    setViewport,
    setPool,
    setSimRes,
    info,
    get poolSize() { return pool; },
    get time() { return simTime; },
  };
}
