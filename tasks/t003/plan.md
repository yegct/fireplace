# Plan: t003 — Procedural cabin materials

- New `src/world/materials.js`: canvas-generated textures at startup — round-log
  wall (height map → normal map, chinking grooves, knots, grain, weathering),
  fieldstone with mortar joints + normal map for breast and hearth, timber grain
  for the mantel, dark iron for the grate, soot-blackened firebox back — assigned
  to the existing cabin geometry (geometry and layout unchanged).
- Strengthen the existing warm placeholder light so the normal-mapped grooves and
  stone joints shade visibly (t008 replaces it with the fire light). Palette stays
  dark warm browns and ambers inside.
- Expose `window.__demo.materialInfo()`: per part (`wall`, `breast`, `hearth`,
  `mantel`, `grate`, `firebox-back`) `{map, normalMap}` booleans plus `sootBack`;
  add check-only URL param `cam=wall` placing the camera close to the log wall.
- Risk: normal-map strength and tiling scale must read at 1280x720 without
  breaking the frame budget — keep canvases modest and mipmapped.
- Result: default view shows shaded round log rows with chinking, stacked
  fieldstone breast and hearth, timber mantel, black firebox back; the wall
  close-up shows the log profiles; frame time stays within budget at 1920x1200.