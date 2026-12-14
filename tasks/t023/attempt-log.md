# t023 attempt log (attempt 1)

- Read AGENTS.md, approach.md, LESSONS.md, machine profile, tasks/t023/plan.md
  and checks.json. Source: src/fire/logs.js (slots, drop/settle, collapse/removal),
  main.js (`__demo` surface), config.js (burn rates), heat.js (logOutput).
- Implemented in src/fire/logs.js:
  - per-log `yaw` target + per-substep ease of mesh x/z/yaw toward the slot
    (no-op for logs already in place), so a re-slotted log slides into its new
    slot while it falls instead of jumping;
  - after the spent-log removal loop: a surviving log with no slot strictly
    below it occupied (bottom slots rest on the grate and never float; spent/
    collapsing logs excluded) is re-slotted into the lowest free slot — slot,
    x, z, yaw, restY change; mass/ignition/phase/char untouched; `dropping`,
    `landed=false`, `vy=0` reuse the existing drop physics, so the landing
    spark burst + thud fire as for a placed log;
  - `state().logs[i].y` and `slotInfo()` (three slot rest positions) added;
    `window.__demo.slotInfo` exposed in main.js.
- `harness check --view settle`: ALL 8 probes + both regions passed on the
  first run (grate band texture 9.66, R-B 78; flames R-B 180). Annotated shot
  shows the survivor resting at grate height with flames above, no floating log.
- Scratch draft (scratch/t023-settle-visual.json) to see the transient drop:
  loop-step until `logs.length === 1`, then +0.12 s → log visibly above the
  coal bed mid-fall; +0.3 s → landed on the grate. Both probes true.
  Learned: a first version of the loop with step(0.25) overshoots the 0.26 s
  fall inside the terminating call (probe false); step(1/30) fixes the timing.
  Also: the harness gives a `js` action a 15 s wall-clock wait — a 4000-iteration
  in-page step loop reports "did not finish within 15 s" but the page keeps
  running and the later actions/probes still evaluate (draft still produced
  both screenshots). Keep in-page loops short; each step() renders a frame.
- Next: full `harness check`, then `--all`, then changes.md.
- Full `harness check`: RESULT PASS (startup 1.7 s, frame median 5.83 ms);
  `harness check --all`: PASS on all 42 regression views. State banked.
- LESSONS.md: added the 15 s js-action wait fact. changes.md written. Done.