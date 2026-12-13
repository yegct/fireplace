# t015 changes: ember particle system

What changed:

- New `src/fire/embers.js` (+ `shaders/emberUpdate.frag`, `emberDraw.vert`,
  `emberDraw.frag`): a true GPU particle system — 1200 additive point
  sprites whose state (pos/age, vel/life) lives in two 40x30 float
  ping-pong render targets (MRT), updated by one shader pass per fixed
  substep. No per-particle CPU work, no readback in the loop.
- Embers are born from the hot log surfaces and the coal bed (spawn rate
  scales with H and the logs' output), from spark/pop bursts (logs.js gained
  a `setBurstHook` that routes every landing/pop/collapse burst through the
  GPU system), and a few are born as fast "chimney" risers that escape up
  the flue. Alive particles ride the sim's velocity field (sampled at their
  world position through the flame planes' world->sim mapping), so they
  follow the draft; they wobble, twinkle (sim-clock driven) and cool from
  bright orange through orange to dark red before vanishing.
- Drawn as `THREE.Points` with vertex texture fetch: the vertex stage reads
  the state textures by pool index, maps age/life to the cooling colour ramp
  and the twinkle, and clips dead particles. Additive, HDR, depth-tested,
  after the soot plane; bloom picks up the youngest sparks.
- `window.__demo.state().emberCount` (live count from a small on-demand
  readback of the state texture) and `emberInfo()` (count, capacity, spawn
  rate) were added. Config knobs live in `CONFIG.fire.embers`.
- No other module's behaviour changed; the fire, lighting and post chain are
  untouched (additive sprites only).

What the screenshots should show:

- `embers-burning` / `embers-close`: twinkling sparks rising from the fire
  and its logs, denser as H rises; the close hearth view shows them up
  close.
- `embers-cold`: a sparse column of embers rising from the faint coal-bed
  glow in the cold moonlit room — nothing more.
- Regression views: unchanged fire and room; the frame-time views stay at
  ~5.4-6.0 ms median at 1920x1200 (limit 16.7 ms).
