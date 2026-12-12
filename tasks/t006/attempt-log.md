# t006 attempt log — Logs and the fuel model

## Setup notes
- First attempt. Locked checks: `logs-burn` (seed=42, addLog x4, step 2, step
  60, keep + frameTime), `logs-key` (seed=7, Space x4, step 2), `logs-fresh`
  (seed=42, addLog x3, step 1.5, keep). No retirements (opening stays
  log-free; t007 brings the two-log §10 state).
- Plan: `src/fire/logs.js` — three fixed grate slots (two bottom, one across
  the top), irregular cylinders (fixed-seed 3D value-noise vertex
  displacement), procedural bark canvas texture + blocky char-seam emissive
  texture (darken base color by `char`, raise emissiveIntensity), per-log
  state mass/ignition/char/phase, drop+bounce settle, CPU spark bursts
  (Points, additive, seeded velocities from the shared rng). Expose
  `state().logs` + `addLog()`; Space/L keydown.
- cabin.js: expose `grateWorld` (x0/x1/z0/z1/midZ/topY) so slots rest on the
  real grate. Config already has fire.maxLogs/logDurationSeconds/
  ignitionSeconds/coalMass/radiusShrink.
- Timing math vs checks: 3 logs, burn 1/330 per s → after 2 s mass sum 2.98
  (> 2.0 ✓), after 60 s drops 0.55 (> 0.05 ✓); ignition 1/25 per s → 1 by
  62 s (> 0.5 ✓); phase burning while ignition ≥ 1 and mass ≥ 0.25 ✓.

## Progress
- (session start) read AGENTS/approach/LESSONS/machine profile/t006
  plan+checks/DESIGN §5.4-5.5, sim.js, flames.js, cabin.js, prng.js,
  t005 attempt log. Scene today: cabin + sim + flame planes, no logs;
  state() has no logs yet.
- Built src/fire/logs.js (bark canvas, seam canvas, noise-displaced
  cylinders, slots, drop/bounce, spark bursts, fuel model); cabin.js now
  returns grateWorld; main.js wires logs into advanceSimulation, adds the
  Space/L keydown, __demo.addLog() and state().logs.
- Fixed a seam-texture tiling bug before first build: edge-column/row jitter
  must be shared between opposite edges (edge columns one hash keyed by j,
  edge rows one hash) or the pattern cracks at the tile seams.
- `harness build` ok; running `harness check --view logs` (background).
- First full t006 view run: all probes/regions/frameTime PASS (1.3 ms).
- Visual pass 1: logs read as flat planks — bark too dark/low contrast and
  tiled 3x along v although the bark noise is not periodic in v (vertical
  tile seams). Fixed: bark one tile over the whole log (u still wraps on a
  circle), brighter bark + end grain, ±15% vertex noise with a low-frequency
  silhouette octave, bottom logs staggered in x and yawed ±2.6° so all three
  read from the fixed camera, end-grain caps via the cylinder's material
  groups (0 side, 1/2 caps).
- Diagnosed the "dark wedge" left of the log stack by temporarily not adding
  the flame planes (sed toggle in main.js, reverted): it is the back-bottom
  log's protruding end + dark iron grate against the bright source flame —
  contrast, not an artifact. With flames hidden the logs read correctly.
- Visual pass 2: char seams read as a regular chicken wire (straight rows,
  uniform cells). Rewrote the seam pass as per-edge jittered polylines with
  per-edge width/strength, 12% missing cracks and an intermittent hot core;
  edge hashes are position-keyed so tile-boundary cracks match. Burn zoom now
  shows irregular glowing char cracks over bark.
- All three views still PASS after each visual pass; frameTime 1.29-1.3 ms.- Full `harness check` PASS (t006 views + t001..t005 regressions, frame time
  1.3-1.5 ms), state banked (eecd7c97c1). Looked at logs-fresh/-burn annotated
  shots: logs rest on the grate, char cracks read as irregular glowing seams.
- `harness check --all` PASS (banked fb3bc44986). changes.md written; LESSONS
  got two three.js facts (cylinder material groups; wrapping procedural
  textures). No questions for the owner; no disputes.
