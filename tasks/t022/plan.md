# t022 plan: melt threshold, runnel direction, gust strength

Three owner-fixed tweaks: (1) CONFIG.snow meltThreshold 0.85→0.75 and
meltRate 0.25→0.75 (DESIGN.md §7 always said ≈0.75), comments updated, melt
behaviour unchanged; (2) snowglass.frag runnel octaves flip the time-term
sign (`- uTime * s` → `+ uTime * s`) so streaks scroll down, everything else
kept; (3) CONFIG.snow.wind.gustShare 0.6→0.3 (snow gust peak halves); do not
touch CONFIG.sim.gust or CONFIG.audio.windGustGain.

Checks need one new probe surface: `window.__demo.snowInfo()` returning at
least `{ meltThreshold, meltRate, gustShare, runnelsScrollDown }`, the last
true when the runnel time term scrolls streaks downward (must reflect the
shader). Risks: the threshold view samples H/runnels while a third log lifts
H through 0.75; runnel direction is invisible in a still, so it is a flag
probe plus a close view for the reviewer. No earlier kept view is invalidated
(t011/t020 no-melt views run at H≈0.65, below both thresholds).