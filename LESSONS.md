# LESSONS

Facts about the platform learnt during this run, one or two lines each.

- (three) Box/PlaneGeometry give every face UVs spanning 0..1 regardless of
  size; for world-scale tiling bake the repeat into the `uv` attribute per
  face group (box face order: +x, -x, +y, -y, +z, -z).
- (three) CylinderGeometry side UVs: u around the circumference, v along the
  axis; it has three material groups (side, top, bottom cap), so a material
  array gives the cut ends their own texture.
- (three) `Texture.clone()` shares the image `Source`, so per-mesh
  repeat/offset clones of one canvas texture cost no extra GPU upload.
- (three) A canvas texture wrapping around one axis should sample its noise
  periodically on that axis; the perpendicular axis seams at every tile.
- (three) A fullscreen-triangle geometry with a 2-component `position` makes
  computeBoundingSphere() read an out-of-range z (NaN radius); give it a
  3-component position even if the shader reads only xy.
- (three) `readRenderTargetPixels` fills a Float32Array on RGBA32F;
  HalfFloatType needs manual decode — use FloatType for stats/readback.
- (three) `RawShaderMaterial` with `glslVersion: THREE.GLSL3` gets
  `#version 300 es` but no precision injection: the shader and any prepended
  chunk must each declare their own `precision`, before any functions.
- (three) In GLSL3 a second `out vec4` needs an explicit
  `layout(location = N)` or ANGLE refuses to compile; pair with
  `WebGLRenderTarget({ count: 2 })` and
  `readRenderTargetPixels(..., textureIndex)`.
- (three) r187 point-light shadow softness: `LightShadow.radius` scales the
  PCF Vogel-disk tap offsets, widening the penumbra.
- (three) Changing `light.shadow.mapSize` at runtime needs
  `shadow.map.dispose(); shadow.map = null` — the map is only recreated
  when it is null.
- (three) `emissiveMap` multiplies the emissive colour: a mostly-black map
  reads as a black lump at low intensity; for an even glow use a clone with
  `emissiveMap` null.
- (three) An AdditiveBlending plane adds over opaque meshes behind it: keep
  its intensity low relative to what it covers, or it washes them into a
  flat bright slab.
- (three) Light layers are matched against the camera's layers only; layers
  cannot exclude one object from a light.
- (three) Additive/transparent quads still depth-test against opaque
  geometry: mesh parts that reach in front of the quad (e.g. yawed log ends)
  punch holes in it; place such a layer in front of the covered geometry's
  maximum extent.
- (three) Filmic (ACES-like) curves desaturate dim display colours: a dim
  warm surface loses much of its chroma (R-B) through the tone map.
- (three) A ShaderMaterial writing linear colour into a NoColorSpace render
  target, sampled by a MeshBasicMaterial, round-trips correctly on the sRGB
  canvas: hex Colour uniforms appear as authored, no fixups needed.
- (machine) Exactly coplanar surfaces (an inset plane flush with a box face)
  z-fight into striped moire at grazing angles under ANGLE here; offset them
  ~1 cm.
- (machine) A ping-pong sim texture that accumulates tiny per-substep
  increments needs FloatType: at values ~0.1 the half-float ulp is ~1e-4, so
  a ~2e-5 increment rounds away and the map silently freezes (looks like a
  dead shader, not precision loss).
- (machine) A WebGLRenderTarget with `samples: 4` and HalfFloatType renders
  and resolves correctly under ANGLE here.
- (machine) THREE.Points with vertex texture fetch (state textures sampled
  by index in the vertex shader) renders correctly under ANGLE here; 1200
  additive sprites cost nothing measurable.
- (harness) `harness check` shows only the first line of each console error;
  three.js shader link errors are multi-line, so hook
  `renderer.debug.onShaderError` to log a one-line summary of the info logs.
- (harness) checks.json `{"step": s}` accepts at most 120 s per action;
  split longer simulated advances into several steps.
- (harness) check probe values are truncated to ~150 characters in the
  output; dump long state across several short probes.
- (harness) draft-check regions need at least one measure field (e.g.
  meanMin); a label-only region is rejected.
- (harness) r187's three.module.js imports ./three.core.js; a standalone
  test page served over HTTP needs both files next to it.
- (harness) Headless Chromium creates a Web Audio AudioContext after a
  synthetic keypress with no console error, and node scheduling runs with
  nothing audible; ctx.state is not a reliable indicator — probe app-side
  state instead.
- (harness) A checks.json `js` action has a 15 s wall-clock wait: a long
  in-page loop (e.g. thousands of `step()` calls, each rendering a frame)
  reports "did not finish within 15 s", yet the page keeps running and the
  later actions and probes still evaluate. Keep in-page loops well under it.
- (harness) A dispute's retire.json is validated when the dispute is judged:
  "reason" must be 10-400 characters; one malformed entry rejects the whole
  correction and the check stands, even if the ruling itself was upheld.
- (harness) A regression view with a long `step()` action can time out in
  the official verify run (no result, no picture) while the same view
  completes in a session's own lighter check runs: load flakiness at the
  harness boundary, not scene breakage.
- (harness) A draft probe with a deliberately wrong `equals` value prints the
  real evaluated expression (truncated ~150 chars) in its FAIL line — the
  quickest way to read scene state while implementing, no code changes.