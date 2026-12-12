// Constant-temperature source at the grate: a band near the floor (the iron
// grate the logs rest on) is held at a hot temperature and given fuel. The
// fire that rises is then carried by buoyancy/turbulence; nothing about the
// flame shape is set here, only the heat the grate puts into the air.

uniform sampler2D uScalars;
uniform float uTime;
uniform float uStrength; // peak temperature the grate injects
uniform float uFlicker;  // 0..1 temporal/spatial flicker amount

in vec2 vUv;
out vec4 outColor;

void main() {
  vec4 s = texture(uScalars, vUv);

  // Grate footprint: a band just above the floor, inset from the side walls.
  float band = smoothstep(0.005, 0.030, vUv.y) * smoothstep(0.130, 0.055, vUv.y);
  float uwin = smoothstep(0.10, 0.17, vUv.x) * smoothstep(0.90, 0.83, vUv.x);
  float src = band * uwin;

  // Flicker the injection so the base is not a steady slab.
  float flick = 1.0 - uFlicker * 0.5 * (1.0 + sin(uTime * 7.3 + vUv.x * 40.0)
                                       * sin(uTime * 3.1 + vUv.x * 17.0));

  float target = src * uStrength * flick;
  s.r = max(s.r, target);            // temperature
  s.g = max(s.g, src * uStrength * 0.22 * flick); // fuel vapour

  outColor = s;
}