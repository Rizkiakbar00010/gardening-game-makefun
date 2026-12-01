// All sound is synthesised with WebAudio — no audio files, no network.
// The synth wakes on the first user gesture; before that every call is a no-op.

let ctx = null;
let muted = false;
let master = null;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

/** Call from a user gesture so the browser lets audio start. */
export function unlockAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
}

function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
  if (!ctx || muted || !master) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, vol, freq, when = 0) {
  if (!ctx || muted || !master) return;
  const t0 = ctx.currentTime + when;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(t0);
}

export const sfx = {
  plant() { tone(300, 0.12, 'sine', 0.25, 0, 520); noiseBurst(0.08, 0.08, 900); },
  water() { noiseBurst(0.35, 0.22, 2400); noiseBurst(0.3, 0.12, 1200, 0.08); },
  harvest() { tone(523, 0.1, 'triangle', 0.25); tone(659, 0.1, 'triangle', 0.25, 0.08); tone(784, 0.16, 'triangle', 0.28, 0.16); },
  coin() { tone(988, 0.09, 'sine', 0.22); tone(1319, 0.18, 'sine', 0.22, 0.07); },
  buy() { tone(440, 0.08, 'triangle', 0.2); tone(587, 0.14, 'triangle', 0.22, 0.07); },
  error() { tone(180, 0.16, 'square', 0.1, 0, 120); },
  click() { tone(700, 0.05, 'sine', 0.15); },
  pull() { noiseBurst(0.12, 0.18, 700); tone(220, 0.1, 'sine', 0.14, 0, 330); },
  shoo() { tone(880, 0.07, 'square', 0.08); tone(1175, 0.09, 'square', 0.08, 0.06); },
  refill() { noiseBurst(0.4, 0.16, 900); tone(392, 0.12, 'sine', 0.14, 0.1, 523); },
  daybreak() { tone(523, 0.14, 'triangle', 0.2); tone(659, 0.14, 'triangle', 0.2, 0.12); tone(784, 0.22, 'triangle', 0.22, 0.24); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.24, i * 0.13)); },
  chirp() { tone(2400 + Math.random() * 900, 0.09, 'sine', 0.05, 0, 3100); tone(2600 + Math.random() * 800, 0.07, 'sine', 0.04, 0.11, 3400); },
};
