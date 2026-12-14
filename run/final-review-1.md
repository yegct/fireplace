Result: more work

## What the shots show

The build matches DESIGN.md closely everywhere else:

- **Composition (§3):** the stone breast + hearth dominates the left-centre
  (well over half the display), the firebox opening sits slightly left of
  centre, the window is upper-right at ~a quarter of the frame width and
  unobstructed, the sign is centred over the fireplace, and the 16:9 stage is
  letterboxed with the dark cabin colour (visible in `default.png` and
  `t001-letterbox-annotated.png`).
- **Fire (§5):** bright, HDR-bloomed flames with rising sparks and glowing
  log beds; the flame shape differs between shots (two-log state), so it is
  not a loop. Regression checks confirm the glow is warm and the firebox
  outshines its surroundings (`t004-fire-glow-annotated.png`: firebox mean
  rgb(204,150,49) vs. area rgb(27,12,9)).
- **Window (§7):** cool blue night sky, moon, stars, three sizes of falling
  flakes, pine silhouettes and horizon glow — a clean warm-inside/cold-outside
  contrast (`window` zoom of `default.png`; `t002-default-annotated.png`
  confirms the opening stands out from the wall).
- **Cabin materials (§6):** log profiles, mantel timber grain and hearth
  stones all read correctly (`t003-materials-annotated.png`,
  `t003-wall-closeup-annotated.png`: "close wall is lit, not black").
- **Controls (§9):** the keyboard overlay is shown at open, sits in the lower
  left without covering the fire, window or sign, and lists the keys.
- **Checks/perf:** all final views pass (0 failures), median frame time
  ~5.9–6.1 ms at 1920x1200, well under the 16.7 ms budget.

Things I deliberately do **not** flag: the stylised bright-yellow mortar
edges on the stones (a consistent aesthetic choice present in every accepted
shot; the design does not pin mortar brightness), the extra `A` auto-feed key
and the small mantel photo (planned, completed tasks t018/t021/t024, not
design violations), and the very dark right-hand wall corner (expected at
H ≈ 0.65 per §5.6 "a one-log fire leaves the corners dark", and the log
profiles are still discernible there per the t003 checks).

## The visible defect: the sign is not legible in the default view

The sign is one of the three main objects named by the design ("a roaring
fire, a snowy window … and a small hanging 'Merry Christmas' sign"), and the
review criterion is that main objects must be well lit and not dark. In the
default view it is the one main object that is not:

- The lettering is dark brown on dark wood. Measured from `shots/default.png`:
  letter strokes in the "Christmas" line sit at luminance ~11–15 against lit
  plank at ~30, and the whole sign area averages luminance 22 versus ~42 for
  the scene as a whole.
- At 1x, "Christmas" is only just discernible and the upper "Merry" line is
  nearly illegible — it reads as a dark smudge. Even a 2.5x brightened crop
  barely resolves "Merry".
- The sign looks like it sits in its own shadow: the fieldstone around it and
  the mantel beam below are warmly lit, so the dark plank reads as a lighting
  inconsistency, not as mood. DESIGN.md §8 asks for a *legible* sign that
  "receives the fire's warm, flickering light", and the definition of done
  repeats "legible distressed 'Merry Christmas' plank".
- The rope/chain hangers (§8, "a rounded rope or chain hanger at each end")
  exist in the scene but are effectively invisible at this exposure.

This is exactly the "dark against the light / not well lit" case the review
is meant to catch, it is what the owner sees in the first frame, and the fix
is a bounded source change (light the sign face and/or raise letter contrast),
so it goes on the worklist as t025.