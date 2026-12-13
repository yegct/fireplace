# t011 replan

No worklist changes. t011 was accepted on attempt 1 with no owner notes and
no out-of-task changes; nothing it revealed invalidates or reshapes a pending
task. t012–t017 remain in order; t014's dependency on t011 is now satisfied.

Changes made:

- `approach.md`: two factual corrections from t011's implementation — the
  snow coverage ping-pong targets are FloatType, not half-float (half's ulp
  freezes the tiny per-substep increments), and `state().snow` now also
  exposes `runnels`.
- `LESSONS.md`: unchanged; all entries are platform facts and t011's two new
  lessons (FloatType accumulation, GLSL `patch` reserved word) are already
  recorded there. 3934 chars, under the limit.
- `questions.md`: unchanged; no questions outstanding.