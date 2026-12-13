Decision: correct the check

The dispute is right. The three failing measures are absolute chroma
floors (`minDiff [[0, 2, 8]]`, mean red minus blue at least 8) on the
dim far-right wall region (0.72, 0.5)-(0.96, 0.78), calibrated on the
pre-tone-map pipeline, where the wall read R-B 10 with a margin of two.
t013 is required by its task text and DESIGN.md §5.7 to apply an
ACES-like tone map at the present pass, and a filmic toe compresses
displayed chroma in dark regions: measured across the three views, the
wall reads R-B 1 at exposure 1.0, 3-6 at the shipped 1.75, 8-11 at 3.2.
No correct implementation of the post chain can reach 8 at a
design-faithful exposure.

Exposure is the only in-task lever and it is not free. At 3.2 the room
renders well brighter than every accepted look - DESIGN.md §6 fixes the
palette at "dark, warm browns and ambers" with nothing else bright
competing with the fire - and `t009-window-night` lands at exactly 8,
zero margin against flicker. The vignette and grain are chroma-neutral;
spilling more warm bloom onto that wall washes the flames (the plan
names that risk); the light rig belongs to t008. A recalibrated absolute
floor cannot be made robust either: post-map the warm signal is 3-6
against <= 1 for a cool-fill-only wall, so any floor (2 or 3) leaves at
most one brightness level of margin. The absolute-floor form is what
broke when the mandated pipeline changed under it.

The correction for earlier tasks' regression measures is retirement,
not a new threshold: `checks-proposed.json` only replaces t013's own
checks, and all three of those views pass untouched. So
`tasks/t013/retire.json` retires the three single measures:
`t008-shell-lit` "the right log wall receives warm light",
`t008-tracks-h` "the wall beside the fireplace carries warm light" and
`t009-window-night` "the room beside it stays warm from the fire".

The feature itself is intact and still protected. The screenshots show
the warm-brown firelit wall beside the cool window and cool corners;
the same views keep warmth measures that pass with wide margins
(shell-lit's mantel at R-B 84 against a floor of 10, tracks-h's firebox
at R-B 156 against 30), and t008-shell-lit from the same viewpoint
keeps the mantel measure covering "the fire lights the room warmly".
Verified with `harness check --draft tasks/t013/checks.json --view
shell-lit,tracks-h,window-night`: the three views run with the retired
measures gone and every remaining measure passing.
