# Reopen 4: notes -> tasks

Two notes, two tasks (next free ID was t027):

- `feedback/011-20261217-160423-note.md` (start in auto mode, toggle
  retained, no other changes) -> **t027** "Start in auto mode" (1 h).
  One-line default flip in `src/fire/auto.js` plus its check fallout.
- `feedback/010-20261217-160330-note.md` (phones and tablets: touch
  controls, portrait and landscape, approach.md updated, frame-rate
  target stays laptop-only) -> **t028** "Touch controls and phone
  layout" (2.5 h). The note asked for one task building the touch work
  and the phone layout, each control included, so both live in t028.

The note's approach.md update was done in this session: a new
"Touch and phones" section records the decisions — tap dismisses help
and starts the audio (pointerdown/touchend, per Safari); coarse-pointer-
only buttons for Add log / Mute / Auto / Help placed in the letterbox
bars; F, D and the timescale stay keyboard-only; portrait keeps the
full-width 16:9 letterboxed stage per DESIGN.md §3 (scene never
cropped; extending the cabin geometry for portrait was considered and
rejected — the wall is ~5.6 m tall and the design fixes the camera).
The `fire/auto.js` module note and definition-of-done item 13 were
updated to match.

Retirement heads-up for t027's planning session (from reading the kept
checks; the draft check decides the final entries). Auto-on-by-default
inverts four kept views, which all press A assuming it starts off:

- t018-auto-toggle: 5 of 7 probes assume off-by-default ("auto is off
  by default", both A-toggle probes, the scheduled-next-add and
  nothing-scheduled probes); its "A does not add a log itself" probe
  and the fire region still hold.
- t018-auto-burn: its opening KeyA now turns auto off, so "auto is
  still on at the end of the run" and "the scheduler added logs during
  the run" fail; the burn-down probes still measure real behaviour
  (though "the fire was clearly burning at some point" may get tight
  with the fire left to burn down from the opening state).
- t021-auto-row-off: ends with auto on after its KeyA...KeyA sequence,
  so "auto is off at the end" and "the row reads off" fail.
- t021-auto-row-on: its KeyA now turns auto off, so its three auto-row
  probes fail.

That is 12 invalidated measures against the six-entry / three-whole-view
retire cap, so some whole-view retirements are unavoidable. Recommended
option (5 entries, 3 whole views, one spare): retire t018-auto-toggle,
t021-auto-row-off and t021-auto-row-on as whole views — each view's
entire premise is the old default — and retire t018-auto-burn's two
auto probes individually, keeping its burn-down measures. The fire-
drawn protection lost from auto-toggle is covered by other kept views
of the same default view (t004-fire-glow, t005-flames, t006-logs-burn,
t007-opening); the planning session confirms from the draft check.

questions.md: no open questions, so no answers needed applying.