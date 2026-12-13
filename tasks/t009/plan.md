# t009 plan: window frame, glass and the outdoors

- Replace the flat placeholder fill in `src/world/cabin.js` with a new
  `src/world/window.js`: timber frame with mullions (2 columns x 3 rows of
  panes) and a sill in the existing wall opening, plus a glass pane. Keep the
  `window-frame` part name so `shellInfo()` still reports it.
- Outdoors: a separate small offscreen scene/target (dark blue-violet sky,
  hint of moon, distant pine silhouettes, faint horizon glow), re-rendered as
  simulated time advances and shown through the glass. Its lighting is
  independent of the fire, so it stays cool/blue even in a roaring room.
- Check-only camera preset `cam=window` (document in approach.md): frames the
  window so glass + frame fill at least ~70% of the view, centred; the kept
  close view and its measures assume that framing.
- Add `windowInfo()` to `window.__demo`:
  `{ glass, sill, panes: [cols, rows], glassShowsOutdoors,
     outdoors: { rendered, targetSize: [w, h], renders, fireLit } }`.
- Risks: the outdoor target must stay bright enough that t008's kept
  "window stays cool and blue" and t002's "window stands out" still pass;
  glass transparency must not mis-sort against the additive flame layers;
  mullions must not block the outdoor view.
- Result: from the design camera a timber-framed, mullioned window upper-right
  with a cool night outdoors behind the glass against the warm firelit room;
  the close view shows frame, mullions, sill and night sky plainly.