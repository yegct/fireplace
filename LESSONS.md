# LESSONS

Facts about the platform learnt during this run, one or two lines each.

- (harness) The generic "default view is not blank" check is a brightness
  standard-deviation floor over the whole frame (>= 8): a near-monochrome dark
  placeholder scene fails it, so blockouts need shapes whose brightness is
  clearly apart from the clear colour.
- (three) BoxGeometry/PlaneGeometry give every face UVs spanning 0..1 no
  matter how big the face is; for world-scale tiling across differently
  proportioned faces, bake the repeat into the `uv` attribute per face group
  (BoxGeometry face order: +x, -x, +y, -y, +z, -z).
- (three) CylinderGeometry side UVs: u runs around the circumference, v along
  the axis; after `rotateZ(PI/2)` a row's top contact line sits at u = 0.25.
- (three) `Texture.clone()` shares the image `Source`, so per-mesh
  repeat/offset clones of one canvas texture cost no extra GPU upload.
- (machine) Exactly coplanar surfaces (an inset plane flush with a box face)
  z-fight into striped moire at grazing angles under ANGLE here; offset them
  ~1 cm.
- (three) A fullscreen-triangle BufferGeometry with a 2-component `position`
  makes computeBoundingSphere() read an out-of-range z -> NaN-radius console
  error; give it a 3-component position (z unused) even if the shader reads xy.
- (three) `readRenderTargetPixels` on an RGBA32F (FloatType) target fills a
  Float32Array directly; a HalfFloatType target would need manual half-float
  decode, so use FloatType for stats/readback targets.
- (three) `RawShaderMaterial` with `glslVersion: THREE.GLSL3` gets
  `#version 300 es` prepended but no precision statement or auto-uniform
  injection; each shader declares its own precision and `in`/`out`.
- (three) A GLSL chunk prepended before a RawShaderMaterial fragment body
  (e.g. a shared noise file) must declare its own `precision`: if the shader's
  precision statement comes after the chunk's functions, linking fails with
  "No precision specified for (float)".
- (harness) `harness check` shows only the first line of each console error,
  and three.js shader link errors are multi-line, so the compile log is
  hidden; to see it, temporarily hook `renderer.debug.onShaderError` and
  console.error a one-line summary of the info logs.
- (three) CylinderGeometry has three material groups (side, top cap, bottom
  cap); pass a material array to give the cut ends their own texture (end
  grain) instead of the side map.
- (three) A procedural canvas texture that must wrap around one axis should
  sample its noise on a circle in that coordinate; tiling the perpendicular
  axis shows a seam at every tile border unless the pattern is periodic there
  (share the jitter hash between opposite edges), so tile along one axis only
  or make both periodic.