// Present pass (task t013, DESIGN.md §5.7): the one and only tone map.
// Reads the linear HDR stage image + the accumulated bloom, applies the
// letterbox (flat dark cabin-wall colour outside the 16:9 stage rect — no
// grain, no vignette, no tone map on the bars), then exposure, an ACES-like
// filmic roll-off, a gentle vignette, film grain + dither, and the sRGB
// encode. Everything upstream of this pass stays linear.

uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform vec4 uStageRect;    // xy = min corner, zw = extent, in canvas uv (y up)
uniform vec3 uBarColor;     // exact display values of the letterbox bars
uniform float uExposure;
uniform float uBloomIntensity;
uniform float uVignette;
uniform float uGrain;
uniform float uDither;
uniform float uTime;        // simulation clock: grain is deterministic under the harness

in vec2 vUv;
out vec4 outColor;

// ACES filmic approximation (Narkowicz fit).
vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 linearToSRGB(vec3 c) {
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055;
  return mix(hi, lo, vec3(lessThanEqual(c, vec3(0.0031308))));
}

void main() {
  vec2 q = (vUv - uStageRect.xy) / uStageRect.zw;
  // Letterbox: outside the fixed 16:9 stage, flat wall colour.
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) {
    outColor = vec4(uBarColor, 1.0);
    return;
  }

  vec3 col = texture(uScene, q).rgb
           + texture(uBloom, q).rgb * uBloomIntensity;

  col = aces(col * uExposure);

  // Gentle vignette towards the stage corners (the fire sits left of centre
  // and stays clear of it).
  vec2 d = (q - 0.5) * vec2(16.0 / 9.0, 1.0);
  col *= 1.0 - uVignette * smoothstep(0.35, 0.95, length(d));

  // Film grain + dither against banding in the dark gradients, keyed to the
  // simulation clock so repeated screenshots are identical.
  col += (hash12(gl_FragCoord.xy + vec2(uTime * 137.3, uTime * 91.7)) - 0.5) * uGrain;
  col += (hash12(gl_FragCoord.xy * 1.7 + 29.1 + uTime) - 0.5) * uDither;

  outColor = vec4(linearToSRGB(clamp(col, 0.0, 1.0)), 1.0);
}