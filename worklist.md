# Worklist

## t021: Auto-mode status row in the debug overlay

Estimate: 0.5 h
Depends on: none

The debug overlay (D key) shows fps, timescale, H, snow, sim resolution and the log rows, but says nothing about auto feeding, so the user cannot see from it whether auto mode is on (it appears only in the help overlay's static key list). Add a row to the debug panel (src/ui/overlays.js updateDebug(), fed from src/main.js) showing the auto state, using data that already exists in state(): on/off, the countdown to the next scheduled log (autoNextAddIn, null while off), and how many logs the scheduler has added since auto was last enabled (autoAdds). Suggested format: "auto: on, next 12s, +2" while on, and "auto: off" while disabled.

Done: with the debug overlay open, a row shows the auto state and updates as auto mode toggles (A key or window.__demo): on/off, the next-log countdown while on, and the added-log count. Nothing else about the overlay changes.

## t022: Snow melt threshold, runnel direction and gust strength

Estimate: 1 h
Depends on: none

Three small owner-requested tweaks to the window's snow:

1. Melting should start at H = 0.75 instead of H = 0.85, with the new formula melt = meltRate * max(0, H - 0.75) per second and meltRate 0.75/s. Concretely: set meltThreshold: 0.75 and meltRate: 0.75 in src/config.js and update the comments describing the threshold. The melting behavior (recede from pane centres outward, sill shrink, runnels while melting) stays as built.
2. The melt runnels on the glass currently scroll upward; they must run DOWN (DESIGN.md §7 and the shader's own comment). In src/world/shaders/snowglass.frag the three noise octaves are sampled at "uv.y * k - uTime * speed"; flip the sign of the time term so the streaks scroll downward, keeping the octaves, speeds, wetness gating, refraction wobble and highlight strengths as they are.
3. The wind gusts sweep the falling flakes almost sideways. Set CONFIG.snow.wind.gustShare from 0.6 to 0.3 (window.js scales the fire scheduler's gust by 0.0075 * gustShare, so the snow wind.x gust peak roughly halves) — a strong slant instead of a horizontal sweep. The wander baseline and the far layer stay as they are, and only the snow is affected: the fire's velocity-field gust (CONFIG.sim.gust) and the wind audio (CONFIG.audio.windGustGain) keep their current strengths.

Done: snow melts at H above 0.75 but not below it; the runnels visibly travel down the glass while melting; the near snow layer's gust reads as a slant rather than a sideways sweep.

## t023: Top log settles into a freed bottom slot

Estimate: 1 h
Depends on: t018

A surviving top log floats when the bottom logs leave the grate: the three grate slots are fixed per log for its life (src/fire/logs.js: slots at grate.topY + R bottom, + R*2.7 top), and a spent log collapses and is removed, freeing its slot number — but nothing moves a surviving log down, so once both bottom logs are spent the top log hangs in mid-air with empty space under it (any 3-log fire, auto or not). DESIGN.md §5.4 calls for this ("as lower logs burn away, upper logs settle and tilt").

When a lower slot empties out from under a surviving top log, drop the top log into the freed bottom slot (first or second free one — implementer's choice), reusing the existing drop/settle animation and its landing spark burst (the dropping/restY machinery already exists). The log keeps its mass, ignition and phase; only its slot and rest height change.

Done: burn (or warp) a three-log fire until both bottom logs are spent and gone: the top log drops into a freed bottom slot, lands with the existing settle and spark burst, and rests on the grate with no floating log; the fire keeps burning normally afterwards, and a log added later takes the next free slot as before.

## t024: Framed photograph on the mantel

Estimate: 1.5 h
Depends on: none

Add the owner's photograph as a framed print on the mantel, just to the right of the hanging "Merry Christmas" sign (window side), standing on the mantel top and leaning slightly against the chimney breast/wall. It must not cover the sign, the window or the fire, and it should read as a small framed photograph at the default camera.

The asset is prepared: scratch/ac_ct_mantel.jpg — 480x512, ~64 KB JPEG, sRGB (made from the owner's scratch/ac_ct.jpg: rotated 90 deg clockwise to upright, cropped to the two faces plus a little shoulder, long side 512 px). Keep scratch/ac_ct.jpg untouched; if the prepared copy is ever missing, regenerate it from there with the same transform. Copy the prepared file into src/ (e.g. src/assets/ac_ct.jpg) and import it as a data URL — the harness inlines image imports from src/. This one bundled image is an owner-approved exception to DESIGN.md §1's "no external asset files" rule; still no network loads.

Look: a simple frame (cabin-timber wood or a thin dark frame) around a photo plane whose map is the image, MeshStandardMaterial at mid roughness with at most a faint glass sheen; frame roughly 0.2 m tall so the faces stay legible. It receives the fire's warm flickering light and casts a soft shadow on the mantel/wall like the sign does. Static object: no PRNG or seed dependence.

Done: at the default camera a small framed photo stands on the mantel to the right of the sign, leaning against the breast, its image legible, warmly lit by the fire with a soft shadow; the sign, window and fire are unobstructed; the object is identical across seeds.
