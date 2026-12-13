# t018 attempt log

## Analysis (before coding)

- Task needs a scheduler that adds logs on randomized delays/counts within the
  three-slot cap; `A` toggles it; `state().auto / .autoNextAddIn / .autoAdds`
  per the plan.
- **Key finding:** spent logs currently stay in their grate slot forever
  (logs.js keeps them as "coal remnants"; `logs.length` never drops). Indefinite
  burning is impossible that way — slots never free. DESIGN.md §9: "There is no
  remove-log key: logs leave by burning"; §5.4: spent logs collapse "and add to
  the ash and coal bed". The t018 check's "no long spell without logs"
  (`n === 0`) only makes sense if logs leave. => implement removal: after the
  collapse animation a spent log's mesh is disposed and it leaves the fuel
  model; its slot frees.
- Regression risk: kept view **t007-grows** (dying preset, add 2 logs, step 90)
  probes `logs.length === 3`. The dying log (mass ~0.18) burns out at ~70-80 s
  (rate rises with H as the fresh logs catch), so with removal the view ends at
  2 logs and that one probe fails. Plan: measure it; if it fails, dispute that
  single measure (this task's feature changes what it sees). Other kept views
  with long runs (t008-tracks-h 150 s dying, t011-snow-* 120 s, t017-audio-roar
  103 s, t006-logs-burn 62 s) have no log-count probes or no burn-down in range
  (checked all checks.json for steps >= 60 and preset= logs.length probes).
- Scheduler design (src/fire/auto.js, shared seeded rng):
  - delays keyed to fire state at scheduling time: refuel [15,75] s when no
    live log (or mass < 0.3), maintain [50,140] s at 1-2 live, full [110,260] s
    at 3 live; retry [15,45] s when an add attempt finds all slots occupied.
  - add count: rng.int(1,3) capped by free slots ("three fresh logs" possible).
  - ember cap: while no live log, the timer never exceeds 70 s, so the ember
    state stays far under the design's "couple of minutes".
  - toggle on: reset add counter, schedule first delay immediately (check wants
    autoNextAddIn > 0 right after the press); toggle off: timer null.
- Auto-burn timeline sanity (default preset, seed=7): preset logs (mass 0.85)
  burn out ~t=280; first scheduled add lands ~t=60-150 (slots free), so the run
  always has adds and H recovers; ember window <= ~70 s + relight, so at most
  1-2 of the 8 samples can be near the floor (probe allows 3).
- Auto-off view: first delay (>= 50 s from the [50,140] draw at 2 live logs)
  cannot fire during the 45 s step, so `logs.length < 2` add-back is a no-op
  and no scheduled add can occur before the toggle off. Deterministic.
- Help overlay: add an `A` row (6 rows still fit the 26%-tall panel at 720p).
  No debug-overlay row (task asks for the readout on window.__demo only).

## Log

- (session start) Read AGENTS.md, approach.md, LESSONS.md, machine profile,
  DESIGN.md, t018 plan+checks, logs.js, heat.js, coalbed.js, events.js,
  controls.js, overlays.js, main.js, config.js, prng.js; surveyed all tasks'
  checks.json for kept views at risk. Decisions above.
- Implemented: src/fire/auto.js (scheduler), CONFIG.fire.auto block, logs.js
  (lowest-free-slot + spent logs collapse/fade/leave), controls.js KeyA,
  main.js wiring + state().auto/.autoNextAddIn/.autoAdds, overlays.js help
  row for A. First `harness check`: RESULT PASS, all three t018 views'
  probes/regions green; screenshots show a healthy fire in every view.
- `harness check --all`: the single failure is the predicted one — t007-grows
  probe "three logs end up in the firebox" (logs.length is 2 at t=90 because
  the dying preset's log burns out ~t=70 and now leaves the grate). All other
  31 regression views pass. Draft-probed the same actions for measured
  evidence (scratch/t018-dispute.json): timeline
  `co0.12 bu0.93 bu0.93 | co0.03 bu0.85 bu0.85 | bu0.76 bu0.76`, count 2,
  H 0.68. Wrote tasks/t018/check-dispute.md proposing retirement of that one
  measure.
- Draft view also confirmed the collapse visual: post-collapse firebox is
  clean (no black lump, bed glowing, fire burning; scratch/t018-collapse.json,
  screenshot shots/collapse-visual.png). It exposed a clipped help-panel hint
  (6th row made the panel overflow): tightened .row margin 0.3em→0.18em, hint
  margin 0.4em→0.25em, panel height 26%→27%; `harness check --view help`
  passes and the panel now shows all six rows + hint unclipped.
- Useful scratch files: scratch/t018-dispute.json and scratch/t018-collapse.json
  (draft checks with state timelines; both reuse the locked views' actions).