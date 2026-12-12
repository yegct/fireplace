# t004 attempt log — Fire fluid simulation core

## Setup notes
- First attempt. Locked checks: `fire-glow` (seed=42, step 5, keep+frameTime) and
  `fire-live` (seed=7, keep). retire.json retires t002's "firebox darker than wall".
- Plan: `src/fire/sim.js` (GPU Eulerian solver) + `src/fire/shaders/*.frag|.vert|.glsl`
  (imported as text — verified the bundler handles it). Emissive plane in the firebox
  samples the temperature field. Probe API `simInfo()` via downsampled readback.
- Machine: RGBA16F render targets + linear sampling work; RGBA32F works (used for the
  stats readback so readRenderTargetPixels lands in a Float32Array).
- three r187: RawShaderMaterial + `glslVersion: THREE.GLSL3` gets `#version 300 es`
  prepended (verified in WebGLProgram.js source); no precision/auto-uniforms injected,
  so each shader declares its own precision and `in`/`out`.

## Progress
- (session start) read AGENTS/approach/LESSONS/machine profile/plan/checks/DESIGN §5.2.
- Verified the bundler imports `.frag`/`.vert`/`.glsl` as text (scratch build).
- Built `src/fire/sim.js` (256x192 half-float ping-pong: velocity RG, scalars RGB,
  pressure; div/curl temps; FloatType 64x48 stats target) + 12 shader passes and
  `src/fire/glow.js` (additive emissive plane sampling temperature). Wired into
  main.js (step/prewarm/simInfo) and cabin.js (fireboxWorld rect).
- First run: all probes/regions passed, frameTime 0.92 ms, but one console error
  (fullscreen-triangle 2-comp position -> computeBoundingSphere NaN). Fixed with a
  3-comp position.
- Visual iteration on the glow: first blew out to white grid-scale noise, then was
  vertically inverted, then noisy. Fixed orientation (simV = vUv.y * uYScale), and
  retuned buoyancy/drag/cooling/turbulence/vorticity/source/intensity until the
  firebox shows a clean warm fire: bright grate band, rising tongues, curl plumes.
- MacCormack: implemented a limited anti-diffusion correction in advect.frag. At
  every strength (0.15..0.02) it produced grid-scale spikes / staircases on the
  plume's sharp leading edge (unlimited = checkerboard; neighbourhood-clamped =
  staircase; correction-only clamp = spikes). Plain semi-Lagrangian advection gives
  clean edges at this resolution, and t005's domain-warp adds the fine tongues.
  So `CONFIG.sim.macCormack` defaults to **false**; the correction code + flag are
  present and can be re-enabled. Velocity advection never uses it (limiting the
  velocity damps the plume).
- Final: `harness check` RESULT: PASS (startup 0.6 s; frameTime 0.92 ms; all t004
  probes/regions + regressions green). State banked by the runner.