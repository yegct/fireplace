# t028 check dispute: four stale regression measures from t027's auto-on-by-default

## Summary

t028 (touch controls and phone layout) is implemented and its four locked
views pass with verified screenshots. `harness check` still fails on exactly
four regression probes — two in `t020-sill-grown`, two in `t023-settle` —
that fail **on t028's base commit, before any t028 change**, and fail
identically with t028's change applied. Their cause is t027's accepted
feature (auto mode on at load), not anything t028 does: t028's diff touches
no simulation, snow, fuel, auto or H code, and the four probes read only
simulation state. No correct implementation of t028 can pass them. They are
the same four measures t027's check-dispute-1.md proposed retiring
(entries 6-9); that proposal was rejected as "not measured" because at the
time those views stalled on `step(120)` and produced no picture. They now
run to completion, with pictures, and fail deterministically.

## The failing views and measures

### t020-sill-grown (seed 42, step 120 + step 60)

- "the sill heap grows over the first minutes" — false.
- "nothing melts during the run (the fire stays below the melt threshold)"
  — false.
- The view's region ("the grown snow on the sill stands out from the dark
  wall below the frame") passes: mean rgb(78,31,16), brightness 40.1,
  28.9 above the wall area (want 10+). The scene draws fine.

Mechanism: t027 enables the log scheduler at load. In the same check run,
t027's own locked `auto-feeds` (seed 42) passes — it requires
`autoAdds >= 1` within 180 s of stepping — while `t011-snow-grows`
(seed 42, 120 s) passes, pinning seed 42's first scheduled add to the
(120, 180] s window, i.e. inside this view's 180 s run. The added log eases
H from ~0.65 toward the three-log target (~0.95) with rise τ ≈ 25 s, past
`meltThreshold: 0.75` (src/config.js), so snow melts for the remainder of
the run: runnels are non-zero (second probe) and melting offsets the heap
growth (first probe). The premise — a fire that stays below the melt
threshold for 180 s — held only while auto was off by default, before t027.

### t023-settle (seed 5, preset=default, warp=205, cam=hearth)

- "after the burn both bottom logs are gone" — false.
- "a later log takes the other free bottom slot" — false.
- The view's other six probes pass (post-warp near-spent logs, top-slot
  add, survivor slot/rest-height/mass, fire still burning) and both regions
  pass (mean rgb(98,53,19) grate band; rgb(249,230,127) flames). The
  screenshot shows a bright, well-fed firebox: the settle mechanics work.

Mechanism: auto is enabled at the end of the load block, after the `?warp=`
fast-forward, so the warp itself is unaffected (the post-warp probes pass).
But the scheduler then runs during the view's ~136 s of steps. After the
warp the two preset logs are near spent (mass 0.05-0.35), so the next add
is scheduled from `refuelDelay: [15, 75]` (src/config.js) — it expires
inside the step window, the scheduler adds through the normal add path as
the bottom logs collapse and free slots, and the count/slot probes read the
scheduler-fed state (an extra log on the grate) instead of the manual
Space sequence they were written for.

## Evidence that t028 does not cause this

1. **Base commit, unpatched.** `harness check --view t020-sill-grown,
   t023-settle` on commit a656393 (t028's base, identical to t027's
   accepted source — the failed attempt 1 commit touched only task files)
   runs both views to completion (44.7 s / 37.6 s of actions, no timeout)
   and fails exactly these four probes; screenshots and result saved at
   `scratch/checks/t028/base-evidence/`. The harness's own NOTE on that run
   says: "an earlier task's regression measure fails ... dispute it in
   tasks/t028/check-dispute.md".
2. **With t028's change applied.** The same four probes fail identically in
   attempt 1's runner verify (`scratch/checks/t028/verify-1-banked`,
   harness-retried) and in this task's `harness check --all`
   (`scratch/checks/t028/full`, 821 s, 52 views: the only FAIL lines are
   these four probes).
3. **The diff cannot reach these probes.** t028 changes only: `src/index.html`
   (`touch-action: none` on the canvas), `src/main.js` (wiring, `touchInfo()`,
   a per-frame `touch.sync()` of two boolean UI dots), `src/ui/controls.js`
   (mute refactored into `toggleMute()`, same behaviour), `src/ui/overlays.js`
   (help hint wording on coarse pointers), and the new `src/ui/touch.js`
   (DOM buttons and pointer listeners). Nothing touches the fluid sim, fuel
   model, H, snow, the scheduler or their config. The four probes read
   `state().snow.sill`, `state().snow.runnels` and `state().logs` —
   simulation state only.
4. **Reverting the cause breaks other locked checks.** Turning auto off at
   load again would fail t027's locked `auto-load` ("auto mode is on at
   load, before any input") and `auto-feeds` ("the scheduler fed the fire on
   its own"), and contradicts approach.md's done-list ("the demo starts with
   auto mode on"). The scheduler-on-at-load behaviour is the accepted,
   correct feature; the four measures were set for the scene before it.

## Why the earlier rejection does not apply now

Verdict-1.md rejected retirements 8-11 because they had "no quoted task
words, no picture at all (their views timed out on step(120) before any
measure could run)" and were "not measured, not failing". That was true of
that run: the views stuck and produced no result. The situation has changed:

- Both views now run to completion on the base commit and with t028 applied
  (actions finish; probes evaluate; the harness's retry in verify-1-banked
  also completed), so the measures are measured, with pictures: the t020
  region passes over a correctly drawn sill/window, the t023 settle probes
  and regions pass over a correctly fed fire.
- The rejections also noted t020/t023 "are not among the views task.md
  names" — correct, and that is precisely why this goes through
  check-dispute.md rather than a quoted retire.json: t028's task text does
  not force a change to them. T028's text says the opposite direction —
  "at desktop-sized viewports the keyboard behaviour and the existing views
  are unchanged" — and t028 leaves them unchanged; t027 already changed what
  they measure.

## What the check should say instead

Retire these four single measures, keeping both views and everything else
in them (t020's sill region and the sill-default sibling still protect the
sill rendering; t023's six settle/slot probes and both regions still
protect the settle mechanics):

1. { "view": "t020-sill-grown", "measure": "the sill heap grows over the first minutes",
     "reason": "With auto on at load (t027, accepted) seed 42's first scheduled add lands inside this 180 s run (t027's auto-feeds requires an add within 180 s; t011-snow-grows still passes at 120 s), the third log eases H past the 0.75 melt threshold and the melting offsets the heap growth; the measure's no-melt premise held only before t027." }
2. { "view": "t020-sill-grown", "measure": "nothing melts during the run (the fire stays below the melt threshold)",
     "reason": "The scheduler's mid-run add raises H toward the three-log target, past meltThreshold 0.75, so runnels appear: the no-melt premise is stale since t027 enabled auto at load; the failure reproduces on t028's base commit with no t028 change applied." }
3. { "view": "t023-settle", "measure": "after the burn both bottom logs are gone",
     "reason": "Auto is enabled at load after the warp (the warp itself is unaffected), but the scheduler runs during this view's ~136 s of steps: seed 5's refuel delay (15-75 s) expires as the near-spent bottom logs collapse and free slots, so it adds a log and the count reads 2 instead of 1; the view's other six probes and both regions pass." }
4. { "view": "t023-settle", "measure": "a later log takes the other free bottom slot",
     "reason": "The scheduler's mid-run add leaves an extra log on the grate, so the final Space does not produce the expected two-log 0,1 slot set; the probe reads the scheduler-fed state, not the manual-add sequence it was written for." }

(If the correction tooling requires a quote from this task's own text, the
honest anchor is t028's "at desktop-sized viewports the keyboard behaviour
and the existing views are unchanged": the task explicitly does not change
what these measures see, so their failure predates and is independent of
t028.)

## Change summary (for the reviewer)

src/ui/touch.js (new): finger-sized on-screen buttons for add-log / mute /
auto / help in the letterbox bars on coarse pointers, tap-anywhere to
dismiss the help overlay (the keys' rule), audio started on the first
pointerdown/touchend; src/main.js wires them and exposes `touchInfo()`;
src/ui/controls.js gains `toggleMute()`; src/ui/overlays.js shows a tap
hint on coarse pointers; src/index.html sets `touch-action: none` on the
canvas. Screenshots: phone portrait = centred 16:9 band with the four
buttons in the bottom bar (Muted label and dim auto dot after the taps);
phone rotated = full-height stage with the button column in the side bar;
tablet = bottom-bar row; desktop = no buttons, keyboard behaviour
unchanged. All four t028 views' probes and regions pass.