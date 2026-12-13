// Heat-haze refraction pass (DESIGN.md §5.3/§5.7, task t013): full-screen
// refraction of the linear HDR stage image, with the fluid sim's temperature
// field as the displacement strength — cold gas bends nothing, hot plumes
// shimmer. Masked to above and around the firebox opening; the shimmer
// crawls upward with the plume (uTime is the simulation clock, so it is
// deterministic under the harness). Precision + noise helpers come from
// common.glsl (prepended by pipeline.js).

uniform sampler2D uScene;   // linear HDR stage image
uniform sampler2D uTemp;    // sim scalar field: r = temperature
uniform vec2 uRectMin;      // screen uv of the projected firebox opening (min corner)
uniform vec2 uRectSize;     // ... and its extent in uv
uniform float uYScale;      // opening height / sim domain height (visible flame band)
uniform float uExtent;      // how far above the opening the haze reaches (opening heights)
uniform float uTime;        // simulation clock: drives the rising shimmer
uniform float uStrength;    // refraction strength in uv units (0 while the fire is cold)
uniform float uActive;      // 0/1 gate on the whole-fire heat level H

in vec2 vUv;
out vec4 outColor;

void main() {
  // p: 0..1 across the projected firebox opening (y: 0 at the grate, 1 at the
  // lintel). The camera is fixed, so this affine map of the opening rect is
  // stable for the whole session.
  vec2 p = (vUv - uRectMin) / uRectSize;

  // Mask above and around the flames: full over the opening, fading out above
  // the lintel and at the sides of the breast.
  float mask = smoothstep(-0.25, 0.02, p.y)
             * (1.0 - smoothstep(1.0, 1.0 + uExtent, p.y))
             * smoothstep(-0.30, 0.0, p.x)
             * (1.0 - smoothstep(1.0, 1.30, p.x));

  // Screen -> sim uv. The visible flame band (p.y in 0..1) maps to the lower
  // part of the domain (v in 0..uYScale, exactly what the flame planes show);
  // the headroom above the lintel maps to the rest of the domain height, so
  // the rising plume keeps driving the shimmer above the opening.
  float v = p.y * uYScale;
  v = mix(v, uYScale + (p.y - 1.0) * (1.0 - uYScale) / max(uExtent, 1e-3),
          step(1.0, p.y));
  vec2 simUv = clamp(vec2(p.x, v), 0.0, 1.0);

  // The temperature field is the displacement strength.
  float t = clamp(texture(uTemp, simUv).r, 0.0, 1.5);

  // Two noise fields crawling upwards: the shimmer rises with the plume.
  vec2 np = vec2(simUv.x * 16.0 + 3.7, simUv.y * 8.0 - uTime * 1.8);
  float nx = vnoise(np) - 0.5;
  float ny = vnoise(np + vec2(19.3, 7.1)) - 0.5;

  vec2 off = vec2(nx, ny * 0.35) * uStrength * mask * t * uActive;
  outColor = vec4(texture(uScene, vUv + off).rgb, 1.0);
}