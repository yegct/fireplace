# Changes: t002 — Cabin shell blockout and fixed camera framing

- `src/world/cabin.js` (new): the §3 composition as real geometry with flat
  dark materials — rows of horizontal log cylinders with a dark backing
  (split around the window and firebox openings so the wall has real holes),
  floor plane, stone chimney breast slightly left of centre (pillars, lintel
  with flue headroom above the frame top, base), deep firebox recess with
  soot-blackened back wall and dark sides/top/floor, stone hearth slab in
  front, heavy timber mantel over the opening, iron grate (rails + cross
  bars) on the firebox floor, and the window opening upper right with a
  timber frame, sill and a cool dark placeholder fill (until t009).
- Layout is authored in stage fractions and converted to world units by
  unprojecting through the camera, so the composition holds by construction;
  `info()` projects the built geometry back for `shellInfo()`.
- `src/main.js`: the t001 orthographic placeholder quads are replaced by a
  fixed perspective camera (30° vfov, eye level 1.7 m, slight downward pitch
  so the floor/hearth strip reads) on the 16:9 stage; letterbox logic and the
  test contract unchanged. `window.__demo` gains `camera()` (position) and
  `shellInfo()` (stage-fraction rects + parts list).
- Lighting: one dim static placeholder setup (hemisphere fill, warm point in
  front of the hearth, faint cool directional from the window side) so the
  blockout reads; the fire light replaces this role in t008.

Screenshots: the default view shows fireplace left of centre with a dark
firebox opening (~41% wide, ~43% high) and grate, mantel above it, hearth
below, stone breast reaching past the frame top, cool window upper right
unobstructed, log wall and floor; the 1920x1200 view keeps flat dark
letterbox bars around the stage.