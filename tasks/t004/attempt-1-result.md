# t004 attempt 1: check passed

```
Check of t004
  GPU: ANGLE (AMD, AMD Radeon 890M Graphics (radeonsi gfx1150 LLVM 20.1.2), OpenGL ES 3.2)
  Startup (page load to ready): 0.6 s; limit 15 s
  Frame time, default view at 1920x1200: median 0.89 ms of [0.89, 0.89, 0.9]; limit 16.7 ms
  View "fire-glow": scratch/checks/t004/verify-1/shots/fire-glow.png  mean rgb(72,39,24), std. dev. 30.1
    with the checks drawn on it: scratch/checks/t004/verify-1/shots/fire-glow-annotated.png
      frame time at 1920x1200: median 0.94 ms of [0.94, 0.94, 0.99]
  View "fire-live": scratch/checks/t004/verify-1/shots/fire-live.png  mean rgb(74,39,24), std. dev. 31.9
  View "t001-clock" (regression): scratch/checks/t004/verify-1/shots/t001-clock.png  mean rgb(73,39,24), std. dev. 32.1
  View "t001-letterbox" (regression): scratch/checks/t004/verify-1/shots/t001-letterbox.png  mean rgb(71,39,24), std. dev. 30.7
    with the checks drawn on it: scratch/checks/t004/verify-1/shots/t001-letterbox-annotated.png
      frame time at 1920x1200: median 1 ms of [1, 0.99, 1.01]
  View "t002-default" (regression): scratch/checks/t004/verify-1/shots/t002-default.png  mean rgb(73,39,24), std. dev. 32.2
    with the checks drawn on it: scratch/checks/t004/verify-1/shots/t002-default-annotated.png
  View "t003-materials" (regression): scratch/checks/t004/verify-1/shots/t003-materials.png  mean rgb(71,39,24), std. dev. 30.7
    with the checks drawn on it: scratch/checks/t004/verify-1/shots/t003-materials-annotated.png
      frame time at 1920x1200: median 0.99 ms of [0.99, 1.02, 0.99]
  View "t003-wall-closeup" (regression): scratch/checks/t004/verify-1/shots/t003-wall-closeup.png  mean rgb(62,30,16), std. dev. 14.8
    with the checks drawn on it: scratch/checks/t004/verify-1/shots/t003-wall-closeup-annotated.png
  Retired regression measure (not run): t002-default "firebox interior is darker than the wall", retired by t004
  Details: scratch/checks/t004/verify-1/result.json
RESULT: PASS
```
