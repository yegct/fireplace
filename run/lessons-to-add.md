# Lessons to add to the machine profile

The model marked these lessons `(machine)` in `LESSONS.md`: facts about this
machine, its driver or the pinned three.js version. Check each one; paste
those that hold into the machine profile,
`machines/framework13-strix-point.md`, under the section that fits, and
leave out the others (see "Promoting machine facts" in the harness
INSTRUCTIONS.md).

- Exactly coplanar surfaces (an inset plane flush with a box face) z-fight
  into striped moire at grazing angles under ANGLE here; offset them ~1 cm.
- A ping-pong sim texture that accumulates tiny per-substep increments needs
  FloatType: at values ~0.1 the half-float ulp is ~1e-4, so a ~2e-5
  increment rounds away and the map silently freezes (looks like a dead
  shader, not precision loss).
- A WebGLRenderTarget with `samples: 4` and HalfFloatType renders and
  resolves correctly under ANGLE here.
- THREE.Points with vertex texture fetch (state textures sampled by index in
  the vertex shader) renders correctly under ANGLE here; 1200 additive
  sprites cost nothing measurable.
