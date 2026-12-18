# t028 replan

No worklist changes. The worklist was already empty (t028 was the last
planned task), there are no owner notes and no skipped tasks. The one thing
t028 revealed needs no — and admits no — new task; recording it here for the
reviewer and the run report:

## The four stale t020/t023 measures

The judge rejected all four retirements in verdict-2 (the quoted sentence
promises the existing views are *unchanged*, and no retirement picture
exists), so the four measures are counted again: the two probes in
`t020-sill-grown` ("the sill heap grows…", "nothing melts…") and the two in
`t023-settle` ("after the burn both bottom logs are gone", "a later log
takes the other free bottom slot"). They fail deterministically whenever
their views run to completion (proven on t028's base commit, before any
t028 change: `scratch/checks/t028/base-evidence/`); in the official verify
runs the views instead stalled on `step(120)` and produced no picture, which
is why both retirement rounds (t027's 8–11, t028's) were rejected for
want of pictures.

No pending task can fix them honestly, so none was added:

- The cause is t027's accepted auto-on-at-load, locked in by t027's own
  kept views: `auto-feeds` (seed 42) requires an add within 180 s, and any
  add eases H toward the three-log target past `meltThreshold` 0.75 within
  tens of seconds — so t020-sill-grown's no-melt premise can only hold if
  seed 42's first add lands in the last ~10–30 s of its 180 s window, a
  PRNG-draw lottery. t023-settle needs the scheduler silent for ~136 s
  after its warp with near-spent logs, which contradicts `refuelDelay`
  [15,75] and the 70 s ember cap ("the ember state never lasts long",
  §5.4). Turning auto off at load again fails t027's kept `auto-load` and
  `auto-feeds`.
- The only conceivable src "fix" is retuning the scheduler delay ranges so
  the specific seed-42/seed-5 draws land in the needed windows: bending a
  feature to fit locked checks, fragile against any stream/timing change,
  and contradicting §5.4's delay ordering (refuel < maintain < full).
- Re-retirement is barred ("a rejected retirement … can't be retired
  again") and was rejected twice on the merits; a third round would fail
  the same way.

The measures are stale premises (written before auto-on-at-load existed),
not demo defects: in every official run the scenes themselves passed
(screenshots show correctly drawn, well-fed fires and sills), and the rest
of both views' measures still count and pass.

## Other files

- LESSONS.md: added one harness fact (official verify runs can time out
  long-`step()` regression views that complete in lighter runs). No lesson
  was a check strategy or is stale; 5.5k/8k chars.
- approach.md: unchanged — its "Touch and phones" section and done-item 13
  already match the built demo (t028's implementation session kept them
  current).
- questions.md: unchanged — nothing to mark answered, and no question could
  change the plan (it is empty).