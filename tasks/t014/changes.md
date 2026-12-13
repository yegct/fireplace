# t014 changes: controls, keyboard overlay, debug overlay

What changed:

- New `src/ui/overlays.js`: two DOM panels in one container anchored to the
  16:9 stage rect (not the viewport), so letterbox bars never carry a panel
  and the panel fractions hold at any aspect. Help panel bottom-left
  (stage x .02-.20, y .70-.96): translucent dark wood with warm cream text,
  listing Space/L, F, M, D, H/Enter plus a "press any key to dismiss" hint.
  Debug panel top-left (x .02-.20, y .05-.30): the same wood, monospace warm
  text, showing fps, timescale, H, snow coverage, sim resolution and a
  slot/phase/mass line per log. Both fade over 300 ms and stay
  pointer-transparent.
- New `src/ui/controls.js`: the one keydown router. Help shows at load;
  while it is shown any key only dismisses it (that keypress does nothing
  else); H/Enter bring it back; D toggles debug; `[`/`]` halve/double the
  timescale, clamped 1x-32x; F toggles fullscreen; M toggles the mute flag
  (sound itself is t017). ctrl/meta/alt combos are left to the browser.
- `src/main.js`: `state()` gains helpShown, debugShown, timescale, fps (EMA
  over real frame deltas) and muted; `setTimescale(x)` clamps 1-32; an
  `audio()` stub reports `{running: false, muted}`; under harness=1 `step(s)`
  advances s*timescale sim seconds (fixed 1/60 substeps) and the real-time
  accumulator is scaled by the timescale; the overlay container is laid out
  to the stage rect on resize; debug values refresh at ~10 Hz while shown.

What the screenshots should show:

- help-open / help-returns: the warm-on-dark-wood panel in the bottom-left
  corner, clear of the fire, the window and the sign; the fire still blazing
  centre-frame and the window still cool blue upper-right beside it.
- help-dismiss: the panel gone and the scene otherwise unchanged (no log
  added by the dismissing keypress).
- debug-toggle: the top-left panel with live values — fps, time 1x,
  H ~0.66, snow coverage, sim 256x192 and two "burning m0.8x" log lines.
- timescale / mute-toggle: probe-only views; no visual change expected.