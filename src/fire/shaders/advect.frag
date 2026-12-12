// Semi-Lagrangian advection of one field (velocity RG or scalars RGB) by the
// velocity field, with a limited MacCormack-type anti-diffusion correction that
// counteracts the numerical diffusion of the backtrace and keeps flame edges crisp.

uniform sampler2D uField; // field being advected
uniform sampler2D uVel;   // velocity field used for the backtrace
uniform float uDt;
uniform float uMac;       // 0 = plain semi-Lagrangian, 1 = + MacCormack correction
uniform float uMacAmt;    // MacCormack correction strength

in vec2 vUv;
out vec4 outColor;

void main() {
  vec2 vel = texture(uVel, vUv).rg;
  // Backtrace through the velocity (cells/sec -> uv via uTexel).
  vec2 back = vUv - uDt * vel * uTexel;
  vec4 f = texture(uField, back);

  if (uMac > 0.5) {
    // MacCormack-type anti-diffusion correction: the semi-Lagrangian step is
    // diffusive (adds ~+D*lap); subtracting a limited amount of the same
    // Laplacian sharpens flame edges. The result is clamped to the local
    // neighbourhood min/max (a monotonicity limiter) so the correction can
    // never create new extrema or ring at the grid scale.
    vec4 n1 = texture(uField, back + vec2(uTexel.x, 0.0));
    vec4 n2 = texture(uField, back - vec2(uTexel.x, 0.0));
    vec4 n3 = texture(uField, back + vec2(0.0, uTexel.y));
    vec4 n4 = texture(uField, back - vec2(0.0, uTexel.y));
    vec4 lo = min(min(n1, n2), min(n3, n4));
    vec4 hi = max(max(n1, n2), max(n3, n4));
    vec4 lap = (n1 + n2 + n3 + n4) - 4.0 * f;
    // Limit only the correction, never the advected value itself: the corrected
    // result is kept inside the local neighbourhood range extended to include
    // f, so the correction can sharpen edges without overshoot or ringing and
    // f is never reduced on its own.
    vec4 loC = min(lo, f);
    vec4 hiC = max(hi, f);
    f = clamp(f - uMacAmt * lap, loC, hiC);
  }

  outColor = f;
}