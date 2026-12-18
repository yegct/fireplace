Decision: correct the check

The dispute is right. t027's feature is forced by the task text — "at load,
before any input, the log scheduler is enabled ... exactly as if the A key had
been pressed once", with A still a toggle — and two consequences follow for
earlier kept views that no correct implementation can avoid:

1. **The A-press inversion.** A view whose only KeyA press was written to turn
   auto *on* now turns it *off*. t018-auto-burn's 420 s run therefore has no
   scheduler: the two preset logs burn out and collapse, leaving exactly the
   long zero-log spell its last probe forbids (screenshot: the correct dying
   fire for auto off). The planner's retire.json already retired the four
   views' inverted A-press measures at lock (t018-auto-toggle and
   t021-auto-row-on whole; t018-auto-burn x2; t021-auto-row-off x2), but not
   this third one of t018-auto-burn, which fails for the same reason.
2. **Scheduled adds mid-run.** The scheduler draws its first delay at load from
   the frozen seeded ranges (maintainDelay 50-140 s for two live logs;
   refuelDelay 15-75 s for a near-spent log), so any correct implementation
   feeds a log inside t020-sill-grown's 180 s run and inside t023-settle's
   133 s of post-warp steps. In t020 the third log eases H (rise tau ~25 s
   toward the 0.95 anchor) past the 0.75 melt threshold, so snow melts: the
   heap-growth and no-melt probes break. In t023 the scheduler's log lands on
   the grate as the spent bottoms collapse, so the manual-Space log-count and
   slot-set probes read the scheduler-fed state instead. (t011-snow-grows
   passes: seed 42's draw lands after its 120 s window.)

Nothing the measures protect is broken: every other probe and region in those
views passes on this build (the settle mechanics and slot/rest-height checks,
the sill rendering, the hearth after the long dark run, the burn-down physics),
and t027's own three views pass unchanged. The measures fail because this task
deliberately changes what they look at — the retire case, not a regression.

Correction: `tasks/t027/retire.json` now carries five single-measure
retirements for the five failing measures, verified against the harness's
`readRetire` (valid; all five fresh against the six the planner already
recorded at lock, so the six-per-file cap holds). The dispute proposed nine
entries with three whole views; I kept single measures where the rules allow,
because each view's remaining measures pass and still protect their feature
(t018-auto-burn keeps its burn/ember probes and hearth region, t020-sill-grown
its sill region, t023-settle its six settle probes and both regions), so none
of the three is invalid whole. The planner's six entries stay in force as
recorded retirement events; the file carries only the five new ones.
No `checks-proposed.json` is needed: t027's own checks (auto-load, auto-cycle,
auto-feeds) pass as locked.

Verified with `harness check --draft tasks/t027/checks.json --view
t018-auto-burn,t020-sill-grown,t023-settle`: with the five draft retirements
applied, "RESULT: DRAFT all measures pass" (3 probes + region, 1 region, 6
probes + 2 regions respectively). The two NOTEs about step(120) exceeding the
60 s wall clock under parallel load are the same flakiness the dispute reports
for t011-snow-melts and t017-audio-roar; both views passed on their own re-run.