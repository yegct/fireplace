# t027 attempt log

## Attempt 1

- Read plan, checks, retire.json (planner wrote 6 entries retiring t018
  auto-toggle/auto-burn measures and t021 auto-row-off/on measures).
- Change made: `auto.toggle()` at the end of the load block in main.js,
  right after prewarm/warp (so warp fast-forwards never run the scheduler),
  with comments updated in main.js and auto.js. `enabled = false` stays as
  the creation default; only the load-block toggle turns it on.
- Risk noted by plan: kept views long enough for a scheduled add (t011
  snow-grows 120 s, t020 sill-grown 180 s, t023 settle warp+133 s steps,
  all seed-dependent) may now get scheduler adds mid-run; retire caps are
  exhausted, so a failure there goes to check-dispute.md.
- `harness check --view auto-load,auto-cycle,auto-feeds`: all probes and
  regions pass on the first build (10 min in). retire.json applies (t018
  auto-toggle/auto-burn and t021 auto-row-off/on measures retired).
  Screenshots look right: auto-load shows the help overlay over the two-log
  opening fire; auto-feeds shows the fed three-log fire.
- Full `harness check`: RESULT: PASS (12 min in). Sampled regressions
  included t011-snow-grows — it passed, so the seed-42 scheduled add either
  never fired inside 120 s or did not trip its probes. Banked state
  ae453d34e5.
- `harness check --all`: 27 min in, RESULT: FAIL on three regression
  views, all consequences of the feature (not bugs): t018-auto-burn
  ("no long spell without logs" — its KeyA now turns auto off, the fire
  dies to embers, screenshot mean rgb(26,25,25)); t020-sill-grown (both
  probes — seed 42's scheduled add lands in the 180 s run, H crosses the
  0.75 melt threshold); t023-settle (two count/slot probes — the scheduler
  adds during the 133 s of steps after the warp; the warp itself is
  unaffected, its post-warp probes pass). t011-snow-grows passes, pinning
  seed 42's first add to (120,180] s. t011-snow-melts / t017-audio-roar
  failed only under parallel load and passed on the harness retry.
- Needed retirements exceed the planner's 6-entry retire.json cap, as the
  plan predicted: wrote tasks/t027/check-dispute.md with the failing
  views/measures, evidence and a proposed 9-entry retire set (3 whole
  views). Stopped there per the dispute path; no changes.md (check did not
  pass --all). LESSONS.md left unchanged (the parallel-load step() timeout
  fact is already spelled out in the harness's own NOTE line).