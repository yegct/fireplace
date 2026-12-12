// The simple t004 emissive plane: samples the sim's temperature field and maps
// it through a warm blackbody-style ramp (deep red -> orange -> yellow ->
// yellow-white). Additive, so it reads as a glow inside the dark firebox.
// Replaced by the domain-warped flame rendering in t005.

precision highp float;
precision highp sampler2D;

uniform sampler2D uSim;   // scalar field (temperature in .r)
uniform float uYScale;    // opening height / domain height (plane shows the lower part)
uniform float uIntensity; // overall glow strength

in vec2 vUv;
out vec4 outColor;

void main() {
  // PlaneGeometry uv.y runs 0 (bottom) -> 1 (top); the sim's v=0 is the grate
  // (bottom), so map the plane's v directly onto the lower part of the domain.
  float simV = vUv.y * uYScale;
  float temp = texture(uSim, vec2(vUv.x, simV)).r;
  float t = clamp(temp, 0.0, 2.0);

  vec3 col = vec3(0.0);
  col = mix(col, vec3(0.42, 0.05, 0.01), smoothstep(0.00, 0.16, t));
  col = mix(col, vec3(1.00, 0.30, 0.05), smoothstep(0.16, 0.48, t));
  col = mix(col, vec3(1.00, 0.62, 0.18), smoothstep(0.48, 0.95, t));
  col = mix(col, vec3(1.00, 0.90, 0.55), smoothstep(0.95, 1.50, t));

  float a = smoothstep(0.010, 0.09, t); // fade in from nothing
  outColor = vec4(col * uIntensity * a, 1.0);
}