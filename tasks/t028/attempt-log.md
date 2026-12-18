# t028 attempt log (attempt 1)

- Read prompt, plan, checks, approach, LESSONS, machine profile, main.js,
  controls.js, overlays.js, audio.js, index.html. Plan: new src/ui/touch.js
  (buttons + tap-to-dismiss + audio-on-first-gesture), controls.js exposes
  toggleMute(), main.js wires touch + touchInfo() + layout()/sync calls,
  index.html gets `touch-action: none` on canvas.
- Checks need: `window.__demo.touchInfo()` -> {coarse, visible, buttons:[{id,
  x, y, w, h}]}; `state().letterbox` already exists (CSS px). Buttons must sit
  in letterbox bars (portrait: bottom bar; landscape phone: side bar), >=44 px,
  four ids add-log/mute/auto/help. Dismiss tap = tap anywhere while help shown
  (capture-phase window pointerdown, stopPropagation so it "does nothing
  else"); audio.start() on first pointerdown/touchend (app-side `running`
  probe, idempotent).
- mutedByDefault false, auto starts ON -> mute tap must make muted true, auto
  tap false. Under harness=1 the sim never advances between actions, so no
  auto add can interfere with the log-count probe.
- Run 1: all renders/regions/letterbox/tap-dismiss/audio passed; every
  touchInfo probe failed because I had put `touchInfo` inside state() instead
  of at the top level of window.__demo. Moved it next to `audio:`; run 2: all
  four views' probes and regions pass.
- Screenshots checked: phone portrait = centred 16:9 band with the four
  buttons in the bottom bar; phone rotated = full-height stage with the button
  column in the right bar; tablet = bottom-bar row; desktop = no buttons,
  keyboard behaviour unchanged.
- Also: help hint text now reads "tap anywhere to dismiss" on coarse pointers.