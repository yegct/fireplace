# t010 changes: falling snow

What changed:

- New `src/world/snowfall.js`: three parallax flake layers (200/150/100
  `THREE.Points`) for the window's outdoors offscreen scene. Every flake
  position is integrated in the vertex shader from the sim clock plus a
  shared wind uniform plus a per-flake two-sine wobble — no per-flake CPU
  work. Per-flake random attributes vary size, speed and brightness; the far
  layer is smaller, slower and blurrier (wide soft sprite falloff = cheap
  depth of field), the near layer bigger, faster and crisp. Falling wraps
  with `fract()`, so density stays constant. Flake layout comes from a PRNG
  stream derived from `?seed=` (the shared main stream is untouched).
- `src/world/window.js`: the shared wind field — a slow seeded wander plus
  the fire event scheduler's gust vector (smoothed, ~0.3 s response), so the
  snow drift shares the fire's rare gust events. `windowInfo().snow` now
  reports `{layers, flakes, speeds, clock, wind, gust}`.
- `src/config.js`: `snow.fallSpeeds` (far→middle→near, the parallax order).
- `src/main.js` / `src/world/cabin.js`: pass the run seed to the window and
  pass `events.gustVec.x` into `window.update()` in the frame loop and
  `step()`.

What the screenshots should show:

- `snow-close` (cam=window): snow drifting through every pane in three
  visible depth sizes/softnesses against the night sky and moon halo; the
  lower-left pane reads textured (measured 1.29 vs 0.06 wanted) while the
  wide window region stays dark (mean rgb(37,37,57), no white-out).
- `snow-room` (design camera): snow visible through the window from the
  default view (region texture 2.68 vs 0.08 wanted), fire and room unchanged.
- Comparing the same view at two sim times (t=14 vs t=16, same seed) the
  flake patterns differ: the flakes advance with simulated time.
- `harness check --all`: PASS; frame time median 2.7–3.0 ms (limit 16.7).