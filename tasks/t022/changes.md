# t022 changes: melt threshold, runnel direction, gust strength

What changed (src/ only):

- `config.js`: `snow.meltThreshold` 0.85 → 0.75 and `snow.meltRate`
  0.25 → 0.75 (DESIGN.md §7's H_melt ≈ 0.75); the melt comment now quotes
  ~0.15/s at H≈0.95 and keeps "the default fire (H~0.65) melts nothing".
  `snow.wind.gustShare` 0.6 → 0.3, with a comment noting window.js scales the
  fire scheduler's gust by 0.0075 * gustShare. Melting behaviour, the fire's
  velocity gust (CONFIG.sim.gust) and the wind audio are untouched.
- `world/shaders/snowglass.frag`: the three runnel octaves' time term flipped
  (`uv.y * k - uTime * s` → `+ uTime * s`), so melt streaks scroll DOWN the
  glass; octaves, speeds, wetness gating, refraction wobble and highlight
  strengths unchanged. Comment explains the direction.
- `world/snow.js`: new export `runnelsScrollDown()` — reads the imported
  glass shader source for the runnel time-term sign, so the probe flag can
  never drift from what the GPU runs.
- `main.js`: new probe surface `window.__demo.snowInfo()` = coverage-sim
  meltThreshold/meltRate + `gustShare` + `runnelsScrollDown`.

What the screenshots show:

- `melt-threshold` (cam=window): glass stays dusted while H < 0.75 (runnels
  exactly 0), melting begins as the third log lifts H through 0.75–0.85,
  runnels run fully at roar, coverage recedes; the glass is still drawn.
- `runnels-down` (preset=snowy + three logs, 120 s): heavy coverage recedes,
  sill heap melts back, pane centres show the blue night through, vertical
  runnel streaks texture the melting glass; `runnelsScrollDown` true (the
  down-motion itself is not visible in a still — the close view is for that).
- `gust-slant` (default view, 240 s): snow wind gust peak measures 0.0335
  uv/s (limit 0.045; the old share peaked near 0.067), so gusts slant the
  near layer's fall instead of sweeping it sideways; frosted window stays
  cool, three layers.

`harness check` and `harness check --all` (all 40 regression views): PASS.
Frame-time median 5.8–6.0 ms at 1920x1200.