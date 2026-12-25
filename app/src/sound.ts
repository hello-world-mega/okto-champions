// Oyun sesleri: hepsi kodla (Web Audio) üretilir, ses dosyası yok, lisans derdi yok.
export type Sfx =
  | 'move'
  | 'capture'
  | 'castle'
  | 'check'
  | 'promote'
  | 'mate'
  | 'draw'
  | 'start'
  | 'teleport'
  | 'spawn'
  | 'wrongColor'
  | 'selfCapture'
  | 'kingEaten'
  | 'rejected';

const LS = 'aichess.sound';
let on = localStorage.getItem(LS) !== '0';
let ctx: AudioContext | null = null;

export const soundOn = () => on;
export function setSound(v: boolean) {
  on = v;
  localStorage.setItem(LS, v ? '1' : '0');
}

function ac(): AudioContext | null {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}
// Tarayıcılar sesi ilk dokunuşla açar
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => on && ac(), { once: true, capture: true });

function master(c: AudioContext, vol = 0.5) {
  const g = c.createGain();
  g.gain.value = vol;
  g.connect(c.destination);
  return g;
}

/** Kısa ton: frekans kayabilir, zarf (env) ile söner */
function tone(c: AudioContext, out: AudioNode, t: number, f0: number, f1: number, dur: number, type: OscillatorType = 'sine', vol = 0.5) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** Gürültü patlaması (tahta "tok" sesi, hışırtı) */
function noise(c: AudioContext, out: AudioNode, t: number, dur: number, freq: number, q = 1, vol = 0.6, sweepTo?: number) {
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(freq, t);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t);
}

const knock = (c: AudioContext, out: AudioNode, t: number, pitch = 1, vol = 0.9) => {
  noise(c, out, t, 0.06, 1800 * pitch, 2.5, vol);
  tone(c, out, t, 420 * pitch, 160 * pitch, 0.09, 'triangle', vol * 0.5);
};

export function play(s: Sfx) {
  if (!on) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime + 0.01;
  const out = master(c, 0.45);
  switch (s) {
    case 'move':
      knock(c, out, t);
      break;
    case 'capture':
      knock(c, out, t, 0.8, 1);
      knock(c, out, t + 0.07, 0.65, 0.8);
      break;
    case 'castle':
      knock(c, out, t);
      knock(c, out, t + 0.11, 1.1);
      break;
    case 'check':
      knock(c, out, t);
      tone(c, out, t + 0.03, 1320, 1320, 0.18, 'sine', 0.25);
      tone(c, out, t + 0.12, 990, 990, 0.25, 'sine', 0.22);
      break;
    case 'promote':
      knock(c, out, t);
      [660, 880, 1320].forEach((f, i) => tone(c, out, t + 0.05 + i * 0.07, f, f, 0.18, 'triangle', 0.25));
      break;
    case 'mate':
      knock(c, out, t, 0.7, 1);
      [523, 659, 784, 1047].forEach((f, i) => tone(c, out, t + 0.12 + i * 0.12, f, f, i === 3 ? 0.7 : 0.2, 'square', 0.12));
      tone(c, out, t + 0.12, 110, 55, 0.9, 'sine', 0.4);
      break;
    case 'draw':
      tone(c, out, t, 523, 523, 0.25, 'triangle', 0.25);
      tone(c, out, t + 0.2, 523, 392, 0.4, 'triangle', 0.25);
      break;
    case 'start':
      tone(c, out, t, 392, 392, 0.12, 'triangle', 0.25);
      tone(c, out, t + 0.1, 587, 587, 0.12, 'triangle', 0.25);
      tone(c, out, t + 0.2, 784, 784, 0.3, 'triangle', 0.25);
      break;
    case 'teleport':
      // "vuuup" yükselen ses + parıltı, sonra iniş
      tone(c, out, t, 200, 1800, 0.35, 'sawtooth', 0.12);
      noise(c, out, t, 0.35, 600, 4, 0.3, 5000);
      knock(c, out, t + 0.42, 1.1);
      break;
    case 'spawn':
      // Sihirli çan sesleri
      [1568, 2093, 2637, 3136].forEach((f, i) => tone(c, out, t + i * 0.06, f, f, 0.3, 'sine', 0.16));
      noise(c, out, t, 0.4, 6000, 3, 0.2);
      break;
    case 'wrongColor':
      // Dalgalanan "vıyvıy" ses
      for (let i = 0; i < 5; i++) tone(c, out, t + i * 0.08, i % 2 ? 300 : 600, i % 2 ? 600 : 300, 0.09, 'triangle', 0.2);
      break;
    case 'selfCapture':
      // Komik "boing"
      tone(c, out, t, 120, 480, 0.12, 'square', 0.15);
      tone(c, out, t + 0.12, 480, 90, 0.35, 'square', 0.15);
      break;
    case 'kingEaten':
      // Dramatik çöküş
      noise(c, out, t, 0.8, 300, 0.8, 0.9, 80);
      tone(c, out, t, 220, 40, 1.0, 'sawtooth', 0.25);
      [784, 740, 698, 659].forEach((f, i) => tone(c, out, t + 0.3 + i * 0.15, f, f * 0.97, 0.18, 'square', 0.08));
      break;
    case 'rejected':
      tone(c, out, t, 180, 150, 0.15, 'square', 0.15);
      tone(c, out, t + 0.17, 150, 120, 0.2, 'square', 0.15);
      break;
  }
}
