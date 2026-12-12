// Vorticity confinement: re-injects the small-scale swirl that numerical
// diffusion removes (the "licking" look). Force = eps * (N x omega), with
// N the normalised gradient of |omega|.

uniform sampler2D uVel;
uniform sampler2D uCurl;
uniform float uEps;
uniform float uDt;

in vec2 vUv;
out vec4 outColor;

void main() {
  vec2 vel = texture(uVel, vUv).rg;
  float w = texture(uCurl, vUv).r;

  // Gradient of |omega| (central differences; the 0.5 cancels in N).
  float wR = abs(texture(uCurl, vUv + vec2(uTexel.x, 0.0)).r);
  float wL = abs(texture(uCurl, vUv - vec2(uTexel.x, 0.0)).r);
  float wT = abs(texture(uCurl, vUv + vec2(0.0, uTexel.y)).r);
  float wB = abs(texture(uCurl, vUv - vec2(0.0, uTexel.y)).r);
  vec2 eta = vec2(wR - wL, wT - wB);
  vec2 N = eta / (length(eta) + 1e-5);

  // 2D cross of N with the vorticity vector (0,0,omega): (Ny*w, -Nx*w, 0).
  vel += uEps * uDt * vec2(N.y * w, -N.x * w);

  outColor = vec4(vel, 0.0, 1.0);
}