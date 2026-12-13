# t010 attempt log

## Attempt 1

- Plan: three `THREE.Points` layers in the outdoors offscreen scene
  (`src/world/snowfall.js`, used by `window.js`); positions integrated in the
  vertex shader from `uClock` (sim time) + `uWind` (CPU: slow seeded wander +
  smoothed version of the fire event scheduler's gust vector) + per-flake
  wobble from a seeded `aRand` attribute. Far layer smaller/slower/blurrier
  (lower `uSharp`), near bigger/faster/sharper. Normal blending, depthTest
  off, drawn after the opaque sky quad.
- Checks to satisfy: `windowInfo().snow` = {layers, flakes, speeds, clock,
  wind, gust}; wind must change over 4 s of sim time; clock must advance;
  speeds strictly increasing far→near; each layer ≥ 10 flakes; two texture
  regions (close view lower-left pane ≥ 0.06, design-camera window region
  ≥ 0.08) and a no-whiteout mean bound.
- Seed handling: derive a dedicated stream `makeRng(seed ^ 0x9E3779B9)`
  inside snowfall so the shared main PRNG stream (events/logs) is untouched
  — no other task's timing changes.
- Wiring: main.js passes `seed` into buildCabin → buildWindow, and passes
  `events.gustVec.x` into `cabin.window.update(simTime, gustX)` in both the
  frame loop and `step()`.

## Results

- First build passed everything: `harness check --view snow` all probes and
  regions ok (close-pane texture 1.29 vs 0.06 wanted; design-camera window
  region 2.68 vs 0.08; no-whiteout mean rgb(37,37,57) vs 235 bound).
- Full `harness check`: RESULT: PASS, frame time 2.67 ms median (limit 16.7).
- Screenshots: snow reads through every pane in three sizes/softnesses;
  comparing t009-window-close (t=14) with snow-close (t=16), same seed and
  camera, the flake patterns differ — the flakes really integrate from the
  sim clock. Night stays night; moon/pines intact.
- No platform surprises worth a LESSONS.md entry this session.
- `harness check --all`: PASS over all 17 regression views (frame times
  2.7–3.0 ms). changes.md written; attempt done.