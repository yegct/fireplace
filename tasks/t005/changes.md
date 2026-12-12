# t005 changes — Flame rendering

Removed t004's debug glow plane (`src/fire/glow.js`, `shaders/flame.*`).
New `src/fire/flames.js` builds the DESIGN §5.3 flame rendering as three
camera-facing planes in the firebox: a back plane behind the logs' future
position, a front plane (dimmer, own warp seed/frequency/amplitude) so flames
lick in front of the logs, and a soot plane in front of both. Shaders:
`shaders/flamePlane.vert/.frag`, `shaders/sootPlane.frag`, `shaders/noise.glsl`.

Flame fragment shaders sample the sim through an animated fbm domain warp
(two octaves, crawling upwards) whose amplitude scales with local velocity and
temperature and is masked off below the grate band; temperature maps through a
64-entry blackbody LUT (DataTexture) generated at startup (deep red edges ->
orange -> yellow -> yellow-white -> faint blue-white at the hot base). Emission
is additive and HDR (back 2.6, front 1.55), so the core blows out. The soot
layer is normal-blended at 0.55 opacity with a tip-driven density proxy (the
sim's soot channel has no source until the combustion pass), darkening the
upper tips and thinning towards the flue. Warp/soot time comes from simTime,
so harness views stay deterministic. `window.__demo.flameInfo()` reports the
layer list, blending, per-layer intensities, LUT size, soot blending/opacity
and placeholderRemoved (checked against the scene for the old 'fire-glow').

Screenshots (`flames` seed 42, `flame-perf` seed 7): torn, licking flame
tongues with filament edges, a blown-out yellow-white core band at the grate,
dark soot over the tips, clearly brighter and warmer than the surrounding
stone; the two seeds differ, as a live sim should. Regressions (t001-t004
views) pass unchanged. Frame time 1.27-1.5 ms at 1920x1200 (limit 16.7).
`harness check` and `harness check --all` both PASS.