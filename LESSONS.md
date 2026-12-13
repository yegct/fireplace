# LESSONS

Facts about the platform learnt during this run, one or two lines each.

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
- (three) A fullscreen-triangle geometry with a 2-component `position`
  makes computeBoundingSphere() read an out-of-range z (NaN radius); give it
  a 3-component position even if the shader reads xy.
- (three) `readRenderTargetPixels` on an RGBA32F (FloatType) target fills a
  Float32Array directly; a HalfFloatType target would need manual half-float
  decode, so use FloatType for stats/readback targets.
- (three) `RawShaderMaterial` with `glslVersion: THREE.GLSL3` gets
  `#version 300 es` but no precision or auto-uniform injection; the shader and
  any prepended chunk (shared noise) must each declare their own `precision`,
  and a chunk's precision must precede its functions or linking fails with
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
- (three) `emissiveMap` multiplies the emissive colour: a mostly-black map (a
  crack network) reads as a black lump at low intensity; for an even glow use
  a material clone with `emissiveMap` null.
- (harness) checks.json actions `{"step": s}` accept at most 120 s per
  action; split longer simulated advances into several steps.
- (three) An AdditiveBlending plane adds over opaque meshes behind it: a front
  "licking" layer washes lit objects into a flat bright slab; keep its
  intensity low relative to what it covers.
- (three) Light layers are matched against the camera's layers only (lights
  are collected per scene); layers cannot exclude one object from a light.
- (harness) check probe values are truncated to ~150 characters in the
  output and in result.json; dump long state across several short probes.
- (three) A ShaderMaterial writing linear colour into a WebGLRenderTarget
  (whose texture is NoColorSpace), sampled by a MeshBasicMaterial, round-trips
  on the sRGB canvas: colours given as THREE.Color hex uniforms appear as
  authored, so an offscreen "picture" target needs no colour-space fixups.
- (machine) A ping-pong sim texture that accumulates tiny per-substep
  increments needs FloatType, not HalfFloatType: at values ~0.1 the half-float
  ulp is ~1e-4, so a ~2e-5 increment rounds back to the same value and the
  map silently freezes (the failure looks like a dead shader, not a precision
  loss).
- (three) `patch` is a reserved word in GLSL ES 3.0: a fragment-shader local
  named `patch` fails to compile ("Illegal use of reserved word").