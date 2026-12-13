# t010 plan: falling snow

- Add the snowfall of DESIGN.md §7 to the outdoors offscreen scene in
  `src/world/window.js`: three instanced flake layers (far, middle, near —
  far smaller, slower, blurrier), positions integrated in the vertex shader
  from the sim clock plus a shared wind uniform (slow wandering plus the
  rare gusts the fire's event scheduler already fires) plus per-flake
  wobble. No per-flake CPU work; constant modest density.
- Extend `windowInfo()` with `snow: { layers, flakes: [nFar, nMid, nNear],
  speeds: [fall speed far→near], clock, wind: [x, y], gust }` so checks can
  probe the layers, their parallax order, the clock the shader integrates
  from and the wandering wind.
- Risks: far flakes going sub-pixel in the small 256 px-tall outdoors
  target; flakes washing the cool night out (t009's kept views measure the
  glass as blue and textured — modest density must keep those passing);
  additive/transparent sorting against the sky quad.
- Result: through the glass, snow drifts down in three depth layers with a
  slow wind; the window region reads textured against the clear night sky,
  in the close view and from the design camera.