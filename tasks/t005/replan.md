# t005 replan

t005 accepted first attempt; no owner notes, no skips. One revealed gap,
one doc update:

- **t007 description refined** (worklist.md): t005 revealed the sim's soot
  channel has no source — t004's solver runs on a temporary constant grate
  temperature source, and t005's soot plane uses a tip-driven proxy. No
  pending task owned the combustion pass (DESIGN §5.2 step 3: fuel →
  temperature at an ignition-dependent rate, soot produced at the tips).
  t007 (fuel-model coupling) now explicitly delivers it: combustion pass
  replacing the grate source, and the soot layer switching to the real soot
  channel. No new task needed; estimate unchanged (3 h, still in range).
- **approach.md**: documented `window.__demo.flameInfo()` (added by t005)
  in the probe surface list.

LESSONS.md unchanged: all entries are platform facts (the two t005 lessons —
precision in prepended GLSL chunks, one-line console errors — are already
recorded); nothing stale or check-strategy. questions.md unchanged (none).
Worklist order, dependencies and other estimates left as they are.