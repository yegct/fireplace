// Superlinear (radiation-like) cooling: the temperature decays at a rate that
// grows with T (here T^2), so hot gas loses heat quickly and the flame fades at
// a height set by the balance of buoyancy rise against cooling. Fuel and soot
// decay slowly alongside.

uniform sampler2D uScalars;
uniform float uDt;
uniform float uCool;

in vec2 vUv;
out vec4 outColor;

void main() {
  vec4 s = texture(uScalars, vUv);

  float t = s.r;
  t -= uCool * t * t * uDt; // superlinear cooling
  s.r = max(t, 0.0);

  s.g = max(s.g - uDt * (0.15 * s.g + 0.02), 0.0); // fuel burns away
  s.b = max(s.b - uDt * 0.40 * s.b, 0.0);          // soot settles out

  outColor = s;
}