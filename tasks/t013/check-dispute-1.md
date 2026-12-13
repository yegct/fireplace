# t013 check dispute: the dim-wall warm-chroma measures

Three regression measures, all the same region and threshold, fail under
t013's tone mapping:

- `t008-shell-lit` / "the right log wall receives warm light"
- `t008-tracks-h` / "the wall beside the fireplace carries warm light"
- `t009-window-night` / "the room beside it stays warm from the fire"

Region (0.72, 0.5)-(0.96, 0.78), `minDiff [[0, 2, 8]]` (mean red minus mean
blue at least 8).

## Why no correct result can pass

t013 is required to apply an ACES-like tone map at the present pass (task
text; DESIGN.md §5.7). A filmic roll-off curve has a near-black slope of
about 0.21 and a knee that lifts brighter channels more than dark ones, so
at the linear light levels this wall receives (fire light grazing the logs at
a distance plus the cool fill, linear ~0.005-0.02) the displayed colour loses
roughly half its chroma through the curve, at any exposure. The measure's
floor of 8 was calibrated on the pre-tone-map pipeline, where it already had
a margin of two:

| build | region mean | R-B |
|---|---|---|
| t012 baseline (no tone map) | [15, 9, 5] | 10 (want 8) |
| t013, exposure 1.0 | [9, 8, 8] | 1 |
| t013, exposure 1.75 (shipped) | [12, 9, 8] | 4 |
| t013, exposure 3.2 | [20, 11, 9] | 11 (passes, see below) |

Exposure is the only lever that moves this number, and it is not a free one:

- At 3.2 the measure passes only in `t008-shell-lit` and `t008-tracks-h`;
  `t009-window-night` lands at exactly 8 — zero margin.
- At 3.2 the whole room renders about two stops brighter than any accepted
  look: the stone breast reads pale grey-beige and the floor a light tan,
  against DESIGN.md's "dark warm browns / ambers inside" and the screenshots
  every earlier task was accepted with. That is not a correct implementation
  of this task's post chain bent to fit the measure; it is the measure bending
  the feature.
- At the shipped 1.75 every other measure passes with wide margins (the
  kept dark-region floors read 2-8x their thresholds; the warm firebox
  measures keep R-B 145-153; frame time 5.5 ms of 16.7).

## What the screenshots show at 1.75

The right log wall is visibly warm-brown firelight beside the cool blue
window and the cool-fill corners — the fire does light that wall, and the
region is not neutral or cold; its absolute display chroma is simply below a
floor that was set before anything tone mapped the frame.

No other in-task lever reaches it without distortion: the vignette and the
grain are neutral (no chroma change), and spilling more warm bloom onto that
wall would wash the flames (the plan names that risk). The cool fill itself
belongs to t008's light rig, outside this task.

## What the check should say instead

Any one of:

1. Recalibrate the floor to the post-tone-map pipeline: `minDiff [[0, 2, 3]]`
   — the wall still reads warm (R-B 4 at the shipped exposure, 10-13 at any
   brighter one), and the measure keeps catching a wall lit only by the cool
   fill (which reads R-B <= 1).
2. Replace the absolute floor with a comparison, e.g. the wall region
   `differsFrom` a cool-fill corner of the same room, so it survives future
   exposure/curve changes.
3. Retire the three measures: t013's tone map remaps every displayed colour,
   and these were calibrated against the un-tone-mapped frame.