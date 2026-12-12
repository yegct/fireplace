// Shared GLSL for the fire sim fragment passes (prepended in sim.js).
// Declares precision, the sim texel size and the noise helpers.

precision highp float;
precision highp sampler2D;

uniform vec2 uTexel; // 1.0 / sim resolution

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

// Value noise with smooth interpolation.
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// Three octaves of value noise.
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = p * 2.03 + 17.13;
    a *= 0.5;
  }
  return v;
}

// Divergence-free 2D curl noise: the curl of a scalar noise potential.
vec2 curlNoise(vec2 p) {
  const float e = 0.05;
  float ddy = (fbm(p + vec2(0.0, e)) - fbm(p - vec2(0.0, e))) / (2.0 * e);
  float ddx = (fbm(p + vec2(e, 0.0)) - fbm(p - vec2(e, 0.0))) / (2.0 * e);
  return vec2(ddy, -ddx);
}