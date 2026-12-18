# t028 attempt log (attempt 1)

- Read prompt, plan, checks, approach, LESSONS, machine profile, main.js,
  controls.js, overlays.js, audio.js, index.html. Plan: new src/ui/touch.js
  (buttons + tap-to-dismiss + audio-on-first-gesture), controls.js exposes
  toggleMute(), main.js wires touch + touchInfo() + layout()/sync calls,
  index.html gets `touch-action: none` on canvas.
- Checks need: `window.__demo.touchInfo()` -> {coarse, visible, buttons:[{id,
  x, y, w, h}]}; `state().letterbox` already exists (CSS px). Buttons must sit
  in letterbox bars (portrait: bottom bar; landscape phone: side bar), >=44 px,
  four ids add-log/mute/auto/help. Dismiss tap = tap anywhere while help shown
  (capture-phase window pointerdown, stopPropagation so it "does nothing
  else"); audio.start() on first pointerdown/touchend (app-side `running`
  probe, idempotent).
- mutedByDefault false, auto starts ON -> mute tap must make muted true, auto
  tap false. Under harness=1 the sim never advances between actions, so no
  auto add can interfere with the log-count probe.
- Run 1: all renders/regions/letterbox/tap-dismiss/audio passed; every
  touchInfo probe failed because I had put `touchInfo` inside state() instead
  of at the top level of window.__demo. Moved it next to `audio:`; run 2: all
  four views' probes and regions pass.
- Screenshots checked: phone portrait = centred 16:9 band with the four
  buttons in the bottom bar; phone rotated = full-height stage with the button
  column in the right bar; tablet = bottom-bar row; desktop = no buttons,
  keyboard behaviour unchanged.
- Also: help hint text now reads "tap anywhere to dismiss" on coarse pointers.

# t028 attempt log (attempt 2)

- Read attempt-1 log/patch/result, t027 verdict + dispute, verify-1-banked
  result.json. Diagnosis of attempt 1's failure: NOT the t028 views (all
  passed, screenshots verified). The 4 failures are regression probes
  t020-sill-grown x2 + t023-settle x2 — the exact measures t027's
  check-dispute-1 proposed retiring (entries 6-9); the judge rejected those
  retirements as "not measured" (views stuck on step(120), no picture, at
  that time). Now they run to completion and fail deterministically:
  - verify-1-banked (with attempt-1's patch): both views complete (44.7 s /
    37.6 s of actions), probes false, screenshots taken; harness retried.
  - Mechanism proven by passing views in the SAME run: t027-auto-feeds
    (seed 42) passes => scheduler adds within 180 s; t011-snow-grows (seed
    42, 120 s) passes => add lands in (120,180] s, inside t020-sill-grown's
    180 s run => H eases 0.65 -> toward 0.95, crosses meltThreshold 0.75
    (config) => melting offsets the heap and runnels > 0. t023-settle
    (seed 5, warp 205, near-spent logs): refuelDelay [15,75] s (config)
    expires during the view's ~136 s of steps => scheduler-fed log breaks
    the count/slot probes.
  - Cause is t027's ACCEPTED feature (auto on at load), not t028: base
    commit a656393 == t027's accepted src (4ebd064 touched only task
    files); attempt-1's diff touches only UI/input (index.html CSS, main.js
    wiring, controls.js toggleMute refactor, overlays.js hint text, new
    ui/touch.js). No t028 implementation can change snow/H/log scheduling.
- Plan: (1) run the two views on the UNPATCHED base for fresh
  fails-before-t028 evidence; (2) git apply attempt-1.patch (applies
  clean; reuses what worked); (3) verify the four t028 views pass and look
  at screenshots; (4) full check to confirm only t020/t023 fail; (5) write
  check-dispute.md retiring the 4 measures (keeping the views' other
  measures), answering the judge's earlier rejection grounds (now measured,
  with pictures; t028's task words "the existing views are unchanged" show
  t028 doesn't alter them); (6) stop per the dispute path.
- Final: `harness check --all` (821 s, 52 views) confirms the prediction:
  RESULT: FAIL with exactly the four t020-sill-grown / t023-settle probes
  (scratch/checks/t028/full/); every t028 view and every other regression
  passes (the four step-timeout views retried and counted passing). The
  attempt therefore ends on the dispute path with
  tasks/t028/check-dispute.md as the deliverable; no changes.md (the check
  cannot pass until the judge retires the four stale measures).
- Done so far: base run (unpatched) fails the 4 probes with completions and
  pictures (saved scratch/checks/t028/base-evidence/); harness printed its
  own dispute NOTE on that run. Patch applied clean, build ok.
  `--view phone-touch,phone-rotate,tablet-landscape,desktop-buttons-hidden`:
  all probes+regions pass (28 s). Screenshots checked: portrait centred band
  + bottom-bar row (Muted label, dim auto dot after taps); rotated
  full-height stage + side-bar column; tablet bottom-bar row; desktop no
  buttons. `harness check --all` running in background for the definitive
  failure list; check-dispute.md drafted (4 single-measure retirements,
  evidence + mechanism + answers to verdict-1's rejection grounds).