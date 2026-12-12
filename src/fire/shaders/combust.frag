// Combustion (DESIGN.md §5.2 step 3): unburned fuel vapour converts to
// temperature at a rate that depends on the local temperature (ignition:
// cold vapour does not burn until the fire heats it), and produces soot where
// combustion is incomplete — the mid-temperature band at the flame tips,
// where fuel rises, cools and burns out. Soot then advects up and settles out
// in the cooling pass.

uniform sampler2D uScalars;
uniform float uDt;
uniform float uRate;     // fuel consumption scale (1/s per unit temperature)
uniform float uConvert;  // temperature gained per unit fuel burned
uniform float uSoot;     // soot produced per unit fuel burned
uniform vec2 uIg;        // ignition window (lo, hi): ig = smoothstep(lo, hi, T)

in vec2 vUv;
out vec4 outColor;

void main() {
  vec4 s = texture(uScalars, vUv);

  float ig = smoothstep(uIg.x, uIg.y, s.r);
  float rate = uRate * s.g * ig;

  s.r = min(s.r + rate * uConvert * uDt, 2.4);
  s.g = max(s.g - rate * uDt, 0.0);

  // Incomplete combustion lives at mid temperature: the base is too hot and
  // fully burnt, cooled gas above has no fuel left. Soot forms where fuel
  // rising off the logs has cooled into the 0.2..1.0 band (the tips), not at
  // the white-hot emitter surface.
  float tip = smoothstep(0.22, 0.50, s.r) * (1.0 - smoothstep(0.60, 1.00, s.r));
  s.b = min(s.b + rate * uSoot * tip * uDt, 1.5);

  outColor = s;
}