import * as THREE from 'three';
import noise from './shaders/noise.glsl';
import flameVert from './shaders/flamePlane.vert';
import flameFrag from './shaders/flamePlane.frag';
import sootFrag from './shaders/sootPlane.frag';

// ---------------------------------------------------------------------------
// The flame rendering (task t005, DESIGN.md §5.3): three camera-facing planes
// in the firebox. A back plane sits behind the logs' future position on the
// grate; a front plane, dimmer and differently warped, lets flames lick in
// front of the logs; in front of both, a low-opacity normally-blended soot
// plane darkens the upper tips. The flame fragment shaders sample the fluid sim
// through an animated fbm domain warp scaled by local velocity and temperature
// and map temperature through a blackbody LUT built here at startup; emission
// is additive and HDR so the core blows out. Replaces t004's debug glow plane.
// ---------------------------------------------------------------------------

const LUT_SIZE = 64;

// Blackbody-style stops: cool edge deep red -> orange -> yellow -> yellow-
// white, with a faint blue-white tint at the hottest, fuel-rich base. Values
// are display-referred (the planes are RawShaderMaterials, so they write what
// they mean, like the cabin's own emissive fills).
const LUT_STOPS = [
  [0.00, 0.02, 0.000, 0.000],
  [0.10, 0.30, 0.020, 0.002], // deep red edge
  [0.30, 0.85, 0.160, 0.015], // red-orange
  [0.50, 1.00, 0.360, 0.050], // orange
  [0.68, 1.00, 0.600, 0.130], // yellow-orange
  [0.82, 1.00, 0.820, 0.380], // yellow
  [0.93, 1.00, 0.930, 0.660], // yellow-white
  [1.00, 0.860, 0.930, 1.000], // faint blue-white, hottest base
];

function buildBlackbodyLut() {
  const data = new Float32Array(LUT_SIZE * 4);
  for (let i = 0; i < LUT_SIZE; i++) {
    const t = i / (LUT_SIZE - 1);
    let k = 0;
    while (k < LUT_STOPS.length - 2 && LUT_STOPS[k + 1][0] < t) k++;
    const [t0, r0, g0, b0] = LUT_STOPS[k];
    const [t1, r1, g1, b1] = LUT_STOPS[k + 1];
    const f = t1 > t0 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : 0;
    const s = f * f * (3 - 2 * f); // smooth between stops
    data[i * 4 + 0] = r0 + (r1 - r0) * s;
    data[i * 4 + 1] = g0 + (g1 - g0) * s;
    data[i * 4 + 2] = b0 + (b1 - b0) * s;
    data[i * 4 + 3] = 1;
  }
  const tex = new THREE.DataTexture(data, LUT_SIZE, 1, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

// Per-layer look: the front plane is dimmer and warped differently (its own
// seed, frequency and amplitude), and stops lower so it reads as licks around
// the front of the logs rather than a second full sheet.
const LAYERS = {
  back: {
    intensity: 2.9, warpAmp: 0.260, warpFreq: 13.0, seed: 3.1, topFade: 0.92,
    baseWarp: 0, tongue: 0,
    blending: THREE.AdditiveBlending, zOff: -0.21, renderOrder: 10,
  },
  front: {
    intensity: 0.60, warpAmp: 0.500, warpFreq: 7.0, seed: 17.7, topFade: 0.62,
    baseWarp: 1, tongue: 1,
    blending: THREE.AdditiveBlending, zOff: null, renderOrder: 12, // frontZ - 0.04
  },
  soot: {
    opacity: 0.55, blending: THREE.NormalBlending, renderOrder: 13,
  },
};

export function createFlames(firebox) {
  const { x0, x1, y0, y1, frontZ, backZ } = firebox;
  const w = x1 - x0;
  const h = y1 - y0;

  // Domain height matched to the grid aspect (256 wide x 192 tall): the plane
  // covers the opening and samples the lower part of the domain.
  const domainH = w * (192 / 256);
  const yScale = h / domainH;

  const fbMidZ = (backZ + frontZ) / 2;
  const lut = buildBlackbodyLut();

  function mkMesh(z, fragSrc, uniforms, blending, renderOrder, name) {
    const mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: flameVert,
      fragmentShader: noise + '\n' + fragSrc,
      uniforms,
      transparent: true,
      blending,
      depthTest: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.renderOrder = renderOrder;
    return mesh;
  }

  const flameUniforms = (cfg, z) => ({
    uSim: { value: null },
    uVel: { value: null },
    uLut: { value: lut },
    uTime: { value: 0 },
    uYScale: { value: yScale },
    uTempMax: { value: 1.7 },
    uIntensity: { value: cfg.intensity },
    uWarpAmp: { value: cfg.warpAmp },
    uWarpFreq: { value: cfg.warpFreq },
    uSeed: { value: cfg.seed },
    uTopFade: { value: cfg.topFade },
    uBaseWarp: { value: cfg.baseWarp },
    uTongue: { value: cfg.tongue },
  });

  const backMesh = mkMesh(fbMidZ + LAYERS.back.zOff, flameFrag,
    flameUniforms(LAYERS.back), LAYERS.back.blending, LAYERS.back.renderOrder,
    'flame-back');
  // Soot in front of both flame layers: the additive front flames would
  // otherwise re-light the very tips the soot is meant to darken.
  // In front of both flame planes and of the logs' yawed ends (which reach
  // z ~0.35), but behind the breast's front face at z 0.4.
  const sootMesh = mkMesh(frontZ - 0.02, sootFrag, {
    uSim: { value: null },
    uTime: { value: 0 },
    uYScale: { value: yScale },
    uOpacity: { value: LAYERS.soot.opacity },
    uSootGain: { value: 1.2 }, // sim soot channel -> density
    uSeed: { value: 9.4 },
  }, LAYERS.soot.blending, LAYERS.soot.renderOrder, 'soot');
  const frontMesh = mkMesh(frontZ - 0.04, flameFrag,
    flameUniforms(LAYERS.front), LAYERS.front.blending, LAYERS.front.renderOrder,
    'flame-front');

  const meshes = [backMesh, sootMesh, frontMesh];

  return {
    meshes,
    // The sim ping-pongs its targets, so every frame the planes are re-pointed
    // at the current scalar and velocity fields.
    setSimTextures(scalar, velocity) {
      for (const m of meshes) {
        m.material.uniforms.uSim.value = scalar;
        if (m.material.uniforms.uVel) m.material.uniforms.uVel.value = velocity;
      }
    },
    // Simulation clock: the animated warp must be deterministic under the
    // harness, so it reads simTime, never wall time.
    setTime(t) {
      for (const m of meshes) m.material.uniforms.uTime.value = t;
    },
    info() {
      return {
        layers: [
          { name: 'back', blending: 'additive', intensity: LAYERS.back.intensity },
          { name: 'soot', blending: 'normal', opacity: LAYERS.soot.opacity },
          { name: 'front', blending: 'additive', intensity: LAYERS.front.intensity },
        ],
        additive: true,
        peakIntensity: LAYERS.back.intensity, // HDR emission at the core
        backIntensity: LAYERS.back.intensity,
        frontIntensity: LAYERS.front.intensity,
        lutSize: LUT_SIZE,
        sootBlending: 'normal',
        sootOpacity: LAYERS.soot.opacity,
      };
    },
  };
}