about: t011
Lower the snow-melt threshold: melting should start at H = 0.75 instead of
H = 0.85. New melt formula: melt = meltRate * max(0, H - 0.75) per second,
with meltRate changed to 0.75/s, i.e. melt = 0.75 * max(0, H - 0.75).
Concretely: set `meltThreshold: 0.75` in the config block and update the
comments describing the threshold; the melting behavior (recede from pane
centres outward, sill shrink, runnels while melting) stays as built.
DESIGN.md will be adjusted separately by the owner; do not change it.
This may require altering the `checks.json` file(s).

