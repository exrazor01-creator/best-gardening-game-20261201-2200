// All sound is synthesized with WebAudio — no audio files, no network.
// A tiny scheduler: each effect is a few oscillators with envelopes.
let ctx = null;
let master = null;

function audioCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, vol, when, slideTo) {
  const ac = audioCtx();
  if (!ac) return;
  const t0 = ac.currentTime + (when || 0);
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol || 0.5, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, vol, freq) {
  const ac = audioCtx();
  if (!ac) return;
  const t0 = ac.currentTime;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq || 1800; filter.Q.value = 0.8;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol || 0.4, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(t0);
}

export const sfx = {
  plant() { tone(320, 0.12, 'triangle', 0.5, 0, 520); tone(520, 0.1, 'sine', 0.3, 0.05, 700); },
  water() { noiseBurst(0.45, 0.5, 1400); tone(900, 0.3, 'sine', 0.12, 0.05, 500); },
  harvest() { tone(660, 0.12, 'triangle', 0.5); tone(880, 0.12, 'triangle', 0.5, 0.08); tone(1320, 0.2, 'sine', 0.4, 0.16); },
  coin() { tone(988, 0.1, 'square', 0.18); tone(1319, 0.16, 'square', 0.16, 0.07); },
  buy() { tone(440, 0.1, 'triangle', 0.45); tone(587, 0.14, 'triangle', 0.45, 0.07); },
  pull() { noiseBurst(0.16, 0.4, 700); tone(220, 0.12, 'triangle', 0.3, 0, 140); },
  dawn() { tone(523, 0.18, 'sine', 0.35); tone(659, 0.18, 'sine', 0.35, 0.12); tone(784, 0.28, 'sine', 0.35, 0.24); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.45, i * 0.13)); },
  click() { tone(700, 0.05, 'square', 0.2); },
  denied() { tone(180, 0.16, 'sawtooth', 0.25, 0, 120); },
};

export function playEvent(g, event) {
  if (g.muted || !event) return;
  if (event === 'plant') sfx.plant();
  else if (event === 'water') sfx.water();
  else if (event === 'harvest') { sfx.harvest(); sfx.coin(); }
  else if (event === 'buy') sfx.buy();
  else if (event === 'pull' || event === 'shoo') sfx.pull();
  else if (event === 'dawn') sfx.dawn();
  else if (event === 'end') sfx.win();
}
