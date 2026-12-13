import * as THREE from 'three';
import { CONFIG } from '../config.js';

import quadVert from '../fire/shaders/quad.vert';
import common from '../fire/shaders/common.glsl';
import hazeFrag from './shaders/haze.frag';
import brightFrag from './shaders/bright.frag';
import downFrag from './shaders/down.frag';
import upFrag from './shaders/up.frag';
import presentFrag from './shaders/present.frag';

// ---------------------------------------------------------------------------
// The hand-rolled post chain (task t013, DESIGN.md §5.7):
//
//   scene -> RGBA16F HDR stage target (linear, MSAA)
//         -> heat haze   (the sim's temperature field as displacement
//                         strength, masked above/around the flames)
//         -> bloom       (threshold -> downsample mips -> additive tent
//                         upsample: a wide soft halo on the HDR cores)
//         -> present     (letterbox bars, +bloom, exposure, ACES-like tone
//                         map — the one and only — vignette, grain/dither,
//                         sRGB encode) to the full-viewport canvas.
//
// Everything into targets stays linear (the machine profile: colour-space
// conversion and tone mapping happen at the canvas, and three.js applies no
// tone mapping when rendering into a render target). The letterbox lives in
// the present shader: outside the fixed 16:9 stage rect it outputs the flat
// dark cabin-wall colour, with no grain or vignette on the bars.
//
// No EffectComposer: one tone-map point, full control of target sizes, and
// the letterbox — see approach.md.
// ---------------------------------------------------------------------------

const BLOOM_LEVELS = CONFIG.bloom.mips;

export function createPostPipeline(renderer, { scene, camera, firebox }) {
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

  function pass(material, target) {
    quadMesh.material = material;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCam);
  }

  const U = (v) => ({ value: v });
  function mkPass(fragSrc, uniforms, extra = {}) {
    return new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: quadVert,
      fragmentShader: common + '\n' + fragSrc,
      uniforms,
      depthTest: false,
      depthWrite: false,
      ...extra,
    });
  }

  // ------------------------------------------------------------- targets
  const hdrOpts = () => ({
    type: THREE.HalfFloatType, format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping,
    generateMipmaps: false,
  });

  let stageW = 2, stageH = 2;          // device pixels of the 16:9 stage
  let sceneRT = null, hazeRT = null;
  let bloomRTs = [];
  let stageRect = new THREE.Vector4(0, 0, 1, 1); // stage rect in canvas uv
  // The quality tier's bloom resolution scale (t016): live state, so a
  // ladder step rebuilds the mip chain at the new size.
  let bloomScale = CONFIG.quality.bloomScale[0];
  let lastVW = 0, lastVH = 0;

  function disposeTargets() {
    if (sceneRT) sceneRT.dispose();
    if (hazeRT) hazeRT.dispose();
    for (const rt of bloomRTs) rt.dispose();
    bloomRTs = [];
  }

  // (Re)build every target for a viewport of vw x vh CSS pixels. The stage
  // is the largest 16:9 rect inside the viewport; the canvas is the whole
  // viewport and the present pass bars around the stage.
  function resize(vw, vh) {
    lastVW = vw; lastVH = vh;
    const pr = renderer.getPixelRatio();
    const aspect = CONFIG.stage.aspect;
    let sw, sh;
    if (vw / vh >= aspect) { sh = vh; sw = vh * aspect; }
    else { sw = vw; sh = vw / aspect; }
    stageW = Math.max(2, Math.round(sw * pr));
    stageH = Math.max(2, Math.round(sh * pr));

    // The stage rect inside the canvas, in uv (y up; the bars are symmetric
    // either way).
    const A = vw / vh;
    let x = 0, y = 0, w = 1, h = 1;
    if (A > aspect) { w = aspect / A; x = (1 - w) / 2; }
    else { h = A / aspect; y = (1 - h) / 2; }
    stageRect.set(x, y, w, h);
    presentMat.uniforms.uStageRect.value.copy(stageRect);

    disposeTargets();
    sceneRT = new THREE.WebGLRenderTarget(stageW, stageH, {
      ...hdrOpts(), depthBuffer: true, stencilBuffer: false,
      samples: CONFIG.post.sceneMSAA,
    });
    hazeRT = new THREE.WebGLRenderTarget(stageW, stageH, {
      ...hdrOpts(), depthBuffer: false, stencilBuffer: false,
    });
    // Bloom mips: level 0 at half the stage, scaled by the quality tier's
    // bloomScale (t016), each further level half the previous.
    const scale = bloomScale;
    for (let i = 0; i < BLOOM_LEVELS; i++) {
      const w0 = Math.max(2, Math.round(stageW * scale / Math.pow(2, i + 1)));
      const h0 = Math.max(2, Math.round(stageH * scale / Math.pow(2, i + 1)));
      bloomRTs.push(new THREE.WebGLRenderTarget(w0, h0, {
        ...hdrOpts(), depthBuffer: false, stencilBuffer: false,
      }));
    }
    // Per-level tap offsets for the box downsamples (half a destination
    // texel, in uv — exact for any source/destination ratio).
    for (let i = 0; i < BLOOM_LEVELS; i++) {
      const rt = bloomRTs[i];
      brightTap[i].set(0.5 / rt.width, 0.5 / rt.height);
      downTap[i].set(0.5 / rt.width, 0.5 / rt.height);
      upTexel[i].set(1 / rt.width, 1 / rt.height);
    }
  }

  // ------------------------------------------------------------- passes
  const hazeMat = mkPass(hazeFrag, {
    uScene: U(null), uTemp: U(null),
    uRectMin: U(new THREE.Vector2(0.3, 0.4)),
    uRectSize: U(new THREE.Vector2(0.2, 0.2)),
    uYScale: U(0.8), uExtent: U(CONFIG.post.hazeExtent),
    uTime: U(0), uStrength: U(0), uActive: U(0),
  });
  const brightMat = mkPass(brightFrag, {
    uSrc: U(null), uTap: U(new THREE.Vector2()),
    uThreshold: U(CONFIG.bloom.threshold),
    uKnee: U(CONFIG.bloom.threshold * 0.5),
  });
  const downMat = mkPass(downFrag, { uSrc: U(null), uTap: U(new THREE.Vector2()) });
  const upMat = mkPass(upFrag, {
    uSrc: U(null), uSrcTexel: U(new THREE.Vector2()),
    uRadius: U(CONFIG.bloom.radius * 0.5),
  }, { blending: THREE.AdditiveBlending });
  // The bars: the wall colour's exact display values (the shader writes them
  // straight out — no tone map, no grain, no vignette on the bars).
  const wc = CONFIG.stage.wallColor;
  const barColor = new THREE.Vector3(
    ((wc >> 16) & 255) / 255, ((wc >> 8) & 255) / 255, (wc & 255) / 255);
  const presentMat = mkPass(presentFrag, {
    uScene: U(null), uBloom: U(null),
    uStageRect: U(new THREE.Vector4(0, 0, 1, 1)),
    uBarColor: U(barColor),
    uExposure: U(CONFIG.post.exposure),
    uBloomIntensity: U(CONFIG.bloom.intensity),
    uVignette: U(CONFIG.post.vignette),
    uGrain: U(CONFIG.post.grain),
    uDither: U(CONFIG.post.dither),
    uTime: U(0),
  });

  // Tap/texel uniforms per bloom level (filled by resize()).
  const brightTap = [];
  const downTap = [];
  const upTexel = [];
  for (let i = 0; i < BLOOM_LEVELS; i++) {
    brightTap.push(new THREE.Vector2());
    downTap.push(new THREE.Vector2());
    upTexel.push(new THREE.Vector2());
  }

  // ------------------------------------------------- haze rect (once)
  // The camera never moves (fixed design camera + check-only presets set at
  // load), so the screen-space rect of the sim domain is computed once: the
  // firebox opening projected through the camera at the flame planes' depth.
  let hazeRectDone = false;
  function updateHazeRect() {
    if (hazeRectDone) return;
    const fb = firebox;
    const z = (fb.frontZ + fb.backZ) / 2;
    camera.updateMatrixWorld(true);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    let minU = Infinity, minV = Infinity, maxU = -Infinity, maxV = -Infinity;
    for (const [x, y] of [[fb.x0, fb.y0], [fb.x1, fb.y0],
                          [fb.x0, fb.y1], [fb.x1, fb.y1]]) {
      const v = new THREE.Vector3(x, y, z).project(camera);
      const u = v.x * 0.5 + 0.5, w = v.y * 0.5 + 0.5;
      minU = Math.min(minU, u); maxU = Math.max(maxU, u);
      minV = Math.min(minV, w); maxV = Math.max(maxV, w);
    }
    hazeMat.uniforms.uRectMin.value.set(minU, minV);
    hazeMat.uniforms.uRectSize.value.set(maxU - minU, maxV - minV);
    // The visible flame band: the flame planes show the lower uYScale part of
    // the domain (the headroom above is hidden behind the lintel) — the same
    // mapping flames.js uses.
    const domH = (fb.x1 - fb.x0) * (192 / 256);
    hazeMat.uniforms.uYScale.value = (fb.y1 - fb.y0) / domH;
    hazeRectDone = true;
  }

  // ------------------------------------------------------------- render
  let bloomRan = false;
  let hazeActive = false;
  let hazeStrength = 0;

  // One post chain per drawn frame. `temp` is the sim's current scalar
  // texture (the ping-pong swaps it, so it is passed every frame).
  function render({ simTime, H, temp }) {
    updateHazeRect();

    // 1. Scene -> linear HDR stage target (MSAA resolved on read).
    renderer.setRenderTarget(sceneRT);
    renderer.render(scene, camera);

    // 2. Heat haze: the temperature field drives the refraction; the gate is
    //    the whole-fire heat level H, so a cold room (or a coal bed's faint
    //    ember shimmer alone) refracts nothing.
    hazeActive = H >= CONFIG.post.hazeMinH;
    hazeStrength = hazeActive
      ? CONFIG.post.hazeStrength * (0.5 + 0.5 * H) : 0;
    hazeMat.uniforms.uScene.value = sceneRT.texture;
    hazeMat.uniforms.uTemp.value = temp;
    hazeMat.uniforms.uTime.value = simTime;
    hazeMat.uniforms.uStrength.value = hazeStrength;
    hazeMat.uniforms.uActive.value = hazeActive ? 1 : 0;
    pass(hazeMat, hazeRT);

    // 3. Bloom: threshold the HDR cores, downsample to the mip chain, then
    //    additively tent-upsample the halos back into level 0.
    brightMat.uniforms.uSrc.value = hazeRT.texture;
    brightMat.uniforms.uTap.value.copy(brightTap[0]);
    pass(brightMat, bloomRTs[0]);
    for (let i = 1; i < BLOOM_LEVELS; i++) {
      downMat.uniforms.uSrc.value = bloomRTs[i - 1].texture;
      downMat.uniforms.uTap.value.copy(downTap[i]);
      pass(downMat, bloomRTs[i]);
    }
    for (let i = BLOOM_LEVELS - 2; i >= 0; i--) {
      upMat.uniforms.uSrc.value = bloomRTs[i + 1].texture;
      upMat.uniforms.uSrcTexel.value.copy(upTexel[i + 1]);
      pass(upMat, bloomRTs[i]); // additive: level i += tent(level i+1)
    }
    bloomRan = true;

    // 4. Present to the canvas: the one tone map, plus letterbox/vignette/
    //    grain/dither.
    presentMat.uniforms.uScene.value = hazeRT.texture;
    presentMat.uniforms.uBloom.value = bloomRTs[0].texture;
    presentMat.uniforms.uTime.value = simTime;
    pass(presentMat, null);
  }

  // ------------------------------------------------------------- info
  // The ladder hook (t016): rebuild the chain's targets at a new bloom
  // resolution scale (a no-op while nothing has been laid out yet — the
  // first resize() picks the scale up).
  function setBloomScale(s) {
    s = Math.max(0.1, s);
    if (s === bloomScale) return;
    bloomScale = s;
    if (lastVW > 0) resize(lastVW, lastVH);
  }

  function info() {
    // Honest linear-target check: every target in the chain is a half-float
    // texture in NoColorSpace/linear space (three.js writes linear working
    // space into render targets and applies no tone mapping there).
    const linear = [sceneRT, hazeRT, ...bloomRTs].every((rt) =>
      rt && (rt.texture.colorSpace === THREE.NoColorSpace
        || rt.texture.colorSpace === THREE.LinearSRGBColorSpace));
    return {
      hdr: !!sceneRT && sceneRT.texture.type === THREE.HalfFloatType,
      linearTargets: linear,
      toneMap: 'aces',
      toneMapAtPresent: true,
      bloom: { running: bloomRan, levels: BLOOM_LEVELS },
      haze: { active: hazeActive, strength: hazeStrength },
      vignette: CONFIG.post.vignette > 0,
      grain: CONFIG.post.grain > 0,
      // Tuning extras (not checked).
      exposure: CONFIG.post.exposure,
      stage: [stageW, stageH],
      bloomScale,
    };
  }

  return { render, resize, setBloomScale, info };
}