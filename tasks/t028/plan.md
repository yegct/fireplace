# t028 plan: touch controls and phone layout

Pointer events join the untouched keyboard router: any tap while the help
overlay shows dismisses it (the keys' rule — nothing else) and starts the
audio; the first pointerdown/touchend gets the same audio.start() the
dismissing keypress gets. On coarse pointers (`pointer: coarse`, or after the
first touch), finger-sized on-screen buttons for add-log, mute, auto and help
appear in the letterbox bars (bottom bar in portrait), never over the stage
rect, and are hidden on fine pointers; fullscreen, debug and timescale stay
keyboard-only; canvas and buttons get `touch-action: none`. The portrait
letterbox, resize/orientation handling and the pixel-ratio cap of 2 already
exist — keep them working; desktop behaviour is unchanged.

The checks need the buttons' positions without fixing them, so the
implementer exposes `window.__demo.touchInfo()` → `{ coarse, visible,
buttons: [{ id: 'add-log'|'mute'|'auto'|'help', x, y, w, h }] }` (CSS px,
viewport coordinates, documented in approach.md); button taps in the checks
are dispatched as touch-type pointer events at the reported positions (the
device-view tap coordinate convention is unverified; the dismiss tap uses
coordinates valid under either reading, and any tap dismisses). No kept
desktop view changes: buttons never appear at desktop size, so nothing is
retired. Result: phone/tablet draw the letterboxed scene error-free; taps
dismiss help and start audio; the buttons add a log, mute and toggle auto;
rotating the phone keeps the layout correct with the scene fully in view.