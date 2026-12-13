# Worklist

## t019: Fix the flat, washed-out sheet at the firebox base

Estimate: 2 h
Depends on: none

In the default view (and every regression frame with the fire lit —
`default.png`, `t002-default.png`, `t004-fire-glow.png`) the base of the
fire shows a pale, desaturated band with a perfectly straight horizontal top
edge spanning most of the firebox width, over a blown-out white glow. A
razor-straight full-width boundary is a geometric edge (the front flame
layer's quad extent, or a mask/exposure boundary), not flame behaviour —
it is the "flat sheet" that DESIGN §5.3 explicitly says the two-layer
scheme must avoid. Underneath it the logs do not read: no charred-cylinder
silhouettes or bark texture, only one small dark fragment with glowing
cracks whose silhouette is a triangle rather than a log.

What to do: find what draws the straight-edged sheet at the firebox base and
make the front flame layer read as dimmer, warped tongues that part around
the logs instead of a flat sheet; restore log readability at the base —
charred cylinder silhouettes with bark→char texture and glowing cracks, no
flat slab, and the odd triangular fragment fixed so it reads as part of a
log. Keep the HDR blown-out core and bloom (that is intended); the fix is
about the flat sheet and the unreadable logs, not about dimming the fire.
Done when, in the default view at 100%, no straight horizontal boundary
crosses the firebox base, the front flames show organic warped edges over
the log area, and the bottom logs read as charred cylinders with glowing
seams.

## t020: Make the window sill (and its snow) visible in the default view

Estimate: 1 h
Depends on: none

The window sits upper-right with falling snow and a faint dusting at the
pane bottoms, but below the frame the wall renders at mean luminance ≈10/255
— the same as the surrounding dark log wall — and no sill shelf is
discernible in any default-view frame. DESIGN §4 lists the sill as part of
the window, and §7 / done #7 require snow to accumulate as a heap on the
sill that rises over time and melts back from the room-facing side. With
the sill invisible from the fixed default camera, that behaviour can never
be seen by the owner.

What to do: make the sill read in the default view — light it (cool
skylight from the glass above plus a warm bounce from the fire), give it a
readable material and edge so its shelf silhouette is distinguishable from
the wall behind it, and make the initial light dusting on the sill legible
so the growing heap is observable from the default camera. Done when, in
the default view, a sill shelf is visible below the window frame (clearly
brighter than the wall behind it) and snow coverage on the sill is visible
from the start and grows over the first minutes (observable with the debug
timescale).
