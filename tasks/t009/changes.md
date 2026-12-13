# t009 changes: window frame, glass and the outdoors

- New `src/world/window.js`: the window is now real geometry — timber frame
  boards around the wall opening, one vertical mullion + two transoms giving
  2x3 panes, a sill board with front lip, and a glass plane. Boards use the
  cabin's timber texture with world-scale UV tiling; no coplanar faces.
- Outdoors: a separate tiny scene (one shader quad: blue-violet sky gradient,
  sparse twinkling stars, moon disc + halo, faint horizon glow, two rows of
  soft distant pines, dark snowfield) rendered to a small ~328x256 half-float
  target and sampled by the glass as an unlit MeshBasicMaterial. The outdoors
  scene has no lights and shares none with the main scene, so the view stays
  cool and blue regardless of the fire; the target re-renders whenever
  simulated time advances (clouds drift, stars twinkle).
- `cabin.js` drops the emissive placeholder fill and flat frame boxes,
  delegates to buildWindow, and exports `windowWorld` + the handle; the frame
  boards keep the `window-frame` part name for shellInfo().
- `main.js`: check-only `?cam=window` preset (faces the window so frame +
  glass fill ~80% of view height — the plan asked for this in approach.md,
  which this session may not edit); `windowInfo()` on `window.__demo`
  (`glass`, `sill`, `panes: [2,3]`, `glassShowsOutdoors`,
  `outdoors: {rendered, targetSize, renders, fireLit}`); outdoors update
  hooked into the frame loop and `step()`.
- Screenshots: default view shows the framed mullioned window upper-right with
  a cool night (moon, stars, pine line) against the warm firelit room; the
  close view shows frame, mullions, sill and the night outdoors plainly; with
  no fire the window still reads brightest in the cold dark room.
- Checks: `harness check` and `harness check --all` PASS; frame time ~2.9 ms.