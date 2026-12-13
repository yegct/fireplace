# t016 changes (attempt 1)

- New `src/quality.js`: the adaptive-quality ladder manager. `?quality=`
  forces a tier (high/medium/low -> internal tiers 0/1/3 of 4; reported as
  the names high/medium/low). Auto (default) starts at the top tier and
  samples real rAF frame deltas; deltas spanning an external `step()`/`?warp=`
  call are dropped, so harness hitches never move the median. When the
  90-sample median stays over 16.7 ms the ladder steps down one tier
  (cooldown + fresh window between steps, floor at tier 3, never steps up).
- `applyQualityTier()` in main.js applies a whole tier in one place: bloom
  resolution scale, Jacobi iterations, sim resolution, ember pool, shadow map
  size. No tier touches the fire: sim, flames, lights and fuel run everywhere.
- `fire/sim.js`: `setResolution(w, h)` recreates the field targets and
  resamples velocity/scalars/pressure into the new grid, so a ladder step
  never restarts the fire; `setJacobiIterations(n)`; width/height/jacobi
  iterations are now live getters.
- `fire/embers.js`: `setPool(n)` (the update shader gates ids at or beyond
  the pool dead; draw range, count and the spawn denominator follow) and
  `setSimRes(w, h)` (cells/sec -> m/s rescale for the velocity coupling).
- `fire/light.js`: `setShadowMapSize(s)`; 0 turns both fire lights' shadows
  off, otherwise the maps resize (dispose + null `shadow.map` so r187
  recreates them).
- `post/pipeline.js`: the bloom scale is live state; `setBloomScale()`
  rebuilds the chain's targets.
- Probes: `state().quality` (tier name), `state().simRes` ([w, h]) and the
  new `qualityInfo()` = { tier, tierIndex, forced, autoScaler, medianMs,
  budgetMs, bloomScale, jacobiIterations, simRes, emberPool, shadowMapSize }.
- Screenshots: the locked views show each forced tier holding its knobs with
  the fire warm, textured and (low) still spawning embers; budget-roaring at
  1920x1200 measures a median ~5.6 ms against the 16.7 ms budget with the
  fire at full strength. An out-of-checks run with the budget temporarily at
  0.5 ms walked the ladder down to tier 3 live (shadows off, tighter bloom,
  128x96 sim) with the fire still blazing and no console errors — the
  step-down path is exercised, not dead code.
- `harness check` and `harness check --all`: PASS (all 28 regression views).