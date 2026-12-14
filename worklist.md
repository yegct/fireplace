# Worklist

## t024: Framed photograph on the mantel

Estimate: 1.5 h
Depends on: none

Add the owner's photograph as a framed print on the mantel, just to the right of the hanging "Merry Christmas" sign (window side), standing on the mantel top and leaning slightly against the chimney breast/wall. It must not cover the sign, the window or the fire, and it should read as a small framed photograph at the default camera.

The asset is prepared: scratch/ac_ct_mantel.jpg — 480x512, ~64 KB JPEG, sRGB (made from the owner's scratch/ac_ct.jpg: rotated 90 deg clockwise to upright, cropped to the two faces plus a little shoulder, long side 512 px). Keep scratch/ac_ct.jpg untouched; if the prepared copy is ever missing, regenerate it from there with the same transform. Copy the prepared file into src/ (e.g. src/assets/ac_ct.jpg) and import it as a data URL — the harness inlines image imports from src/. This one bundled image is an owner-approved exception to DESIGN.md §1's "no external asset files" rule; still no network loads.

Look: a simple frame (cabin-timber wood or a thin dark frame) around a photo plane whose map is the image, MeshStandardMaterial at mid roughness with at most a faint glass sheen; frame roughly 0.2 m tall so the faces stay legible. It receives the fire's warm flickering light and casts a soft shadow on the mantel/wall like the sign does. Static object: no PRNG or seed dependence.

Done: at the default camera a small framed photo stands on the mantel to the right of the sign, leaning against the breast, its image legible, warmly lit by the fire with a soft shadow; the sign, window and fire are unobstructed; the object is identical across seeds.
