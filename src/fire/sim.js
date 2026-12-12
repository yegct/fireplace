import * as THREE from 'three';
import { CONFIG } from '../config.js';

import quadVert from './shaders/quad.vert';
import common from './shaders/common.glsl';
import advectFrag from './shaders/advect.frag';
import sourceFrag from './shaders/source.frag';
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
// The fire fluid simulation core (task t004): a 2D Eulerian solver on the GPU
// (DESIGN.md §5.2). Half-float ping-pong targets hold velocity (RG) and
// temperature/fuel/soot (RGB); a pressure target drives the projection. Per
// fixed 1/60 s step: semi-Lagrangian advection (with a MacCormack correction),
// a constant-temperature grate source, buoyancy + evolving curl-noise
// turbulence + wandering drafts, vorticity confinement, divergence, ~20 Jacobi
// pressure iterations and projection, superlinear cooling, and solid firebox
// walls. A config flag selects a divergence-free curl-noise fallback (no
// pressure solve). Statistics for window.__demo.simInfo() come from a
// downsampled readback.
// ---------------------------------------------------------------------------

const STATS_W = 64;
const STATS_H = 48;

export function createFireSim(renderer, { width = 256, height = 192 } = {}) {
  const W = width, H = height;

  // ------------------------------------------------------------- targets
  const rtOpts = {
    type: THREE.HalfFloatType, format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping,
    depthBuffer: false, stencilBuffer: false,
    generateMipmaps: false,
  };
  const mkRT = () => new THREE.WebGLRenderTarget(W, H, rtOpts);
  let velA = mkRT(), velB = mkRT();
  let scalA = mkRT(), scalB = mkRT();
  let pressA = mkRT(), pressB = mkRT();
  const divRT = mkRT(), curlRT = mkRT();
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
  const sourceMat = mkPass(sourceFrag, {
    uScalars: U(null), uTime: U(0), uStrength: U(1.3), uFlicker: U(0.5) });
  const forcesMat = mkPass(forcesFrag, {
    uVel: U(null), uScalars: U(null), uDt: U(0), uTime: U(0),
    uBuoy: U(50), uDrag: U(1.0), uMaxSpeed: U(160),
    uTurb: U(30), uTurbScale: U(6), uDraft: U(10) });
  const curlMat = mkPass(curlFrag, { uVel: U(null) });
  const vortMat = mkPass(vorticityFrag, { uVel: U(null), uCurl: U(null), uEps: U(12), uDt: U(0) });
  const divMat = mkPass(divergenceFrag, { uVel: U(null) });
  const jacobiMat = mkPass(jacobiFrag, { uPress: U(null), uDiv: U(null) });
  const projMat = mkPass(projectFrag, { uVel: U(null), uPress: U(null) });
  const coolMat = mkPass(coolingFrag, { uScalars: U(null), uDt: U(0), uCool: U(0.6) });
  const fallbackMat = mkPass(curlFallbackFrag, {
    uTime: U(0), uTurb: U(40), uTurbScale: U(6), uRise: U(40) });
  const statsMat = mkPass(statsFrag, { uVel: U(null), uScalars: U(null) });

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

    // 3. Grate source.
    sourceMat.uniforms.uScalars.value = scalRead.texture;
    sourceMat.uniforms.uTime.value = simTime;
    sourceMat.uniforms.uStrength.value = S.sourceStrength;
    sourceMat.uniforms.uFlicker.value = S.sourceFlicker;
    pass(sourceMat, scalWrite); swapSP();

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
      const iters = S.jacobiIterations;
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

  function step(seconds) {
    const dt = CONFIG.time.step;
    const n = Math.max(0, Math.ceil(seconds / dt - 1e-9));
    for (let i = 0; i < n; i++) substep(dt);
    renderer.setRenderTarget(null);
  }

  // ------------------------------------------------------------- statistics
  function computeStats() {
    statsMat.uniforms.uVel.value = velRead.texture;
    statsMat.uniforms.uScalars.value = scalRead.texture;
    pass(statsMat, statsRT);
    renderer.setRenderTarget(null);
    renderer.readRenderTargetPixels(statsRT, 0, 0, STATS_W, STATS_H, statsBuffer);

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
    const n = STATS_W * STATS_H;
    return {
      res: [W, H],
      meanTemp: sumT / n,
      meanSpeed: sumS / n,
      meanDivergence: sumD / n,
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
    width: W, height: H,
    step,
    info,
    prewarm(seconds) { step(seconds); },
    get time() { return simTime; },
    get scalarTexture() { return scalRead.texture; },
    get velocityTexture() { return velRead.texture; },
    get materialInfo() { return passMats.length; },
  };
}