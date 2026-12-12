# Changes: t003 — Procedural cabin materials

- New `src/world/materials.js`: every cabin surface is a canvas texture built
  at startup from fixed seeds (never `?seed=`): the log patch carries grain,
  knots, bark cracks, weathering and dark chinking grooves at the top/bottom
  contact lines, converted from a height field to a normal map; fieldstone is
  a tileable Worley cell pattern (domed stones, recessed mortar joints) with
  its own normal map; plus timber grain, mottled iron and streaked soot.
  All patterns tile; colour maps are tagged sRGB, normal maps left as data.
- `src/world/cabin.js`: the flat shell materials are replaced by these,
  geometry and layout untouched. World-scale tiling is baked into each mesh's
  UVs per face (`scaleUVs`), so stones/grain keep the same size on every face
  and box; log rows clone the texture pair per row (u wraps the circumference
  once so the contact grooves stay aligned, v tiles with the row length and a
  per-row phase offset). The firebox inner planes were nudged 1 cm into the
  recess — they were exactly coplanar with the breast boxes' faces and
  z-fought into striped moire. The hearth stones are tinted darker (they sit
  in the fire's shadow), and the warm placeholder light is stronger so the
  normal-mapped grooves and joints shade visibly (t008 replaces it).
- New `src/world/shellinfo.js`: the stage-fraction projection helpers moved
  out of cabin.js to keep it under the line budget; `shellInfo()` unchanged.
- `window.__demo.materialInfo()` reports per part (`wall`, `breast`, `hearth`,
  `mantel`, `grate`, `firebox-back`) `{map, normalMap}` plus `sootBack`.
  New check-only URL param `?cam=wall`: camera close to the log wall right of
  the breast, on the lit side of the room.
- Screenshots: the default view shows shaded round log rows with chinking
  grooves, stacked fieldstone breast and hearth, grained timber mantel, dark
  firebox with soot-blackened back and iron grate; the wall close-up shows the
  rounded log profiles, contact grooves, knots and grain; frame time stays
  ~1 ms at 1920x1200.