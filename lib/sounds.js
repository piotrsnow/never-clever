'use client';

// Sound layer powered by Tone.js. Synthesises every effect on the fly so
// no audio files need to be shipped. The library is loaded lazily on the
// first user interaction (browsers require a user gesture before audio).

const STORAGE_KEY = 'nc.muted';

let TonePromise = null;
let started = false;
let synths = null;
let muted = false;
const listeners = new Set();

if (typeof window !== 'undefined') {
  try {
    muted = window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    muted = false;
  }
}

function loadTone() {
  if (!TonePromise) {
    TonePromise = import('tone');
  }
  return TonePromise;
}

async function ensureStarted() {
  if (typeof window === 'undefined') return null;
  const Tone = await loadTone();
  if (!started) {
    try {
      await Tone.start();
    } catch {
      // Ignored: Tone.start may reject if the context is already running.
    }
    started = true;
  }
  if (!synths) {
    const masterVol = new Tone.Volume(-6).toDestination();

    const blip = new Tone.Synth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.005, decay: 0.08, sustain: 0, release: 0.08 },
    }).connect(masterVol);

    const pluck = new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: { attack: 0.002, decay: 0.18, sustain: 0, release: 0.15 },
    }).connect(masterVol);

    const square = new Tone.Synth({
      oscillator: { type: 'square' },
      envelope: { attack: 0.005, decay: 0.12, sustain: 0, release: 0.1 },
      volume: -8,
    }).connect(masterVol);

    const noise = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.05 },
      volume: -18,
    }).connect(masterVol);

    const fmBass = new Tone.FMSynth({
      modulationIndex: 6,
      envelope: { attack: 0.01, decay: 0.4, sustain: 0, release: 0.4 },
      modulationEnvelope: { attack: 0.01, decay: 0.3, sustain: 0, release: 0.3 },
      volume: -4,
    }).connect(masterVol);

    synths = { Tone, masterVol, blip, pluck, square, noise, fmBass };
  }
  return synths;
}

// Public: trigger named sound. Safe to call before audio is initialised
// (it will lazy-init on first call). Never throws.
export function playSound(name) {
  if (typeof window === 'undefined') return;
  if (muted) return;
  ensureStarted()
    .then((s) => {
      if (!s || muted) return;
      const now = s.Tone.now();
      switch (name) {
        case 'start': {
          // Bright rising arpeggio.
          s.pluck.triggerAttackRelease('C5', 0.12, now);
          s.pluck.triggerAttackRelease('E5', 0.12, now + 0.1);
          s.pluck.triggerAttackRelease('G5', 0.18, now + 0.2);
          break;
        }
        case 'correct': {
          s.blip.triggerAttackRelease('E5', 0.08, now);
          s.blip.triggerAttackRelease('A5', 0.12, now + 0.06);
          break;
        }
        case 'wrong': {
          s.square.triggerAttackRelease('A3', 0.18, now);
          s.square.triggerAttackRelease('F3', 0.22, now + 0.12);
          break;
        }
        case 'levelUp': {
          s.pluck.triggerAttackRelease('C5', 0.1, now);
          s.pluck.triggerAttackRelease('E5', 0.1, now + 0.08);
          s.pluck.triggerAttackRelease('G5', 0.1, now + 0.16);
          s.pluck.triggerAttackRelease('C6', 0.18, now + 0.24);
          break;
        }
        case 'tick': {
          // Quiet, low metronome-like blip used for each second of countdown.
          // Velocity keeps it well below other UI sounds so it never dominates.
          s.blip.triggerAttackRelease('A4', 0.035, now, 0.25);
          break;
        }
        case 'lastTick': {
          // Higher pitch + slightly louder + tiny grace note - signals
          // "this is the final tick, time is about to run out".
          s.blip.triggerAttackRelease('E5', 0.05, now, 0.55);
          s.blip.triggerAttackRelease('A5', 0.07, now + 0.05, 0.55);
          break;
        }
        case 'click': {
          s.noise.triggerAttackRelease(0.03, now);
          s.blip.triggerAttackRelease('C5', 0.04, now);
          break;
        }
        case 'reveal': {
          s.pluck.triggerAttackRelease('G4', 0.18, now);
          s.pluck.triggerAttackRelease('B4', 0.18, now + 0.05);
          s.pluck.triggerAttackRelease('D5', 0.22, now + 0.1);
          break;
        }
        case 'flash': {
          s.blip.triggerAttackRelease('D6', 0.06, now);
          break;
        }
        case 'gameOver': {
          s.fmBass.triggerAttackRelease('A3', 0.25, now);
          s.fmBass.triggerAttackRelease('F3', 0.3, now + 0.18);
          s.fmBass.triggerAttackRelease('D3', 0.5, now + 0.4);
          break;
        }
        default:
          break;
      }
    })
    .catch(() => {
      // Audio failed (autoplay policy, etc.) - swallow silently.
    });
}

// Plays an ascending blip whose pitch grows with `step` (0-indexed).
// Used by the Chimp Test so each correct cell click sounds higher.
export function playStep(step) {
  if (typeof window === 'undefined' || muted) return;
  ensureStarted()
    .then((s) => {
      if (!s || muted) return;
      const scale = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'G6', 'A6', 'C7'];
      const note = scale[Math.min(step, scale.length - 1)];
      s.blip.triggerAttackRelease(note, 0.06, s.Tone.now());
    })
    .catch(() => {});
}

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = !!value;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
    } catch {
      // Ignored: localStorage may be unavailable.
    }
  }
  listeners.forEach((cb) => cb(muted));
}

export function toggleMuted() {
  setMuted(!muted);
  return muted;
}

export function subscribeMuted(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
