// Pressure solve: one Jacobi iteration of  lap(p) = div(pressure source).
// Boundaries: solid walls left/right/bottom use Neumann (the clamp-to-edge
// texture wrap already returns the centre pressure there); the open top (the
// flue) is a Dirichlet p = 0 ghost.

uniform sampler2D uPress;
uniform sampler2D uDiv;

in vec2 vUv;
out vec4 outColor;

void main() {
  float div = texture(uDiv, vUv).r;

  float pL = texture(uPress, vUv - vec2(uTexel.x, 0.0)).r;
  float pR = texture(uPress, vUv + vec2(uTexel.x, 0.0)).r;
  float pB = texture(uPress, vUv - vec2(0.0, uTexel.y)).r;
  float ty = vUv.y + uTexel.y;
  float pT = (ty >= 1.0) ? 0.0 : texture(uPress, vec2(vUv.x, ty)).r;

  float p = (pL + pR + pB + pT - div) * 0.25;
  outColor = vec4(p, 0.0, 0.0, 1.0);
}