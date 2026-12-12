# Plan: t004 — Fire fluid simulation core

Implement the §5.2 GPU Eulerian solver in `src/fire/sim.js` + passes in
`src/fire/shaders/`: 256x192 half-float ping-pong (velocity RG;
temperature/fuel/soot RGB; pressure; obstacle mask); per 1/60 step:
advection+MacCormack, constant-temperature grate source, buoyancy, evolving
curl noise, drafts, vorticity confinement, divergence + ~20 Jacobi +
projection, superlinear cooling, solid firebox walls; fallback stays behind
`CONFIG.sim.curlNoiseFallback`. Visible via a simple emissive plane in the
firebox sampling temperature (t005 removes it). Probe API `simInfo()` ->
`{res, meanTemp, meanSpeed, meanDivergence, tempGrateBand, tempTopBand,
tempWallBand}` (downsampled readback). Risk: ~14 passes/substep vs frame
budget (frameTime guards it); t002's "firebox darker than wall" is retired —
this task puts a glow there. Result: warm flickering glow in the firebox,
hot grate over cool top, near-divergence-free flow, frame time in budget.