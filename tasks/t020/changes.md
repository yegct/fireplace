# t020 changes: the window sill and its snow are visible in the default view

- The sill shelf now reads below the window frame in the fixed default view.
  The sill boards and front lip carry their own timber tints (shelf lighter and
  warmer, lip darker as the shade line under a protruding shelf) plus a worn
  bright nose strip along the front top edge, so the shelf silhouette stands
  off the dark log wall instead of matching it.
- Two short-range lights hug the shelf (CONFIG.light.sill): a cool skylight in
  front of the glass above the sill (the night sky's, constant) and a warm
  bounce of the fire on the sill's room-facing side, scaled by the fire-glow
  envelope so it dims with the fire. Both are tight: the wall below the window
  stays at room darkness (~10/255) while the shelf reads lit.
- The snow heap mesh now sits on the exposed shelf in front of the frame's
  bottom board. Before, the slab was buried in the frame geometry and hidden
  behind the frame's bottom edge from the fixed camera, so no dusting was
  visible at all; the heap's height map is also a little taller so its
  room-facing face is a readable band from this camera, and the opening
  dusting level rises 0.06 -> 0.12 so the first frame shows a snow line.
- Screenshots: `sill-default` shows a pale snow band on a lit shelf under the
  frame, clearly brighter than the wall below it; `sill-grown` (three simulated
  minutes) shows a visibly thicker heap and more snowed glass. The snow reads
  warm on the fire side and cool under the skylight - honest lighting, not a
  tint bug. Close window views (t009/t011) show the heap resting on the shelf.
- Checks: `harness check --all` PASS. Both t020 views pass with wide margin
  (shelf +31 and grown +41 brightness over the wall below; want +8 / +10).
  Regression views unaffected; frame times ~6 ms at 1920x1200.