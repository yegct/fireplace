import * as THREE from 'three';
import { CONFIG } from './config.js';
import { resolveSeed, makeRng } from './prng.js';
import { buildCabin } from './world/cabin.js';
import { createFireSim } from './fire/sim.js';
import { createFlames } from './fire/flames.js';
import { createLogs } from './fire/logs.js';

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

// The fixed 16:9 design stage: a perspective camera at eye level facing the
// wall (DESIGN.md §3/§4). The camera never moves; the canvas is letterboxed
// around it, so the fireplace, window and sign stay inside the safe
// rectangle at any viewport aspect.
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, CONFIG.stage.maxPixelRatio));
renderer.domElement.style.position = 'absolute';
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(CONFIG.stage.wallColor);

const camera = new THREE.PerspectiveCamera(
  30, CONFIG.stage.aspect, 0.1, 100);
camera.position.set(0, 1.7, 6.4);
camera.lookAt(0, 1.1, 0);

// The cabin shell blockout replaces the t001 placeholder quads: log wall,
// floor, chimney breast with firebox, hearth, mantel, grate and window.
// Its layout unprojects through the default camera, so any check-only camera
// preset must be applied after the cabin is built.
const cabin = buildCabin(scene, camera, renderer.capabilities.getMaxAnisotropy());

// The fire fluid sim (t004) and its flame rendering (t005): back/front flame
// planes plus a soot plane in the firebox, sampling the sim through an animated
// domain warp. Sim resolution comes from the top quality tier (the auto ladder
// reads the same table in t016).
const fireSim = createFireSim(renderer, {
  width: CONFIG.quality.simResolution[0][0],
  height: CONFIG.quality.simResolution[0][1],
});
const flames = createFlames(cabin.fireboxWorld);
for (const m of flames.meshes) scene.add(m);
flames.setSimTextures(fireSim.scalarTexture, fireSim.velocityTexture);

// The logs and the fuel model (t006): three fixed grate slots, drop/settle,
// spark bursts, and the per-log mass/ignition/phase/char state. The opening
// stays log-free; the §10 two-log state arrives with t007.
const logs = createLogs(scene, cabin.grateWorld, rng,
  renderer.capabilities.getMaxAnisotropy());

// Check-only camera presets (t003): ?cam=wall places the camera close to the
// log wall right of the breast, on the lit side of the room, for a close read
// of the log profiles and grooves.
const camPreset = query.get('cam');
if (camPreset === 'wall') {
  camera.position.set(1.8, 0.75, 2.4);
  camera.lookAt(1.8, 0.8, 0);
  camera.updateMatrixWorld(true);
}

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
    fireSim.step(dt);
    logs.step(dt);
    simTime += dt;
  }
}

// Space / L place a log in the next free grate slot (ignored when all three
// are full). The keyboard overlay that gates these keys arrives with t014.
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Space' || e.code === 'KeyL') {
    e.preventDefault();
    logs.addLog();
  }
});

// Startup prewarm: run a fixed amount of sim so the first frame already shows
// an established fire instead of a cold grate (the §10 opening state; the full
// log/H prewarm arrives with t007). Deterministic, so screenshots repeat.
fireSim.prewarm(CONFIG.time.prewarmSeconds);
flames.setSimTextures(fireSim.scalarTexture, fireSim.velocityTexture);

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
  flames.setSimTextures(fireSim.scalarTexture, fireSim.velocityTexture);
  flames.setTime(simTime);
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
    flames.setSimTextures(fireSim.scalarTexture, fireSim.velocityTexture);
    flames.setTime(simTime);
    renderer.render(scene, camera);
    frameCount++;
  },
  seed,
  rng, // the single stochastic stream (events, sim noise, sway) for later tasks
  camera: () => ({
    position: [camera.position.x, camera.position.y, camera.position.z],
  }),
  shellInfo: () => cabin.info(),
  materialInfo: () => cabin.materialInfo(),
  // Place a log in the next free grate slot (bottom first); false when all
  // three are full. Same effect as the Space/L key.
  addLog: () => logs.addLog(),
  // Fire fluid sim statistics (downsampled readback); see tasks/t004.
  simInfo: () => fireSim.info(),
  // Flame rendering design facts (layer list, blending, LUT, soot); see
  // tasks/t005. placeholderRemoved proves t004's debug plane is gone.
  flameInfo: () => ({
    ...flames.info(),
    placeholderRemoved: !scene.getObjectByName('fire-glow'),
  }),
  state() {
    return {
      time: simTime,
      logs: logs.state(),
      params: { seed, warp, preset, quality },
      letterbox: { ...letterbox },
    };
  },
};