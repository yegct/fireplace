# t014 plan: controls, keyboard overlay, debug overlay
New `src/ui/overlays.js`: DOM panels `#help-overlay` (bottom-left of the 16:9
stage) and `#debug-overlay` (top-left), in the DOM from load, shown/hidden by
opacity with a 300 ms fade; anchored to the stage rect, not the viewport, so a
viewport-anchored panel cannot cover the letterbox view's bottom bar. Help
lists Space/L, F, M, D, H/Enter in warm text on dark wood; at 16:9 it must
cover x 0.02-0.20, y 0.70-0.96 and stay left of x 0.20 (clear of fire and
hearth); debug must cover x 0.02-0.20, y 0.05-0.30 and show FPS, per-log
slot/phase/mass, H, snow coverage, sim res, timescale. Routing: shown at load;
while shown any key only dismisses; H/Enter show again; D toggles debug;
`[`/`]` timescale 1x-32x clamped; F fullscreen; M mutes. `state()` gains
helpShown, debugShown, timescale (default 1), fps, muted (default false);
`setTimescale(x)` clamps 1-32; under harness=1 timescale scales `step()`, so
`step(s)` advances s*timescale sim seconds and speed is probeable.