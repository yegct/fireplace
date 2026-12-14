about: t018
A surviving top log floats when the bottom logs leave the grate. The three
grate slots are fixed per log for its life (src/fire/logs.js: slots at
grate.topY + R bottom, + R*2.7 top), and a spent log collapses and is removed,
freeing its slot number — but nothing moves a surviving log down. Once both
bottom logs are spent and gone, the top log hangs in mid-air with empty space
under it (any 3-log fire, auto or not).

DESIGN.md §5.4 calls for this ("as lower logs burn away, upper logs settle and
tilt"): when a lower slot empties out from under a surviving top log, drop the
top log into the freed bottom slot (first or second — implementer's choice,
e.g. the first free one), reusing the existing drop/settle animation and its
landing spark burst (the dropping/restY machinery already exists). The log
keeps its mass/ignition/phase; only its slot and rest height change.