// The DOM overlays (t014, DESIGN.md §9): the keyboard-help panel and the
// debug panel. Both live in one container anchored to the 16:9 stage rect
// (not the viewport), so a letterboxed view's bars never carry a panel and
// the panels keep the same stage fractions at any aspect. They fade with a
// 300 ms opacity transition and stay pointer-transparent: nothing is
// interactive, so the overlays must never swallow a click or a key.

const FADE_MS = 300;

// The key list from DESIGN.md §9 (plus t018's auto-mode key), in table order.
const HELP_ROWS = [
  ['Space / L', 'add a log'],
  ['A', 'auto feed fire'],
  ['F', 'fullscreen'],
  ['M', 'mute / unmute'],
  ['D', 'debug overlay'],
  ['H / Enter', 'this help'],
];

function div(id, className) {
  const el = document.createElement('div');
  if (id) el.id = id;
  if (className) el.className = className;
  return el;
}

export function createOverlays() {
  const style = document.createElement('style');
  style.textContent = `
#overlay-stage {
  position: absolute;
  pointer-events: none;
  z-index: 10;
  font-family: Georgia, 'Palatino Linotype', 'Book Antiqua', serif;
  line-height: 1.35;
}
#overlay-stage .panel {
  position: absolute;
  box-sizing: border-box;
  overflow: hidden;
  border-radius: 0.45em;
  border: 1px solid rgba(128, 90, 54, 0.6);
  box-shadow: 0 0.15em 1em rgba(0, 0, 0, 0.55);
  opacity: 0;
  visibility: hidden;
  transition: opacity ${FADE_MS}ms ease, visibility 0s linear ${FADE_MS}ms;
}
#overlay-stage .panel.shown {
  opacity: 1;
  visibility: visible;
  transition: opacity ${FADE_MS}ms ease, visibility 0s;
}
/* The help panel: translucent dark wood (warm grain stripes) with warm
   cream text, low in the bottom-left corner of the stage (x .02-.20,
   y .70-.97) so it never covers the fire, the window or the sign. */
#help-overlay {
  left: 2%;
  top: 70%;
  width: 18%;
  height: 27%;
  padding: 0.5em 0.75em;
  color: #f0d6a8;
  background:
    repeating-linear-gradient(177deg,
      rgba(64, 42, 24, 0.88) 0px, rgba(51, 34, 19, 0.88) 6px,
      rgba(72, 48, 28, 0.88) 11px, rgba(46, 30, 17, 0.88) 17px),
    rgba(40, 26, 15, 0.88);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
}
#help-overlay .title {
  font-size: 1em;
  letter-spacing: 0.08em;
  color: #ffe3b0;
  border-bottom: 1px solid rgba(255, 214, 150, 0.3);
  padding-bottom: 0.2em;
}
#help-overlay .row {
  display: flex;
  align-items: baseline;
  gap: 0.5em;
  font-size: 0.9em;
  margin-top: 0.18em;
}
#help-overlay .key {
  flex: 0 0 auto;
  font-size: 0.82em;
  padding: 0 0.4em;
  border-radius: 0.3em;
  background: rgba(255, 214, 150, 0.14);
  border: 1px solid rgba(255, 214, 150, 0.35);
  color: #ffe9c4;
  white-space: nowrap;
}
#help-overlay .act { color: #e6cda0; }
#help-overlay .hint {
  margin-top: 0.25em;
  font-size: 0.74em;
  font-style: italic;
  color: #c9a273;
}
/* The debug panel: the same dark wood, smaller monospace warm text, top-left
   of the stage (x .02-.20, y .05-.30) — clear of the window and the sign. */
#debug-overlay {
  left: 2%;
  top: 5%;
  width: 18%;
  height: 28%;
  padding: 0.45em 0.7em;
  font-family: 'DejaVu Sans Mono', 'Cousine', 'Courier New', monospace;
  font-size: 0.72em;
  color: #ffd9a0;
  background:
    repeating-linear-gradient(3deg,
      rgba(42, 28, 16, 0.88) 0px, rgba(34, 23, 13, 0.88) 8px,
      rgba(48, 32, 18, 0.88) 15px, rgba(31, 21, 12, 0.88) 23px),
    rgba(28, 19, 11, 0.88);
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
}
#debug-overlay .dtitle {
  font-size: 1.05em;
  letter-spacing: 0.08em;
  color: #ffe3b0;
  border-bottom: 1px solid rgba(255, 214, 150, 0.3);
  padding-bottom: 0.15em;
  margin-bottom: 0.25em;
}
#debug-overlay .drow { margin-top: 0.12em; white-space: nowrap; }
#debug-overlay .dlab { color: #c9a06a; }
`;
  document.head.appendChild(style);

  const stage = div('overlay-stage');

  // ---- help panel
  const help = div('help-overlay', 'panel');
  const title = div(null, 'title');
  title.textContent = 'Controls';
  help.appendChild(title);
  for (const [key, act] of HELP_ROWS) {
    const row = div(null, 'row');
    const k = div(null, 'key');
    k.textContent = key;
    const a = div(null, 'act');
    a.textContent = act;
    row.appendChild(k);
    row.appendChild(a);
    help.appendChild(row);
  }
  const hint = div(null, 'hint');
  hint.textContent = 'press any key to dismiss';
  help.appendChild(hint);

  // ---- debug panel: fixed rows, values filled by updateDebug()
  const debug = div('debug-overlay', 'panel');
  const dtitle = div(null, 'dtitle');
  dtitle.textContent = 'Debug';
  debug.appendChild(dtitle);
  function drow(label) {
    const row = div(null, 'drow');
    const lab = document.createElement('span');
    lab.className = 'dlab';
    lab.textContent = label + ' ';
    const val = document.createElement('span');
    row.appendChild(lab);
    row.appendChild(val);
    debug.appendChild(row);
    return val;
  }
  const dFps = drow('fps');
  const dTs = drow('time');
  const dH = drow('H');
  const dSnow = drow('snow');
  const dSim = drow('sim');
  const dAuto = drow('auto'); // t021: auto-feed state (on/off, next add, adds)
  const dLog = [drow('log1'), drow('log2'), drow('log3')];

  stage.appendChild(help);
  stage.appendChild(debug);
  document.body.appendChild(stage);

  let helpShown = false;
  let debugShown = false;
  let lastDebugUpdate = -1e9;

  return {
    el: stage,

    // Anchor the container to the stage rect (fractions inside it are the
    // panel positions above); fontSize scales the panels with the stage.
    layout(rect, fontSize) {
      stage.style.left = `${rect.left}px`;
      stage.style.top = `${rect.top}px`;
      stage.style.width = `${rect.width}px`;
      stage.style.height = `${rect.height}px`;
      stage.style.fontSize = `${fontSize}px`;
    },

    showHelp() {
      helpShown = true;
      // On a touch screen there is no key to press: the tap dismisses it.
      hint.textContent = window.matchMedia
        && window.matchMedia('(pointer: coarse)').matches
        ? 'tap anywhere to dismiss' : 'press any key to dismiss';
      help.classList.add('shown');
    },
    hideHelp() {
      helpShown = false;
      help.classList.remove('shown');
    },
    toggleDebug() {
      debugShown = !debugShown;
      debug.classList.toggle('shown', debugShown);
      if (debugShown) lastDebugUpdate = -1e9; // refresh at once when shown
    },

    // Refresh the debug values; called every frame by main but throttled to
    // ~10 Hz (real time) and skipped while hidden.
    updateDebug(d) {
      if (!debugShown) return;
      const now = performance.now();
      if (now - lastDebugUpdate < 100) return;
      lastDebugUpdate = now;
      dFps.textContent = d.fps.toFixed(0);
      dTs.textContent = `${d.timescale}x`;
      dH.textContent = d.H.toFixed(2);
      dSnow.textContent = d.snow.toFixed(3);
      dSim.textContent = `${d.simRes[0]}x${d.simRes[1]}`;
      dAuto.textContent = d.auto
        ? `on, next ${Math.ceil(d.autoNextAddIn)}s, +${d.autoAdds}`
        : 'off';
      for (let i = 0; i < 3; i++) {
        const l = d.logs[i];
        dLog[i].parentElement.style.display = l ? '' : 'none';
        if (l) {
          dLog[i].textContent =
            `${l.slot} ${l.phase} m${l.mass.toFixed(2)}`;
        }
      }
    },

    get helpShown() { return helpShown; },
    get debugShown() { return debugShown; },
  };
}