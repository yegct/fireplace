// Forces on the velocity field: buoyancy from temperature, evolving curl-noise
// turbulence, a slow wandering draft, then a little linear drag and a speed
// clamp so the plume reaches a terminal rise instead of running away.

uniform sampler2D uVel;
uniform sampler2D uScalars;
uniform float uDt;
uniform float uTime;
uniform float uBuoy;        // upward acceleration per unit temperature
uniform float uDrag;        // linear resistance (1/sec)
uniform float uMaxSpeed;    // speed clamp (cells/sec)
uniform float uTurb;        // curl-noise turbulence strength
uniform float uTurbScale;   // spatial frequency of the turbulence
uniform float uDraft;       // wandering draft strength
uniform vec2 uGust;         // event gust: brief push on the whole field

in vec2 vUv;
out vec4 outColor;

void main() {
  vec2 vel = texture(uVel, vUv).rg;
  float temp = texture(uScalars, vUv).r;

  // Buoyancy: hot air rises (v is up).
  vel.y += uBuoy * temp * uDt;

  // Evolving curl-noise turbulence (divergence-free), strongest where hot, with
  // a strength/scale that drift over time.
  float scale = uTurbScale * (1.0 + 0.25 * sin(uTime * 0.13));
  float strength = uTurb * (0.65 + 0.35 * sin(uTime * 0.31 + 1.7));
  vec2 tp = vUv * scale + vec2(uTime * 0.21, -uTime * 0.13);
  vel += curlNoise(tp) * strength * (0.25 + temp) * uDt;

  // Slow wandering draft: a gentle global sway (two incommensurate sines).
  float sway = sin(uTime * 0.23) * 0.6 + sin(uTime * 0.11 + 2.1) * 0.4;
  vel.x += uDraft * sway * (0.3 + temp) * uDt;

  // Event gusts (DESIGN.md §5.4): a brief lateral push on the whole field.
  vel += uGust * uDt;

  // Linear drag toward rest, then clamp the speed.
  vel *= max(0.0, 1.0 - uDrag * uDt);
  float sp = length(vel);
  if (sp > uMaxSpeed) vel *= uMaxSpeed / sp;

  outColor = vec4(vel, 0.0, 1.0);
}