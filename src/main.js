import * as THREE from 'three';
import { CONFIG } from './config.js';
import { resolveSeed, makeRng } from './prng.js';
import { buildCabin } from './world/cabin.js';
import { runnelsScrollDown } from './world/snow.js';
import { createFireSim } from './fire/sim.js';
import { createFlames } from './fire/flames.js';
import { createLogs } from './fire/logs.js';
import { createHeat } from './fire/heat.js';
import { createCoalBed } from './fire/coalbed.js';
import { createEvents } from './fire/events.js';
import { createAutoFeeder } from './fire/auto.js';
import { createEmbers } from './fire/embers.js';
import { createFireLight } from './fire/light.js';
import { createSign } from './world/sign.js';
import { createPhoto } from './world/photo.js';
import { createPostPipeline } from './post/pipeline.js';
import { createOverlays } from './ui/overlays.js';
import { createControls } from './ui/controls.js';
import { createTouchControls } from './ui/touch.js';
import { createQualityManager } from './quality.js';
import { createAudio } from './audio/audio.js';

// ---------------------------------------------------------------- URL params

const query = new URLSearchParams(window.location.search);

// Under harness=1 simulated time moves only through window.__demo.step().
const harnessMode = query.get('harness') === '1';

const seed = resolveSeed(query);
const rng = makeRng(seed); // the single stochastic stream for the whole demo

const warpRaw = Number(query.get('warp'));
const warp = Number.isFinite(warpRaw) ? warpRaw : 0; // fast-forward at load
const preset = query.get('preset') || 'default';     // honest initial state
const qualityParam = query.get('quality') || 'auto'; // forced tier or auto
// The adaptive quality ladder (t016, DESIGN.md §10): `?quality=` forces a
// tier (scaler off); auto starts at the top tier and steps down on median
// frame time. Every module below is created at the initial tier.
const qualityMgr = createQualityManager(query);
const tier0 = qualityMgr.tier;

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
// domain warp. Sim resolution comes from the active quality tier (t016); the
// ladder's setResolution() resamples the fields when it steps down.
const fireSim = createFireSim(renderer, {
  width: CONFIG.quality.simResolution[tier0][0],
  height: CONFIG.quality.simResolution[tier0][1],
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
// The procedural audio graph (t017, DESIGN.md §5.8): built on the
// overlay-dismissing keypress (the user gesture), driven by the same state
// and events as the visuals. It draws from its own rng stream derived from
// the seed, so the shared stream below stays untouched.
const audio = createAudio({ seed: (seed ^ 0x9e3779b9) >>> 0,
  firebox: cabin.fireboxWorld });
const events = createEvents(rng, {
  // A pop sound fires in the same substep as the visual spark burst,
  // panned to the burst's world x (§5.4/§5.8).
  onPop: (p, n) => { logs.sparkBurst(p.x, p.y, p.z, n); audio.pop(p.x); },
  onShift: (slot) => logs.nudge(slot),
});

// Auto mode (t018, on by default since t027): the scheduler that keeps the
// fire burning indefinitely — logs on randomized delays and counts within the
// three-slot cap, so the fire cycles roaring / maintained / burned-down but
// never sits at the ember state for long. It rides the shared seeded PRNG and
// the normal add path (hiss + landing thud included); manual Space/L keeps
// working alongside. It is enabled at the end of the load block (below), as
// if A had been pressed once; toggling it (key A) ends the scheduling and the
// sim continues from exactly that state.
const auto = createAutoFeeder(rng, {
  // The fire's state at scheduling time: how many logs are on the grate, how
  // many are still live (not spent) and their combined mass.
  fuelState: () => {
    const ls = logs.state();
    let live = 0;
    let mass = 0;
    for (const l of ls) {
      if (l.phase !== 'spent') { live++; mass += l.mass; }
    }
    return { count: ls.length, live, mass };
  },
  addLog: () => addLogWithSound(),
});

// The GPU ember particle system (t015, DESIGN.md §5.5): a few hundred to two
// thousand additive point sprites whose state lives in a small float ping-
// pong texture updated by a shader pass. Embers are born from the hot log
// surfaces, the coal bed and spark/pop bursts (routed through the hook
// below), rise on the sim's velocity field so they follow the draft, twinkle
// and cool; a few escape up the flue.
const embers = createEmbers(renderer, scene, {
  firebox: cabin.fireboxWorld,
  grate: cabin.grateWorld,
  simRes: [fireSim.width, fireSim.height],
});
embers.setPool(CONFIG.quality.emberCount[tier0]);
logs.setBurstHook((x, y, z, n) => embers.burst(x, y, z, n));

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
fireLight.setShadowMapSize(CONFIG.quality.shadowMapSize[tier0]);

// The hanging sign (t012, DESIGN.md §8): plank on two rope hangers over the
// firebox; firelit, shadow-casting, swaying as a damped pendulum scaled by H.
const sign = createSign(scene, {
  firebox: cabin.fireboxWorld,
  rng,
  maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
});

// The owner's framed photograph (t024, DESIGN.md mantel still life): stands
// on the mantel top just right of the sign (window side), leaning back
// against the breast. Placed midway between the sign's right edge (plus a
// sway margin) and the window opening, so it covers neither; clamped to stay
// on the mantel beam. Static: no seed dependence.
const photoX = THREE.MathUtils.clamp(
  (sign.centerWorld.x + CONFIG.sign.width / 2 + 0.05 + cabin.windowWorld.x0) / 2,
  cabin.mantelWorld.x0 + 0.15, cabin.mantelWorld.x1 - 0.15);
const photo = createPhoto(scene, {
  mantel: cabin.mantelWorld,
  x: photoX,
  maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
});

// Check-only camera presets (t003): ?cam=wall places the camera close to the
// log wall right of the breast, on the lit side of the room, for a close read
// of the log profiles and grooves. ?cam=hearth (t008) puts the camera low in
// front of the hearth looking into the firebox, where the log shadows the
// fire light throws are reviewable up close. ?cam=window (t009) faces the
// window straight on, framed so glass + frame fill most of the view.
// ?cam=sign (t012) frames the sign with the breast above it.
// ?cam=photo (t024) centres the framed photograph on the mantel so the
// print fills most of the view height.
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
} else if (camPreset === 'photo') {
  // Close on the framed print, centred like cam=sign: at 0.85 m the doubled
  // ~0.37 m frame spans ~80% of the view height, the mantel and breast stay
  // around it. Aimed a touch above centre so the back-leaning face fills the
  // view.
  const pc = photo.centerWorld;
  camera.position.set(pc.x, pc.y - 0.015, pc.z + 0.85);
  camera.lookAt(pc.x, pc.y + 0.005, pc.z);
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
post.setBloomScale(CONFIG.quality.bloomScale[tier0]);

// The quality ladder (t016): one setter applies a whole tier — bloom scale,
// Jacobi iterations, sim resolution (the fire's fields are resampled into
// the new grid, never restarted), ember pool and shadow maps. No tier
// touches the fire itself. The auto scaler calls this when the median frame
// time stays over budget; a forced `?quality=` tier was applied at creation.
function applyQualityTier(index) {
  const Q = CONFIG.quality;
  post.setBloomScale(Q.bloomScale[index]);
  fireSim.setJacobiIterations(Q.jacobiIterations[index]);
  const [sw, sh] = Q.simResolution[index];
  if (fireSim.setResolution(sw, sh)) embers.setSimRes(sw, sh);
  embers.setPool(Q.emberCount[index]);
  fireLight.setShadowMapSize(Q.shadowMapSize[index]);
}
qualityMgr.setOnChange(applyQualityTier);
// Apply the initial tier once (the modules were created with its values;
// this also covers the knobs that have no creation-time parameter, like the
// Jacobi iteration count) and hand the ladder its callback.
applyQualityTier(tier0);

// ---------------------------------------------------------------- layout

// The DOM overlays (t014, DESIGN.md §9): the keyboard-help panel (shown at
// load, any key dismisses it, H/Enter bring it back) and the debug panel
// (D). They live in one container anchored to the 16:9 stage rect below, so
// the letterbox bars never carry a panel at any viewport aspect.
const overlays = createOverlays();

// The stage is the largest 16:9 rect that fits the viewport; the canvas is
// the whole viewport and the present pass draws the stage into the 16:9 rect,
// barring the rest with the dark cabin-wall colour (discussion.md: classic
// letterbox of a fixed 16:9 stage; no wall extension).
let letterbox = { top: 0, bottom: 0, left: 0, right: 0 };
// The on-screen touch controls (t028) are created below (they need the
// controls' mute toggle); until then layout() skips them.
let touch = null;
let layoutArgs = null;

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
  // Ember point sizes are world-space, attenuated by the drawing-buffer
  // height: keep it fresh across resizes (the substep pass also sets it).
  embers.setViewport();
  // The overlay container covers exactly the stage rect; its font size
  // scales the panels with the stage so their fractions stay fixed.
  overlays.layout(
    { left: letterbox.left, top: letterbox.top, width: sw, height: sh },
    Math.max(9, sh / 46),
  );
  layoutArgs = { vw, vh, letterbox: { ...letterbox } };
  if (touch) touch.layout(layoutArgs);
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
// External advance calls (window.__demo.step(), ?warp=): a frame delta that
// spans one carries simulation work, not render cost — the quality scaler
// (t016) drops those deltas instead of letting hitches move its median.
let stepCalls = 0;

// Controls (t014, DESIGN.md §9): the key router lives in ui/controls.js —
// it owns the timescale (1x-32x, scaled by [ and ]) and the mute flag. The
// overlay-dismissing keypress is the audio-starting user gesture (§5.8).
// The fps is an EMA over real frame deltas, shown in the debug overlay and
// probeable through state().
function addLogWithSound() {
  const ok = logs.addLog();
  if (ok) audio.hiss(); // the fresh log sizzles on the hot bed
  return ok;
}
const controls = createControls({
  overlays,
  onAddLog: addLogWithSound,
  onDismissOverlay: () => audio.start(),
  onMute: (m) => audio.setMuted(m),
  onToggleAuto: () => auto.toggle(),
});
// The on-screen touch controls (t028, DESIGN.md §9 on phones): on coarse
// pointers, finger-sized buttons for add log / mute / auto / help sit in the
// letterbox bars; a tap dismisses the help overlay (the keys' rule) and the
// first pointerdown/touchend starts the audio. On a fine pointer nothing of
// this shows, so the desktop keyboard behaviour is unchanged.
touch = createTouchControls({
  overlays,
  onAddLog: addLogWithSound,
  onToggleMute: () => controls.toggleMute(),
  onToggleAuto: () => auto.toggle(),
  onFirstGesture: () => audio.start(),
});
if (layoutArgs) touch.layout(layoutArgs);
let fpsEma = 0;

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
  const fuel = logs.fuelInfo();
  logs.step(dt, {
    H: heat.H, bedGlow: bed.glow,
    // A landing log thuds on the grate; a spent log collapses into the bed
    // with a heavier thud and a crackle (§5.8).
    onSpent: () => { bed.feed(0.3); audio.collapse(); },
    onLand: () => audio.thud(),
  });
  heat.step(dt, logs.state(), bed.glow);
  bed.step(dt, heat.H, simTime);
  // Auto mode (t018): while enabled, the scheduler spends its countdown and
  // adds logs through the normal path when it expires; manual adds are
  // unaffected. Runs on the sim clock, so it advances only with the sim.
  auto.step(dt);
  // The embers (t015): born from the hot surfaces/bed/bursts, riding the
  // sim's fresh velocity field; their state pass runs once per substep.
  embers.update(dt, {
    H: heat.H,
    logs: logs.emitterData(),
    bedGlow: bed.glow,
    bedPoint: bed.point(),
    simVel: fireSim.velocityTexture,
  });
  // The sign's damped-pendulum sway (t012): noisy forcing scaled by H, so it
  // sways slightly more as the fire roars.
  sign.step(dt, heat.H);
  // Snow accumulation/melting (t011, DESIGN.md §7): the coverage map grows
  // every substep and melts only above the melt threshold, weighted to H.
  cabin.window.snow.update(dt, heat.H);
  // The audio graph (t017, DESIGN.md §5.8): the roar tracks H and the flame
  // brightness, the wind swells with the same gust vector that pushes the
  // snow, and the crackle/tick schedulers run on this sim clock so their
  // sounds land in the same substep as the events that trigger them.
  audio.step(dt, {
    H: heat.H,
    output: fuel.output,
    alive: fuel.alive,
    catching: fuel.catching,
    gust: events.gustVec.x,
    brightness: fireLight.glow,
  });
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
  stepCalls++;
  const dt = CONFIG.time.warpStep;
  const steps = Math.max(0, Math.ceil(seconds / dt - 1e-9));
  for (let i = 0; i < steps; i++) substepAll(dt);
}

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
// Auto mode starts ON (t027, reopen note 011): toggled here, after the
// prewarm/warp, so the load fast-forwards never run the scheduler — at load
// the fire feeds itself through the normal add path exactly as if the A key
// had been pressed once. A still toggles it off and back on; manual Space/L
// keeps working alongside.
auto.toggle();
flames.setSimTextures(fireSim.scalarTexture, fireSim.velocityTexture);
// First light update before the first frame: the opening frame already
// shows the fire lighting the room at this preset's state.
fireLight.update(simTime, heat.H);

// ---------------------------------------------------------------- frame loop

let lastNow = performance.now();
let accumulator = 0;
let lastStepCalls = 0;

function frameLoop(now) {
  requestAnimationFrame(frameLoop);
  const dtRaw = (now - lastNow) / 1000;
  const dtReal = Math.min(dtRaw, CONFIG.time.maxDeltaSeconds);
  lastNow = now;
  // fps EMA over real frame deltas (a measurement only: under harness=1 it
  // never advances the simulation).
  if (dtRaw > 1e-4 && dtRaw < 1) {
    const inst = 1 / dtRaw;
    fpsEma = fpsEma > 0 ? fpsEma + (inst - fpsEma) * 0.08 : inst;
  }
  // The quality scaler (t016): real frame deltas only; a delta spanning an
  // external step()/warp call is dropped so harness hitches stay out of the
  // median. Under harness=1 nothing else advances, so these deltas are pure
  // render cost.
  const hitch = stepCalls !== lastStepCalls;
  lastStepCalls = stepCalls;
  qualityMgr.sample(dtRaw * 1000, hitch);
  if (!harnessMode) {
    // The timescale scales how fast simulated time moves in real time too.
    accumulator += dtReal * controls.timescale;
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
  // The touch buttons' state dots (t028); a no-op while nothing changed.
  touch.sync(controls.muted, auto.enabled);
  // The outdoors target re-renders only when simulated time moved (it is
  // frozen between step() calls under harness=1). The fire's gust vector
  // rides along so the snow drift shares the gust events (t010), and the
  // fire-glow envelope tints the snow on the glass (t011).
  cabin.window.update(simTime, events.gustVec.x, fireLight.glow);
  // The whole post chain (t013): scene -> HDR target -> haze -> bloom ->
  // present (tone map, vignette, grain, letterbox).
  post.render({ simTime, H: heat.H, temp: fireSim.scalarTexture });
  // The debug panel's values (t014): throttled inside, skipped while hidden.
  overlays.updateDebug({
    fps: fpsEma,
    timescale: controls.timescale,
    H: heat.H,
    snow: cabin.window.snow.state().coverage,
    simRes: fireSim.info().res,
    logs: logs.state(),
    // Auto-feed state (t021): flag, seconds to the next scheduled add (null
    // while off) and the logs added since auto was last enabled.
    auto: auto.enabled,
    autoNextAddIn: auto.nextAddIn,
    autoAdds: auto.adds,
  });
  frameCount++;
  firstFrameDrawn = true;
}
requestAnimationFrame(frameLoop);

// §9: the keyboard overlay is shown when the page opens. Adding the class on
// the first animation frame lets the 300 ms fade run from the panel's
// initial opacity 0 instead of snapping.
requestAnimationFrame(() => overlays.showHelp());

// ---------------------------------------------------------------- test contract

window.__demo = {
  get ready() { return firstFrameDrawn; },
  get frame() { return frameCount; },
  // Advance the simulation by `seconds` in fixed 1/60 substeps, then draw.
  // The timescale ([ and ]) multiplies how much simulated time a step moves:
  // step(s) advances s*timescale sim seconds (fixed dt, more substeps).
  step(seconds) {
    stepCalls++;
    advanceSimulation(seconds * controls.timescale);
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
  // Snow design facts (t022): the melt threshold/rate the coverage sim runs
  // with, the snow wind's gust share, and whether the glass shader's runnel
  // time term scrolls the streaks down the pane (read from the shader source
  // itself, so it cannot drift from what the GPU runs).
  snowInfo: () => ({
    ...cabin.window.snow.info(),
    gustShare: CONFIG.snow.wind.gustShare,
    runnelsScrollDown: runnelsScrollDown(),
  }),
  // Place a log in the next free grate slot (bottom first); false when all
  // three are full. Same effect as the Space/L key (including its hiss).
  addLog: addLogWithSound,
  // The three grate slot rest positions (t023): {x, y, z} of a settled log's
  // centre in each slot, indexed by slot number.
  slotInfo: () => logs.slotInfo(),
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
      // Living GPU embers (t015, DESIGN.md §5.5): refreshed from the state
      // texture's readback on demand.
      emberCount: embers.count(true),
      // Controls (t014, DESIGN.md §9): overlay visibility, the 1x-32x
      // timescale, the measured fps and the mute flag.
      helpShown: overlays.helpShown,
      debugShown: overlays.debugShown,
      timescale: controls.timescale,
      fps: Math.round(fpsEma * 10) / 10,
      muted: controls.muted,
      // Adaptive quality (t016, DESIGN.md §10): the active tier name and
      // the sim grid it runs at.
      quality: qualityMgr.name,
      simRes: [fireSim.width, fireSim.height],
      // Auto mode (t018): the flag, the seconds until the next scheduled add
      // (null while auto is off) and the logs the scheduler has added since
      // auto was last turned on.
      auto: auto.enabled,
      autoNextAddIn: auto.nextAddIn,
      autoAdds: auto.adds,
      params: { seed, warp, preset, quality: qualityParam },
      letterbox: { ...letterbox },
    };
  },
  // The timescale control ([ and ]), clamped to 1x-32x.
  setTimescale: (x) => controls.setTimescale(x),
  // The audio graph (t017, DESIGN.md §5.8): running/muted state, the current
  // roar level 0..1 (from H, updated per substep, independent of the master
  // fade), the fire bus pan and the per-sound trigger counts since start.
  audio: () => audio.info(),
  // The on-screen touch controls (t028): whether this pointer is coarse,
  // whether the buttons show, and their rects in viewport CSS px.
  touchInfo: () => touch.info(),
  // Mean brightness of the flame field: the downsampled readback of the sim's
  // temperature (what the fire light follows; see tasks/t008).
  fireBrightness: () => fireSim.info().meanTemp,
  // Fire light rig facts (t008, DESIGN §5.6): intensity/color of the firebox
  // lights, the cool fill, and the shadow setup. See tasks/t008/plan.md.
  lightInfo: () => fireLight.info(),
  // The hanging sign (t012, DESIGN §8): see tasks/t012/plan.md.
  signInfo: () => sign.info(),
  // The framed photograph on the mantel (t024): placement, lean, shadow and
  // material facts, and the decoded photograph's pixel size.
  photoInfo: () => photo.info(),
  // The GPU ember system (t015, DESIGN §5.5): live count, capacity, spawn
  // rate; see tasks/t015/plan.md.
  emberInfo: () => embers.info(),
  // The post chain (t013, DESIGN §5.7): HDR target, linear targets, the
  // single present-pass tone map, bloom/haze state, vignette and grain.
  postInfo: () => post.info(),
  // The adaptive quality ladder (t016, DESIGN §10): the active tier, whether
  // it was forced via ?quality=, the auto scaler's measured median frame
  // time against the budget, and the live knob values of the active tier.
  qualityInfo: () => ({
    ...qualityMgr.info(),
    bloomScale: post.info().bloomScale,
    jacobiIterations: fireSim.jacobiIterations,
    simRes: [fireSim.width, fireSim.height],
    emberPool: embers.poolSize,
    shadowMapSize: fireLight.shadowMapSize,
  }),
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