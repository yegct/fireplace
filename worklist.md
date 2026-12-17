# Worklist

## t027: Start in auto mode

Estimate: 1 h
Depends on: none

The demo starts with auto mode on: at load, before any input, the log
scheduler is enabled (state().auto is true, autoNextAddIn is a number)
and the fire feeds itself through the normal add path, exactly as if the
A key had been pressed once. Nothing else changes: the opening state
(two burning logs, H settled near 0.65), the help overlay, audio,
timescale and the A key all stay as they are — A still toggles auto off
(nothing scheduled) and back on, and manual Space/L adds still work
alongside.

Done: a probe reads auto on at load with no keypress; pressing A turns
it off (autoNextAddIn null) and pressing it again turns it back on; a
manual Space still adds a log; the fire is still drawn in the default
view. The new default inverts the off-by-default premise of four kept
views — t018 auto-toggle and auto-burn, t021 auto-row-off and
auto-row-on, whose A-press sequences now toggle the other way — so the
task also retires the measures the inversion invalidates, within the
retire caps (at most six entries, three whole views), as its draft
check confirms.

## t028: Touch controls and phone layout

Estimate: 2.5 h
Depends on: none

The demo works on phones and tablets (owner: an iPhone and an iPad),
following AGENTS.md's "Phones and tablets" section and approach.md's
"Touch and phones" section. Touch input uses Pointer Events with
touch-action none and no page scrolling; a tap dismisses the help
overlay (the dismissal does nothing else, and it starts the audio —
audio must also be startable from a pointerdown/touchend, not only a
keypress). On touch screens, on-screen buttons appear for the core
controls — add log, mute, auto toggle, help — each finger-sized, placed
in the letterbox bars so they never cover the fireplace, window or
sign; fullscreen, the debug overlay and the timescale stay
keyboard-only. In portrait the 16:9 stage keeps filling the viewport
width, letterboxed with the scene fully in view and never cropped; the
renderer follows resize and orientation changes; the pixel ratio stays
capped at 2. The frame-rate target stays laptop-only.

Done: device check views (phone portrait, tablet landscape) show the
scene drawn with no console errors; a tap dismisses the overlay and a
tap on the add-log button adds a log (probes: help hidden, log count
up); the mute and auto buttons toggle their states; rotating the phone
keeps the layout correct and the scene in view; at desktop-sized
viewports the keyboard behaviour and the existing views are unchanged.