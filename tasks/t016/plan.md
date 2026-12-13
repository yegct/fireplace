# Plan: t016 — adaptive quality and the frame budget

Finish the §10 ladder. `?quality=low|medium|high` forces a tier (the param is
parsed but inert today); auto mode (the default) measures the median of real
rAF frame deltas and steps the existing CONFIG.quality knobs down in order —
bloom scale, Jacobi iterations, sim resolution, ember pool, shadows — with
hysteresis and a floor, and no tier ever touches the fire (sim, flames,
lights, fuel keep running). Under harness=1 the scaler only uses real frame
deltas; step() hitches must not move its median.
Probe contract: `state().quality` = the active tier name ('low'|'medium'|
'high'; in auto, the tier the scaler is at); new `qualityInfo()` =
`{ tier, forced, autoScaler, medianMs, budgetMs, bloomScale, jacobiIterations,
simRes, emberPool, shadowMapSize }`; `state().simRes` = [w, h].
Risks: the 1920x1200 frameTime view must stay under 16.7 ms with the full
chain (~6 ms today) — conservative defaults must keep margin without visibly
changing the scene (kept views); forced tiers must not change the fire's
colour family or drop it.
Result: each forced level reports and holds its tier with the fire intact;
the full-scene roaring 1920x1200 view passes frameTime at full fire strength.