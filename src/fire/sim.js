import * as THREE from 'three';
import { CONFIG } from '../config.js';

import quadVert from './shaders/quad.vert';
import common from './shaders/common.glsl';
import advectFrag from './shaders/advect.frag';
import emittersFrag from './shaders/emitters.frag';
import combustFrag from './shaders/combust.frag';
import forcesFrag from './shaders/forces.frag';
import curlFrag from './shaders/curl.frag';
import vorticityFrag from './shaders/vorticity.frag';
import divergenceFrag from './shaders/divergence.frag';
import jacobiFrag from './shaders/jacobi.frag';
import projectFrag from './shaders/project.frag';
import coolingFrag from './shaders/cooling.frag';
import curlFallbackFrag from './shaders/curlfallback.frag';
import statsFrag from './shaders/stats.frag';

// ---------------------------------------------------------------------------
// The fire fluid simulation core (task t004, coupled to the fuel model in
// t007): a 2D Eulerian solver on the GPU (DESIGN.md §5.2). Half-float
// ping-pong targets hold velocity (RG) and temperature/fuel/soot (RGB); a
// pressure target drives the projection. Per fixed 1/60 s step: semi-
// Lagrangian advection (with a MacCormack correction), log-surface emitters
// (fuel + temperature from up to three burning logs), combustion (fuel ->
// temperature at an ignition-dependent rate, soot at the flame tips),
// buoyancy + evolving curl-noise turbulence + wandering drafts + event gusts,
// vorticity confinement, divergence, ~20 Jacobi pressure iterations and
// projection, superlinear cooling, and solid firebox walls. A config flag
// selects a divergence-free curl-noise fallback (no pressure solve).
// Statistics for window.__demo.simInfo() come from a downsampled readback.
// ---------------------------------------------------------------------------

const STATS_W = 64;
const STATS_H = 48;

export function createFireSim(renderer, { width = 256, height = 192 } = {}) {
  // W/H are live: the quality ladder (t016) steps the sim resolution down
  // through setResolution(), which recreates the targets and resamples the
  // fields into them.
  let W = width, H = height;

  // ------------------------------------------------------------- targets
  const rtOpts = {
    type: THREE.HalfFloatType, format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping,
    depthBuffer: false, stencilBuffer: false,
    generateMipmaps: false,
  };
  const mkRT = (w = W, h = H) => new THREE.WebGLRenderTarget(w, h, rtOpts);
  let velA = mkRT(), velB = mkRT();
  let scalA = mkRT(), scalB = mkRT();
  let pressA = mkRT(), pressB = mkRT();
  let divRT = mkRT(), curlRT = mkRT();
  const statsRT = new THREE.WebGLRenderTarget(STATS_W, STATS_H, {
    type: THREE.FloatType, format: THREE.RGBAFormat,
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
    depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
  });
  const statsBuffer = new Float32Array(STATS_W * STATS_H * 4);

  // ------------------------------------------------------------- fullscreen quad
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

  const texel = new THREE.Vector2(1 / W, 1 / H);
  const passMats = [];
  function mkPass(fragSrc, uniforms) {
    const m = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: quadVert,
      fragmentShader: common + '\n' + fragSrc,
      uniforms: { uTexel: { value: texel }, ...uniforms },
      depthTest: false, depthWrite: false,
    });
    passMats.push(m);
    return m;
  }
  const U = (v) => ({ value: v });

  const clearMat = mkPass('out vec4 o; void main(){ o = vec4(0.0); }', {});
  const advectMat = mkPass(advectFrag, {
    uField: U(null), uVel: U(null), uDt: U(0), uMac: U(1), uMacAmt: U(0.15) });
  const emitMat = mkPass(emittersFrag, {
    uScalars: U(null), uTime: U(0), uFlare: U(1),
    uMaxTemp: U(CONFIG.sim.emitter.maxTemp),
    uFuelFrac: U(CONFIG.sim.emitter.fuel),
    uLogs: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
    uLogS: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
  });
  const burnMat = mkPass(combustFrag, {
    uScalars: U(null), uDt: U(0),
    uRate: U(CONFIG.sim.combustion.rate),
    uConvert: U(CONFIG.sim.combustion.convert),
    uSoot: U(CONFIG.sim.combustion.soot),
    uIg: { value: new THREE.Vector2(CONFIG.sim.combustion.igLo, CONFIG.sim.combustion.igHi) },
  });
  const forcesMat = mkPass(forcesFrag, {
    uVel: U(null), uScalars: U(null), uDt: U(0), uTime: U(0),
    uBuoy: U(50), uDrag: U(1.0), uMaxSpeed: U(160),
    uTurb: U(30), uTurbScale: U(6), uDraft: U(10),
    uGust: { value: new THREE.Vector2(0, 0) },
  });
  const curlMat = mkPass(curlFrag, { uVel: U(null) });
  const vortMat = mkPass(vorticityFrag, { uVel: U(null), uCurl: U(null), uEps: U(12), uDt: U(0) });
  const divMat = mkPass(divergenceFrag, { uVel: U(null) });
  const jacobiMat = mkPass(jacobiFrag, { uPress: U(null), uDiv: U(null) });
  const projMat = mkPass(projectFrag, { uVel: U(null), uPress: U(null) });
  const coolMat = mkPass(coolingFrag, { uScalars: U(null), uDt: U(0), uCool: U(0.6) });
  const fallbackMat = mkPass(curlFallbackFrag, {
    uTime: U(0), uTurb: U(40), uTurbScale: U(6), uRise: U(40) });
  const statsMat = mkPass(statsFrag, { uVel: U(null), uScalars: U(null) });
  // Plain resample pass: used by setResolution() to carry the live fields
  // (and the warm-started pressure) into the new grid.
  const copyMat = mkPass(
    'uniform sampler2D uSrc;\nin vec2 vUv;\nout vec4 outColor;\n'
    + 'void main(){ outColor = texture(uSrc, vUv); }',
    { uSrc: U(null) });
  // Second readback: mean fuel and soot of the scalar field (the emitters'
  // vapour and the combustion's smoke), for simInfo().
  const fuelMat = mkPass(
    'uniform sampler2D uScalars;\nin vec2 vUv;\nout vec4 outColor;\n'
    + 'void main(){ vec4 s = texture(uScalars, vUv); outColor = vec4(s.g, s.b, 0.0, 1.0); }',
    { uScalars: U(null) });
  const fuelRT = new THREE.WebGLRenderTarget(STATS_W, STATS_H, {
    type: THREE.FloatType, format: THREE.RGBAFormat,
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
    depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
  });
  const fuelBuffer = new Float32Array(STATS_W * STATS_H * 4);

  function pass(material, target) {
    quadMesh.material = material;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCam);
  }

  // ------------------------------------------------------------- init state
  for (const rt of [velA, velB, scalA, scalB, pressA, pressB, divRT, curlRT]) {
    pass(clearMat, rt);
  }
  renderer.setRenderTarget(null);

  let velRead = velA, velWrite = velB;
  let scalRead = scalA, scalWrite = scalB;
  let pressRead = pressA, pressWrite = pressB;

  let simTime = 0;
  let statsDirty = true;
  let statsCache = null;
  // Pressure-solve iterations: live so the quality ladder (t016) can reduce
  // them without recreating anything (the design's second ladder rung).
  let jacobiIters = CONFIG.sim.jacobiIterations;
  // Per-substep coupling inputs (set from the fuel model / event scheduler).
  let emitters = [];              // up to three {u, v, hu, rv, s, seed, contact}
  let flare = 1;                  // flare-up boost on emitter strength
  let gustX = 0, gustY = 0;       // gust push on the whole velocity field

  const swapVP = () => { const t = velRead; velRead = velWrite; velWrite = t; };
  const swapSP = () => { const t = scalRead; scalRead = scalWrite; scalWrite = t; };
  const swapPP = () => { const t = pressRead; pressRead = pressWrite; pressWrite = t; };

  // ------------------------------------------------------------- one substep
  function substep(dt) {
    const S = CONFIG.sim;

    // 1. Advect velocity by itself (plain semi-Lagrangian: the MacCormack
    //    correction is for crisp flame edges in the scalars, and limiting the
    //    velocity would damp the rising plume).
    advectMat.uniforms.uField.value = velRead.texture;
    advectMat.uniforms.uVel.value = velRead.texture;
    advectMat.uniforms.uDt.value = dt;
    advectMat.uniforms.uMac.value = 0;
    advectMat.uniforms.uMacAmt.value = S.macAmount;
    pass(advectMat, velWrite); swapVP();

    // 2. Advect scalars by the new velocity, with the MacCormack correction.
    advectMat.uniforms.uField.value = scalRead.texture;
    advectMat.uniforms.uVel.value = velRead.texture;
    advectMat.uniforms.uMac.value = S.macCormack ? 1 : 0;
    pass(advectMat, scalWrite); swapSP();

    // 3. Log-surface emitters: fuel + temperature from the burning logs.
    emitMat.uniforms.uScalars.value = scalRead.texture;
    emitMat.uniforms.uTime.value = simTime;
    emitMat.uniforms.uFlare.value = flare;
    for (let i = 0; i < 3; i++) {
      const e = emitters[i];
      emitMat.uniforms.uLogs.value[i].set(e ? e.u : 0.5, e ? e.v : 0.1,
        e ? e.hu : 0.3, e ? e.rv : 0.07);
      emitMat.uniforms.uLogS.value[i].set(e ? e.s : 0, e ? e.seed : 0,
        e ? e.contact : 0, 0);
    }
    pass(emitMat, scalWrite); swapSP();

    // 4. Combustion: fuel -> temperature at an ignition-dependent rate,
    //    soot at the tips where combustion is incomplete.
    burnMat.uniforms.uScalars.value = scalRead.texture;
    burnMat.uniforms.uDt.value = dt;
    pass(burnMat, scalWrite); swapSP();

    if (S.curlNoiseFallback) {
      // Fallback: divergence-free curl-noise velocity, no pressure solve.
      fallbackMat.uniforms.uTime.value = simTime;
      fallbackMat.uniforms.uTurb.value = S.turbulence.strength * 1.4;
      fallbackMat.uniforms.uTurbScale.value = S.turbulence.scale;
      fallbackMat.uniforms.uRise.value = S.buoyancy * 0.8;
      pass(fallbackMat, velWrite); swapVP();
    } else {
      // 4. Forces: buoyancy + turbulence + draft + drag.
      forcesMat.uniforms.uVel.value = velRead.texture;
      forcesMat.uniforms.uScalars.value = scalRead.texture;
      forcesMat.uniforms.uDt.value = dt;
      forcesMat.uniforms.uTime.value = simTime;
      forcesMat.uniforms.uBuoy.value = S.buoyancy;
      forcesMat.uniforms.uDrag.value = S.drag;
      forcesMat.uniforms.uMaxSpeed.value = S.maxSpeed;
      forcesMat.uniforms.uTurb.value = S.turbulence.strength;
      forcesMat.uniforms.uTurbScale.value = S.turbulence.scale;
      forcesMat.uniforms.uDraft.value = S.draft.strength;
      forcesMat.uniforms.uGust.value.set(gustX, gustY);
      pass(forcesMat, velWrite); swapVP();

      // 5. Vorticity + confinement.
      curlMat.uniforms.uVel.value = velRead.texture;
      pass(curlMat, curlRT);
      vortMat.uniforms.uVel.value = velRead.texture;
      vortMat.uniforms.uCurl.value = curlRT.texture;
      vortMat.uniforms.uEps.value = S.vorticity;
      vortMat.uniforms.uDt.value = dt;
      pass(vortMat, velWrite); swapVP();

      // 6. Divergence.
      divMat.uniforms.uVel.value = velRead.texture;
      pass(divMat, divRT);

      // 7. Jacobi pressure solve (warm-started from the previous pressure).
      const iters = jacobiIters;
      for (let i = 0; i < iters; i++) {
        jacobiMat.uniforms.uPress.value = pressRead.texture;
        jacobiMat.uniforms.uDiv.value = divRT.texture;
        pass(jacobiMat, pressWrite); swapPP();
      }

      // 8. Projection (subtract gradient, enforce walls).
      projMat.uniforms.uVel.value = velRead.texture;
      projMat.uniforms.uPress.value = pressRead.texture;
      pass(projMat, velWrite); swapVP();
    }

    // 9. Superlinear cooling (+ slow fuel/soot decay).
    coolMat.uniforms.uScalars.value = scalRead.texture;
    coolMat.uniforms.uDt.value = dt;
    coolMat.uniforms.uCool.value = S.cooling;
    pass(coolMat, scalWrite); swapSP();

    simTime += dt;
    statsDirty = true;
  }

  // Advance by `seconds` in substeps of `dt` (1/60 normally, coarser for the
  // ?warp= fast-forward and the startup prewarm).
  function advance(dt, seconds) {
    const n = Math.max(0, Math.ceil(seconds / dt - 1e-9));
    for (let i = 0; i < n; i++) substep(dt);
    renderer.setRenderTarget(null);
  }

  function step(seconds) {
    advance(CONFIG.time.step, seconds);
  }

  // --------------------------------------------------- quality ladder hook
  // Recreate every field target at a new resolution and resample the live
  // fields into it (linear filtering across the uv grid), so a ladder step
  // never restarts the fire from empty. The domain aspect is fixed (all
  // tiers are 4:3), so the world<->uv mapping callers use is unchanged;
  // only the cells-per-world scale moves (embers re-scale themselves).
  function setResolution(w, h) {
    w = Math.max(32, Math.round(w));
    h = Math.max(32, Math.round(h));
    if (w === W && h === H) return false;

    const oldVel = velRead.texture, oldScal = scalRead.texture;
    const oldPress = pressRead.texture;
    const nVelA = mkRT(w, h), nVelB = mkRT(w, h);
    const nScalA = mkRT(w, h), nScalB = mkRT(w, h);
    const nPressA = mkRT(w, h), nPressB = mkRT(w, h);
    const nDiv = mkRT(w, h), nCurl = mkRT(w, h);

    copyMat.uniforms.uSrc.value = oldVel;
    pass(copyMat, nVelA);
    copyMat.uniforms.uSrc.value = oldScal;
    pass(copyMat, nScalA);
    copyMat.uniforms.uSrc.value = oldPress;
    pass(copyMat, nPressA);
    renderer.setRenderTarget(null);

    for (const rt of [velA, velB, scalA, scalB, pressA, pressB, divRT, curlRT]) {
      rt.dispose();
    }
    velA = nVelA; velB = nVelB;
    scalA = nScalA; scalB = nScalB;
    pressA = nPressA; pressB = nPressB;
    divRT = nDiv; curlRT = nCurl;
    // The copied fields become the read sides; the write sides are fully
    // overwritten by their passes every substep.
    velRead = velA; velWrite = velB;
    scalRead = scalA; scalWrite = scalB;
    pressRead = pressA; pressWrite = pressB;

    W = w; H = h;
    texel.set(1 / W, 1 / H); // shared by every pass material
    statsDirty = true;
    return true;
  }

  function setJacobiIterations(n) {
    jacobiIters = Math.max(1, Math.round(n));
  }

  // ------------------------------------------------------------- statistics
  function computeStats() {
    statsMat.uniforms.uVel.value = velRead.texture;
    statsMat.uniforms.uScalars.value = scalRead.texture;
    pass(statsMat, statsRT);
    fuelMat.uniforms.uScalars.value = scalRead.texture;
    pass(fuelMat, fuelRT);
    renderer.setRenderTarget(null);
    renderer.readRenderTargetPixels(statsRT, 0, 0, STATS_W, STATS_H, statsBuffer);
    renderer.readRenderTargetPixels(fuelRT, 0, 0, STATS_W, STATS_H, fuelBuffer);

    const b = statsBuffer;
    let sumT = 0, sumS = 0, sumD = 0;
    let grateT = 0, grateN = 0, topT = 0, topN = 0, wallT = 0, wallN = 0;
    for (let j = 0; j < STATS_H; j++) {
      const v = (j + 0.5) / STATS_H;
      for (let i = 0; i < STATS_W; i++) {
        const u = (i + 0.5) / STATS_W;
        const k = (j * STATS_W + i) * 4;
        const t = b[k], s = b[k + 1], d = b[k + 2];
        sumT += t; sumS += s; sumD += d;
        if (v <= 0.15) { grateT += t; grateN++; }
        if (v >= 0.85) { topT += t; topN++; }
        if (u <= 0.08 || u >= 0.92) { wallT += t; wallN++; }
      }
    }
    let sumF = 0, sumSo = 0;
    for (let k = 0; k < fuelBuffer.length; k += 4) {
      sumF += fuelBuffer[k]; sumSo += fuelBuffer[k + 1];
    }
    const n = STATS_W * STATS_H;
    return {
      res: [W, H],
      meanTemp: sumT / n,
      meanSpeed: sumS / n,
      meanDivergence: sumD / n,
      meanFuel: sumF / n,
      meanSoot: sumSo / n,
      tempGrateBand: grateN ? grateT / grateN : 0,
      tempTopBand: topN ? topT / topN : 0,
      tempWallBand: wallN ? wallT / wallN : 0,
    };
  }

  function info() {
    if (statsDirty || !statsCache) {
      statsCache = computeStats();
      statsDirty = false;
    }
    return statsCache;
  }

  return {
    get width() { return W; },
    get height() { return H; },
    get jacobiIterations() { return jacobiIters; },
    step,
    advance,
    info,
    setResolution,
    setJacobiIterations,
    prewarm(seconds) { step(seconds); },
    // Coupling inputs from the fuel model and the event scheduler.
    setEmitters(list) { emitters = list; },
    setFlare(f) { flare = f; },
    setGust(x, y) { gustX = x; gustY = y; },
    get time() { return simTime; },
    get scalarTexture() { return scalRead.texture; },
    get velocityTexture() { return velRead.texture; },
    get materialInfo() { return passMats.length; },
  };
}