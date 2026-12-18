// The keyboard controls (t014, DESIGN.md §9): the demo's one key listener.
// While the help overlay is showing, ANY key only dismisses it — that
// keypress does nothing else (it is the user gesture that starts the audio,
// §5.8) — and the other controls take effect only once it is hidden. H/Enter
// bring the overlay back at any time. [ and ] step the timescale (1x-32x,
// doubling/halving); D toggles the debug overlay; F toggles fullscreen; M
// toggles the mute flag and tells the audio graph; A toggles auto mode (t018:
// the fire feeds itself indefinitely). Browser-level combos (ctrl/meta/alt)
// are left alone.

import { CONFIG } from '../config.js';

const TIMESCALE_MIN = 1;
const TIMESCALE_MAX = 32;

function toggleFullscreen() {
  try {
    if (document.fullscreenElement) {
      const p = document.exitFullscreen();
      if (p && p.catch) p.catch(() => {});
    } else {
      const p = document.documentElement.requestFullscreen();
      if (p && p.catch) p.catch(() => {});
    }
  } catch { /* headless or disallowed: stay windowed */ }
}

export function createControls({ overlays, onAddLog, onDismissOverlay, onMute,
  onToggleAuto }) {
  let timescale = 1;
  let muted = CONFIG.audio.mutedByDefault;

  function setTimescale(x) {
    const v = Number(x);
    timescale = Math.min(TIMESCALE_MAX,
      Math.max(TIMESCALE_MIN, Number.isFinite(v) ? v : 1));
    return timescale;
  }

  // The mute flag, flipped by the M key and by the on-screen mute button
  // (t028); the audio graph is told through onMute.
  function toggleMute() {
    muted = !muted;
    if (onMute) onMute(muted);
    return muted;
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const code = e.code;
    if (overlays.helpShown) {
      // Any keypress only dismisses the overlay; it does nothing else. The
      // dismissal is the user gesture that starts the audio (§5.8).
      if (code === 'Space' || code === 'Enter') e.preventDefault();
      overlays.hideHelp();
      if (onDismissOverlay) onDismissOverlay();
      return;
    }
    switch (code) {
      case 'Space':
      case 'KeyL':
        e.preventDefault();
        onAddLog();
        break;
      case 'KeyF':
        toggleFullscreen();
        break;
      case 'KeyM':
        toggleMute();
        break;
      case 'KeyA':
        // Auto mode (t018): toggle the indefinite-burning scheduler. The
        // toggle itself adds nothing; the schedule runs on the sim clock.
        if (onToggleAuto) onToggleAuto();
        break;
      case 'KeyD':
        overlays.toggleDebug();
        break;
      case 'BracketRight':
        setTimescale(timescale * 2);
        break;
      case 'BracketLeft':
        setTimescale(timescale / 2);
        break;
      case 'KeyH':
      case 'Enter':
        overlays.showHelp();
        break;
      default:
        break;
    }
  });

  return {
    get timescale() { return timescale; },
    get muted() { return muted; },
    setTimescale,
    toggleMute,
  };
}