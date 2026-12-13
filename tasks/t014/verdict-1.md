Verdict: accept

- The help overlay appears at load (default, help-open), is dismissed by a
  keypress with no other effect (help-dismiss: panel gone, fire unchanged,
  no third log), and returns via H (help-returns) and Enter (help-enter).
  It is translucent warm-on-dark-wood, legible, and sits in the lower-left
  corner clear of the fire, window and sign, as DESIGN.md §9 asks.
- The debug overlay (debug-toggle) shows everything the task lists — fps,
  timescale (time 1x), H 0.66, snow 0.070, sim 256x192, and per-log
  slot/phase/mass lines (both logs burning at m0.81, matching the intended
  initial state) — in the top-left corner, covering nothing important.
- timescale and mute-toggle show the normal scene with no overlay, which is
  what changes.md says to expect (probe-only; sound is t017).
- changes.md claims nothing the screenshots contradict, and reports no
  out-of-scope scene changes; regression views keep the same look and frame
  times. No tearing, blank panels, or misplaced UI in any shot.