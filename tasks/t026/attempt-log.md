# Attempt log — t026 (attempt 1)

- Session start. Read prompt, plan, checks, photo.js, main.js cam presets.
- Plan: (1) regenerate src/assets/ac_ct.jpg from scratch/ac_ct.jpg (rotate 90°
  CW, crop (0,100,2230,2379) of rotated 2316x3088, scale long side ~1024,
  q≈85); (2) double PHOTO_W/H in photo.js + report outer `height` in
  photoInfo(); (3) move ?cam=photo from 0.46 m to ~0.85 m.
- Checks probe photoInfo().width (0.3–0.42) and .height (0.3–0.45); current
  info() reports width but no height — must add it.
- Image: PIL ROTATE_270 = 90° CW; crop (0,100,2230,2379) of the rotated
  2316x3088; resize to 960x1024 LANCZOS, q85 → 235 KB. Side-by-side with
  scratch/ac_ct_mantel.jpg (scratch/t026_compare.png) confirms identical
  framing, visibly sharper. Installed over src/assets/ac_ct.jpg.
- Code: PHOTO_W/H doubled (0.312/0.3328), info() now reports height: oh;
  ?cam=photo moved 0.46 → 0.85 m (fov 30°: 0.85 m view height ≈ 0.456 m,
  frame 0.369 m ≈ 81% — matches the old 0.46 m ratio).
- `harness check --view photo`: all probes/regions ok (image 1024, width
  0.348, height 0.3688, distance 0.8501, frame time 5.9 ms). Screenshots
  verified: default view shows the doubled print standing on the mantel clear
  of sign/window; cam=photo frames the whole frame, faces legible. t024
  regressions still pass (no retire needed).
- Full `harness check`: RESULT: PASS, banked. `harness check --all`:
  RESULT: PASS (all 46 regression views), banked (0868598bf7). changes.md
  written. Done.