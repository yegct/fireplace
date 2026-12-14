# t025 changes: legible sign in the default view

What changed (only the sign's own textures and rope size; no lights, no
exposure, no other object):

- `src/world/signtexture.js`: the plank's weathered wood base colour is
  lighter (116,91,64 -> 168,132,93 per channel, grain/weather/cracks/knots
  unchanged). The plank hangs ~1 m above the fire's mouth light, so its face
  only catches grazing fire light; on the old dark wood that read as a dark
  rectangle. On the lighter wood the same fire light shows, and the dark
  aged-paint lettering now carries the contrast ("lit wood around darker
  letters", one of the task's two levers). Distressing (paint specks, grain
  streaks, chips, wood re-laid over the paint) is untouched.
- `src/world/sign.js` + `signtexture.js`: rope hangers 0.0115 -> 0.014 radius
  and a lighter hemp base, so they are discernible against the dark breast
  stone at the default camera and read as twisted cord up close.

What the screenshots should show:

- `sign-legible` (default view, unbrightened): both "Merry" and "Christmas"
  legible at a glance; the plank reads as warm firelit wood, not a dark
  rectangle; face region mean rgb(75,36,11) (was rgb(49,23,9)); the stone
  breast above it keeps its soft shadow (region mean unchanged, rgb(25,19,13));
  fire, window, mantel and stones pixel-for-pixel as before (scene mean moved
  60,39,22 -> 61,39,22).
- `sign-lettering-close`: plank face warm-lit, lettered, not blown
  (rgb(60,31,12), texture 10.3); rope hangers clearly visible.
- All 45 regression views pass (`harness check --all`), including t012's
  kept sign views — the sign was already a lower bound there, and a lit sign
  still passes.