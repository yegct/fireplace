// The on-screen touch controls (t028, DESIGN.md §9 on phones): coarse-pointer
// devices get finger-sized buttons for the four core controls — add log,
// mute, auto, help — placed in the letterbox bars around the fixed 16:9
// stage (the bottom bar in portrait, a side bar in landscape), so they never
// cover the fireplace, window or sign. Fullscreen, the debug overlay and the
// timescale stay keyboard-only. On a fine pointer nothing of this shows and
// the keyboard router in ui/controls.js remains the only input.
//
// Touch input is Pointer Events throughout: while the help overlay shows, ANY
// tap only dismisses it (the keys' rule — the dismissal does nothing else)
// and it is the user gesture that starts the audio; the first pointerdown or
// touchend starts the audio graph too, not only a keypress (Safari keeps
// audio silent until a gesture). The buttons act on pointerdown only, so a
// browser's follow-up click event never fires an action twice.

const BTN = 56;            // finger-sized target in CSS px (44 px+ required)
const GAP = 10;
const MIN_BAR = BTN + 8;   // a bar must fit a button plus a little slack
const Z = 20;              // above the overlay container (z-index 10)

const BUTTONS = [
  { id: 'add-log', label: 'Log', title: 'add a log' },
  { id: 'mute', label: 'Mute', title: 'mute / unmute' },
  { id: 'auto', label: 'Auto', title: 'auto feed fire' },
  { id: 'help', label: '?', title: 'help' },
];

export function createTouchControls({ overlays, onAddLog, onToggleMute,
  onToggleAuto, onFirstGesture }) {
  const mq = window.matchMedia
    ? window.matchMedia('(pointer: coarse)') : null;
  let coarse = !!(mq && mq.matches);
  let sawTouch = false; // a first touch latches coarse even if the mq lies
  let visible = false;
  let args = null;      // last {vw, vh, letterbox} from main's layout()
  let rects = BUTTONS.map((b) => ({ id: b.id, x: 0, y: 0, w: 0, h: 0 }));
  let shown = { muted: null, auto: null };

  const style = document.createElement('style');
  style.textContent = `
#touch-controls {
  position: fixed; left: 0; top: 0; width: 100%; height: 100%;
  pointer-events: none; z-index: ${Z}; display: none;
}
#touch-controls .tbtn {
  position: absolute; box-sizing: border-box; pointer-events: auto;
  touch-action: none; -webkit-user-select: none; user-select: none;
  -webkit-tap-highlight-color: transparent; -webkit-touch-callout: none;
  display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: 3px; margin: 0; padding: 0;
  border-radius: 14px; border: 1px solid rgba(255, 214, 150, 0.35);
  background: linear-gradient(180deg, rgba(72, 48, 28, 0.94),
    rgba(46, 30, 17, 0.94));
  color: #ffe3b0; font-family: Georgia, 'Palatino Linotype', serif;
  font-size: 12px; letter-spacing: 0.04em;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
}
#touch-controls .tbtn:active { filter: brightness(1.35); }
#touch-controls .tdot {
  width: 8px; height: 8px; border-radius: 50%; background: #5a4632;
}
#touch-controls .tbtn.on .tdot {
  background: #ffb347; box-shadow: 0 0 6px rgba(255, 179, 71, 0.8);
}
`;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'touch-controls';
  document.body.appendChild(root);

  const els = {};
  for (const def of BUTTONS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tbtn';
    b.title = def.title;
    b.setAttribute('aria-label', def.title);
    const lab = document.createElement('span');
    lab.className = 'tlabel';
    lab.textContent = def.label;
    const dot = document.createElement('span');
    dot.className = 'tdot';
    b.appendChild(lab);
    b.appendChild(dot);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('pointerdown', () => {
      // pointerdown only: the follow-up click must not act twice. The dots
      // catch up on the next frame's sync() from main.
      if (def.id === 'add-log') onAddLog();
      else if (def.id === 'mute') onToggleMute();
      else if (def.id === 'auto') onToggleAuto();
      else overlays.helpShown ? overlays.hideHelp() : overlays.showHelp();
    });
    root.appendChild(b);
    els[def.id] = { btn: b, lab, dot };
  }

  // ---- placement: the buttons live in the letterbox bars, never on the stage
  function place(vw, vh, L) {
    const n = BUTTONS.length;
    const span = n * BTN + (n - 1) * GAP;
    const hb = Math.min(L.top, L.bottom);   // equal by construction
    const wb = Math.min(L.left, L.right);   // equal by construction
    const out = [];
    if (hb >= MIN_BAR) {
      // Bottom bar (portrait): one row, low for thumb reach but clear of the
      // bar's outer edge and of the stage.
      const inset = Math.min(24, Math.max(4, hb - BTN - 8));
      const y = vh - inset - BTN;
      const x0 = Math.max(4, (vw - span) / 2);
      for (let i = 0; i < n; i++) {
        out.push({ id: BUTTONS[i].id, x: x0 + i * (BTN + GAP), y, w: BTN,
          h: BTN });
      }
    } else if (wb >= MIN_BAR) {
      // Side bars (landscape phone): one column in the right bar, centred.
      const x = vw - wb + (wb - BTN) / 2;
      const y0 = Math.max(4, (vh - span) / 2);
      for (let i = 0; i < n; i++) {
        out.push({ id: BUTTONS[i].id, x, y: y0 + i * (BTN + GAP), w: BTN,
          h: BTN });
      }
    } else {
      // Degenerate viewport with no bar that fits: a row hard at the bottom
      // edge (clamped on screen; only reachable on tiny windows).
      const y = Math.max(4, vh - BTN - 4);
      const x0 = Math.max(4, (vw - span) / 2);
      for (let i = 0; i < n; i++) {
        out.push({ id: BUTTONS[i].id, x: x0 + i * (BTN + GAP), y, w: BTN,
          h: BTN });
      }
    }
    rects = out;
    for (let i = 0; i < n; i++) {
      const r = out[i];
      const s = els[BUTTONS[i].id].btn.style;
      s.left = `${r.x}px`;
      s.top = `${r.y}px`;
      s.width = `${r.w}px`;
      s.height = `${r.h}px`;
    }
  }

  function updateVisibility() {
    const v = coarse || sawTouch;
    if (v === visible) return;
    visible = v;
    root.style.display = v ? 'block' : 'none';
    if (v) {
      if (args) place(args.vw, args.vh, args.letterbox);
      paint();
    }
  }

  function markTouch() {
    if (sawTouch) return;
    sawTouch = true;
    updateVisibility();
  }

  // While the help shows, any tap only dismisses it (the keys' rule) and is
  // the gesture that starts the audio; capture phase so a button under the
  // tap does not also act. Otherwise the first pointerdown starts the audio.
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') markTouch();
    if (overlays.helpShown) {
      overlays.hideHelp();
      onFirstGesture();
      e.stopPropagation();
      return;
    }
    onFirstGesture();
  }, true);
  // touchend as the Safari-safe fallback gesture (pointerdown already covers
  // every tap the harness and modern browsers send; both are idempotent).
  window.addEventListener('touchend', () => {
    markTouch();
    onFirstGesture();
  }, { passive: true });
  if (mq && mq.addEventListener) mq.addEventListener('change', updateVisibility);

  // Reflect the mute / auto state in the buttons' dots and label; main calls
  // sync() every frame, so DOM writes happen only while a state changed.
  const painted = { muted: null, auto: null };
  function sync(muted, auto) {
    if (muted !== undefined) shown.muted = !!muted;
    if (auto !== undefined) shown.auto = !!auto;
    paint();
  }

  function paint() {
    if (!visible) return;
    if (painted.muted !== shown.muted) {
      painted.muted = shown.muted;
      const m = els.mute;
      m.btn.classList.toggle('on', !shown.muted);
      m.lab.textContent = shown.muted ? 'Muted' : 'Mute';
      m.btn.setAttribute('aria-pressed', String(shown.muted));
    }
    if (painted.auto !== shown.auto) {
      painted.auto = shown.auto;
      const a = els.auto;
      a.btn.classList.toggle('on', shown.auto);
      a.btn.setAttribute('aria-pressed', String(shown.auto));
    }
  }

  return {
    layout(a) { args = a; place(a.vw, a.vh, a.letterbox); updateVisibility(); },
    sync,
    info() {
      return {
        coarse: coarse || sawTouch,
        visible,
        buttons: rects.map((r) => ({ ...r })),
      };
    },
  };
}