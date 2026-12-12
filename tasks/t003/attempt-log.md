# Attempt log: t003 — Procedural cabin materials (attempt 1)

- Read AGENTS.md, approach.md, plan.md, checks.json, cabin.js, main.js,
  machine profile. Plan: new src/world/materials.js (canvas textures: log
  grain/knots/contact-groove height->normal, tileable Worley fieldstone with
  mortar -> normal, timber, iron, soot), assign to existing cabin geometry
  (no layout change), per-row texture clones for the log cylinders (u =
  circumference wraps once so the contact grooves at u=0.25/0.75 stay aligned;
  v repeat scales with row length), stone material clones per box sized to the
  box, materialInfo() on window.__demo, ?cam=wall preset applied AFTER
  buildCabin (cabin layout unprojects through the default camera).
- Note: log rows overlap (pitch 0.42 < 2r 0.48), so "chinking" shading comes
  from darkened/grooved bands at the top/bottom of each log texture where the
  neighbouring row intersects, plus the dark backing plane at the cuts.- First build: all measures passed except wall-closeup texture (0.125 < 0.2):
  value noise clusters near 0.5 so modulations were ~invisible. Fixed with a
  sharpen() spread + bark-crack lines + deeper contact grooves; closeup now
  0.35, materials regions 0.7-2.3.
- Log texture u = circumference, v = length: first crack noise had the axes
  swapped (vertical cracks across the logs); now fbm(u*26, v*5).
- Box UVs are 0..1 per face, so one material repeat smeared stones on side
  faces: now scaleUVs() bakes world-scale tiling per face group (+x,-x,+y,-y,
  +z,-z) into the geometry; materials tile once per UV unit.
- Striped band at the firebox inner edges was z-fighting: the inner planes
  were exactly coplanar with the breast boxes' inner faces; nudged the planes
  1 cm into the recess.
- cam=wall preset moved to (1.8, 0.75, 2.4) looking at (1.8, 0.8, 0): at
  x=3.6 the wall was far from the placeholder light and read flat; closer to
  the lit side the point light gives centre-bright/seam-dark roundness.
  Closeup texture 0.35 -> 0.53, brightness 24.3.
- t002-default regression "firebox interior is darker than the wall" failed
  at 4.8 below (needs 6): this task's fieldstone hearth (part of the measure's
  region) is brighter than the flat placeholder it replaced. Fixed inside this
  task's palette choice: hearth stones tinted 0x6b6459 (fire-shadow slab).
- Trimmed cabin.js 438 -> 363 lines by moving the shellInfo projection into
  src/world/shellinfo.js and compressing comments.
- Final: harness check and harness check --all both PASS; frame time ~0.9-1.0
  ms at 1920x1200. Screenshots reviewed: logs read as rounded rows with
  chinking, breast/hearth as fieldstone, mantel grained, firebox soot-dark.
