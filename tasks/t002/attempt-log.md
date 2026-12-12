# Attempt log: t002 (attempt 1)

- Read AGENTS.md, DESIGN.md, approach.md, machine profile, plan, checks.
- t001 state: orthographic placeholder stage (4 flat quads) in main.js.
  t001 kept views = clock + letterbox (must keep passing); its default
  placeholder view is NOT kept, so replacing the quads is safe.
- Plan: perspective camera (30 deg vfov) at (0, 1.7, 6.4) looking at
  (0, 1.1, 0) — eye level, slight downward pitch so the floor/hearth strip
  reads. Shell built in src/world/cabin.js; layout authored in stage
  fractions and converted to world units by unprojecting through the camera,
  so §3 composition holds by construction. shellInfo() projects the built
  geometry back to fractions.
- Target fractions (probes): firebox cx 0.40 w 0.40 h 0.43 (opening on the
  breast front z=0.4); window cx 0.81 w 0.26, cy 0.22 h 0.36; mantel above
  the opening; breast top above the frame top (flue headroom).
- Locked regions to satisfy: firebox interior region x 0.28-0.52 /
  y 0.55-0.85 darker than wall by 6 (opening must cover it; the band below
  the opening bottom shows the hearth top — still much darker than wall on
  average, but watch it); window region x 0.70-0.88 / y 0.08-0.36 differs
  from wall by 4 (cool fill + slight emissive).
- Mantel/breast must not occlude the window: breast+mantel right edges stay
  left of fx ~0.68 (window hole left edge). Overhang 0.35 world units.
- Next: write cabin.js + rewire main.js, build, measure, tune.
- v1 build: log wall stood in front of the firebox recess (logs visible
  through the opening) and the room was too dark. Fix: split log rows around
  every opening their band crosses (window AND firebox), so the wall has real
  holes; lit the recesses' interiors with near-black albedos.
- v2: firebox region dark (14.2) but wall reference too dark (11.9): the
  hemisphere fill contributes little on dark albedos (diffuse /pi). Raised
  hemi 0.9 -> 3.5, moon fill 0.5 -> 0.7, log albedo a touch lighter, hearth
  and firebox albedos darker, point light moved back/up so it does not wash
  into the opening. v3 measured: firebox region 11.6 vs wall 19.4 (7.8 below,
  want 6+), window differs by 42 (want 4+), all 10 probes ok.
- `harness check` and `harness check --all`: RESULT: PASS (banked
  f002c01711). Looked at default-annotated.png and t001-letterbox.png:
  §3 composition reads — breast left of centre with dark opening and grate,
  mantel above, hearth below, window upper right unobstructed, log wall and
  floor; bars flat at 1920x1200. Done.