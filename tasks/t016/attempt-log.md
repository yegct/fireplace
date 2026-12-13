# t016 attempt log

## Attempt 1

- Read plan, locked checks, approach.md, LESSONS.md, machine profile,
  DESIGN.md §10. Current state: `?quality=` parsed but inert; the CONFIG
  quality tables (4 tiers: bloom scale, jacobi iters, sim res, ember count,
  shadow map size) exist but nothing reads them except bloomScale[0] (post)
  and simResolution[0] (sim creation).
- Plan:
  - new `src/quality.js`: tier names (4 internal tiers -> high/medium/medium/
    low), forced mapping high->0, medium->1, low->3; auto scaler samples real
    rAF deltas, drops deltas spanning an external step()/warp call, median of
    a 90-sample window, steps down when median > 16.7 ms with a cooldown,
    floor at tier 3, never steps up.
  - sim.js: `setResolution(w,h)` recreates the ping-pong targets and blits
    vel/scalar/pressure (linear filter) so the fire survives the step;
    `setJacobiIterations(n)`; width/height become getters.
  - embers.js: `setPool(n)` (drawRange + uPool gate in the update shader +
    count/spawn denominator), `setSimRes(w,h)` (uVelScale).
  - light.js: `setShadowMapSize(s)`; 0 = castShadow off; else resize maps,
    disposing `shadow.map` (r187 WebGLShadowMap recreates when map === null,
    verified in the ref source).
  - post/pipeline.js: bloomScale becomes live state; `setBloomScale` rebuilds
    targets via resize().
  - main.js: create every module at the initial tier (forced or 0), wire
    `applyQualityTier(index)`, add `qualityInfo()` + `state().quality` /
    `state().simRes`, count external step()/warp calls for hitch dropping.
- Checks accept state().quality as name or number; plan says names, so names.
- Next: build, run the four views, tune.

## Results (attempt 1)

- First build passed everything; no tuning was needed.
- `harness check --view quality-high,quality-medium,quality-low,
  budget-roaring`: all probes/regions ok on the first run. Frame time at
  1920x1200: median 5.58 ms (budget 16.7) at tier 0 — the conservative
  defaults already sit well under with margin; nothing to lower.
- Ladder step-down path exercised out-of-checks by temporarily setting
  `CONFIG.quality.frameBudgetMs = 0.5`: the auto scaler walked 0 -> 3 during
  the budget-roaring view (frame time fell 5.58 -> 3.4 ms; screenshot shows
  shadows off, tighter bloom, 128x96 sim, fire still blazing, no console
  errors). Reverted the config afterwards.
- `harness check`: PASS. `harness check --all`: PASS (28/28 regression
  views). Saved states: ae654a936b, b14b471159.
- LESSONS.md: added the r187 shadow-map-resize fact (dispose + null
  `shadow.map`).
- Notes for later tasks: `state().quality` returns the tier NAME
  (high/medium/low); the numeric alternatives in the locked checks
  (`=== 0/1/3`) never fire. Forced tiers apply at creation (sim res, ember
  pool, bloom scale, shadow size) plus one idempotent `applyQualityTier`
  call for the Jacobi count.