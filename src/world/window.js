import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { makeRng } from '../prng.js';
import { createSnowfall } from './snowfall.js';
import { createSnowCoverage, createSnowGlassMaterial, createSillHeap } from './snow.js';

// ---------------------------------------------------------------------------
// The window (task t009, DESIGN.md §7): a timber frame with mullions dividing
// the opening into 2 columns x 3 rows of panes, a sill board, and the glass.
//
// What the glass shows is an "outdoors" scene of its own: one shader quad in a
// separate tiny scene (dark blue-violet night sky, sparse stars, a moon with a
// soft halo, a faint horizon glow, two rows of soft distant pines over a faint
// snowfield), re-rendered to a small offscreen target whenever simulated time
// advances. The outdoors scene carries no lights and shares none with the main
// scene (lights are collected per scene), so the view through the glass stays
// cool and blue no matter how the fire rages; the glass itself is an unlit
// MeshBasicMaterial sampling the target.
//
// The frame boards, mullions and sill are boxes with the cabin's timber
// texture, world-scale tiling baked into their UVs like the rest of the shell.
//
// The falling snow of §7 (task t010) lives in the outdoors scene as well:
// three parallax flake layers (src/world/snowfall.js) integrated from the sim
// clock plus the shared wind field below — a slow seeded wander plus the fire
// event scheduler's gusts, smoothed — so the drift is coupled to the fire's
// gust events while every flake stays GPU-side.
// ---------------------------------------------------------------------------

const COLS = 2, ROWS = 3;      // pane grid (design §4/§7: "e.g. 2x3 panes")
const OVER = 0.11;             // frame board reach past the hole
const OVER_IN = 0.08;          // frame board overlap onto the hole edge
const FRAME_Z0 = 0.0, FRAME_Z1 = 0.14;   // outer frame board depth
const MULL_W = 0.055, MULL_Z0 = 0.035, MULL_Z1 = 0.105; // mullion bar section
const GLASS_Z = -0.03;         // glass plane, just behind the wall plane
const OUT_H = 256;             // outdoors target height (small, cheap)

const SKY_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SKY_FRAG = /* glsl */ `
varying vec2 vUv;
uniform float uTime;
uniform float uAspect;
uniform vec2 uMoonPos;
uniform vec3 uZenith;
uniform vec3 uMidSky;
uniform vec3 uHorizon;
uniform vec3 uGlow;
uniform vec3 uPineFar;
uniform vec3 uPineNear;
uniform vec3 uGround;
uniform vec3 uMoonCol;

float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * vnoise(p);
    p = p * 2.03 + vec2(17.3, 9.1);
    a *= 0.5;
  }
  return s;
}

// One pine tree line: individual conical trees per cell, each with its own
// height, touching the base line between them so the silhouettes read as
// separate distant pines rather than a sawtooth ribbon.
float treeLine(float x, float freq, float seed, float base,
               float ampMin, float ampMax) {
  float t = x * freq + seed;
  float cell = floor(t);
  float f = fract(t);
  float h = mix(ampMin, ampMax, hash11(cell * 7.13 + seed * 1.7));
  float tri = 1.0 - abs(f * 2.0 - 1.0);      // 1 at the cell centre, 0 at edges
  float cone = pow(tri, 1.35);               // conical (pine) profile
  float tier = 0.86 + 0.14 * (1.0 - abs(fract(f * 3.0) * 2.0 - 1.0)); // branches
  return base + h * cone * tier;
}

void main() {
  vec2 uv = vUv;
  float y = uv.y;

  // Night sky: deep blue-violet at the zenith, paler cool blue at the horizon,
  // with a faint glow hugging the horizon line (DESIGN.md §7).
  vec3 col = mix(uHorizon, uMidSky, smoothstep(0.28, 0.52, y));
  col = mix(col, uZenith, smoothstep(0.52, 0.92, y));
  col += uGlow * (exp(-abs(y - 0.345) * 12.0) * 0.22 + exp(-abs(y - 0.345) * 4.0) * 0.08);

  // Slow moonlit cloud wisps in the middle sky (they drift with sim time).
  float cl = fbm(uv * vec2(3.1, 2.3) + vec2(uTime * 0.0045, uTime * 0.001));
  cl = smoothstep(0.52, 0.78, cl);
  col += uMidSky * cl * 0.5 * smoothstep(0.33, 0.48, y) * (1.0 - smoothstep(0.62, 0.9, y));

  // Sparse stars in the upper sky, twinkling slowly.
  vec2 sg = uv * vec2(190.0, 150.0);
  vec2 sid = floor(sg);
  vec2 sf = fract(sg) - 0.5;
  float sr = hash12(sid + 11.0);
  float star = 0.0;
  if (sr > 0.984) {
    vec2 off = (vec2(hash12(sid + 1.3), hash12(sid + 2.7)) - 0.5) * 0.5;
    float d = length(sf - off);
    float tw = 0.72 + 0.28 * sin(uTime * (1.2 + sr * 2.5) + sr * 40.0);
    star = smoothstep(0.16, 0.02, d) * (0.4 + 0.6 * hash12(sid + 5.1)) * tw;
  }
  col += vec3(0.72, 0.78, 1.0) * star * 1.6 * smoothstep(0.40, 0.56, y);

  // The moon: a small cool disc with a soft halo, upper right of the view.
  vec2 mp = (uv - uMoonPos) * vec2(uAspect, 1.0);
  float md = length(mp);
  float disc = smoothstep(0.030, 0.026, md);
  float halo = exp(-md * 10.0) * 0.30 + exp(-md * 34.0) * 0.45;
  col += uMoonCol * (disc * 2.4 + halo);

  // Faint snowfield below the horizon: dark night ground. The horizon sits
  // high (0.345) so the sharp sky/ground boundary and the pine bases land
  // behind the lower mullion bar, not in open pane.
  float gline = 0.345;
  float ground = smoothstep(gline + 0.004, gline - 0.004, y);
  vec3 gcol = uGround * (0.7 + 0.6 * fbm(uv * vec2(7.0, 4.0)));
  gcol += uGlow * 0.02;
  col = mix(col, gcol, ground);

  // Two rows of soft distant pines standing on the horizon: the far row
  // hazier and lighter, the near row darker; edges blurred a few pixels for
  // distance softness. The band mask keeps the snowfield visible between the
  // trees (the silhouettes stand on the ground line, they do not replace it).
  float lineFar = treeLine(uv.x, 14.0, 3.7, 0.347, 0.045, 0.105);
  float lineNear = treeLine(uv.x, 9.0, 11.2, 0.343, 0.065, 0.165);
  float standFar = smoothstep(gline - 0.006, gline + 0.004, y);
  float standNear = smoothstep(gline - 0.008, gline + 0.004, y);
  float mFar = smoothstep(lineFar + 0.0045, lineFar - 0.0045, y) * standFar;
  float mNear = smoothstep(lineNear + 0.0035, lineNear - 0.0035, y) * standNear;
  col = mix(col, mix(uPineFar, uHorizon, 0.25), mFar);
  col = mix(col, uPineNear, mNear);

  gl_FragColor = vec4(col, 1.0);
}
`;

// Bake world-scale tiling into a box's UVs (face order +x, -x, +y, -y, +z, -z),
// one tile per tileM metres, so the timber grain keeps one tile size across
// every frame board regardless of its length.
function scaleBoxUVs(g, w, h, d, tileM) {
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  const uv = g.attributes.uv;
  const per = uv.count / dims.length;
  for (let f = 0; f < dims.length; f++) {
    for (let i = 0; i < per; i++) {
      const vi = f * per + i;
      uv.setXY(vi, uv.getX(vi) * dims[f][0] / tileM,
                   uv.getY(vi) * dims[f][1] / tileM);
    }
  }
  uv.needsUpdate = true;
}

export function buildWindow({ root, win, renderer, frameMaterial,
                              tileM = 0.9, seed = 0 }) {
  const winW = win.x1 - win.x0;
  const winH = win.y1 - win.y0;
  const cx = (win.x0 + win.x1) / 2;
  const cy = (win.y0 + win.y1) / 2;

  // ------------------------------------------------------------- frame
  const frameMeshes = [];
  const bounds = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };

  function board(x0, x1, y0, y1, z0, z1, name, material = frameMaterial) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    scaleBoxUVs(g, x1 - x0, y1 - y0, z1 - z0, tileM);
    const m = new THREE.Mesh(g, material);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.name = name;
    m.receiveShadow = true; // the shell receives the fire's shadows (t008)
    root.add(m);
    frameMeshes.push(m);
    bounds.x0 = Math.min(bounds.x0, x0); bounds.x1 = Math.max(bounds.x1, x1);
    bounds.y0 = Math.min(bounds.y0, y0); bounds.y1 = Math.max(bounds.y1, y1);
    return m;
  }

  const x0 = win.x0 - OVER, x1 = win.x1 + OVER;
  const y0 = win.y0 - 0.13, y1 = win.y1 + 0.15;
  // Side boards run the full height; head and sill boards fit between them,
  // inset 12 mm in z so no two faces are ever coplanar (no z-fighting).
  board(x0, win.x0 + OVER_IN, y0, y1, FRAME_Z0, FRAME_Z1, 'window-frame');
  board(win.x1 - OVER_IN, x1, y0, y1, FRAME_Z0, FRAME_Z1, 'window-frame');
  board(win.x0 + OVER_IN, win.x1 - OVER_IN, win.y1 - 0.03, y1,
        FRAME_Z0 + 0.012, FRAME_Z1 - 0.012, 'window-frame');
  board(win.x0 + OVER_IN, win.x1 - OVER_IN, y0, win.y0 + 0.03,
        FRAME_Z0 + 0.012, FRAME_Z1 - 0.012, 'window-frame');

  // Mullions: one vertical (2 columns) and two horizontal transoms (3 rows),
  // thin bars set into the reveal, in front of the glass.
  const mx0 = win.x0 - 0.02, mx1 = win.x1 + 0.02;
  const my0 = win.y0 - 0.02, my1 = win.y1 + 0.02;
  board(cx - MULL_W / 2, cx + MULL_W / 2, my0, my1, MULL_Z0, MULL_Z1, 'window-mullion');
  for (let r = 1; r < ROWS; r++) {
    const ty = win.y0 + winH * r / ROWS;
    board(mx0, mx1, ty - MULL_W / 2, ty + MULL_W / 2, MULL_Z0, MULL_Z1, 'window-mullion');
  }

  // Sill: a board below the opening reaching into the room, with a front lip
  // (t020: the shelf the fixed default camera must read). The boards carry a
  // lighter, warmer timber than the frame — the map's grain stays, the tint
  // lifts the albedo — plus a worn bright nose strip along the front top edge,
  // so the shelf's silhouette stands off the dark log wall behind it.
  const sillMat = frameMaterial.clone();
  sillMat.color.setRGB(2.0, 1.62, 1.22);
  const noseMat = frameMaterial.clone();
  noseMat.color.setRGB(2.9, 2.4, 1.85);
  // The lip under the shelf stays darker than the sill face: the shade line
  // under a protruding shelf is what makes it read as a shelf.
  const lipMat = frameMaterial.clone();
  lipMat.color.setRGB(0.85, 0.68, 0.52);
  board(win.x0 - 0.17, win.x1 + 0.17, win.y0 - 0.20, win.y0 - 0.05, -0.02, 0.30,
        'window-sill', sillMat);
  board(win.x0 - 0.17, win.x1 + 0.17, win.y0 - 0.245, win.y0 - 0.20, 0.16, 0.30,
        'window-sill', lipMat);
  // The nose: a thin worn edge proud of the sill front, the shelf's bright line.
  board(win.x0 - 0.17, win.x1 + 0.17, win.y0 - 0.075, win.y0 - 0.05, 0.27, 0.305,
        'window-sill', noseMat);

  // ------------------------------------------------------------- outdoors
  // Small offscreen target, aspect-matched to the glass so the nightscape is
  // not stretched. Half-float: the moon core stays above 1.0 for later bloom.
  const glassW = winW + 0.05, glassH = winH + 0.05;
  const outW = Math.max(64, Math.round(OUT_H * (glassW / glassH)));
  const target = new THREE.WebGLRenderTarget(outW, OUT_H, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });

  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uAspect: { value: outW / OUT_H },
      uMoonPos: { value: new THREE.Vector2(0.72, 0.74) },
      // Colours as sRGB hex: THREE.Color converts them to the linear working
      // space, the shader writes linear values into the target, and the final
      // canvas output converts back to sRGB (machine profile).
      uZenith: { value: new THREE.Color(0x151238) },
      uMidSky: { value: new THREE.Color(0x27315e) },
      uHorizon: { value: new THREE.Color(0x3a4a7d) },
      uGlow: { value: new THREE.Color(0x5a6da8) },
      uPineFar: { value: new THREE.Color(0x1c2348) },
      uPineNear: { value: new THREE.Color(0x0d1026) },
      uGround: { value: new THREE.Color(0x171c3c) },
      uMoonCol: { value: new THREE.Color(0.80, 0.86, 1.05) },
    },
  });

  const outScene = new THREE.Scene();
  const outCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);
  outCam.position.set(0, 0, 5);
  const outQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), skyMat);
  outScene.add(outQuad);

  // ------------------------------------------------------------- snowfall
  // Three parallax flake layers in this scene (t010, DESIGN.md §7): their
  // positions are integrated in the vertex shader from the clock set here and
  // the shared wind field below; no per-flake CPU work.
  const snowfall = createSnowfall({ seed });
  outScene.add(snowfall.group);

  // The shared wind field the flakes drift with, in outdoors-uv per second:
  // a slow seeded wander (sines at CONFIG.snow.wind.wanderHz and fractions
  // of it) plus the fire event scheduler's gust vector (events.gustVec, in
  // sim cells/s), smoothed with an exponential follower so the drift swells
  // and dies instead of snapping. The phases come from a stream derived from
  // the run seed; the shared main PRNG is never touched.
  const windRng = makeRng((seed ^ 0x2545F491) >>> 0);
  const windPhases = [0, 1, 2, 3]
    .map(() => windRng.next() * Math.PI * 2);
  const wind = { x: 0, y: 0, gust: 0, lastT: null };
  const gustScale = 0.0075 * CONFIG.snow.wind.gustShare;

  function updateWind(t, gustX) {
    const f = Math.PI * 2 * CONFIG.snow.wind.wanderHz;
    const wander =
      0.0110 * Math.sin(t * f * 0.45 + windPhases[0]) +
      0.0070 * Math.sin(t * f + windPhases[1]) +
      0.0035 * Math.sin(t * f * 2.1 + windPhases[2]);
    const dt = wind.lastT === null ? 0 : Math.max(0, t - wind.lastT);
    wind.lastT = t;
    const k = 1 - Math.exp(-dt / 0.3); // ~0.3 s gust response
    wind.gust += ((gustX || 0) - wind.gust) * k;
    wind.x = wander + wind.gust * gustScale;
    wind.y = 0.0025 * Math.sin(t * f * 0.7 + windPhases[3]);
  }

  let renders = 0;
  let lastTime = -1;
  let rendered = false;

  function renderOutdoors(t) {
    skyMat.uniforms.uTime.value = t;
    snowfall.advance(t, wind.x, wind.y);
    renderer.setRenderTarget(target);
    renderer.render(outScene, outCam);
    renderer.setRenderTarget(null);
    renders++;
    rendered = true;
  }

  // Re-render only when simulated time actually moved: under harness=1 the
  // rAF loop keeps drawing but simTime is frozen, so the target (and the
  // probeable render count) advances exactly with step(). The wind field is
  // refreshed on every call; the gust vector comes from the fire's event
  // scheduler (shared with the fire's own gust push, DESIGN.md §5.4/§7).
  // The snow glass uniforms and the sill heap follow on every call too (the
  // coverage map swaps targets inside the sim substeps, so the glass must be
  // re-pointed at the current one before each render).
  function update(simTime, gustX = 0, fireGlow = 0) {
    updateWind(simTime, gustX);
    glassMat.uniforms.uTime.value = simTime;
    glassMat.uniforms.uFire.value = fireGlow;
    glassMat.uniforms.uCover.value = snow.texture;
    heap.setLevel(snow.sill);
    // The warm sill bounce rides the fire's glow envelope (flicker-free):
    // a dead fire leaves only a faint bounce, the skylight stays.
    bounce.intensity = SL.bounceCandela
      * (0.30 + 0.70 * Math.min(Math.max(fireGlow, 0), 1.5));
    if (rendered && simTime === lastTime) return;
    lastTime = simTime;
    renderOutdoors(simTime);
  }

  renderOutdoors(0); // the first frame already shows the outdoors

  // ------------------------------------------------------------- glass
  // The glass carries the snow coverage of DESIGN.md §7 (task t011): the
  // outdoors shows through the snow, refracted by melt runnels while a roaring
  // fire melts the map back. The coverage map is a 512x512 ping-pong texture
  // (src/world/snow.js); its pane grid matches the mullions: the transoms sit
  // at win.y0 + winH*r/3, which in glass uv (the glass spans winH + 0.05) are:
  const paneRows = [
    (winH / 3 + 0.025) / glassH,
    (2 * winH / 3 + 0.025) / glassH,
  ];
  const snow = createSnowCoverage({ renderer, seed, paneRows });
  const glassMat = createSnowGlassMaterial({ outdoors: target.texture, snow });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(glassW, glassH), glassMat);
  glass.position.set(cx, cy, GLASS_Z);
  glass.name = 'window-glass';
  root.add(glass);

  // The sill heap (t011): a snow slab on the sill top whose height and
  // room-facing edge recede with the heap scalar (it shrinks from the room
  // side while melting). The sill top is at win.y0 - 0.05, z -0.02..0.30.
  // The heap starts in FRONT of the frame's bottom board (z 0.012..0.128,
  // which hangs down over the reveal): from the fixed camera the frame's
  // bottom edge hides everything on the sill behind z ~0.13, so snow piled
  // there would be invisible; the exposed shelf is what the default view can
  // see (t020). The slab overhangs the sill nose at full level, snow spilled
  // over the edge.
  const heap = createSillHeap({
    x0: win.x0 - 0.15, x1: win.x1 + 0.15,
    y: win.y0 - 0.05, z0: 0.10, z1: 0.32,
  });
  root.add(heap.mesh);

  // ------------------------------------------------------------- sill light
  // (t020) The shelf's own light, so the default view can read it: a cool
  // skylight spilling off the night glass onto the sill top and the heap, and
  // a warm bounce of the fire's light from the room side onto the sill front.
  // Both are short-range point lights hugging the shelf: the wall below the
  // window stays at room darkness while the sill reads as a lit shelf. The
  // bounce follows the fire (update() scales it by the fire-glow envelope),
  // the skylight is the night sky's and never changes.
  const SL = CONFIG.light.sill;
  const sky = new THREE.PointLight(SL.skyColor, SL.skyCandela, SL.skyRange, 2);
  sky.position.set(cx, win.y0 + 0.22, 0.34);
  sky.name = 'sill-skylight';
  const bounce = new THREE.PointLight(SL.bounceColor, 0, SL.bounceRange, 2);
  bounce.position.set(cx - 0.25, win.y0 - 0.08, 0.55);
  bounce.name = 'sill-fire-bounce';
  root.add(sky, bounce);

  // ------------------------------------------------------------- info
  function info() {
    return {
      glass: !!glass,
      sill: frameMeshes.some((m) => m.name === 'window-sill'),
      panes: [COLS, ROWS],
      glassShowsOutdoors: glassMat.uniforms.uOut.value === target.texture,
      outdoors: {
        rendered,
        targetSize: [target.width, target.height],
        renders,
        // The outdoors scene is its own scene and carries no lights; the
        // fire lights live only in the main scene (lights are collected per
        // scene), so nothing the fire does can light the outdoors.
        fireLit: false,
      },
      // The falling snow (t010): layer count, per-layer flake counts and
      // base fall speeds (far → near), the clock the flakes are integrated
      // from, the shared wind field and its current gust share (uv/s).
      snow: {
        ...snowfall.info(),
        gust: wind.gust * gustScale,
      },
    };
  }

  return { update, info, frameMeshes, glass, glassMat, bounds, snow,
           outdoors: { scene: outScene, target, material: skyMat } };
}