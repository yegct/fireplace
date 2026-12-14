# t020 plan: make the window sill (and its snow) visible in the default view

- The sill board and heap slab meshes exist (t009/t011) but render at wall
  luminance (~10/255) from the fixed camera: no shelf reads below the frame.
- Changes: light the sill shelf (cool skylight from the glass above plus a
  warm bounce from the fire), give the sill board and its front edge a
  readable material so the shelf silhouette stands off the dark log wall, and
  make the initial dusting/heap legible from the default camera (the heap's
  room-facing front edge is what the camera can see; it must catch light).
- No change to window layout or to the snow sim: the heap scalar already
  grows over minutes and melts from the room side; only its visibility changes.
- Risk: spill light onto the wall below the window could wash the t009 kept
  measure "the room beside it stays warm from the fire"; keep the new light
  tight to the sill shelf.
- Result: in the default view a brighter shelf band sits below the window
  frame with visible snow dusting from the start; after a few simulated
  minutes the heap is visibly bigger/brighter while the fire still burns.