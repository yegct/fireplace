# t007 changes — Emitters, fire heat level H, events and the initial state

What changed:

- `src/fire/shaders/emitters.frag` + `combust.frag` replace t004's constant
  grate source (`source.frag` deleted): up to three log surfaces inject
  temperature + fuel vapour along their top/upper sides, modulated by
  ignition/phase (CPU strength), a three-frequency per-log noise and a contact
  bias at the log's bottom line; combustion converts fuel to temperature at a
  rate gated by an ignition temperature window and makes soot where rising
  fuel burns out at mid temperature (the tips). `sim.js` also gained a gust
  uniform and meanFuel/meanSoot in `simInfo()`.
- `src/fire/heat.js`: H eases toward a concave saturating target (1 log 0.35,
  2 ≈ 0.65, 3 ≈ 0.95, coals/bed a little) with rise τ 25 s / fall τ 60 s;
  burn rate and relight speed follow H and coal-bed warmth.
- `src/fire/coalbed.js`: persistent glowing coal bed (mound + chunks, char-seam
  glow), brightness follows H, fades to a never-zero ember shimmer; a sim
  "bed whisper" emitter keeps the last deep-red flicker while it is warm.
- `src/fire/events.js`: seeded flare-ups / gusts / pops (3-20 sparks) / rare
  log shifts, exponential inter-arrivals from the shared PRNG, rates ∝ H;
  `state().eventCount` counts them.
- `src/fire/logs.js`: spent logs collapse (sink + tilt + spark burst) into the
  bed and stay as dim coal remnants; char-seam glow scaled by char/phase/H;
  cut ends get an ember floor; exposes emitter/hot-point data.
- `src/fire/flames.js` + `sootPlane.frag`: the soot plane renders the sim's
  real soot channel (t005's tip proxy removed); front flame layer rebalanced
  dimmer (1.05) with the back brighter (2.9) now that emitters sit at log
  height, so logs read through their own flames.
- `src/main.js`: fixed-substep coupling loop (events → emitters → sim → fuel →
  H → bed), `?preset=` honest states (default/roaring/dying/empty/snowy/cold),
  startup prewarm to the §10 opening, `?warp=` coarse-substep fast-forward,
  `state().H/.eventCount/.coalBed` and `fireBrightness()`.

What the screenshots show: `opening` two fully-ignited logs with licking
tongues and soot at the tips; `roaring` three logs, taller brighter fire;
`grows` a fed fire visibly brighter; `dying`/`empty` a collapsed dim remnant,
glowing coals and a faint never-zero ember flicker in a cold firebox; `events`
the fire still burns while the scheduler pops. Regressions (t001-t006) pass;
frame time 1.3-1.5 ms; `harness check` and `--all` PASS.