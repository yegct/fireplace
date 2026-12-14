// The flame planes (DESIGN.md §5.3): sample the fluid sim through an animated
// fbm domain warp whose amplitude scales with the local velocity and
// temperature, adding the fine licking tongues and wisps the 256x192 grid
// cannot resolve. Temperature maps through the startup-generated blackbody
// LUT (deep red edges -> orange -> yellow -> yellow-white -> faint blue-white
// at the hot base). Emissive and additive with HDR emission (uIntensity above
// 1), so the core blows out. The back and front layers differ only by
// uniforms (seed, warp frequency/amplitude, intensity, top fade), so the
// front layer is a dimmer, differently warped sample of the same sim.
// Precision and the noise helpers come from noise.glsl (prepended by flames.js).

uniform sampler2D uSim;  // scalar field: r=temperature g=fuel b=soot
uniform sampler2D uVel;  // velocity field (cells/sec in RG)
uniform sampler2D uLut;  // 1-D blackbody LUT, built at startup
uniform float uTime;     // simulation clock (drives the animated warp)
uniform float uYScale;   // plane height / domain height (plane shows the bottom)
uniform float uTempMax;  // temperature that maps to the top of the LUT
uniform float uIntensity; // HDR emission scale (above 1 at the core)
uniform float uWarpAmp;  // domain-warp amplitude in sim uv
uniform float uWarpFreq; // domain-warp noise frequency
uniform float uSeed;     // per-layer warp offset
uniform float uTopFade;  // where the layer starts fading near the plane top
uniform float uBaseWarp; // 1: let the warp act at the grate band too (front)
uniform float uTongue;   // 1: thresholded tongue mask breaks the sheet up (front)

in vec2 vUv;
out vec4 outColor;

// noise.glsl (hash21 / vnoise / fbm) is prepended by flames.js.

void main() {
  // Plane uv.y runs 0 (bottom) -> 1 (top); the sim's v=0 is the grate, so the
  // plane samples the lower uYScale part of the domain (headroom is hidden
  // behind the lintel).
  vec2 p = vec2(vUv.x, vUv.y * uYScale);

  // Local flow and heat set how much the sub-grid warp moves: fast, hot gas
  // tears the sample into tongues; still gas stays a smooth sheet.
  float speed = length(texture(uVel, p).xy);
  float temp0 = texture(uSim, p).r;
  float speed01 = clamp(speed / 110.0, 0.0, 1.0);
  float heat01 = clamp(temp0, 0.0, 1.0);
  // The back layer's grate band stays unwarped so its edge licks up instead
  // of shredding; the front layer warps everywhere, so its emission never
  // reads as a flat unwarped sheet over the logs.
  float amp = uWarpAmp * (0.5 + 0.5 * speed01) * (0.4 + 0.6 * heat01)
            * mix(smoothstep(0.10, 0.25, p.y), 1.0, uBaseWarp);

  // Animated warp: the noise field crawls upwards (flames lick up), sampled
  // anisotropically so the tongues are tall rather than round.
  vec2 np = vec2(p.x * uWarpFreq + uSeed,
                 p.y * uWarpFreq * 0.45 - uTime * 1.6 + uSeed);
  vec2 w = (vec2(fbm(np), fbm(np + vec2(5.2, 1.3))) - 0.5) * 2.0;
  // A second, finer octave of warp: filaments within the tongues.
  w += (vec2(fbm(np * 3.7 + 21.0), fbm(np * 3.7 + 31.0)) - 0.5) * 1.2;
  vec2 q = clamp(p + w * amp, 0.0, 1.0);

  vec4 s = texture(uSim, q);
  float temp = s.r;

  // Fine detail on the temperature itself: a high-frequency wobble, stronger
  // where the flow is fast, so edges break up into wisps.
  float wob = fbm(np * 2.9 + 13.7);
  temp += (wob - 0.5) * 0.30 * speed01;

  float t = clamp(temp / uTempMax, 0.0, 1.0);
  vec3 col = texture(uLut, vec2(t, 0.5)).rgb;

  // Emission: fades in from nothing, mottled by the same noise so the sheet
  // is not flat, faded at the plane borders (the lintel hides the top anyway).
  float a = smoothstep(0.03, 0.22, temp);
  a *= 0.55 + 0.90 * fbm(np * 2.3 + 4.1);
  a *= smoothstep(0.0, 0.05, vUv.x) * (1.0 - smoothstep(0.95, 1.0, vUv.x));
  a *= smoothstep(0.0, 0.03, vUv.y) * (1.0 - smoothstep(uTopFade, uTopFade + 0.10, vUv.y));

  // Front layer only: a thresholded, vertically stretched fbm breaks the
  // emission into licking tongues with open gaps (the logs read through the
  // gaps) instead of one flat sheet; the threshold crawls with the animated
  // noise, so tongues form, lick and part.
  if (uTongue > 0.5) {
    // Thresholded in the *warped* coordinates, so the tongue boundaries bend
    // with the same flow warp as the sim sample: no straight edges, and the
    // threshold crawls upwards with the plume.
    float tm = fbm(q * vec2(2.3, 0.9) + vec2(8.3, -uTime * 0.6));
    tm += 0.5 * fbm(q * vec2(4.9, 1.9) + vec2(2.7, -uTime * 1.1));
    a *= smoothstep(0.55, 0.95, tm);
  }

  outColor = vec4(col * uIntensity * a, 1.0);
}