// audio.js — soundBank: every sound is synthesized in the browser, no files,
// no network. Gulls, a shrine bell, sled runners on mud, the delivery stamp.
// Audio only starts after the player's first key or click (browser rules).

let audioContext = null;
let muted = false;

export function ensureAudio() {
  if (audioContext || typeof window === 'undefined') return audioContext;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  audioContext = new Ctor();
  return audioContext;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function tone(freq, seconds, { type = 'sine', gain = 0.08, slideTo = null, delay = 0 } = {}) {
  const ctx = ensureAudio();
  if (!ctx || muted) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

export const soundBank = {
  step() { tone(180 + Math.random() * 40, 0.05, { type: 'triangle', gain: 0.02 }); },
  pole() { tone(120, 0.14, { type: 'triangle', gain: 0.045, slideTo: 70 }); },
  splash() { tone(600, 0.18, { type: 'sine', gain: 0.03, slideTo: 220 }); },
  bell() { tone(1320, 0.7, { type: 'sine', gain: 0.07 }); tone(1980, 0.5, { type: 'sine', gain: 0.03 }); },
  gull() { tone(1500, 0.16, { type: 'sawtooth', gain: 0.012, slideTo: 950 }); },
  coin() { tone(990, 0.09, { type: 'square', gain: 0.03 }); tone(1480, 0.14, { type: 'square', gain: 0.03, delay: 0.07 }); },
  stamp() { tone(90, 0.22, { type: 'sine', gain: 0.16, slideTo: 45 }); },
  warning() { tone(520, 0.16, { type: 'triangle', gain: 0.06 }); tone(520, 0.16, { type: 'triangle', gain: 0.06, delay: 0.2 }); },
  choice() { tone(392, 0.3, { type: 'triangle', gain: 0.06 }); tone(294, 0.4, { type: 'triangle', gain: 0.06, delay: 0.22 }); },
  rescue() { tone(523, 0.2, { type: 'triangle', gain: 0.06 }); tone(659, 0.2, { type: 'triangle', gain: 0.06, delay: 0.16 }); tone(784, 0.34, { type: 'triangle', gain: 0.06, delay: 0.32 }); },
  fail() { tone(220, 0.5, { type: 'triangle', gain: 0.07, slideTo: 110 }); },
};
