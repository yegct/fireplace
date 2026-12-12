# t005 attempt 1: check passed

```
Check of t005
  GPU: ANGLE (AMD, AMD Radeon 890M Graphics (radeonsi gfx1150 LLVM 20.1.2), OpenGL ES 3.2)
  Startup (page load to ready): 0.6 s; limit 15 s
  Frame time, default view at 1920x1200: median 1.28 ms of [1.2, 1.28, 1.29]; limit 16.7 ms
  View "flames": scratch/checks/t005/verify-1/shots/flames.png  mean rgb(75,40,24), std. dev. 35
    with the checks drawn on it: scratch/checks/t005/verify-1/shots/flames-annotated.png
  View "flame-perf": scratch/checks/t005/verify-1/shots/flame-perf.png  mean rgb(72,40,24), std. dev. 33.3
    with the checks drawn on it: scratch/checks/t005/verify-1/shots/flame-perf-annotated.png
      frame time at 1920x1200: median 1.3 ms of [1.3, 1.28, 1.37]
  View "t001-clock" (regression): scratch/checks/t005/verify-1/shots/t001-clock.png  mean rgb(75,40,24), std. dev. 35
  View "t001-letterbox" (regression): scratch/checks/t005/verify-1/shots/t001-letterbox.png  mean rgb(72,40,25), std. dev. 33.2
    with the checks drawn on it: scratch/checks/t005/verify-1/shots/t001-letterbox-annotated.png
      frame time at 1920x1200: median 1.45 ms of [1.41, 1.45, 1.46]
  View "t002-default" (regression): scratch/checks/t005/verify-1/shots/t002-default.png  mean rgb(74,40,25), std. dev. 35.4
    with the checks drawn on it: scratch/checks/t005/verify-1/shots/t002-default-annotated.png
  View "t003-materials" (regression): scratch/checks/t005/verify-1/shots/t003-materials.png  mean rgb(72,40,25), std. dev. 33.2
    with the checks drawn on it: scratch/checks/t005/verify-1/shots/t003-materials-annotated.png
      frame time at 1920x1200: median 1.48 ms of [1.5, 1.48, 1.46]
  View "t003-wall-closeup" (regression): scratch/checks/t005/verify-1/shots/t003-wall-closeup.png  mean rgb(62,30,16), std. dev. 14.8
    with the checks drawn on it: scratch/checks/t005/verify-1/shots/t003-wall-closeup-annotated.png
  View "t004-fire-glow" (regression): scratch/checks/t005/verify-1/shots/t004-fire-glow.png  mean rgb(72,40,24), std. dev. 32.7
    with the checks drawn on it: scratch/checks/t005/verify-1/shots/t004-fire-glow-annotated.png
      frame time at 1920x1200: median 1.46 ms of [1.5, 1.45, 1.46]
  View "t004-fire-live" (regression): scratch/checks/t005/verify-1/shots/t004-fire-live.png  mean rgb(75,40,24), std. dev. 35
  Retired regression measure (not run): t002-default "firebox interior is darker than the wall", retired by t004
  Details: scratch/checks/t005/verify-1/result.json
RESULT: PASS
```
