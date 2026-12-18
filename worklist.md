# Worklist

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
