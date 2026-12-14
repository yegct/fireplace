// The snow glass fragment (task t011, DESIGN.md §7): the outdoors shows
// through the snow, refracted by melt runnels while melting; thickness
// controls the frosty veil -> opaque bumpy pale snow, plus a faint firelight
// glow on thick patches. Writes linear colour; the scene renders straight to
// the canvas until the post chain lands, so it ends with the colour-space
// include (a no-op into a render target).

uniform sampler2D uOut;
uniform sampler2D uCover;
uniform float uTime;
uniform float uFire;      // fire-glow envelope (0..~2.4)
uniform vec3 uSnowCol;    // pale cool snow, linear
uniform vec3 uFrostCol;   // frosty translucent veil, linear
uniform vec3 uGlowCol;    // firelight glow, linear
varying vec2 vUv;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    s += a * vnoise(p);
    p = p * 2.03 + vec2(17.3, 9.1);
    a *= 0.5;
  }
  return s;
}

void main() {
  vec2 uv = vUv;
  vec2 cov = texture2D(uCover, uv).rg;
  float th = cov.r;
  float wet = cov.g;

  // Melt runnels: droplets and streaks refract the view and run down the
  // glass while melting is active (wet > 0); they dry out afterwards. The
  // time term is ADDED to uv.y * k, so a noise feature (constant noise
  // coordinate) sits at uv.y = (c - uTime * s) / k: as time grows the
  // streaks travel toward uv.y = 0, down the pane (DESIGN.md §7).
  vec2 ruv = uv;
  float streak = 0.0;
  if (wet > 0.004) {
    float n1 = vnoise(vec2(uv.x * 24.0, uv.y * 6.0 + uTime * 0.50));
    float n2 = vnoise(vec2(uv.x * 64.0 + 7.31, uv.y * 14.0 + uTime * 1.05));
    float n3 = vnoise(vec2(uv.x * 130.0 - 3.7, uv.y * 30.0 + uTime * 1.90));
    float dx = (n1 - 0.5) * 0.030 + (n2 - 0.5) * 0.014 + (n3 - 0.5) * 0.005;
    ruv += vec2(dx, (n2 - 0.5) * 0.004) * wet;
    streak = smoothstep(0.68, 0.95, n1 * 0.55 + n2 * 0.30 + n3 * 0.15) * wet;
  }
  vec3 outCol = texture2D(uOut, ruv).rgb;

  // Snow surface: bumpy pale cool white (crystal noise + fine grain);
  // thickness controls opacity — thin patches frosty, thick patches block.
  float bump = fbm(uv * 44.0 + 3.71);
  float grain = vnoise(uv * 190.0 + 11.3);
  float shade = 0.80 + 0.40 * bump + 0.12 * (grain - 0.5);
  vec3 snow = uSnowCol * shade;
  // Faint firelight glow through the thick patches (DESIGN.md §7).
  snow += uGlowCol * (th * th) * uFire * 0.28;

  float opThin = smoothstep(0.06, 0.45, th);
  float opThick = smoothstep(0.25, 0.75, th);
  vec3 col = mix(outCol, uFrostCol * (0.88 + 0.24 * bump), opThin * 0.8);
  col = mix(col, snow, opThick);

  // Wet streak highlights: water beads catching the light.
  col += vec3(0.30, 0.34, 0.42) * streak * 0.25;

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}