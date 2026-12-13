// Ember draw vertex shader (task t015): fetches each particle's state from
// the float state textures (vertex texture fetch; the pool index is
// gl_VertexID, mapped to the state texel) and places it as a point sprite.
// Dead particles are clipped (z > w) and sized 0. vHeat runs 1 (born) -> 0
// (dead) for the cooling colour ramp; vTw is the sharpened twinkle (per-
// particle phase and rate, driven by the simulation clock). Point size is
// world-space, attenuated by distance through the projection.
//
// RawShaderMaterial / GLSL3: no built-in injection, so the matrices, the
// precision and the samplers are declared here.

precision highp float;
precision highp sampler2D;

uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform sampler2D uStateA;   // pos.xyz, age
uniform sampler2D uStateB;   // vel.xyz, life
uniform vec2 uStateRes;
uniform float uTime;
uniform float uViewportH;    // drawing-buffer height (px)
uniform float uSize;         // world-space point size (m)
uniform float uTwinkle;      // 2 * PI * twinkleHz

out float vHeat;
out float vTw;
out float vSeed;

void main() {
  float fid = float(gl_VertexID);
  vec2 grid = vec2(mod(fid, uStateRes.x), floor(fid / uStateRes.x));
  vec2 uv = (grid + 0.5) / uStateRes;
  vec4 a = texture(uStateA, uv);
  vec4 b = texture(uStateB, uv);
  float age = a.w;
  float life = b.w;
  float seed = fract(fid * 0.6180339 + 0.123);  // stable per particle
  vSeed = seed;

  bool dead = !(age >= 0.0 && age < life);
  if (dead) {
    gl_Position = vec4(0.0, 0.0, 2.0, 1.0);   // outside the clip volume
    gl_PointSize = 0.0;
    vHeat = 0.0;
    vTw = 0.0;
    return;
  }

  vHeat = clamp(1.0 - age / life, 0.0, 1.0);
  float tw = 0.5 + 0.5 * sin(uTime * uTwinkle * (0.7 + 0.6 * seed)
                             + seed * 91.7);
  vTw = 0.40 + 0.60 * tw * tw;   // sharpened: bright flicker, dim rest

  vec4 mv = modelViewMatrix * vec4(a.xyz, 1.0);
  gl_Position = projectionMatrix * mv;
  float sz = uSize * (0.6 + 0.8 * seed);
  gl_PointSize = sz * projectionMatrix[1][1] * uViewportH * 0.5
                 / max(0.1, -mv.z);
}
