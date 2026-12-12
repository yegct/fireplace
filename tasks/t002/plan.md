# Plan: t002 — Cabin shell blockout and fixed camera framing

- Replace t001's placeholder quads with real shell geometry in `src/world/cabin.js`:
  horizontal log wall (rows of round logs), floor, stone chimney breast slightly left of
  centre, deep firebox with a soot-blackened back wall, stone hearth in front, heavy timber
  mantel over the opening, iron grate inside the firebox, window opening upper right
  (dark cool placeholder fill until t009). Flat dark materials plus one dim static light
  so the shapes read; procedural textures and fire light come later.
- Camera: fixed perspective at eye level facing the wall on the 16:9 stage; letterbox
  logic untouched. Fireplace, window and sign area stay inside the safe rectangle.
- `window.__demo` gains `camera()` (position) and `shellInfo()`: stage-fraction
  `cx/cy/w/h` (cy from the top) of `firebox`, `window`, `mantel`, `breast`, plus `parts`
  naming `wall, floor, breast, firebox-back, hearth, mantel, grate, window-frame`.
- Risk: flat dark materials make surfaces hard to tell apart; keep the firebox interior
  clearly the darkest shape and the window a distinct cool dark so comparisons hold.
- Result: the default view shows the §3 composition — breast left of centre with a dark
  opening ~40-45% of frame width, mantel above it, hearth below, window upper right at
  ~quarter width, floor at the bottom — no placeholder quads left.