Decision: correct the check

The dispute is factually right, and I verified each of its claims
independently rather than taking them on trust.

**The four probes fail before t028 exists.** `scratch/checks/t028/base-evidence/result.json`
(check of t028's base commit, t027's accepted source, no t028 change) lists
exactly these four probes and nothing else; `scratch/checks/t028/full/result.json`
(821 s, 52 views) and the dispute run's `result.json` fail the same four with
t028 applied. The only other lines in the full run are four long-step views
that timed out under parallel load and passed on the harness's own re-run.

**t028's diff cannot reach them.** `tasks/t028/attempt-1.patch` touches only
`src/index.html` (touch-action), `src/main.js` (touch wiring, `touchInfo()`,
a per-frame sync of two UI state dots), `src/ui/controls.js` (mute refactored
into `toggleMute()`, same behaviour), `src/ui/overlays.js` (tap hint on coarse
pointers) and the new `src/ui/touch.js`. Nothing touches the fluid sim, fuel,
H, snow, the scheduler or their config; the four probes read only
`state().snow.sill`, `state().snow.runnels` and `state().logs`.

**The mechanism is real and forced by accepted, locked behaviour.** t027
enables auto at load. t027's kept `auto-feeds` requires an add within 180 s at
seed 42 while t011-snow-grows (kept) still passes at 120 s, pinning seed 42's
first scheduled add to (120, 180] — inside t020-sill-grown's 180 s run. The
added log eases H toward the three-log target past `meltThreshold: 0.75`
(`src/config.js`), so snow melts for the remainder of the run: runnels appear
(second probe false) and melting offsets the heap growth (first probe false).
In t023-settle the post-warp logs are near spent (mass 0.05-0.35, a passing
probe), so the load-time schedule is a `refuelDelay` of 15-75 s
(`src/config.js`, `src/fire/auto.js`); it expires inside the view's ~136 s of
steps and adds through the normal add path as the bottom logs free slots, so
the count/slot probes read the scheduler-fed state. The warp itself is
unaffected (its probes pass).

**Nothing is broken; the premise is stale.** The pictures confirm it:
t020-sill-grown's sill region passes over a correctly drawn sill and window,
and t023-settle's six settle/slot probes and both regions pass over a bright,
well-fed firebox (screenshots and annotated copies in
`scratch/checks/t028/dispute-2/shots/`). What the four probes encode — a fire
below the melt threshold for 180 s, and a manual-only log sequence — held only
while auto was off by default, before t027. No correct implementation of t028
can restore it: turning auto off at load fails t027's kept `auto-feeds`;
changing melt or scheduler behaviour fails t011-snow-melts and the t022 melt
views; and t028's own text freezes desktop behaviour, which the phone, tablet
and desktop screenshots honour (the phone view shows the centred 16:9 band
with the four buttons in the bottom letterbox bar, scene uncropped).

**Why this is not the proposal t027's verdict-1.md rejected.** That verdict
rejected these retirements on procedure only: the views stalled on step(120)
and produced no picture, so the measures were "not measured, not failing".
Both views now run to completion (44.7 s / 37.6 s of actions on the base
commit, no timeout), the measures are measured with pictures and fail
deterministically, and the substance — t027's auto-on invalidates them — was
already recognised there. The harness's own NOTE on the base-commit run
directed this dispute here rather than to a tune-the-scene workaround.

**The correction.** Retire the four single measures in
`tasks/t028/retire.json`, keeping both views and everything else in them:
t020's sill region still protects the sill rendering (and t011-snow-grows
still protects growth-without-melting below the threshold), t023's six
settle/slot probes and both regions still protect the settle mechanics, and
t028's own add-log probes still protect the manual add path. t028's four own
views all pass and need no change, so there is no `checks-proposed.json`; the
correction is purely the four retirements. This retires nothing that a correct
result would pass: each measure is unreachable by any implementation that
keeps t027's accepted feature, which the base-commit evidence pins down.

**On the quote, honestly.** t028's text makes no change to these views — that
is precisely the dispute — so no sentence of it "makes" the invalidation; the
quoted sentence is the task's own statement that desktop behaviour and the
existing views are unchanged, the words that place the failure outside this
task. The reasons in `retire.json` and this verdict carry the full account
(base-commit evidence, the t027 mechanism, the earlier procedural rejection)
so the reviewer can keep or reject each retirement on its merits.