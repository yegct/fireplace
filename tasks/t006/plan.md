# t006 plan: Logs and the fuel model

Add `src/fire/logs.js`: three fixed grate slots (two bottom, one across the top),
each a rough irregular cylinder (vertex noise) shrinking to ~60% radius as `mass`
falls, procedural bark→char material (blocky char + glowing seams as `char` rises).
Per-log state `mass` (1→0), `ignition` (0→1 over ~20-30 s), `phase`
(catching→burning→coaling→spent, coaling below mass ~0.25), `char`, burnt at a
nominal rate; `step()` advances it. Space/L and `addLog()` place a log in the next
free slot (bottom first, ignored when full) with drop/settle + spark burst. Expose
`state().logs` and `addLog()` for probes. t006 leaves the opening log-free (the §10
two-log opening is t007), so earlier kept views are untouched — no retirement.

Risk: logs sit inside the t005 flame volume, so a region can't isolate a log from
flames; behaviour is proved by probes, the grate area by a region the reviewer
eyeballs. Burn-timing gates the phase thresholds, so they are set wide.
Result: two/three logs visibly resting on the grate, shrinking and charring as they
burn; the count never exceeds three.