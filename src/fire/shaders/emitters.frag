// Log-surface emitters (DESIGN.md §5.2 step 2 / §5.4): each burning log
// injects its hot surface temperature and fuel vapour along its upper and
// side surfaces. The CPU supplies, per log (up to three): its position and
// size in sim uv, its output strength (ignition x phase x mass, flare-ups
// multiplied in CPU-side) and a per-log seed. The injection is modulated by
// a multi-scale noise field (three frequencies in time, so the fire does not
// pulse uniformly) and biased toward the log's bottom line, where it touches
// the grate or another log and burns hottest.

uniform sampler2D uScalars;
uniform float uTime;
uniform float uFlare;     // event boost (>1 during a flare-up)
uniform float uMaxTemp;   // injection clamp on temperature
uniform float uFuelFrac;  // fuel vapour as a fraction of the temperature peak
uniform vec4 uLogs[3];    // centerU, centerV, halfLenU, radiusV (in log radii)
uniform vec4 uLogS[3];    // strength, seed, contactBias, unused

in vec2 vUv;
out vec4 outColor;

// Multi-scale flicker: three noise octaves at different frequencies and time
// rates, remapped to ~0.35..1.2.
float logNoise(float u, float seed, float t) {
  float n = 0.55 * vnoise(vec2(u * 7.0 + seed, t * 0.55 + seed));
  n += 0.30 * vnoise(vec2(u * 19.0 - seed, t * 1.7 + seed * 2.0));
  n += 0.15 * vnoise(vec2(u * 41.0 + seed * 2.7, t * 3.3));
  return 0.35 + 0.85 * n;
}

void main() {
  vec4 s = texture(uScalars, vUv);

  for (int i = 0; i < 3; i++) {
    float strength = uLogS[i].x;
    if (strength <= 0.002) continue;
    vec4 L = uLogs[i];
    float seed = uLogS[i].y;

    // Horizontal extent: soft at the log's ends.
    float dx = abs(vUv.x - L.x) / max(L.z, 1e-4);
    float ends = 1.0 - smoothstep(0.85, 1.15, dx);
    if (ends <= 0.0) continue;

    // dv in log radii from the log's axis: the band covers the log's top
    // surface and upper sides, so flames lick around the log instead of
    // flooding above it.
    float dv = (vUv.y - L.y) / max(L.w, 1e-4);
    float band = smoothstep(-1.6, -0.5, dv) * (1.0 - smoothstep(0.2, 1.0, dv));

    // Contact bias: hottest along the bottom line where the log rests on the
    // grate or crosses another log.
    float cb = dv + 1.0;
    float contact = 1.0 + uLogS[i].z * exp(-cb * cb * 3.0);

    float n = logNoise(vUv.x, seed, uTime);
    float flick = 1.0 - 0.30 * (0.5 + 0.5 * sin(uTime * 6.1 + seed * 9.0
                                               + vUv.x * 23.0));
    float env = ends * band * contact * n * flick * strength * uFlare;

    s.r = min(max(s.r, env), uMaxTemp);   // hot charred surface
    s.g = max(s.g, env * uFuelFrac);      // fuel vapour rising off it
  }

  outColor = s;
}