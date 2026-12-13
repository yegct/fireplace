Result: more work

I compared the attached shots (the default view and the t001–t004 regression
frames, cross-checked against `shots/` and zoomed crops) with DESIGN.md and
the definition of done.

## What is clearly there and working

- **Composition (§3):** the stone chimney breast and firebox fill the
  left-centre (opening ≈40% of frame width), the 2x3 window sits upper-right
  at about a quarter of the frame width and stays unobstructed by mantel,
  sign and glow, the sign is centred over the fireplace, and the heavy timber
  mantel and stone hearth are present. Letterbox bars top and bottom in the
  dark cabin colour. The layout matches the §3 sketch, and the fire is
  unambiguously the subject of the picture.
- **Fire (§5):** in every frame the flames are tall, organic and clearly
  simulated: licking tongues, a white-hot core grading through yellow and
  orange to red edges, rising spark/ember columns, grey soot plumes above the
  tips, strong bloom and a gentle vignette. The fire as a whole delivers.
- **Window (§7):** cool blue night sky, moon with halo, pine silhouettes,
  three apparent flake sizes (parallax layers read), and a faint light
  dusting along the pane bottoms — matching "the window starts lightly
  dusted" (§10).
- **Sign (§8):** "Merry / Christmas" is legible in the default view (dark
  distressed lettering on a fire-lit plank — low contrast but readable), and
  thin rope-like hangers are present at the plank's top corners (clear when
  brightened; subtle at 100%).
- **Controls (§9):** the help overlay is shown at open, styled warm-on-dark
  wood, sits in the lower-left corner without covering fire, window or sign,
  and lists all keys.
- **Process:** all 18 tasks report done, the final check run reports 0
  failures, and the median frame time is 5.5 ms against the 16.7 ms budget.

Things I checked and decided are *not* defects: the very dark right-hand wall
(the palette asks for a dark room with dark corners; log profiles and the
warm falloff are still readable), the letterbox (intended, per the approach's
discussion.md override), the sign's low lettering contrast (legible, and
distressing is requested), and the faint pane dusting (present and meant to
be light).

## Visible defects (why "more work")

1. **The firebox base is a flat, washed-out sheet with a dead-straight edge,
   and the logs do not read.** In `default.png`, `t002-default.png` and
   `t004-fire-glow.png` alike, the base of the fire shows a pale,
   desaturated band whose top edge is a perfectly straight horizontal line
   spanning most of the firebox width (in `default.png` roughly x 280–560,
   y ≈ 405–435), sitting over a blown-out white glow. No flame behaviour
   produces a razor-straight full-width boundary; it reads as a quad/mask or
   exposure edge of the front flame layer — exactly the "flat sheet" that
   DESIGN §5.3 says the two-layer scheme must avoid ("flames licking around
   the front of the logs, instead of a flat sheet"). Beneath it the logs are
   unreadable: no charred-cylinder silhouettes or bark texture, just one
   small dark fragment with glowing cracks whose silhouette is a triangle
   rather than a log (§5.5 and done #4 ask for irregular cylinders with
   bark→char textures and glowing cracks; done #2 asks flames to part around
   the logs). At 100% zoom the washed band and hard edge are noticeable in
   the hero area of the scene.

2. **No visible window sill — and no observable sill snow.** Below the
   window frame the wall measures a mean luminance of ≈10/255,
   indistinguishable from the surrounding dark log wall (measured on
   `default.png`, rows y ≈ 260–300 under the window), and no sill shelf is
   discernible in any frame. DESIGN §4 lists the sill as part of the window;
   §7 and done #7 require snow to accumulate as a heap on the sill that rises
   over time and melts back from the room-facing side. From the fixed
   default camera that behaviour can never be seen: the sill is effectively
   missing from the picture the owner first gets.

## Tasks

Added to `worklist.md`: **t019** (fix the flat sheet at the firebox base and
make the logs read, 2 h) and **t020** (make the sill and its snow visible in
the default view, 1 h). Nothing else in the design is missing or broken
enough to justify more work; if these two land, the demo matches the design
in the view the owner sees first.