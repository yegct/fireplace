# t027 check dispute: regression measures invalidated by auto-on-by-default

## The change and why these measures fail

t027 enables the auto feeder at load (as if A had been pressed once), which
has two consequences for earlier kept views:

1. **The A-press inversion.** Views whose only KeyA press used to turn auto
   on now turn it off. The planner's retire.json already retires those
   measures (t018-auto-toggle whole, t018-auto-burn x2, t021-auto-row-off
   x2, t021-auto-row-on whole — 6 entries, at the cap).
2. **Scheduled adds mid-run.** Every kept view that steps past the seeded
   scheduler's first delay now receives a scheduled log add it was not
   written for. The planner flagged t020-sill-grown and t023-settle as
   exceeding the retire caps; `harness check --all` confirms it. (t011
   snow-grows passes: seed 42's first add lands in the (120, 180] s window —
   t027's own locked auto-feeds view requires an add within 180 s on the
   same seed, and t011's 120 s run still passes below it.)

`t011-snow-melts` and `t017-audio-roar` failed once under parallel load
(long step() actions exceeding the 60 s wall-clock) and passed on the
harness's own retry; they are not disputed.

No correct implementation of t027 can pass the measures below: (1) and (2)
are forced by the task text ("at load ... the log scheduler is enabled ...
exactly as if the A key had been pressed once") and by t027's own locked
checks (auto-feeds requires autoAdds >= 1 within 180 s on seed 42).

## Failing views and measures (from `harness check --all`)

### t018-auto-burn — "no long spell without logs (the ember state stays brief)"

Probe reads false. The view's single KeyA now turns auto **off**, so its
420 s run has no scheduler: the two preset logs burn out, collapse into the
bed and leave the grate, and the samples at t=360/420 s (and earlier) form
the long zero-log spell the probe forbids. Screenshot: dark room, firebox
reduced to the ember glow and a few sparks (mean rgb(26,25,25)) — the
correct dying-fire state for auto off. The probe was written for an
auto-fed fire; with the inversion no correct implementation can feed this
run. (The planner's retire.json already retires this view's other two
auto-specific measures; this third one needs the same treatment — retire
the whole view, since its premise, an auto-fed 420 s burn, is gone.)

### t020-sill-grown — "the sill heap grows over the first minutes" and "nothing melts during the run (the fire stays below the melt threshold)"

Both probes read false. Seed 42's first scheduled add lands inside this
180 s run (see above): the third log eases H from ~0.65 toward the
three-log target (~0.95), past the 0.75 melt threshold, so snow melts for
the remainder of the run — the heap no longer grows by 0.1 and runnels are
non-zero. Screenshot: the sill snow is still drawn and stands out from the
wall (the view's region passes), but the growth/no-melt premise held only
while auto was off by default. Retire both measures (the view's region and
the sill-default sibling still protect the sill rendering).

### t023-settle — "after the burn both bottom logs are gone" and "a later log takes the other free bottom slot"

Both probes read false. Auto is enabled at the end of the load block,
**after** the ?warp= fast-forward, so the warp itself is unaffected (the
view's post-warp probes pass). But the scheduler then runs during the
view's 133 s of steps: after the warp the two preset logs are near spent
(mass 0.05-0.35), so the load-time schedule is a refuel delay of 15-75 s;
as those logs collapse and free bottom slots the scheduler adds through
the normal add path. The log-count/slot probes read the scheduler-fed
state (an extra log on the grate) instead of the manual-Space sequence they
were written for. Screenshot: a bright, well-fed firebox — the settle
mechanics themselves are fine (the view's other six probes, including
slot/rest-height/survivor checks, pass). Retire both measures.

## What the check should say instead

Retire the measures above. Proposed retire set (9 entries, 3 whole views —
this exceeds the 6-entry retire.json cap, so the judge must adopt it as
t027's retire.json or adjust within the rules; the planner's 6 entries are
subsumed):

1. { "view": "t018-auto-toggle", "reason": "t027 enables auto mode by default, inverting this view's premise: its first KeyA now turns auto off, so the off-by-default / on-then-off probe sequence reads the opposite states." }
2. { "view": "t018-auto-burn", "reason": "With auto on by default (t027) this view's KeyA turns auto off before the run: the 420 s run no longer exercises an auto-fed fire, the scheduler-added-log and end-state probes read inverted, and the logs burn out and collapse, leaving the long zero-log spell the last probe forbids." }
3. { "view": "t021-auto-row-on", "reason": "t027 enables auto by default, so this view's single KeyA now turns auto off: its on-state probes (auto on, row reads on, countdown number) all read the inverted states." }
4. { "view": "t021-auto-row-off", "measure": "auto is off at the end", "reason": "t027 turns auto on by default, so this view's two KeyA presses now toggle on->off->on and the run ends with auto on; the probe reads the inverted state." }
5. { "view": "t021-auto-row-off", "measure": "the row reads off while auto is disabled", "reason": "After t027's flip the same A-press sequence ends with auto enabled, so the debug row reads on at the end; the off-reading is invalid for this sequence." }
6. { "view": "t020-sill-grown", "measure": "the sill heap grows over the first minutes", "reason": "With auto on (t027) seed 42's first scheduled add lands inside this 180 s run (t027's auto-feeds requires an add within 180 s; t011-snow-grows still passes at 120 s), the third log eases H above the 0.75 melt threshold and the melting offsets the heap growth." }
7. { "view": "t020-sill-grown", "measure": "nothing melts during the run (the fire stays below the melt threshold)", "reason": "The scheduler's mid-run add raises H toward the three-log target, past the melt threshold, so runnels appear: the no-melt premise held only while auto was off by default before t027." }
8. { "view": "t023-settle", "measure": "after the burn both bottom logs are gone", "reason": "Auto is enabled at load after the warp (the warp itself is unaffected), but the scheduler runs during this view's 133 s of steps: seed 5's refuel delay (15-75 s) expires as the near-spent bottom logs collapse and free slots, so it adds a log and the count reads 2 instead of 1." }
9. { "view": "t023-settle", "measure": "a later log takes the other free bottom slot", "reason": "The scheduler's mid-run add leaves an extra log on the grate, so the final Space's log does not produce the expected two-log 0,1 slot set; the probe reads the scheduler-fed state, not the manual-add sequence it was written for." }

Everything else in those views keeps passing and keeps protecting the
feature (t018's cap/burn probes aside with the whole view; t020's sill
region; t023's six settle/slot probes; t021's debug-panel probes).

## Change summary (for the reviewer)

src/main.js: `auto.toggle()` added at the end of the load block, after
prewarm/warp (so fast-forwards never run the scheduler); comments updated
in src/main.js and src/fire/auto.js. No other behaviour changed: A still
toggles, Space/L still add, help/audio/timescale/opening state untouched.
Screenshots: auto-load shows the help overlay over the two-log opening
fire; auto-feeds shows the scheduler-fed three-log fire; auto-cycle's
annotated firebox region passes.