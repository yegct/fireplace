# t011 changes: snow accumulation and melting

- New `src/world/snow.js` + `src/world/shaders/snow*.{glsl,frag,vert}`: a
  512x512 float ping-pong coverage map over the glass (R = thickness,
  G = wetness), one sim pass per substep: patchy noise-driven growth, frost
  spreading inward from the frame edges and lower pane corners (diffusion),
  melt `k*max(0, H-0.85)` weighted to recede from each pane centre outward,
  wetness that rises while melting and dries after. `state().snow` exposes
  `{ coverage, sill, runnels }` (coverage from a throttled 8x8 downsample
  readback; runnels exactly 0 when dry). The sill heap is a CPU scalar driving
  a white slab mesh on the sill whose height and room-facing edge recede.
- The glass is now a ShaderMaterial (`snowglass.*`): the outdoors shows
  through the snow, refracted by runnel streaks while melting; thickness
  drives a frosty veil -> opaque bumpy pale snow plus a faint firelight glow
  (`windowInfo().glassShowsOutdoors` still reports the outdoors wiring).
- `?preset=snowy` loads heavy coverage (base + patchy layer + edge/corner
  heaps); every other preset starts lightly dusted. Rates retuned in
  `CONFIG.snow` (accumulate 0.0015/s, melt k 0.25, sill 0.0028/s): default
  fire never melts, a roaring fire melts net from the pane centres.
- Screenshots: `snow-grows` shows patchy frost creeping in over two minutes
  with the night still drawn through; `snow-melts` shows the snowy window
  melted back from each pane centre (night visible through the cleared
  centres), frosted borders and runnel streaks while the fire roars;
  `snow-white` shows the snowed window as a pale bright presence in the dark
  fireless room. Regression views (t009/t010 cool night, falling snow) are
  unaffected: the default dusting stays subtle and cool.
- Note: coverage targets are FloatType, not half-float — half's ulp at these
  thicknesses freezes the per-substep accumulation (see LESSONS.md).