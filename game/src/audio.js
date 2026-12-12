// Tiny WebAudio synth: every sound is generated, no audio files, no network.
let ctx = null;
export let muted = false;
export function toggleMute() { muted = !muted; return muted; }

function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator(); const g = c.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noise(dur, gain = 0.1, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const g = c.createGain(); g.gain.value = gain;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}

export const sfx = {
  draw: () => noise(0.07, 0.045),
  play: () => { tone(520, 0.1, 'triangle', 0.1, 760); noise(0.06, 0.05); },
  hit: () => { noise(0.14, 0.16); tone(150, 0.16, 'square', 0.08, 60); },
  bigHit: () => { noise(0.24, 0.22); tone(110, 0.3, 'sawtooth', 0.12, 45); },
  block: () => tone(300, 0.12, 'triangle', 0.12, 210),
  burn: () => { noise(0.3, 0.1); tone(700, 0.3, 'sawtooth', 0.04, 180); },
  hurt: () => tone(220, 0.2, 'square', 0.1, 110),
  heal: () => { tone(523, 0.16, 'sine', 0.1); tone(784, 0.22, 'sine', 0.1, null, 0.11); },
  gold: () => { tone(988, 0.1, 'square', 0.06); tone(1319, 0.16, 'square', 0.06, null, 0.08); },
  power: () => { tone(392, 0.2, 'triangle', 0.12); tone(587, 0.26, 'triangle', 0.12, null, 0.12); },
  death: () => tone(320, 0.5, 'sawtooth', 0.1, 40),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, null, i * 0.14)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, 'triangle', 0.12, null, i * 0.18)),
  click: () => tone(660, 0.06, 'triangle', 0.07),
  turn: () => tone(440, 0.1, 'triangle', 0.08, 330),
};
