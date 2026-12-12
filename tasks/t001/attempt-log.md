# Attempt log: t001 (attempt 1)

- Read AGENTS.md, DESIGN.md, approach.md, plan, checks, machine profile.
- Plan: orthographic 16x9 world-unit stage, canvas sized to the largest 16:9
  rect in the viewport and centred (body background = wall colour = bars);
  4 flat dark MeshBasicMaterial quads (breast, firebox, window, sign) at the
  §3 positions; CONFIG in config.js; mulberry32 in prng.js; test contract in
  main.js (harness=1 gates real time; step() = ceil(s*60) substeps of 1/60).
- Quad layout chosen so each locked region contains its quad fully and the
  wall corner sample (top-left 10%) stays pure wall.
- Next: write src files, build, run check, look at screenshots.
- Build OK; check FAIL on one generic measure only: "default view is nearly
  blank (brightness std. dev. 7.3, need at least 8)". All 4 views' own
  measures passed (ready/frame/clock/letterbox/params). Fix: raise contrast —
  wall 0x241a12 -> 0x33251a, quads darker (firebox near-black), window a
  lighter cool blue. Measured std 10.6 after the change (hand estimate 10.6).
- `harness check` and `harness check --all`: RESULT: PASS. Looked at
  default-annotated.png and letterbox-annotated.png: blockout reads as §3
  (fireplace left of centre, window upper right, sign above it), bars flat
  and dark at 1920x1200, clock/params probes pass. Done.