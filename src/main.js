import * as THREE from 'three';
import { CONFIG } from './config.js';
import { resolveSeed, makeRng } from './prng.js';

// ---------------------------------------------------------------- URL params

const query = new URLSearchParams(window.location.search);

// Under harness=1 simulated time moves only through window.__demo.step().
const harnessMode = query.get('harness') === '1';

const seed = resolveSeed(query);
const rng = makeRng(seed); // the single stochastic stream for the whole demo

const warpRaw = Number(query.get('warp'));
const warp = Number.isFinite(warpRaw) ? warpRaw : 0; // recorded; inert for now
const preset = query.get('preset') || 'default';     // recorded; inert for now
const quality = query.get('quality') || 'auto';      // recorded; inert for now

// ---------------------------------------------------------------- stage

// The fixed 16:9 design stage in world units; the camera never changes
// (DESIGN.md §3). Placeholder blockout only for this task: flat dark quads
// marking the fireplace/firebox, window and sign positions. Real geometry
// arrives in t002.
const STAGE_W = 16;
const STAGE_H = 9;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, CONFIG.stage.maxPixelRatio));
renderer.domElement.style.position = 'absolute';
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(CONFIG.stage.wallColor);

const camera = new THREE.OrthographicCamera(
  -STAGE_W / 2, STAGE_W / 2, STAGE_H / 2, -STAGE_H / 2, 0.1, 100);
camera.position.set(0, 0, 10);
camera.lookAt(0, 0, 0);

function addQuad(cx, cy, w, h, colorHex) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ color: colorHex }));
  mesh.position.set(cx, cy, 0);
  scene.add(mesh);
  return mesh;
}

// Chimney breast and the firebox opening inside it, slightly left of centre
// (the firebox is the darkest shape: soot-blackened interior).
addQuad(-1.8, -1.85, 6.8, 5.3, 0x1f160e); // chimney breast
addQuad(-1.8, -2.05, 4.8, 3.7, 0x0c0906); // firebox opening
// Window, upper right, about a quarter of the frame width.
addQuad(5.35, 2.5, 3.5, 3.2, 0x1a2431);
// Sign, hanging above the fireplace, centred over it.
addQuad(-1.75, 1.75, 3.7, 1.2, 0x1a1108);

// ---------------------------------------------------------------- layout

// The stage is the largest 16:9 rect that fits the viewport; the canvas is
// that rect, centred, and the page background (the wall colour) shows around
// it as letterbox bars. Wider viewports bar left/right, narrower ones
// top/bottom (discussion.md).
let letterbox = { top: 0, bottom: 0, left: 0, right: 0 };

function layout() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const aspect = CONFIG.stage.aspect;
  let sw;
  let sh;
  if (vw / vh >= aspect) { sh = vh; sw = vh * aspect; }
  else { sw = vw; sh = vw / aspect; }
  renderer.setSize(sw, sh);
  const c = renderer.domElement;
  c.style.left = `${(vw - sw) / 2}px`;
  c.style.top = `${(vh - sh) / 2}px`;
  letterbox = {
    top: (vh - sh) / 2,
    bottom: (vh - sh) / 2,
    left: (vw - sw) / 2,
    right: (vw - sw) / 2,
  };
}
window.addEventListener('resize', layout);
layout();

// ---------------------------------------------------------------- simulation

// Simulation clock: advances only in fixed 1/60 s substeps, and under
// harness=1 only through step(). Per-substep updates (fluid, fuel, snow,
// events, sway) arrive in later tasks; for now the clock is all there is.
let simTime = 0;
let frameCount = 0;
let firstFrameDrawn = false;

function advanceSimulation(seconds) {
  const dt = CONFIG.time.step;
  const steps = Math.max(0, Math.ceil(seconds / dt - 1e-9));
  for (let i = 0; i < steps; i++) {
    simTime += dt;
  }
}

// ---------------------------------------------------------------- frame loop

let lastNow = performance.now();
let accumulator = 0;

function frameLoop(now) {
  requestAnimationFrame(frameLoop);
  const dtReal = Math.min((now - lastNow) / 1000, CONFIG.time.maxDeltaSeconds);
  lastNow = now;
  if (!harnessMode) {
    accumulator += dtReal;
    let steps = 0;
    const cap = CONFIG.time.maxSubStepsPerFrame;
    while (accumulator >= CONFIG.time.step && steps < cap) {
      advanceSimulation(CONFIG.time.step);
      accumulator -= CONFIG.time.step;
      steps++;
    }
    if (steps === cap) accumulator = 0; // stalled tab: drop the backlog
  }
  renderer.render(scene, camera);
  frameCount++;
  firstFrameDrawn = true;
}
requestAnimationFrame(frameLoop);

// ---------------------------------------------------------------- test contract

window.__demo = {
  get ready() { return firstFrameDrawn; },
  get frame() { return frameCount; },
  // Advance the simulation by `seconds` in fixed 1/60 substeps, then draw.
  step(seconds) {
    advanceSimulation(seconds);
    renderer.render(scene, camera);
    frameCount++;
  },
  seed,
  rng, // the single stochastic stream (events, sim noise, sway) for later tasks
  state() {
    return {
      time: simTime,
      params: { seed, warp, preset, quality },
      letterbox: { ...letterbox },
    };
  },
};