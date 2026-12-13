import * as THREE from 'three';
import { CONFIG } from './config.js';
import { resolveSeed, makeRng } from './prng.js';
import { buildCabin } from './world/cabin.js';
import { createFireSim } from './fire/sim.js';
import { createFlames } from './fire/flames.js';
import { createLogs } from './fire/logs.js';
import { createHeat } from './fire/heat.js';
import { createCoalBed } from './fire/coalbed.js';
import { createEvents } from './fire/events.js';
import { createFireLight } from './fire/light.js';
import { createSign } from './world/sign.js';
import { createPostPipeline } from './post/pipeline.js';

// ---------------------------------------------------------------- URL params

const query = new URLSearchParams(window.location.search);

// Under harness=1 simulated time moves only through window.__demo.step().
const harnessMode = query.get('harness') === '1';

const seed = resolveSeed(query);
const rng = makeRng(seed); // the single stochastic stream for the whole demo

const warpRaw = Number(query.get('warp'));
const warp = Number.isFinite(warpRaw) ? warpRaw : 0; // fast-forward at load
const preset = query.get('preset') || 'default';     // honest initial state
const quality = query.get('quality') || 'auto';      // recorded; inert for now

// ---------------------------------------------------------------- stage

// The fixed 16:9 design stage: a perspective camera at eye level facing the
// wall (DESIGN.md §3/§4). The camera never moves; the present pass of the
// post chain (t013) letterboxes the stage around it, so the fireplace,
// window and sign stay inside the safe rectangle at any viewport aspect.
// The canvas spans the whole viewport; the scene itself renders into the
// chain's HDR target, so the canvas carries no MSAA of its own.
const renderer = new THREE.WebGLRenderer({ antialias: false });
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
const cabin = buildCabin(scene, camera, renderer, seed);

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
// spark bursts, and the per-log mass/ignition/phase/char state. The §10
// opening (two burning logs) arrives from the preset + prewarm below.
const logs = createLogs(scene, cabin.grateWorld, rng,
  renderer.capabilities.getMaxAnisotropy());

// The whole-fire heat level H, the persistent coal bed and the seeded event
// scheduler (t007, DESIGN.md §5.4): H eases toward a concave target of the
// logs' combined output; spent logs collapse into the bed; flares, gusts,
// pops and log shifts fire on a seeded schedule whose rates scale with H.
const heat = createHeat();
const bed = createCoalBed(scene, cabin.fireboxWorld, cabin.grateWorld);
const events = createEvents(rng, {
  onPop: (p, n) => logs.sparkBurst(p.x, p.y, p.z, n),
  onShift: (slot) => logs.nudge(slot),
});

// The fire light (t008, DESIGN.md §5.6): two warm point lights in the
// firebox — a shadow-casting deep light behind the logs and a mouth light
// at the opening — driven by a low-frequency readback of the downsampled
// flame target times multi-octave flicker, scaled by H; plus the weak cool
// ambient/moonlight fill. The cabin's placeholder rig is gone.
const fireLight = createFireLight(scene, renderer, {
  firebox: cabin.fireboxWorld,
  grate: cabin.grateWorld,
  fireSim,
});

// The hanging sign (t012, DESIGN.md §8): plank on two rope hangers over the
// firebox; firelit, shadow-casting, swaying as a damped pendulum scaled by H.
const sign = createSign(scene, {
  firebox: cabin.fireboxWorld,
  rng,
  maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
});

// Check-only camera presets (t003): ?cam=wall places the camera close to the
// log wall right of the breast, on the lit side of the room, for a close read
// of the log profiles and grooves. ?cam=hearth (t008) puts the camera low in
// front of the hearth looking into the firebox, where the log shadows the
// fire light throws are reviewable up close. ?cam=window (t009) faces the
// window straight on, framed so glass + frame fill most of the view.
// ?cam=sign (t012) frames the sign with the breast above it.
const camPreset = query.get('cam');
if (camPreset === 'wall') {
  camera.position.set(1.8, 0.75, 2.4);
  camera.lookAt(1.8, 0.8, 0);
  camera.updateMatrixWorld(true);
} else if (camPreset === 'hearth') {
  const fb = cabin.fireboxWorld;
  camera.position.set((fb.x0 + fb.x1) / 2, 1.0, 3.2);
  camera.lookAt((fb.x0 + fb.x1) / 2, 0.45, 0.3);
  camera.updateMatrixWorld(true);
} else if (camPreset === 'window') {
  const wb = cabin.window.bounds;
  const cx = (wb.x0 + wb.x1) / 2;
  const cy = (wb.y0 + wb.y1) / 2;
  // Distance at which the frame + sill span ~80% of the view height.
  const d = ((wb.y1 - wb.y0) / 0.8)
    / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  camera.position.set(cx, cy, Math.max(d, 1.0));
  camera.lookAt(cx, cy, 0);
  camera.updateMatrixWorld(true);
} else if (camPreset === 'sign') {
  // Close on the plank, aimed slightly above its centre so the breast above
  // it (where the sign's shadow falls) stays in frame.
  const sc = sign.centerWorld;
  camera.position.set(sc.x, sc.y - 0.03, sc.z + 2.3);
  camera.lookAt(sc.x, sc.y + 0.08, sc.z - 0.1);
  camera.updateMatrixWorld(true);
}

// ---------------------------------------------------------------- post chain

// The hand-rolled post chain (t013, DESIGN.md §5.7): the scene renders into
// an HDR half-float target at the stage resolution; a heat-haze pass refracts
// it above and around the flames; a bloom chain adds the wide soft halo; the
// present pass tone maps (the one ACES-like tone map), vignettes, grains and
// letterboxes to the full-viewport canvas. Created after the camera presets:
// the haze rect is projected through the final camera.
const post = createPostPipeline(renderer, {
  scene, camera, firebox: cabin.fireboxWorld,
});

// ---------------------------------------------------------------- layout

// The stage is the largest 16:9 rect that fits the viewport; the canvas is
// the whole viewport and the present pass draws the stage into the 16:9 rect,
// barring the rest with the dark cabin-wall colour (discussion.md: classic
// letterbox of a fixed 16:9 stage; no wall extension).
let letterbox = { top: 0, bottom: 0, left: 0, right: 0 };

function layout() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const aspect = CONFIG.stage.aspect;
  let sw;
  let sh;
  if (vw / vh >= aspect) { sh = vh; sw = vh * aspect; }
  else { sw = vw; sh = vw / aspect; }
  renderer.setSize(vw, vh);
  const c = renderer.domElement;
  c.style.left = '0px';
  c.style.top = '0px';
  letterbox = {
    top: (vh - sh) / 2,
    bottom: (vh - sh) / 2,
    left: (vw - sw) / 2,
    right: (vw - sw) / 2,
  };
  post.resize(vw, vh);
}
window.addEventListener('resize', layout);
layout();

// ---------------------------------------------------------------- simulation

// Simulation clock: advances only in fixed 1/60 s substeps, and under
// harness=1 only through step(). Every substep runs the whole coupled model
// in order: event scheduler -> sim (emitters, combustion, fluid) -> fuel
// model -> H -> coal bed.
let simTime = 0;
let frameCount = 0;
let firstFrameDrawn = false;

// The sim domain maps onto the firebox opening plus headroom above it (the
// flame planes in t005 sample the same mapping): world (x, y) -> sim uv.
const fb = cabin.fireboxWorld;
const fbW = fb.x1 - fb.x0;
const fbDomH = fbW * (192 / 256);
const toU = (x) => (x - fb.x0) / fbW;
const toV = (y) => (y - fb.y0) / fbDomH;

// Per-substep emitter inputs: one entry per burning log (world position and
// output mapped into sim uv), plus the coal bed's whisper — the last deep-
// red flicker at the coals, never quite zero while the bed is warm.
function updateEmitters() {
  const list = [];
  for (const e of logs.emitterData()) {
    list.push({
      u: toU(e.x), v: toV(e.y), hu: e.hl / fbW, rv: e.r / fbDomH,
      s: e.o * CONFIG.sim.emitter.strength, seed: e.seed,
      contact: CONFIG.sim.emitter.contact,
    });
  }
  if (bed.glow > 0.02 && list.length < 3) {
    list.push({
      u: toU((fb.x0 + fb.x1) / 2), v: toV(fb.y0 + 0.10),
      hu: 0.30, rv: 0.05, s: 0.04 + 0.30 * bed.glow, seed: 7.7, contact: 0,
    });
  }
  fireSim.setEmitters(list);
}

function substepAll(dt) {
  events.step(dt, {
    H: heat.H,
    hotPoint: () => logs.hotPoint(bed.point()),
    shiftSlot: () => logs.shiftSlot(),
  });
  fireSim.setFlare(events.flareFactor);
  fireSim.setGust(events.gustVec.x, events.gustVec.y);
  updateEmitters();
  fireSim.advance(dt, dt);
  logs.step(dt, { H: heat.H, bedGlow: bed.glow, onSpent: () => bed.feed(0.3) });
  heat.step(dt, logs.state(), bed.glow);
  bed.step(dt, heat.H, simTime);
  // The sign's damped-pendulum sway (t012): noisy forcing scaled by H, so it
  // sways slightly more as the fire roars.
  sign.step(dt, heat.H);
  // Snow accumulation/melting (t011, DESIGN.md §7): the coverage map grows
  // every substep and melts only above the melt threshold, weighted to H.
  cabin.window.snow.update(dt, heat.H);
  simTime += dt;
}

function advanceSimulation(seconds) {
  const dt = CONFIG.time.step;
  const steps = Math.max(0, Math.ceil(seconds / dt - 1e-9));
  for (let i = 0; i < steps; i++) substepAll(dt);
}

// ?warp=: fast-forward the whole model at coarse substeps, so minutes of
// burn-down cost seconds of load (approach.md).
function runWarp(seconds) {
  const dt = CONFIG.time.warpStep;
  const steps = Math.max(0, Math.ceil(seconds / dt - 1e-9));
  for (let i = 0; i < steps; i++) substepAll(dt);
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

// ?preset= chooses the honest initial state (logs, H, coal bed); the prewarm
// then runs the same coupled model so the first frame already shows an
// established fire at that state instead of a ramp-up (§10 opening: two
// fully-ignited logs at mass ~0.8 with H settled near 0.65). Deterministic,
// so screenshots repeat.
const presetName = CONFIG.fire.presets[preset] ? preset : 'default';
const presetCfg = CONFIG.fire.presets[presetName];
for (let i = 0; i < presetCfg.logs; i++) {
  logs.addLog({
    mass: presetCfg.mass, ignition: presetCfg.ignition, settled: true,
  });
}
heat.set(presetCfg.heat);
bed.set(presetCfg.bed);
// The snow coverage starts at the preset's level (the snowy preset loads with
// heavy accumulation; everything else is lightly dusted), then the prewarm
// and any warp grow/melt it on top through the same substep code.
cabin.window.snow.applyPreset(presetCfg.snow || 'dusted');

advanceSimulation(presetCfg.prewarm);
if (warp > 0) runWarp(warp);
flames.setSimTextures(fireSim.scalarTexture, fireSim.velocityTexture);
// First light update before the first frame: the opening frame already
// shows the fire lighting the room at this preset's state.
fireLight.update(simTime, heat.H);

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
  fireLight.update(simTime, heat.H);
  // The outdoors target re-renders only when simulated time moved (it is
  // frozen between step() calls under harness=1). The fire's gust vector
  // rides along so the snow drift shares the gust events (t010), and the
  // fire-glow envelope tints the snow on the glass (t011).
  cabin.window.update(simTime, events.gustVec.x, fireLight.glow);
  // The whole post chain (t013): scene -> HDR target -> haze -> bloom ->
  // present (tone map, vignette, grain, letterbox).
  post.render({ simTime, H: heat.H, temp: fireSim.scalarTexture });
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
    fireLight.update(simTime, heat.H);
    cabin.window.update(simTime, events.gustVec.x, fireLight.glow);
    post.render({ simTime, H: heat.H, temp: fireSim.scalarTexture });
    frameCount++;
  },
  seed,
  rng, // the single stochastic stream (events, sim noise, sway) for later tasks
  camera: () => ({
    position: [camera.position.x, camera.position.y, camera.position.z],
  }),
  shellInfo: () => cabin.info(),
  materialInfo: () => cabin.materialInfo(),
  // Window design facts (t009): glass/sill/pane grid, and the outdoors
  // offscreen target state (rendered, size, render count, fireLit).
  windowInfo: () => cabin.window.info(),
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
      H: heat.H,
      logs: logs.state(),
      eventCount: events.count,
      coalBed: bed.glow,
      // Snow accumulation state (t011, DESIGN.md §7): mean glass coverage
      // (thickness 0..1), the sill heap level, and the melt runnel activity
      // (0..1, exactly 0 when dry).
      snow: cabin.window.snow.state(),
      params: { seed, warp, preset, quality },
      letterbox: { ...letterbox },
    };
  },
  // Mean brightness of the flame field: the downsampled readback of the sim's
  // temperature (what the fire light follows; see tasks/t008).
  fireBrightness: () => fireSim.info().meanTemp,
  // Fire light rig facts (t008, DESIGN §5.6): intensity/color of the firebox
  // lights, the cool fill, and the shadow setup. See tasks/t008/plan.md.
  lightInfo: () => fireLight.info(),
  // The hanging sign (t012, DESIGN §8): see tasks/t012/plan.md.
  signInfo: () => sign.info(),
  // The post chain (t013, DESIGN §5.7): HDR target, linear targets, the
  // single present-pass tone map, bloom/haze state, vignette and grain.
  postInfo: () => post.info(),
  // Debug (t008): what the deep fire light's shadow rays hit on the way to
  // points on the hearth top — confirms which logs/grate can shadow it.
  shadowDebug() {
    const rc = new THREE.Raycaster();
    rc.far = 12;
    const from = fireLight.deep.position.clone();
    const targets = [];
    logs.group.traverse((o) => { if (o.isMesh) targets.push(o); });
    scene.traverse((o) => {
      if (o.name === 'coal-bed' || o.name === 'grate') targets.push(o);
    });
    const cx = (fb.x0 + fb.x1) / 2;
    const pts = [
      [cx, 0.14, 0.45], [cx, 0.14, 0.55], [cx, 0.14, 0.65], [cx, 0.14, 0.75],
      [cx - 0.35, 0.14, 0.55], [cx + 0.35, 0.14, 0.55],
    ];
    return pts.map((p) => {
      const to = new THREE.Vector3(p[0], p[1], p[2]);
      rc.set(from, to.clone().sub(from).normalize());
      const hits = rc.intersectObjects(targets, false);
      return {
        p,
        hit: hits.length ? hits[0].object.name : null,
        d: hits.length ? Math.round(hits[0].distance * 100) / 100 : -1,
      };
    });
  },
};