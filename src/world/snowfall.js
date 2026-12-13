import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { makeRng } from '../prng.js';

// ---------------------------------------------------------------------------
// The falling snow of DESIGN.md §7 (task t010): three parallax depth layers
// of instanced flakes living in the window's outdoors offscreen scene.
//
// Every flake position is integrated in the vertex shader from the simulation
// clock plus a shared wind uniform — no per-flake CPU work. Each flake gets
// its own phase, speed factor, size factor and brightness factor from one
// seeded random attribute, so size, speed and brightness vary within a layer
// and the pattern repeats only with the seed. The far layer is smaller,
// slower and blurrier (a cheap depth of field: a wide soft sprite falloff);
// the near layer is bigger, faster and sharp.
//
// The flakes drift with the shared wind field (window.js computes it: a slow
// wander plus the fire event scheduler's gusts) times a per-layer response,
// plus their own two-sine wobble. Falling wraps vertically with fract(), so
// the density stays constant forever.
// ---------------------------------------------------------------------------

// Per-layer look and response. Order is far → middle → near.
//   size:   base point size in pixels of the outdoors target (256 px tall)
//   sharp:  sprite focus — low = wide blurry blob (depth of field), high = crisp
//   bright: base brightness shade
//   drift:  how strongly this layer answers the wind (near flakes react more)
const LAYER_STYLE = [
  { size: 2.3, sharp: 1.7, bright: 0.55, drift: 0.55 },
  { size: 3.3, sharp: 3.4, bright: 0.78, drift: 0.85 },
  { size: 4.7, sharp: 6.5, bright: 1.00, drift: 1.25 },
];

const FLAKE_VERT = /* glsl */ `
attribute vec4 aRand; // x phase, y speed factor, z size factor, w brightness factor
uniform float uClock;
uniform vec2 uWind;
uniform float uFall;
uniform float uSize;
uniform float uDrift;
uniform float uBright;
varying float vShade;

void main() {
  float ph = aRand.x * 6.28318;
  float sf = 0.72 + 0.56 * aRand.y;              // per-flake fall speed factor
  // Shared wind field plus per-flake wobble; everything wraps with fract().
  float fall = uFall * sf - uWind.y * uDrift;    // an updraft slows the fall
  float y = fract(position.y - uClock * fall);
  float wobble = sin(uClock * (0.6 + 0.9 * aRand.z) + ph) * 0.0045
               + sin(uClock * (1.7 + 1.1 * aRand.w) + ph * 1.7) * 0.0020;
  float x = fract(position.x + uClock * uWind.x * uDrift * (0.6 + 0.8 * aRand.y)
                  + wobble);
  gl_PointSize = uSize * (0.55 + 0.90 * aRand.z);
  vShade = uBright * (0.70 + 0.60 * aRand.w);
  gl_Position = projectionMatrix * modelViewMatrix
              * vec4(x * 2.0 - 1.0, y * 2.0 - 1.0, 0.0, 1.0);
}
`;

const FLAKE_FRAG = /* glsl */ `
uniform float uSharp;
uniform vec3 uTint;
varying float vShade;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r2 = dot(c, c) * 4.0;                    // 0 centre, 1 edge mid-point
  float a = exp(-r2 * uSharp) * smoothstep(1.05, 0.60, r2);
  if (a < 0.02) discard;
  gl_FragColor = vec4(uTint * vShade, a);
}
`;

export function createSnowfall({ seed }) {
  // A dedicated stream derived from the run seed: the flake pattern follows
  // ?seed=, but the shared main PRNG (events, logs) is never perturbed.
  const rng = makeRng((seed ^ 0x9E3779B9) >>> 0);
  const count = CONFIG.snow.layers;
  const speeds = CONFIG.snow.fallSpeeds;
  const flakes = CONFIG.snow.flakesPerLayer;

  const group = new THREE.Group();
  group.name = 'snowfall';

  const layers = [];
  for (let i = 0; i < count; i++) {
    const n = flakes[i];
    const style = LAYER_STYLE[i];
    const pos = new Float32Array(n * 3);
    const rand = new Float32Array(n * 4);
    for (let f = 0; f < n; f++) {
      pos[f * 3] = rng.next();
      pos[f * 3 + 1] = rng.next();
      pos[f * 3 + 2] = 0;
      rand[f * 4] = rng.next();
      rand[f * 4 + 1] = rng.next();
      rand[f * 4 + 2] = rng.next();
      rand[f * 4 + 3] = rng.next();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));
    const m = new THREE.ShaderMaterial({
      vertexShader: FLAKE_VERT,
      fragmentShader: FLAKE_FRAG,
      uniforms: {
        uClock: { value: 0 },
        uWind: { value: new THREE.Vector2() },
        uFall: { value: speeds[i] },
        uSize: { value: style.size },
        uDrift: { value: style.drift },
        uSharp: { value: style.sharp },
        uBright: { value: style.bright },
        uTint: { value: new THREE.Color(0.88, 0.92, 1.0) },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const pts = new THREE.Points(g, m);
    pts.name = `snow-layer-${i}`;
    pts.frustumCulled = false; // positions are integrated in the shader
    pts.renderOrder = 1 + i;   // far first, near on top
    group.add(pts);
    layers.push({ mesh: pts, material: m });
  }

  let clock = 0;
  let windX = 0;
  let windY = 0;

  function advance(t, wx, wy) {
    clock = t;
    windX = wx;
    windY = wy;
    for (const l of layers) {
      l.material.uniforms.uClock.value = t;
      l.material.uniforms.uWind.value.set(wx, wy);
    }
  }

  function info() {
    return {
      layers: layers.length,
      flakes: [...flakes],
      speeds: [...speeds],
      clock,
      wind: [windX, windY],
    };
  }

  return { group, advance, info };
}