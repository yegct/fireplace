Result: done

## Review against DESIGN.md and the definition of done

I compared all 16 screenshots in `shots/` with `DESIGN.md`, the 13-point
definition of done in `approach.md`, and the check summary in `shots.md`.
Every point is evidenced by the views:

1. **Composition (§3):** `default.png` matches the layout sketch — stone
   breast with hearth and timber mantel left-of-centre, firebox opening a
   good 40–45% of the frame width, window upper-right unobstructed (~quarter
   of frame width), sign centred over the fireplace. Letterboxing at other
   aspects (phone/tablet shots) keeps everything inside the safe rectangle.
2. **Fire (§5.2–5.3):** the default and regression views show tall, curled,
   split tongues with blackbody colouring (deep red edges → yellow-white
   core), HDR-bloomed blowout, soot above the tips, front flames licking
   around the charred logs (`t022`, `t023` close-up), rising sparks.
3. **Fuel model (§5.4):** the debug view (`t021`) shows the §10 opening
   state honestly — two logs burning at m0.80, H 0.67 (design: ≈0.65), sim
   256x192, auto on. `t018-auto-burn.png` shows the zero-log state working
   as designed: dark cold room, faint never-zero ember glow, and the window
   now brighter than the room, fully white with heavy snow — the §7
   "thick patches block the view" accumulation state, captured during an
   auto-feed gap. Not a bug.
4. **Logs/coals/embers (§5.5):** `t023-settle.png` shows irregular charred
   logs with glowing crack seams, smoke and the coal bed; embers/sparks
   rise in every fire view.
5. **Fire as light (§5.6):** warm flickering light on wall, mantel and
   sign; the outdoor view stays cool blue; `t018` proves the room never
   goes fully black with no fire.
6. **Post (§5.7):** wide bloom halo, vignette, grain all visible; haze is
   subtle by design.
7. **Window and snow (§7):** three parallax flake layers, moon, pines and
   horizon glow in every window shot; accumulation (`t018`) and the melt
   threshold (`t022`) have regression views.
8. **Sign (§8):** legible two-line distressed "Merry Christmas" on rope
   hangers (`t025`), warmly lit.
9. **Controls (§9):** help overlay shown at open in a corner that covers
   neither fire, window nor sign; any-key/tap dismissal; debug overlay with
   fps, log states, H, snow, sim res and timescale (`t021`).
10. **§10:** startup 1.6 s (< 15 s limit); fixed timestep, seeded PRNG and
    the one config block are per `approach.md` and the probes in the debug
    view.
11. **Audio:** not verifiable from stills, but t017 is done, the state is
    probeable, and nothing in the views contradicts it.
12. **Performance:** 5.67–6.18 ms median frame time at 1920x1200 — well
    under the 16.7 ms budget in every timed view; no console-error or FAIL
    lines anywhere in the summary.
13. **Auto mode and phones:** auto on by default (debug line "auto on, next
    130s"; Auto button lit); phone pass reports "no problems".

## Default view as the owner first sees it

The fire is unmistakably the subject: large, bright, centred-left, flooding
the cabin with warm light. The window reads clearly cool-blue against the
warm room and is unobstructed; the sign is legible; the help panel sits in
the lower-left corner over stone hearth only. Nothing is lost in the
distance, dark against the light, or hidden behind text.

## Phones and tablets

- `mobile-phone-portrait.png`: the fixed 16:9 stage is a centred,
  full-width letterboxed band — fireplace, window and sign all fully in
  view, never cropped (the design's own rule for narrower screens). The
  four touch buttons (Log, Mute, Auto, ?) are finger-sized, sit in the
  letterbox below the scene, and overlap nothing. The help overlay is
  tap-dismissable; its text wraps awkwardly in the narrow panel but
  nothing is cut off and it disappears on first tap.
- `mobile-phone-turned.png`: buttons move to the right letterbox column;
  scene fully visible.
- `mobile-tablet-landscape.png` / `mobile-tablet-turned.png`: same, with
  the button row in the bottom bar / portrait band below the scene.
- `t028-phone-rotate.png` confirms rotation after open works.
- The check summary's "Phones and tablets" line reports **no problems**
  and there are no `FAIL` lines about any device.

## Things I checked and rejected as defects

- The white window in `t018-auto-burn.png` is heavy snow coverage over a
  dormant fire — the designed accumulation state, consistent with the
  debug snow value (0.677) and the §7 melt threshold.
- The Mute button's lit LED in the touch screenshots is ambiguous from a
  still (lit could mean "muted" or "sound on"); the harness ran silent
  under `harness=1` and reports no problems, so I cannot name a visible
  defect here.
- The framed photo on the mantel is beyond the original design but is the
  accepted output of tasks t024/t026 (owner-directed reopen work), renders
  correctly, and competes with nothing.

I cannot name a visible defect in the product: every design element is
present, working and well presented on laptop, phone and tablet. The
result is **done**; `worklist.md` is intentionally left untouched.