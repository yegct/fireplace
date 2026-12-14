# Worklist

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
