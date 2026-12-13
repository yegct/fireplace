Decision: correct the check

The dispute is right. The failing measure is t007's regression probe
`state().logs.length === 3` at t=90 after two `addLog()` calls on
`?preset=dying`. It held only because before t018 a spent log stayed in the
fuel model as a glowing grate remnant (the pre-t018 logs.js: "stays as a
glowing coal remnant in its slot"), so the count never dropped.

t018's task cannot be built on that model: with spent logs occupying their
slots, the three-log cap blocks every add once three logs have been placed
and the fire sits at the ember floor forever — the opposite of "runs
indefinitely, never at the ember state for more than a couple of minutes".
The design already prescribes the fix t018 implements: §9 "There is no
remove-log key: logs leave by burning" and §5.4 spent logs "collapse … and
add to the ash and coal bed". t018's own locked checks assume the same model
(the auto-burn timeline treats `logs.length === 0` as a real state the
scheduler must escape). Verified on the current build with a draft probe
(seed=42&preset=dying): at t=60 the original log is coaling (mass 0.03) with
the two adds burning (0.85 each); by t=72 the original has burned out and
left; at t=90 the firebox holds 2 logs and H is 0.68. Under any
design-faithful fuel model the probe's `=== 3` is unreachable at t=90, and
keeping dead logs in `state().logs` merely to satisfy it would contradict
§9 and make t018's "no long spell without logs" measure vacuous.

The feature t007 built is intact and still protected. The same view's
growth measures pass (brightness and H rise; firebox mean rgb(247,219,110),
texture ≈2.0, 207 levels brighter than the wall) and its screenshot shows a
bright, textured fed fire with two logs on the grate — nothing broken, only
the spent log gone as the design requires. t007-roaring still measures three
logs present right after placement, and t018-auto-toggle still measures a
manual `Space` adding a log.

So the correction is retirement of the single measure, in
`tasks/t018/retire.json`, not a replacement: a restated count (e.g. "at
least two burning logs") adds nothing the growth measures and the other
add-count probes do not already cover, and `checks-proposed.json` only
replaces t018's own checks, all three of which pass untouched.