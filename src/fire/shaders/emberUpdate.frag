// The ember state update pass (task t015, DESIGN.md §5.5). Runs once per
// fixed substep over the small state texture (WxH particles): each particle
// is pos.xyz+age in uA and vel.xyz+life in uB; dead means age < 0 (the pass
// writes -1 on death, so a readback of uA's alpha channel counts the living).
//
// Alive particles advect on the sim's velocity field (sampled at the
// particle's world position through the same world->sim uv mapping the flame
// planes use, cells/sec scaled to m/s), plus a buoyant rise floor, a per-
// particle wobble and a damped z drift; they die of cool (age >= life) or
// above the domain top (the flue). Dead particles respawn from the hot log
// surfaces and the coal bed with a hash-gated probability (the CPU sets it
// from the spawn rate, H and the log outputs); a few are born "chimney"
// particles with a long fast rise that escape up the flue. Burst slots (the
// first 4*32 ids) are force-respawned at a spark/pop burst point with an
// outward+upward kick when a burst uniform carries a count.
//
// common.glsl (precision + hash21) is prepended by embers.js.

uniform sampler2D uA;       // pos.xyz, age (dead = -1)
uniform sampler2D uB;       // vel.xyz, life
uniform sampler2D uVel;     // sim velocity field (cells/sec in RG)
uniform float uDt;
uniform float uTime;        // simulation clock (wobble)
uniform float uTick;        // substep counter, wrapped 0..255 (spawn rolls)
uniform vec2  uStateRes;    // state texture size (W, H)
uniform vec2  uMapOrigin;   // world (x, y) of sim uv (0, 0)
uniform vec2  uMapScale;    // world -> sim uv
uniform vec2  uVelScale;    // cells/sec -> world m/s
uniform float uCouple;      // how strongly embers follow the flow
uniform float uDrag;        // velocity relaxation rate (1/s)
uniform float uRise;        // buoyant rise floor (m/s)
uniform float uCool;        // base lifetime (s)
uniform float uSpawnProb;   // per-dead-particle respawn probability
uniform float uBurstLifeLo;
uniform float uBurstLifeHi;
uniform float uChimney;     // fraction born as fast flue risers
uniform vec3  uLogW;        // per-log spawn weights
uniform vec4  uLogP[3];     // log spawn point (x, y, z, half-length)
uniform vec4  uBed;         // coal bed spawn point (x, y, z, -)
uniform float uBedW;
uniform vec4  uBurst[4];    // burst (x, y, z, count); count 0 = inactive
uniform float uCeilY;       // die above this world y (top of the domain)
uniform vec2  uZRange;      // keep z inside the firebox recess
uniform float uPool;        // active particle count (quality ladder, t016)

in vec2 vUv;
layout(location = 0) out vec4 outA;
layout(location = 1) out vec4 outB;

void main() {
  ivec2 fc = ivec2(gl_FragCoord.xy);
  int id = fc.y * int(uStateRes.x) + fc.x;
  vec4 a = texture(uA, vUv);
  vec4 b = texture(uB, vUv);
  vec3 pos = a.xyz;
  float age = a.w;
  vec3 vel = b.xyz;
  float life = b.w;
  bool dead = !(age >= 0.0 && age < life);

  // Quality ladder (t016): particles at or beyond the active pool stay dead
  // — never spawned, never drawn, never counted.
  if (float(id) >= uPool) {
    outA = vec4(pos, -1.0);
    outB = vec4(vel, 0.0);
    return;
  }

  // Per-particle rolls, refreshed each substep (inputs kept small so the
  // hash keeps its float precision).
  float idn = float(id) / (uStateRes.x * uStateRes.y);
  float tickn = uTick / 256.0;
  float h1 = hash21(vec2(idn * 7.31 + tickn * 1.13 + 0.13,
                         idn * 3.17 + tickn * 0.71 + 0.53));
  float h2 = hash21(vec2(idn * 5.13 + tickn * 1.71 + 0.37,
                         idn * 9.29 + tickn * 0.53 + 0.71));
  float h3 = hash21(vec2(idn * 2.79 + tickn * 0.97 + 0.61,
                         idn * 6.41 + tickn * 1.37 + 0.29));

  bool burstHit = false;
  if (id < 256) {
    int slot = id / 64;
    int local = id - slot * 64;
    vec4 bu = uBurst[slot];
    if (bu.w > 0.5 && float(local) < bu.w) {
      burstHit = true;
      age = 0.0;
      life = mix(uBurstLifeLo, uBurstLifeHi, h1);
      pos = bu.xyz + (vec3(h1, h2, h3) - 0.5) * vec3(0.10, 0.06, 0.08);
      float ang = h2 * 6.28318;
      float rad = 0.25 + h3 * 0.55;
      vel = vec3(cos(ang) * rad, 0.9 + h1 * 1.1, sin(ang) * rad * 0.5);
    }
  }

  if (!burstHit && dead) {
    if (h1 < uSpawnProb) {
      // Birthplace: a hot log surface or the coal bed, weighted by output.
      float total = uLogW.x + uLogW.y + uLogW.z + uBedW;
      float r = h2 * total;
      vec3 sp;
      if (r < uLogW.x) {
        vec4 lp = uLogP[0];
        sp = vec3(lp.x + (h3 - 0.5) * 2.0 * lp.w, lp.y, lp.z);
      } else if (r < uLogW.x + uLogW.y) {
        vec4 lp = uLogP[1];
        sp = vec3(lp.x + (h1 - 0.5) * 2.0 * lp.w, lp.y, lp.z);
      } else if (r < uLogW.x + uLogW.y + uLogW.z) {
        vec4 lp = uLogP[2];
        sp = vec3(lp.x + (h2 - 0.5) * 2.0 * lp.w, lp.y, lp.z);
      } else {
        sp = uBed.xyz;
      }
      sp += (vec3(h1, h2, h3) - 0.5) * vec3(0.16, 0.10, 0.12);
      pos = sp;
      age = 0.0;
      float chim = step(1.0 - uChimney, h3);   // a few escape up the flue
      life = uCool * (0.55 + 0.9 * h1) * (1.0 + chim * 1.8);
      vel = vec3((h2 - 0.5) * 0.25,
                 uRise * (0.4 + 0.6 * h1) * (1.0 + chim * 1.5),
                 (h3 - 0.5) * 0.15);
    } else {
      age = -1.0;              // normalise the dead marker (initial 0s)
    }
  } else if (!burstHit) {
    // Alive: advect on the sim's draft.
    age += uDt;
    if (age >= life || pos.y > uCeilY) {
      age = -1.0;
    } else {
      vec2 suv = clamp((pos.xy - uMapOrigin) * uMapScale, 0.0, 1.0);
      vec2 sv = texture(uVel, suv).xy * uVelScale;  // world m/s
      float wob = sin(uTime * (2.3 + h1 * 2.1) + h2 * 43.0);
      vec3 target = vec3(sv.x * uCouple + wob * 0.05,
                         max(sv.y, 0.0) * uCouple + uRise,
                         0.0);
      float k = 1.0 - exp(-uDrag * uDt);
      vel += (target - vel) * k;
      vel.z *= exp(-1.5 * uDt);
      pos += vel * uDt;
      pos.z = clamp(pos.z, uZRange.x, uZRange.y);
    }
  }

  outA = vec4(pos, age);
  outB = vec4(vel, life);
}
