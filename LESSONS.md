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
- (three) A canvas texture wrapping around one axis should sample its noise
  periodically on that axis (circle, or a hash shared by opposite edges);
  tiling the perpendicular axis seams at every tile border.
- (machine) Exactly coplanar surfaces (an inset plane flush with a box face)
  z-fight into striped moire at grazing angles under ANGLE here; offset them
  ~1 cm.
- (three) A fullscreen-triangle geometry with a 2-component `position`
  makes computeBoundingSphere() read an out-of-range z (NaN radius); give it
  a 3-component position even if the shader reads xy.
- (three) `readRenderTargetPixels` fills a Float32Array on RGBA32F;
  HalfFloatType needs manual decode — use FloatType for stats/readback.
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
- (three) r187 point-light shadow softness: `LightShadow.radius` scales the
  PCF Vogel-disk tap offsets, widening the penumbra of a point shadow.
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
- (harness) draft-check regions need at least one measure field (e.g.
  meanMin) even for exploratory probes; a label-only region is rejected.
- (three) three.js applies `renderer.toneMapping` inside material shaders
  only when rendering to the default framebuffer; into a WebGLRenderTarget
  the output stays linear whatever the setting is.
- (three) ACES-like filmic curves desaturate dim display colours: the
  near-black slope is ~0.21 and the knee lifts brighter channels more than
  dark ones, so a dim warm surface loses about half its displayed chroma
  (R-B) through a tone map at exposure ~1.75.
- (machine) A WebGLRenderTarget with `samples: 4` and HalfFloatType renders
  and resolves correctly under ANGLE here; the hand-rolled post chain
  (scene target + haze + 5-level bloom + present) costs ~1.7 ms median at
  1920x1200 on this iGPU (3.8 -> 5.5 ms).
- (three) In GLSL3 fragment shaders a second `out vec4` needs an explicit
  `layout(location = N)`; without EXT_blend_func_extended ANGLE refuses to
  compile ("must explicitly specify all locations"). Pair with
  `WebGLRenderTarget({ count: 2 })` for the two color attachments, and
  `readRenderTargetPixels(rt, ..., textureIndex)` picks one back.
- (machine) THREE.Points with vertex texture fetch (state textures sampled
  by index in the vertex shader, gl_VertexID as the pool index) renders
  correctly under ANGLE here; 1200 additive sprites cost nothing measurable.
- (harness) r187's three.module.js imports ./three.core.js; a standalone
  test page served over HTTP needs both files next to it.
- (three) r187: changing `light.shadow.mapSize` at runtime needs
  `shadow.map.dispose(); shadow.map = null` — WebGLShadowMap only recreates
  the map when it is null, and copies mapSize when it does.
- (harness) Headless Chromium creates a Web Audio AudioContext after a
  synthetic keypress with no console error, and node scheduling works with
  nothing audible; audio probe state must not depend on ctx.state.