# t016 replan

No worklist changes: t016 (adaptive quality) was accepted first try, there
are no owner notes, no skipped tasks, and nothing it revealed invalidates or
requires follow-up on t017 (audio) or t018 (auto mode). The frame budget
sits at ~5.5 ms median against 16.7 ms, leaving ample headroom for audio.

Changes made:

- `approach.md`: added `src/quality.js` to the module list and updated the
  "Adaptive quality" section — the auto scaler is now implemented (it was
  described as a late task), modules resize live on tier changes, and the
  probes (`state().quality`, `qualityInfo()`) are documented.
- `LESSONS.md`: unchanged; the one new platform fact (r187 shadow-map
  resize needs dispose + null) was already added by the implementation.
- `questions.md`: unchanged; no questions outstanding, none answered.