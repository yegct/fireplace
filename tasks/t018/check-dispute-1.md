# t018 check dispute

## View and measure

Regression view **t007-grows**, probe **"three logs end up in the firebox"**
(`window.__demo.state().logs.length === 3`, after `?preset=dying`, two
`addLog()` calls and `step 90`). It is the only failing measure in the whole
run: t018's three views and the other 31 regression views pass
(`harness check --all`, scratch/checks/t018/full/result.json).

## Why no correct implementation of t018 can pass it

- t018's task is indefinite burning: a scheduler adds logs on randomized
  delays and counts "within the cap of three" so the fire cycles
  roaring / maintained / burned-down and "never sits at the ember state for
  more than a couple of minutes". That is only possible if a spent log frees
  its grate slot. Before t018 a spent log stayed in its slot forever as a
  glowing remnant (it remained in the fuel model), so `logs.length` never
  dropped and this probe held trivially.
- The leaving behaviour is what the design says, not an invention of t018:
  DESIGN.md §9 "There is no remove-log key: **logs leave by burning**";
  §5.4 spent logs "collapse (a visible shift and a spark burst) and **add to
  the ash and coal bed**". t018's own locked checks encode it too: the
  auto-burn timeline treats `logs.length === 0` as a real state the scheduler
  must escape ("no long spell without logs"), and its whole cycle depends on
  slots being reused.
- Measured, same actions as the view (draft probe, `seed=42&preset=dying`,
  phase+mass sampled at t=30/60/90 s after the two adds):
  `co0.12 bu0.93 bu0.93 | co0.03 bu0.85 bu0.85 | bu0.76 bu0.76`;
  log count at t=90 = **2**; H at t=90 = 0.68. A 6 s-step timeline puts the
  original log's burn-out at t≈70 (mass 0.030 @ t=60, 0.012 @ t=66, 0.000 @
  t=70); it then collapses into the coal bed over ~1.3 s and leaves the
  grate. At the view's t=90 the firebox holds the two added logs (mass ≈0.81
  each), the third slot is free, and the fire has grown exactly as t007
  intended: H 0.14 → 0.68 ("H rises toward the fuller-grate target" passes),
  flame brightness grows ("fire brightness visibly grows as the logs are
  added" passes), and both regions pass (firebox mean rgb(247,219,110),
  texture ≈2.0 — bright and textured).
- The screenshot (scratch/checks/t018/full/shots/t007-grows.png) shows the
  fed fire bright and textured in the firebox with two logs on the grate:
  nothing is broken, missing or mis-placed — only the count changed, because
  the spent log left as the design requires.
- No alternative satisfies both checks. Keeping spent logs in the fuel model
  (so the count stays 3 at t=90) makes t018 impossible: after three logs burn
  out the fire sits at the ember floor forever, slots never free, and t018's
  ember-state measures become vacuous. Slowing the burn or changing the dying
  preset to push the burn-down past 90 s would tune outside this task and
  falsify the preset's meaning ("one coal-ing log, H low, flames small").

## What the check should say instead

Retire the single measure **"three logs end up in the firebox"** from
t007-grows. The view's remaining probes and regions still protect everything
t007 built (the fed fire grows in brightness and H, and stays bright and
textured in the firebox). If a count measure is still wanted, restate it to
what holds under leaving-by-burning — e.g. that the added logs are present
and burning (`state().logs.filter(l => l.phase === 'burning').length >= 2`) —
the judge's call.