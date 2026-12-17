# Approach: Christmas Fireplace

A single-page three.js r187 (WebGL2) tech demo: a fixed-camera log-cabin
interior whose fire is a real Eulerian fluid simulation coupled to a small
fuel model, with a snowy window, a hanging sign, procedural textures and
audio. This file is the technical plan; `worklist.md` turns it into tasks.

## Architecture

### Modules (src/)

- `main.js` — boot: parse URL params, build everything, the rAF loop, the
  test contract (`ready`, `frame`, `step`), visibility handling.
- `config.js` — the one CONFIG object: every tunable (burn times, H time
  constants, melt threshold, snow rates, sim params, light intensities,
  quality tiers, prewarm length) plus the active quality tier.
- `quality.js` — the adaptive-quality ladder: `?quality=` forces a tier; the
  auto scaler samples real rAF deltas (dropping those spanning a harness
  `step()`/`?warp=` call), keeps a 90-sample median and steps the tier down
  (cooldown, fresh window, floor at the lowest tier, never up) when it exceeds
  the frame budget; applies a tier via `applyQualityTier()` in main.js.
- `prng.js` — seeded mulberry32 + helpers; seeds sim noise offsets, events,
  snow noise and sway (never layout or textures).
- `stage.js` — renderer setup, the fixed 16:9 design stage, resize/letterbox
  logic delegated to the present pass.
- `world/cabin.js` — shell geometry: log wall, stone chimney breast, hearth,
  mantel beam, firebox with soot-blackened back, iron grate.
- `world/materials.js` — procedural canvas textures (round-log wall height →
  normal + chinking, fieldstone with mortar, timber grain) generated at
  startup; small CPU noise/fbm utilities shared with events.
- `world/window.js` — timber frame, mullions, sill (tinted shelf boards,
  worn nose strip, two short-range shelf lights — cool skylight + fire
  bounce, `CONFIG.light.sill`), glass material, the outdoors offscreen scene
  (night sky, moonlight, pine silhouettes, horizon glow) rendered to a
  small target.
- `world/snowfall.js` — the three parallax falling-snow layers (t010),
  driven by the window's sim clock and wind uniform.
- `world/snow.js` — the snow coverage map sim (GPU ping-pong texture over the
  glass/sill), accumulation, melting, droplets/runnels.
- `world/sign.js` + `world/signtexture.js` — plank, rope hangers, canvas text
  texture (painting split out), damped-pendulum sway driven by H.
- `fire/sim.js` — the fluid solver: half-float ping-pong targets and the
  per-step passes (advection, emitters, combustion, forces, vorticity
  confinement, divergence, Jacobi pressure, projection, cooling, obstacles).
- `fire/shaders/` — one `.frag`/`.vert` file per pass (imported as text).
- `fire/flames.js` — the flame/soot planes and their render shaders
  (domain-warp lookup, blackbody LUT, HDR emission).
- `fire/logs.js` — log meshes (irregular cylinders), the three grate slots,
  placement/drop/settle, and the per-log fuel model (mass, ignition, phase,
  char, radius shrink).
- `fire/coalbed.js` — the persistent glowing coal bed (mound + chunks,
  char-seam glow following H, never-zero ember shimmer).
- `fire/embers.js` — GPU ember points (state in a small float texture,
  updated in a shader pass, drawn as Points).
- `fire/events.js` — the seeded event scheduler: flare-ups, gusts, pops,
  log shifts/collapses; rates scale with H.
- `fire/auto.js` — auto mode (t018): the seeded scheduler that, while on,
  adds logs on randomized delays/counts keyed to the fire's state, through
  the normal add path; spent logs now collapse and leave the grate, freeing
  their slots so the fire can burn indefinitely. On by default since reopen
  4 (owner note 011); `A` still toggles it off and back on.
- `fire/heat.js` — the whole-fire heat level H (target map + rise/fall easing).
- `fire/light.js` — fire point lights: intensity from a low-frequency
  downsampled readback of the flame target plus multi-octave flicker, scaled
  by H; shadow setup; cool ambient/moonlight fill.
- `post/pipeline.js` — hand-rolled post chain: scene → heat haze → bloom →
  present (tone mapping, vignette, grain, letterbox, dither).
- `ui/overlays.js` — the keyboard help overlay and the debug overlay (DOM).
- `ui/controls.js` — the one keydown router (help dismiss/show, debug toggle,
  timescale, fullscreen, mute flag, auto-mode toggle `A`); owns timescale and
  muted, read via getters.
- `audio/audio.js` — the procedural Web Audio graph.
- `src/index.html` — page template with `<!-- HARNESS:BUNDLE -->`.

### Frame loop and test contract

- `requestAnimationFrame` always renders. Under `harness=1` nothing advances
  by real time; simulation time moves only through `window.__demo.step(s)`.
  Without `harness=1`, normal real-time clock with a fixed-timestep
  accumulator (fixed 1/60 s substeps, capped per frame; hidden tab clamps).
- `step(s)` runs `ceil(s*60)` substeps of the *whole* simulation (fluid
  passes, fuel model, H, snow coverage, events, sway, ember state) and then
  draws one frame. `frame` increments per drawn frame; `ready` flips true
  after the first drawn frame (after startup prewarm).
- Startup prewarm: on load the simulation runs a fixed config amount (≈12 s,
  coarse substeps, synchronous) so the first frame already shows the §10
  initial state (two burning logs, H settled near 0.65, established flames)
  instead of a ramp-up. `?warp=` extends the same mechanism.

### Render pipeline

1. Scene rendered into an HDR RGBA16F render target at the 16:9 design
   resolution (device pixel ratio capped in config). Everything linear.
2. Heat-haze distortion pass: full-screen refraction using the temperature
   field as displacement strength, masked to above/around the flames.
3. Bloom: small downsample/upsample chain on the HDR target (wide soft
   halo), resolution scaled by quality tier.
4. Present pass to the canvas: ACES-style tone mapping, vignette, film
   grain/dither, and the letterbox — outside the 16:9 rect the shader outputs
   the dark cabin-wall colour. Letterboxing this way keeps fireplace, window
   and sign inside a safe rectangle at any aspect (per `discussion.md`:
   classic letterbox of a fixed 16:9 stage; no wall extension).

Passes are hand-rolled (no `EffectComposer`): we need control of target
sizes, one single tone-map point, and the letterbox, and tone mapping must
happen in the present pass because everything into a render target is linear
(machine profile).

### The fire simulation (requirement, not inspiration)

- 256x192 half-float grid covering the firebox opening plus headroom.
- Fields: `vel` (RG) and one scalar texture with R=temperature, G=fuel,
  B=soot, plus a pressure texture and an obstacle mask.
- Per fixed 1/60 s step, each a small fullscreen pass over the grid:
  1. semi-Lagrangian advection (an optional MacCormack correction sits behind
     a config flag, off by default: at 256x192 it spiked the sharp temperature
     front; crisp flame tongues come from the render-time domain warp in t005),
  2. emitter injection from log surfaces (uniform-driven splat pass; reads
     per-log strength/position/noise uniforms, max three logs),
  3. combustion: fuel → temperature at a rate depending on temperature
     (ignition), producing soot at the tips,
  4. forces: buoyancy ∝ temperature minus ambient, curl-noise turbulence
     (strength/scale evolving), slow wandering drafts, rare gusts,
  5. vorticity confinement,
  6. divergence + ~20 Jacobi pressure iterations + projection,
  7. superlinear (radiation-like) cooling — sets flame height naturally,
  8. boundaries: firebox walls and the log obstacle mask block flow, so
     flames part around logs and climb the chimney gaps.
- Flame size is never set directly; it emerges from emitter output (logs,
  ignition, H-coupled burn rate) — more/fresher logs → taller, brighter fire.
- Fallback (config flag, used only if measured cost cannot be afforded):
  divergence-free curl-noise-driven velocity, no pressure solve.
- Obstacle mask: a small shader pass rasterizes the three log shapes (SDFs
  from log uniforms) whenever logs change or shrink.

### Flame rendering

- Two camera-facing quads in the firebox (one behind the logs, one in front,
  dimmer and differently warped — flames lick around the front log) plus a
  soot plane. The fragment shader samples the sim through an animated fbm
  domain warp scaled by local velocity/temperature to add sub-grid tongues.
- Temperature → colour through a 1-D blackbody LUT built at startup
  (deep red → orange → yellow → yellow-white, faint blue-white at the hot
  fuel-rich base). Emissive, additive, HDR (>1) so the core blows out and
  bloom does the rest. Soot: low-opacity normally-blended dark layer, fading
  out up the flue.

### Fuel model, H, events

- Per design §5.4: three fixed slots (two bottom, one top), `mass` 1→0,
  `ignition` 0→1 over ~20–30 s, phases catching→burning→coaling→spent,
  `char` 0→1; radius shrinks to ~60%; coaling at mass < 0.25; spent logs
  collapse (visible shift + spark burst) into the persistent ash/coal bed.
  Burn rate rises with H; a nominal log lasts ~5–6 min at normal heat.
- Coal bed persists and glows with H; with zero logs it fades over a minute
  or two to a faint ember glow that never reaches zero (shimmer + rare
  brighten). A log added onto warm coals relights faster (coal warmth scalar).
- H: target = concave saturating map of log output (anchors: 1 log ≈ 0.35,
  2 ≈ 0.65, 3 ≈ 0.95, coals contribute a little), eased with rise τ ≈ 25 s,
  fall τ ≈ 60 s. H drives lights, burn rate, haze, sign sway, snow melt.
- Event scheduler (seeded PRNG): flare-ups, gusts (also push the snow and
  wind audio), pops (3–20 sparks from a hot log point + sound), rare big
  shifts. Rates scale with H.

### Cabin, window, snow, sign

- Shell: horizontal round logs with chinking (procedural height→normal),
  fieldstone breast with mortar joints, stone hearth, heavy timber mantel,
  deep firebox, blackened back wall, iron grate. Palette: dark warm browns /
  ambers inside, deep blues outside.
- Window outdoors: own small offscreen scene/target (sky gradient, moon
  hint, pine silhouettes, horizon glow), kept cool/blue regardless of fire.
  Snow: three parallax instanced flake layers (far smaller/slower/blurrier),
  positions integrated in a vertex shader from the sim clock + a shared wind
  uniform (wandering + gusts) + per-flake wobble — no per-flake CPU work.
- Snow coverage: a 512x512 float ping-pong texture updated each substep
  (FloatType, not half-float: half's ulp at these thicknesses freezes the
  tiny per-substep increments — see LESSONS.md)
  (cheap): growth on the sill (heap scalar → mesh height), lower pane corners
  and frame edges spreading inward, thin patchy noise-driven glass layer;
  "substantial coverage" after ~5–10 min, numbers in config. Melt =
  `k*max(0, H − H_melt≈0.85)`, weighted to recede from each pane's centre
  outward (edges last), sill heap shrinking from the room side; droplets and
  runnel streaks (refractive shader streaks) while melting, drying after.
  Thick snow blocks the view and glows faintly with firelight; thin patches
  frosty/translucent.
- Sign: weathered plank, rope hangers, canvas texture with serif-stack
  lettering (one or two lines, decided by legibility), hand-distressed;
  receives fire light, casts a soft wall shadow; damped pendulum with noisy
  forcing scaled by H.

### Lighting

- One or two fire point lights in the firebox; intensity from a low-frequency
  readback (small 1x1 downsampled target, read every few frames) of the
  flame output plus multi-octave flicker, scaled by H — three logs flood the
  room, one log leaves corners dark. Colour yellower when hotter.
- Those lights cast shadows (logs, sign, grate onto hearth/surround/wall);
  PCF shadow maps (the only type that works here), modest map size, scaled
  down or off by quality tier. The mouth light is split into a shadow-casting
  main plus a shadowless warm fill of the same flicker (t012), so the sign's
  shadow on the breast dims it warmly instead of cutting through to the cool
  room fill.
- Weak cool ambient + moonlight fill from the window side so the room never
  goes black; with no fire the window reads brighter relative to the room.

### Post

- HDR bloom (wide soft halo), ACES-like tone mapping, subtle heat haze,
  gentle vignette, small grain/dither. All in the hand-rolled chain above;
  quality tiers scale bloom resolution and haze cost.

### Audio (late, per discussion)

- Procedural Web Audio only: roar (low-passed brown noise, level/brightness
  follow H and a slow modulation of flame brightness), crackles/pops (short
  band-passed noise bursts, fast decay, randomised pitch; pops fire in the
  same substep as visual spark bursts, panned to the burst), hiss on new
  log, thuds on land/collapse, muffled wind swelling with gusts, dying fire
  → sparse ember ticks. Fire panned slightly left; master gain fades in over
  ~2 s. Created/started on the overlay-dismissing keypress (user gesture),
  on by default; `M` mutes; hidden tab suspends the context. Checks need not
  exercise sound (allowed silent under `harness=1`); state is probeable.

### Adaptive quality

- Quality tiers 0–3 in config: bloom resolution, Jacobi iterations
  (20→12→8), sim resolution (256x192 → 192x144 → 128x96), ember count,
  shadow map size/off. Every module reads its knobs from the active tier and
  resizes live (sim resamples its fields on `setResolution`, ember pool and
  bloom chain rebuild, shadow maps dispose + null to resize), so a ladder
  step never restarts the fire. `quality.js`'s auto scaler steps the tier
  down when the 90-sample median frame time exceeds the 16.7 ms budget.
  The fire is never dropped to recover frame time. `state().quality` reports
  the tier name (high/medium/low); `qualityInfo()` exposes all knobs.

### Touch and phones (reopen 4, owner note 010)

The demo must also work on phones and tablets (owner: an iPhone and an
iPad), per AGENTS.md's "Phones and tablets" section. The frame-rate
target stays laptop-only.

- **Input:** the keyboard stays as it is on desktop; Pointer Events drive
  everything touchable. `touch-action: none` on the canvas and the
  controls; the page never scrolls (`overflow: hidden` is already set).
- **Help overlay:** on touch, a tap anywhere dismisses it — the same rule
  as any keypress: the dismissal does nothing else. Since dismissing
  (tap or key) is the user gesture that starts the audio, the audio graph
  is created/resumed on the first `pointerdown`/`touchend` too, not only
  on the keypress (Safari keeps audio silent until then).
- **On-screen controls, coarse pointers only** (`matchMedia('(pointer:
  coarse)')`, or after the first touch): Add log (the Space/L
  equivalent), Mute (M), Auto toggle (A), Help (?). Each is a finger-
  sized target (44 px+). Keyboard-only extras stay that way on touch:
  F (fullscreen), D (debug overlay), `[` / `]` (timescale). No pinch or
  drag camera gestures: the camera is fixed by design.
- **Placement:** the buttons sit in the letterbox bars around the 16:9
  stage (the bottom bar in portrait — thumb reach), never over the
  stage's safe rectangle: the fireplace, window and sign stay uncovered
  at any aspect.
- **Portrait:** the stage keeps its fixed 16:9 aspect and fills the
  viewport width, letterboxed per DESIGN.md §3 ("narrower screens
  letterbox"): on a tall portrait screen the scene is a centred band,
  fully in view and never cropped — the safe rectangle is guaranteed by
  construction. Extending the cabin geometry to fill a portrait frame
  was considered and rejected: the log wall is only ~5.6 m tall and a
  full-width portrait frame needs roughly double that, and DESIGN.md
  fixes the camera. The renderer resizes from `innerWidth`/`innerHeight`
  on the `resize` event (sent when the device turns), and the pixel
  ratio stays capped at 2 (`CONFIG.stage.maxPixelRatio`).

## URL parameters (documented for checks)

- `harness=1` — added by the harness; gates real time (sim only via `step`).
- `seed=<int>` — PRNG seed for sim noise, events, snow noise, sway. Default:
  random per load. Layout/textures stay fixed. **Every check passes an
  explicit seed** (plus any presets) so views are repeatable.
- `warp=<seconds>` — fast-forward the real simulation by N seconds at load,
  before the first frame: fluid at coarse 1/15 s substeps, CPU model (fuel,
  H, snow, events) in lockstep, so minutes of burn-down/snow cost seconds of
  load instead of thousands of `step()` calls.
- `preset=<name>` — honest initial states (choose initial state; never bypass
  fire/fuel/snow logic):
  - `default` — two fully-ignited logs at mass ≈0.8, H settled ≈0.65, window
    lightly dusted (the §10 opening state).
  - `roaring` — three fresh logs, H near 1 after prewarm.
  - `dying` — one coal-ing log (mass ≈0.2), H low, flames small.
  - `empty` — no logs, warm coal bed, cold moonlit room.
  - `snowy` — no logs plus heavy snow coverage (accumulation state).
  - `cold` — no logs, light dusting, faint ember glow only.
- `quality=<low|medium|high>` — force a quality tier (default auto).
- `cam=<name>` — check-only camera presets (the design camera never moves):
  `wall` (t003) close to the log wall, `hearth` (t008) low in front of the
  hearth looking into the firebox, where the log shadows on the hearth top
  are reviewable, `window` (t009) facing the window so the frame and glass
  fill most of the view, `sign` (t012) framing the sign with the breast above
  it (lettering and wall shadow reviewable).

## window.__demo surface

- `ready` (bool), `frame` (int), `step(seconds)` — the test contract.
- `state()` — `{ time, H, logs: [{slot, phase, mass, ignition, char, y}],
  snow: {coverage, sill, runnels}, emberCount, simRes: [w,h], quality, timescale,
  fps, helpShown, debugShown, muted, auto, autoNextAddIn, autoAdds }` —
  everything checks probe (`auto`/`autoNextAddIn`/`autoAdds` are t018's auto
  mode; `autoNextAddIn` is null while off; `logs[i].y` is the current
  axis-centre height, t023).
- `slotInfo()` — the three log-slot rest positions, world-space
  `{x, y, z}` of a settled log's centre per slot (t023: used by the
  re-slot/settle checks).
- `fireBrightness()` — mean brightness read back from the downsampled flame
  target (what drives the lights).
- `simInfo()` — `{ res, meanTemp, meanSpeed, meanDivergence }` plus
  grate/top/wall temperature bands, from a downsampled float readback of the
  sim's scalar field (fire-sim state probes).
- `flameInfo()` — flame rendering design facts: layer list, additive flags,
  per-layer intensities, blackbody LUT size, soot blending/opacity and
  `placeholderRemoved` (t004's debug plane is gone).
- `camera()` — `{ position: [x,y,z] }` (the fixed design camera, or the
  position of a `?cam=` preset).
- `lightInfo()` — fire light state (t008): `fireIntensity`, `fireColor`
  (working components), `ambientIntensity`, `shadowEnabled`,
  `logsCastShadow`, `surfacesReceiveShadow`, plus tuning extras.
- `shadowDebug()` — raycasts the deep fire light's shadow rays; debugging
  aid for what the shadow map sees.
- `windowInfo()` — window state (t009): `glass`, `sill`, `panes: [2, 3]`,
  `glassShowsOutdoors`, `outdoors: {rendered, targetSize, renders, fireLit}`.
- `signInfo()` — sign state (t012): exists, hangers, text, lines, texture
  size, materialType, castShadow, sway `{theta, amp}`.
- `addLog()` — same effect as the Space/L key (returns whether it landed).
- `setTimescale(x)` — 1–32, same as `[`/`]`.
- `audio()` — `{ running, muted, roar, pan, counts }` (roar = 0..1 level
  from H updated per substep; counts = sounds triggered since start).
- `seed` — the active seed.

## Key choices and reasons

- **Hand-rolled post chain** instead of EffectComposer: one tone-map point,
  letterbox in the present shader, full control of HDR target sizes; the
  machine profile confirms half-float targets and sampling work.
- **GPU Eulerian solver as specified** (discussion.md makes it a
  requirement): a 256x192 grid with ~14 small passes is cheap even on this
  iGPU; every fire task carries a `frameTime` view so cost regressions show
  up immediately; the curl-noise fallback stays as a config flag.
- **Coarse-substep warp** for fast-forward: `{"step": 300}` would be 18 000
  real substeps; `?warp=300` runs the same code at 1/15 s fluid steps, so
  long-run behaviour (burn-down, coaling, snow cycles) is checkable in
  seconds.
- **Startup prewarm** so the first frame matches §10 rather than ramping.
- **Letterbox via the present pass** keeps a crisp 16:9 stage with bars in
  the cabin-wall colour at any aspect; the safe rectangle is guaranteed by
  construction.
- **Canvas-generated textures at startup** (walls, stone, timber, bark, sign,
  spark/ember sprites): no network, no asset files, and per-frame cost stays
  on the GPU.
- **CPU fuel model, GPU fields**: the log/H/event state is trivial to probe
  and drives emitters via uniforms; the heavy fields stay on the GPU.
- **Embers as a true GPU particle system** (state texture + vertex fetch):
  they can ride the sim's velocity field without any readback.
- **Determinism**: one seeded PRNG for everything stochastic; seed affects
  simulation, events and animated noise only, never what is where.

## Performance

Hard budget: median frame time ≤ 16.7 ms at 1920x1200 (generic check).
Defaults are conservative (measured with margin — frame time varies several
ms on this machine); the ladder adapts down, never the fire. From the first
fluid task onward, fire views include `frameTime: true`.

## Definition of "done"

Checked against DESIGN.md (and discussion.md overrides), the finished demo:

1. Opens on a fixed-camera 16:9 letterboxed cabin view matching §3: log wall,
   stone chimney breast with hearth and timber mantel filling the left-centre,
   firebox opening ~40–45% of frame width, window upper-right (~quarter of
   frame width, unobstructed), sign centred over the fireplace.
2. The fire is a simulated fluid (§5.2): flames rise, curl, split and fade;
   they never visibly loop; flames part around the logs; height responds to
   fuel. Rendering shows domain-warped tongues, blackbody colour from deep
   red to yellow-white, HDR-bloomed cores, soot above the tips, and front
   flames licking in front of the logs (§5.3).
3. Fuel model (§5.4): Space/L adds a log to the next free slot (ignored at
   three); logs catch over ~20–30 s, burn ~5–6 min, coal, collapse into a
   persistent coal bed; H eases up (τ≈25 s) / down (τ≈60 s) and drives light,
   burn rate, haze, sway and melt; flare-ups, gusts and pops fire on a
   seeded schedule; with zero logs the fire dies out and the embers keep a
   faint, never-zero glow in a cold moonlit room.
4. Logs/coals/embers (§5.5): irregular shrinking cylinders with bark→char
   textures and glowing cracks; a few hundred twinkling embers rise and cool;
   the coal bed shimmers with H.
5. The fire lights the room (§5.6): warm flickering light scaled by H,
   dancing log shadows, cool blue window outside, never fully black.
6. Post (§5.7): bloom, ACES-like tone mapping, subtle heat haze above the
   flames, vignette, grain.
7. Window and snow (§7): cool outdoor night view with three parallax snow
   layers and wind-driven drift; snow accumulates on sill/pane edges/glass
   over minutes and melts only for a roaring fire (H > ~0.85), receding from
   pane centres outward with runnels while melting.
8. Sign (§8): legible distressed "Merry Christmas" plank on ropes, softly
   lit and shadowed by the fire, swaying slightly more as H rises.
9. Controls (§9): Space/L, F, M, D, H/Enter; keyboard overlay shown at open,
   any key dismisses it (that key does nothing else), 300 ms fade; debug
   overlay with FPS, log states, H, snow coverage, sim res, and 1x–32x
   timescale.
10. §10: fixed 1/60 timestep with caps, adaptive quality ladder, opening
    state with two burning logs and settled H≈0.65, seeded determinism
    (`?seed=`), one config block.
11. Audio (§5.8): procedural roar/crackles/hiss/thuds/wind/ember ticks
    synced to the visual state and events, started on the dismissing
    keypress, M mute, slightly-left fire, silent-safe under the harness.
12. Performance: median ≤16.7 ms at 1920x1200; no console errors; page loads
    nothing from the network; everything procedural.
13. Auto mode and phones (reopen notes 011/010): the demo starts with auto
    mode on (`A` still toggles it off and on); and it works on phones and
    tablets per the "Touch and phones" section above — tap-to-dismiss and
    tap-started audio, on-screen Add log / Mute / Auto / Help on coarse
    pointers, the portrait letterbox keeps the scene fully in view, nothing
    scrolls or crops.