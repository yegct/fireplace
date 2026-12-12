// The soot plane (DESIGN.md §5.3): a low-opacity, normally-blended dark layer
// that darkens the upper flame tips and thins out up the flue. The sim's soot
// channel has no source yet (the combustion pass arrives with the fuel model),
// so this plane carries its own tip-driven soot proxy: incomplete combustion
// lives at mid temperatures in the upper half of the flame, broken up by fbm.
// The sim's soot channel (if a later pass fills it) is added on top.
// Precision and the noise helpers come from noise.glsl (prepended by flames.js).

uniform sampler2D uSim;  // scalar field: r=temperature g=fuel b=soot
uniform float uTime;     // simulation clock (drives the animated warp)
uniform float uYScale;   // plane height / domain height
uniform float uOpacity;  // layer opacity cap (low, <= 0.6)
uniform float uSeed;

in vec2 vUv;
out vec4 outColor;

// noise.glsl (hash21 / vnoise / fbm) is prepended by flames.js.

void main() {
  vec2 p = vec2(vUv.x, vUv.y * uYScale);

  // A gentler version of the flame warp so the soot drifts with the plume.
  vec2 np = vec2(p.x * 3.0 + uSeed, p.y * 1.6 - uTime * 0.9 + uSeed);
  vec2 w = vec2(fbm(np), fbm(np + vec2(3.7, 8.1))) - 0.5;
  vec4 s = texture(uSim, clamp(p + w * 0.05, 0.0, 1.0));
  float temp = s.r;

  // Tip-driven proxy: soot forms where fuel burns out (mid temperature), not
  // at the white-hot base nor after full cooling.
  float tips = smoothstep(0.12, 0.42, temp) * (1.0 - smoothstep(0.60, 1.15, temp));

  // Vertical profile: nothing at the flame body, strongest over the tips,
  // thinning towards the top of the opening (it keeps thinning up the flue,
  // which the lintel hides).
  float height = smoothstep(0.20, 0.50, vUv.y) * (1.0 - 0.5 * smoothstep(0.80, 1.0, vUv.y));

  float d = clamp(s.b * 2.0 + tips * height, 0.0, 1.0);
  d *= 0.6 + 0.65 * fbm(np * 2.2 + 7.3); // patchy, not a sheet

  float a = clamp(d, 0.0, 1.0) * uOpacity;
  if (a < 0.004) discard;
  outColor = vec4(vec3(0.030, 0.024, 0.020), a);
}