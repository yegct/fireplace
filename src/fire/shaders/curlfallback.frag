// Curl-noise fallback velocity (CONFIG.sim.curlNoiseFallback): a purely
// divergence-free velocity built from animated curl noise plus a constant
// upward drift, with no pressure solve. Used only if the full solver's cost
// cannot be afforded; the default path is the Eulerian solve in sim.js.

uniform float uTime;
uniform float uTurb;
uniform float uTurbScale;
uniform float uRise;

in vec2 vUv;
out vec4 outColor;

void main() {
  vec2 tp = vUv * uTurbScale + vec2(uTime * 0.20, -uTime * 0.15);
  vec2 vel = curlNoise(tp) * uTurb;
  vel.y += uRise; // constant rise is divergence-free
  outColor = vec4(vel, 0.0, 1.0);
}