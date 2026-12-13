// Ember draw fragment shader (task t015): a soft round sprite whose colour
// cools from bright orange-yellow (born) through orange to dark red (dying),
// twinkled by vTw and dimmed as the particle cools. Additive and HDR (the
// uniform intensity sits above the bloom threshold, so the youngest sparks
// bloom); dead particles never reach here (the vertex stage clipped them).

precision highp float;

uniform vec3 uColHot;    // born: bright orange-yellow
uniform vec3 uColMid;    // burning: orange
uniform vec3 uColCold;   // dying: dark red
uniform float uIntensity;

in float vHeat;
in float vTw;
in float vSeed;
out vec4 outColor;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r2 = dot(c, c) * 4.0;
  float a = exp(-r2 * 2.6) * smoothstep(1.05, 0.55, r2);
  if (a < 0.02) discard;

  vec3 col = mix(uColCold, uColMid, smoothstep(0.0, 0.45, vHeat));
  col = mix(col, uColHot, smoothstep(0.50, 0.95, vHeat));

  // Brightness: twinkle x cooling (a dying ember is a dim red trace).
  float glow = a * vTw * (0.22 + 0.78 * vHeat);
  outColor = vec4(col * uIntensity * glow, 1.0);
}
