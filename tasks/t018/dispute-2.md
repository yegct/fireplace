Decision: correct the check

The failing measure is t007's regression probe "three logs end up in the
firebox" (`state().logs.length === 3` at t=90 on `?preset=dying` after two
`addLog()` calls), the only failure in the whole run. It held only under the
pre-t018 fuel model, where a spent log stayed in `state().logs` as a glowing
remnant occupying its slot forever — a model the design contradicts: §9
"logs leave by burning", §5.4 spent logs "collapse … and add to the ash and
coal bed", and §5.4's "Zero logs" state reached when the last log is spent.
Under the old model t018 is impossible: the three-slot cap blocks every add
after three placements, so the fire sits at the ember floor forever instead
of cycling. t018 therefore makes spent logs collapse into the coal bed and
leave the grate, freeing their slots; the original dying-preset log burns out
at t≈70, so at t=90 the firebox holds the two added logs and `=== 3` is
unreachable for any design-faithful fuel model. Keeping spent entries in
`state().logs` merely to hold the count would make t018's own "no long spell
without logs" probe vacuous and would report logs that are not on the grate.

Nothing t007 built is lost: the same view's growth measures pass (brightness
and H rise; firebox mean rgb(247,215,102), texture ≈2.0, 207.6 levels above
the wall) and its annotated screenshot shows a bright, textured fed fire with
two logs on the grate; t007-roaring still counts three logs right after
placement and t018-auto-toggle still measures a manual `Space` adding one.
No other locked check pins the old model (t006's phase probe accepts
burning/coaling/spent via `some`; the other count probes read at placement
or on the empty preset).

So the correction is retirement of the single measure in
`tasks/t018/retire.json`, with a 380-character reason — attempt 1 ruled the
same way but its 755-character reason was rejected on the 10-400 limit
(runner.log 14:44:35), so no valid correction had ever been applied. t018's
own checks all pass untouched, so `checks-proposed.json` would only restate
them; the retirement is the whole correction.