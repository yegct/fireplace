# Attempt log: t015 (ember particle system)

## Attempt 1

Read: AGENTS.md, approach.md, LESSONS.md, machine profile, plan.md,
checks.json, and the relevant sources (main.js, sim.js, flames.js, logs.js,
coalbed.js, events.js, heat.js, config.js, controls.js, post/pipeline.js,
snowfall.js, cabin.js layout data).

Design decided before coding:

- `src/fire/embers.js` + `src/fire/shaders/emberUpdate.frag` +
  `emberDraw.vert` + `emberDraw.frag`.
- State: two ping-pong RGBA32F targets, W=40 x H=30 = 1200 particles
  (CONFIG.quality.emberCount[0]): A = pos.xyz + age, B = vel.xyz + life.
  Dead when age >= life. Index -> uv derived from gl_VertexID in the draw
  shader (no per-particle attribute needed).
- Update pass (every substep, after fireSim.advance): reads the sim
  velocity texture at the particle's world position mapped through the same
  world->sim uv mapping as main.js (u=(x-fb.x0)/fbW, v=(y-fb.y0)/fbDomH);
  velocity in cells/sec scaled to world m/s by (fbW/256, fbDomH/192).
  Embers couple to the field (follow the draft), plus buoyant rise, wobble,
  cooling age; die at life end or above the domain top.
- Spawning: CPU accumulates a spawn budget from log surfaces + coal bed
  (rate scales with H and log output) and passes up to 3 log spawn points +
  the bed point as uniforms; the shader respawns dead particles gated by
  hash(index, tick) < prob. Burst slots: 4 reserved ranges of 32 particles
  for sparkBurst (landing + pop bursts route through it), force-respawned
  at the burst point with an upward kick.
- Count: readRenderTargetPixels on the B target (Float32Array, per
  LESSONS) counting life > 0 && age < life; cached, refreshed at most every
  0.2 s of sim time and on demand from state() when dirty. `emberCount`
  added to state(); `emberInfo()` extra.
- Draw: THREE.Points, additive, depthWrite false, depthTest true,
  renderOrder 14 (after the soot plane at 13). Vertex fetch of both state
  textures; heat = 1 - age/life drives an orange->dark-red ramp; twinkle
  from a per-index hash and simTime; a few "chimney" particles (hash-gated
  at spawn) get extra rise and longer life.
- main.js wiring: create after fireSim/flames/logs/bed; substepAll calls
  embers.update(dt, {logs: emitterData(), bed, H}); sparkBurst hook in
  events/main routes bursts to embers.burst(); state().emberCount.

Checks to satisfy (locked):
- embers-burning (keep): c0 >= 20 after 10 s; c1 > c0 after addLog + 2 s
  (landing burst must add embers alive at +2 s -> burst life ~1.5-3 s);
  c2 > c0 after +60 s with H > 0.7 (3 logs, H rises to ~0.9).
- embers-close (keep, cam=hearth): emberCount > 0; close view textured;
  flame core brighter than the dark corner.
- embers-cold: H < 0.25; emberCount < 150; cold hearth region not black.
- Regressions: t013 post-chain frameTime (roaring) is the frame-time watch;
  t006/t007 views measure warm textured firebox regions (additive embers
  only add light there; comparisons are brighter-safe).

## Progress

- First version written: config.js ember params, emberUpdate.frag /
  emberDraw.vert / emberDraw.frag, fire/embers.js, logs.js setBurstHook,
  main.js wiring (create, substepAll update, state().emberCount,
  emberInfo(), layout setViewport). Build OK (main.js now 502 lines —
  over the ~400 guideline; it was 470 before; consider extracting later).
- Spawn-rate reasoning: alive ~= rate * coolSeconds; rate = 35 *
  (logSum + bedW + 0.03) * (0.1 + 0.9H). Expect ~250 alive at 2 logs
  (H 0.66), ~490 at 3 logs (H 0.93), ~10 cold. Burst gain 2.5 (16 sparks
  -> 40 embers, life 1.3-3.2 s) so the landing burst's +count at t+2 s
  stands out from the stochastic count noise (est. +/-13 over 2 s).
- Running `harness check --view embers` (background sh_26fce1b8f001iPkbHsFRqXwbAP).

## Debugging the burst probe (c1 > c0)

- First run: shader error — the update pass had two `out vec4` without
  explicit `layout(location = N)` (ANGLE requires it without
  EXT_blend_func_extended). Fixed; also switched the state ping-pong to one
  MRT target per half (`count: 2`, FloatType RGBA) — attachment 0 =
  pos.xyz+age, 1 = vel.xyz+life; readback uses textureIndex 0.
- Second run: all probes passed except the landing-burst one, and cold's
  "sparse" one. Two bugs found by inspection + scratch probes:
  1. Dead-but-not-respawned particles kept the initial age=0 (not the -1
     dead marker), so the count readback counted ~1200 "alive". Fixed: the
     pass writes age=-1 when a dead particle stays dead.
  2. The burst DID fire (fine-grained probe: count 144 -> 177 at the
     landing substep) but burst sparks rode the plume to the domain top
     (uCeilY = y0+domH ~ 1.88 m) within ~1 s and were killed there, so by
     t+2 s the count was back to the natural level — and the natural count
     fluctuates +/-30 over 2 s (ceiling-limited lives ~1-2 s, high
     turnover). Fix: burst embers now live 2.5-5 s (cool out, rising
     invisibly behind the lintel — "escaping up the chimney"), burstGain 4
     (16 sparks -> 64 embers, BURST_RANGE 64), and the kill ceiling raised
     to y0+4.0 m so lives are cooling-limited, not ceiling-limited.
- Isolation tests kept in scratch/: t015-embers-probe.mjs (count timeline),
  t015-fine-probe.mjs (sub-0.1 s steps around the landing),
  ember-uniform-test.html + t015-uniform-test.mjs (proved three.js vec4
  array uniform upload + dynamic indexing work — they do; the bug was the
  ceiling kill, not the uniform). NOTE: r187 three.module.js imports
  ./three.core.js — copy both when serving a standalone test page.
- After the fix: all three t015 views pass every probe and region
  (embers-burning/close/cold). Next: look at the screenshots, remove the
  TEMP debug (onShaderError hook in main.js, burstLog in embers.js), full
  check, --all.

## Final

- Screenshots checked: sparks rise visibly from the fire in the default and
  hearth close views (bright dots above the flames); the cold view shows a
  sparse ember column from the coal-bed glow in the dark room. Regression
  screenshots (t007-opening, t013-post-chain) show no artifacts.
- TEMP debug removed (onShaderError hook, burstLog).
- `harness check`: RESULT: PASS. Frame time: default view 5.37 ms,
  t007-opening 5.52 ms, t008-tracks-h 5.64 ms, t013-post-chain 6.04 ms —
  all far under 16.7 ms; the ember system costs nothing measurable.
- LESSONS.md: added the GLSL3 multi-output location rule + MRT count:2,
  vertex-texture-fetch Points under ANGLE, and the three.core.js packaging
  fact.
- changes.md written. `harness check --all` running (sh_2700231530015WP3yBP8lXm2A6).
