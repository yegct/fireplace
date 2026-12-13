# t018 check dispute (attempt 2)

## View and measure

Regression view **t007-grows** (t007's kept view), probe **"three logs end up
in the firebox"**: `window.__demo.state().logs.length === 3` after
`?preset=dying`, two `addLog()` calls and `step 90`. It is the only failing
measure in the whole run: on this build (`harness check --all`,
scratch/checks/t018/full/result.json) all three t018 views and the other 31
regression views pass.

## Why no correct result can pass

- t018 is indefinite burning: a scheduler adds logs on randomized delays and
  counts within the three-slot cap so the fire cycles roaring / maintained /
  burned-down and "never sits at the ember state for more than a couple of
  minutes". That is only possible if a spent log frees its grate slot.
  DESIGN.md §9: "There is no remove-log key: **logs leave by burning**";
  §5.4: spent logs "collapse … and **add to the ash and coal bed**". t018's
  own locked checks assume the same model (the auto-burn timeline treats
  `logs.length === 0` as a real state the scheduler must escape, and its
  whole cycle depends on slots being reused).
- Measured on this build, same actions as the view: on `?preset=dying` the
  original log (mass ≈0.2, coaling) burns out at t≈70 (mass 0.030 at t=60,
  0.000 at t=70), collapses into the coal bed over ~1.3 s and leaves the
  grate; at the view's t=90 the firebox holds the two added logs (burning,
  mass ≈0.8 each) and H is 0.68. `logs.length` is **2**; `=== 3` is
  unreachable for any fuel model in which spent logs leave as §9 requires.
- The only way to make the count hold is to keep the spent log in
  `state().logs`. If it keeps its slot (the pre-t018 model) t018 is
  impossible — the three-log cap blocks every add after three placements and
  the fire sits at the ember floor forever. If it leaves the slot but stays
  in the array as a dead entry, t018's "no long spell without logs" and
  ember-floor probes pass only vacuously (`n` never reaches 0), and
  `state().logs` would report logs that are no longer on the grate.
- Nothing of t007's feature is lost: the same view's other measures all pass
  on this build — H rises from the dying opening toward the fuller-grate
  target, flame brightness grows, and both firebox regions pass (mean
  rgb(247,215,102), texture ≈2.0; 207.6 brightness above the wall against a
  want of 20+). The annotated screenshot
  (scratch/checks/t018/full/shots/t007-grows-annotated.png) shows a bright,
  textured fed fire with two logs on the grate: nothing broken, missing or
  mis-placed — only the count changed, because the spent log left as the
  design requires. t007-roaring still measures three logs present right
  after placement, and t018-auto-toggle still measures a manual `Space`
  adding a log.
- This is the same substance as attempt 1's dispute, already judged in the
  implementer's favour: tasks/t018/dispute-1.md decided "correct the check —
  the dispute is right", with the correction being retirement of this single
  measure in tasks/t018/retire.json. The runner rejected that correction on a
  formality only — retire.json[0]'s "reason" was 755 characters against the
  10-400 limit (logs/runner.log 14:44:35: "the corrected check is invalid …
  the check stands") — so no valid correction has ever been applied and the
  measure still runs. The judge's one correction for this task has therefore
  not yet been made; this dispute asks for it, with a compliant reason.

## What the check should say instead

Retire the single measure **"three logs end up in the firebox"** from
t007-grows and keep the rest of the view: its growth measures, regions and
screenshot still protect everything t007 built (the fed fire grows in
brightness and H and stays bright and textured in the firebox). A restated
count (e.g. "at least two burning logs") adds nothing those and the other
add-count probes do not already cover. `tasks/t018/retire.json` should read:

```json
[
  {
    "view": "t007-grows",
    "measure": "three logs end up in the firebox",
    "reason": "t018 lets a spent log collapse into the coal bed and leave the grate (DESIGN.md §9 'logs leave by burning'), freeing its slot; pre-t018 spent logs stayed in the fuel model, the only reason this count held. On ?preset=dying the original burns out at t≈70, so at t=90 the firebox holds the two added logs. The view's growth measures still pass; t007-roaring still counts three logs."
  }
]
```