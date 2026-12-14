import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { makeRng } from '../prng.js';
import quadVert from '../fire/shaders/quad.vert';
import common from '../fire/shaders/common.glsl';
import snowShape from './shaders/snowshape.glsl';
import snowInitFrag from './shaders/snowinit.frag';
import snowUpdateFrag from './shaders/snowupdate.frag';
import snowStatsFrag from './shaders/snowstats.frag';
import snowGlassVert from './shaders/snowglass.vert';
import snowGlassFrag from './shaders/snowglass.frag';

// ---------------------------------------------------------------------------
// Snow accumulation and melting (task t011, DESIGN.md §7).
//
// A 512x512 half-float ping-pong map covers the glass (uv of the glass plane):
// R = snow thickness, G = wetness (melt runnels). One pass per simulation
// substep grows it — a patchy noise-driven layer everywhere, frost spreading
// inward from the frame edges and the lower pane corners, a slow diffusion so
// the fronts creep — and melts it with `k*max(0, H - H_melt)`, weighted to
// recede from each pane's centre outward (the edges and mullions stay cold and
// melt last). Wetness rises while melting and decays after, so the refractive
// runnels streak down the glass and then dry out.
//
// The sill heap is a CPU scalar (approach.md: "heap scalar -> mesh height"):
// it rises at sillHeapRate and shrinks while melting; the slab mesh on the
// sill (createSillHeap) takes its height and its room-facing edge from it.
//
// `coverage` (mean thickness) for the probes comes from an 8x8 block-mean
// downsample read back at most every readbackEverySeconds of simulated time —
// the same low-frequency readback pattern as the fire light (t008).
//
// The glass material (createSnowGlassMaterial) replaces the old unlit
// MeshBasicMaterial: it shows the outdoors target through the snow, refracted
// by the wetness streaks; thickness controls the frosty veil -> opaque bumpy
// pale snow, plus a faint firelight glow on thick patches (§7). It writes
// linear colour and ends with <colorspace_fragment> (the scene renders
// straight to the canvas until the post chain lands; the include is a no-op
// into a render target).
// ---------------------------------------------------------------------------

const STATS = 8; // coverage downsample: 8x8 block means of the 512x512 map

// t022 (DESIGN.md §7): the melt runnels must travel DOWN the glass. The
// glass shader's runnel octaves sample their noise at `uv.y * k +/- uTime *
// s`: a "+" time term puts a noise feature at uv.y = (c - uTime * s) / k,
// which scrolls toward uv.y = 0 (down the pane) as time grows; "-" scrolls
// up. Read from the shader source itself, so the probe flag can never drift
// from what the GPU actually runs.
const RUNNEL_DOWN_RE = /uv\.y \* [\d.]+ \+ uTime \*/g;
const RUNNEL_UP_RE = /uv\.y \* [\d.]+ - uTime/g;
export function runnelsScrollDown() {
  const down = (snowGlassFrag.match(RUNNEL_DOWN_RE) || []).length;
  const up = (snowGlassFrag.match(RUNNEL_UP_RE) || []).length;
  return down > 0 && up === 0;
}

// Growth/melt shape helpers shared by the init and update passes. The glass
// uv is 0..1 across the whole pane field; the transoms sit at uPaneV.
export function createSnowCoverage({ renderer, seed, paneRows }) {
  const S = CONFIG.snow;
  const N = S.coverageResolution;

  // Full float, not half: the per-substep thickness increment (~2e-5) is
  // below the half-float ulp at these values (~1e-4), which rounds every
  // write back to the same value and freezes the map. RGBA32F samples fine
  // here (machine profile); 512x512x2 targets cost 4 MB each.
  const rtOpts = {
    type: THREE.FloatType, format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping,
    depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
  };
  let read = new THREE.WebGLRenderTarget(N, N, rtOpts);
  let write = new THREE.WebGLRenderTarget(N, N, rtOpts);
  const statsRT = new THREE.WebGLRenderTarget(STATS, STATS, {
    type: THREE.FloatType, format: THREE.RGBAFormat,
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
    depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
  });
  const statsBuffer = new Float32Array(STATS * STATS * 4);

  // Fullscreen-triangle pass rig (same pattern as the fire sim).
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

  const texel = new THREE.Vector2(1 / N, 1 / N);
  const paneV = new THREE.Vector2(paneRows[0], paneRows[1]);
  const mkPass = (frag, uniforms) => new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: quadVert,
    fragmentShader: common + '\n' + frag,
    uniforms: { uTexel: { value: texel }, uPaneV: { value: paneV }, ...uniforms },
    depthTest: false, depthWrite: false,
  });
  const U = (v) => ({ value: v });

  // The coverage noise follows ?seed= (a derived stream; the shared main PRNG
  // is never touched), like the snowfall wind phases.
  const noiseSeed = makeRng((seed ^ 0x51EDC0DE) >>> 0).next() * 97.0;

  const initMat = mkPass(snowShape + '\n' + snowInitFrag, {
    uBase: U(0), uPatch: U(0), uEdge: U(0), uCorner: U(0),
    uNoiseScale: U(S.noiseScale), uSeedOff: U(noiseSeed), uMaxTh: U(S.maxThickness),
  });
  const updateMat = mkPass(snowShape + '\n' + snowUpdateFrag, {
    uPrev: U(null), uDt: U(0), uMelt: U(0), uAccum: U(S.accumulateRate),
    uSpread: U(S.frostSpreadRate), uMaxTh: U(S.maxThickness),
    uNoiseScale: U(S.noiseScale), uSeedOff: U(noiseSeed),
    uWetRise: U(S.wetRiseSeconds), uWetDry: U(S.wetDrySeconds),
  });
  const statsMat = mkPass(snowStatsFrag, { uCover: U(null) });

  function pass(material, target) {
    quadMesh.material = material;
    renderer.setRenderTarget(target);
    renderer.render(quadScene, quadCam);
  }

  // ------------------------------------------------------------- CPU state
  let sill = 0;          // sill heap level 0..1
  let runnels = 0;       // melt-streak activity 0..1 (exactly 0 when dry)
  let coverage = 0;      // mean thickness from the downsampled readback
  let simTime = 0;
  let lastStatsAt = -Infinity;

  function computeStats() {
    statsMat.uniforms.uCover.value = read.texture;
    pass(statsMat, statsRT);
    renderer.setRenderTarget(null);
    renderer.readRenderTargetPixels(statsRT, 0, 0, STATS, STATS, statsBuffer);
    let sum = 0;
    for (let i = 0; i < statsBuffer.length; i += 4) sum += statsBuffer[i];
    coverage = sum / (STATS * STATS);
  }

  // ------------------------------------------------------------- one substep
  function update(dt, H) {
    const melt = S.meltRate * Math.max(0, H - S.meltThreshold);

    updateMat.uniforms.uPrev.value = read.texture;
    updateMat.uniforms.uDt.value = dt;
    updateMat.uniforms.uMelt.value = melt;
    pass(updateMat, write);
    const t = read; read = write; write = t;

    // Sill heap: rises towards a ceiling, shrinks while melting (the room-
    // facing side first — the slab mesh recedes with the scalar).
    const grow = S.sillHeapRate * (1 - 0.7 * sill);
    sill = Math.min(1, Math.max(0, sill + (grow - S.sillMeltGain * melt) * dt));

    // Runnel activity: rises while melting is active, dries out after. Never
    // touched below the threshold, so it stays exactly 0 when dry.
    if (melt > 0) {
      runnels += (1 - runnels) * (1 - Math.exp(-dt / S.runnelRiseSeconds));
    } else if (runnels > 0) {
      runnels *= Math.exp(-dt / S.runnelDrySeconds);
      if (runnels < 1e-3) runnels = 0;
    }

    simTime += dt;
    if (simTime - lastStatsAt >= S.readbackEverySeconds) {
      lastStatsAt = simTime;
      computeStats();
    }
  }

  // Initial coverage for a ?preset= level ('dusted' | 'heavy'): the init pass
  // writes both targets' worth of state at once, then one forced readback so
  // the first probe sees the preset's coverage.
  function applyPreset(name) {
    const lv = S.levels[name] || S.levels.dusted;
    initMat.uniforms.uBase.value = lv.base;
    initMat.uniforms.uPatch.value = lv.patch;
    initMat.uniforms.uEdge.value = lv.edge;
    initMat.uniforms.uCorner.value = lv.corner;
    pass(initMat, write);
    const t = read; read = write; write = t;
    sill = lv.sill;
    runnels = 0;
    lastStatsAt = -Infinity;
    computeStats();
  }

  applyPreset('dusted'); // the demo always starts dusted; a preset re-inits

  return {
    update,
    applyPreset,
    get texture() { return read.texture; },
    get sill() { return sill; },
    get coverage() { return coverage; },
    state: () => ({ coverage, sill, runnels }),
    info: () => ({
      resolution: [N, N],
      noiseSeed,
      meltThreshold: S.meltThreshold,
      meltRate: S.meltRate,
      accumulateRate: S.accumulateRate,
    }),
  };
}

// ---------------------------------------------------------------------------
// The glass material: outdoors through the snow, refracted by melt runnels;
// thickness -> frosty veil -> opaque bumpy pale snow + faint firelight glow.
// ---------------------------------------------------------------------------

export function createSnowGlassMaterial({ outdoors, snow }) {
  const S = CONFIG.snow;
  return new THREE.ShaderMaterial({
    vertexShader: snowGlassVert,
    fragmentShader: snowGlassFrag,
    uniforms: {
      uOut: { value: outdoors },
      uCover: { value: snow.texture },
      uTime: { value: 0 },
      uFire: { value: 0 },
      uSnowCol: { value: new THREE.Color(S.snowColor) },
      uFrostCol: { value: new THREE.Color(S.frostColor) },
      uGlowCol: { value: new THREE.Color(S.glowColor) },
    },
  });
}

// ---------------------------------------------------------------------------
// The sill heap: a white slab on the sill top whose height and room-facing
// edge recede with the heap scalar (it shrinks from the room-facing side).
// ---------------------------------------------------------------------------

// Tiny deterministic CPU value noise for the lumpy top (no textures involved).
function heapNoise(x, y) {
  const h = (ix, iy) => {
    const s = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
  return (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy;
}

export function createSillHeap({ x0, x1, y, z0, z1 }) {
  const w = x1 - x0, d = z1 - z0;
  const g = new THREE.BoxGeometry(w, 1, d, 12, 1, 6);
  // Lumpy top: dip the y=+0.5 vertices by a noise field. Top-face and side
  // vertices at the same (x, z) move identically, so the surface stays closed.
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0.4) {
      const dip = 0.30 * heapNoise(pos.getX(i) * 2.3 + 5.0, pos.getZ(i) * 3.1 + 2.0)
        + 0.12 * heapNoise(pos.getX(i) * 6.1, pos.getZ(i) * 7.7);
      pos.setY(i, 0.5 - dip);
    }
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();

  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({
    color: 0xe9eff7, roughness: 1.0, metalness: 0.0,
  }));
  m.name = 'window-snow-heap';
  m.receiveShadow = true;

  // level 0..1 -> slab height and how far the room-facing edge reaches.
  // The height keeps the heap's room-facing face a readable band from the
  // fixed default camera (t020), where the sill top is seen edge-on.
  function setLevel(level) {
    const h = 0.020 + 0.075 * level;
    const front = z0 + d * (0.16 + 0.84 * level);
    m.scale.set(1, h, (front - z0) / d);
    m.position.set((x0 + x1) / 2, y - 0.004 + h / 2, (z0 + front) / 2);
  }
  setLevel(0);

  return { mesh: m, setLevel };
}