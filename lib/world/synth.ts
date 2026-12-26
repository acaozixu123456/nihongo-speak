// Every instrument and every sound of the world, worked out from nothing: plucked strings are a burst of noise going
// round a delay line as long as the string (Karplus and Strong), the flute is breath and a few sines, the strings
// are a handful of players who are never quite together. One long strip of samples; SPEC says where each sound is.
export const RATE = 32000;

const range = (a: number, b: number, d: number) => Array.from({ length: Math.floor((b - a) / d) + 1 }, (_, i) => String(a + i * d));
const each = (names: string[], ms: number) => Object.fromEntries(names.map((n) => [n, ms]));
const MS: Record<string, Record<string, number>> = {
  koto: each(range(50, 90, 4), 2300),
  shaku: each(range(60, 88, 4), 2900),
  str: each(range(48, 83, 5), 3900),
  pno: each(range(38, 88, 5), 2400),
  bass: each(range(28, 52, 4), 1500),
  sham: each(range(51, 81, 6), 1000),
  bell: each(range(72, 96, 6), 2000),
  pizz: each(range(48, 84, 6), 700),
  choir: each(range(55, 79, 6), 3900),
  kokyu: each(range(55, 85, 5), 2700),
  sho: each(range(64, 88, 6), 2900),
  drum: { taikoL: 1500, taikoH: 700, kick: 320, snare: 280, rim: 90, hat: 90, ohat: 380, shaker: 130, clave: 160, wood: 200, clap: 260, crash: 1900, tri: 1100, jingle: 260, tom: 520 },
  fx: {
    boom: 1500, boomL: 2900, tear: 520, shard: 900, unfold: 1700, whoosh: 1300, rush: 900, gold: 1900, thud: 420, fizz: 700, wood: 260, crackle: 1800,
    slide: 2300, whale: 5200, fold: 1100, flap: 260, splash: 700, tick: 60, gust: 2600, slash: 620, clang: 1500,
    roar: 2900, hyu: 1000,
    crease: 110, page: 620, haru: 1750, natsu: 1500, aki: 1100, fuyu: 1700, ten: 1900, asa: 2600,
  },
};
export const SPEC: Record<string, Record<string, [number, number]>> = {};
let end = 40;
for (const k in MS) {
  SPEC[k] = {};
  for (const n in MS[k]) {
    SPEC[k][n] = [end, MS[k][n]];
    end += MS[k][n] + 30;
  }
}
export const LENGTH = Math.ceil((end / 1000) * RATE);

// ---- Tools ----
let seed = 1;
export const sow = (n: number) => void (seed = n);
export const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0), seed / 4294967296);
export const noise = () => rand() * 2 - 1;
const TAU = Math.PI * 2;
export const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
export type Wave = Float32Array;
export const wave = (ms: number) => new Float32Array(Math.floor((ms / 1000) * RATE));

type Kind = "low" | "high" | "band";
export class Filter {
  private b0 = 0;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;
  constructor(private kind: Kind, f: number, q = 0.7) {
    this.set(f, q);
  }
  set(f: number, q = 0.7) {
    const w = (TAU * Math.min(f, RATE * 0.45)) / RATE, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
    const [b0, b1, b2] = this.kind === "low" ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : this.kind === "high" ? [(1 + c) / 2, -1 - c, (1 + c) / 2] : [al, 0, -al];
    this.b0 = b0 / a0;
    this.b1 = b1 / a0;
    this.b2 = b2 / a0;
    this.a1 = (-2 * c) / a0;
    this.a2 = (1 - al) / a0;
  }
  run(x: number) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}
// As loud as it should be: rms over the first 0.6 s, but never over the peak.
export function level(w: Wave, rms: number, peak: number) {
  const n = Math.min(w.length, Math.floor(RATE * 0.6));
  let s = 0, p = 0;
  for (let i = 0; i < w.length; i++) {
    if (i < n) s += w[i] * w[i];
    p = Math.max(p, Math.abs(w[i]));
  }
  const g = Math.min(rms / Math.sqrt(s / n || 1), peak / (p || 1));
  // No clicks at either end.
  const a = 24, z = Math.min(w.length >> 2, Math.floor(RATE * 0.03));
  for (let i = 0; i < w.length; i++) w[i] *= g * Math.min(1, (i + 1) / a, (w.length - 1 - i) / z);
  return w;
}

// ---- Strings that are plucked ----
type Pluck = { bright: number; decay: number; at: number; nail: number; body: [number, number, number][]; buzz?: number; damp: number };
function pluck(ms: number, midi: number, o: Pluck): Wave {
  const w = wave(ms), f = hz(midi), per = RATE / f;
  // The line loses a little more of the highs at each turn; what is lost in time is made up in length.
  const S = o.damp, D = per - S, N = Math.floor(D - 0.5), fr = D - N, line = new Float32Array(N + 2), c = (1 - fr) / (1 + fr);
  const g = 10 ** (-3 / (f * o.decay));
  // The finger: noise, softened, and with the notes missing that have a still point where it plucks.
  let lp = 0;
  const raw = Array.from({ length: N }, () => (lp += (noise() - lp) * o.bright)), gap = Math.max(1, Math.round(N * o.at));
  let mean = 0;
  for (let i = 0; i < N; i++) mean += line[i] = raw[i] - raw[(i - gap + N) % N];
  for (let i = 0; i < N; i++) line[i] -= mean / N;
  const body = o.body.map(([bf, q, a]) => ({ f: new Filter("band", bf, q), a })), nail = new Filter("band", 3400, 0.8);
  let k = 0, last = 0, ax = 0, ay = 0;
  for (let i = 0; i < w.length; i++) {
    const x = line[k], y = g * ((1 - S) * x + S * last);
    last = x;
    // Tuned between two samples (an all-pass).
    const z = c * y + ax - c * ay;
    ax = y;
    ay = z;
    line[k] = z;
    if (++k >= N) k = 0;
    let s = x;
    if (o.buzz) s = Math.tanh(s * (1 + o.buzz * Math.exp(-i / (RATE * 0.12)))) * 0.8;
    for (const b of body) s += b.f.run(x) * b.a;
    w[i] = s + nail.run(noise()) * o.nail * Math.exp(-i / (RATE * 0.0035));
  }
  return w;
}

// ---- Struck: a sum of tones that die away at their own pace ----
type Tone = { f: number; a: number; d: number; to?: number; drop?: number };
export function struck(w: Wave, tones: Tone[], from = 0) {
  for (const t of tones) {
    let p = rand() * 0.4;
    const kd = Math.exp(-1 / (RATE * t.d));
    let a = t.a;
    for (let i = from; i < w.length && a > 1e-5; i++) {
      const f = t.to ? t.to + (t.f - t.to) * Math.exp(-(i - from) / (RATE * (t.drop ?? 0.05))) : t.f;
      p += f / RATE;
      w[i] += Math.sin(p * TAU) * a * Math.min(1, (i - from) / 14);
      a *= kd;
    }
  }
  return w;
}
export function hiss(w: Wave, kind: Kind, f: number, q: number, a: number, d: number, from = 0, rise = 0.0005) {
  const flt = new Filter(kind, f, q);
  for (let i = from; i < w.length; i++) {
    const t = (i - from) / RATE;
    if (t > d * 9) break;
    w[i] += flt.run(noise()) * a * Math.min(1, t / rise) * Math.exp(-t / d);
  }
  return w;
}

// ---- Held: players, none of them quite the same ----
function saw(p: number, dt: number) {
  const x = p < dt ? ((q) => q + q - q * q - 1)(p / dt) : p > 1 - dt ? ((q) => q * q + q + q + 1)((p - 1) / dt) : 0;
  return 2 * p - 1 - x;
}
function players(ms: number, midi: number, n: number, o: { detune: number; vib: number; rate: number; rise: number; shape: [Kind, number, number, number][]; breath: number }): Wave {
  const w = wave(ms), f = hz(midi);
  const ps = Array.from({ length: n }, (_, i) => ({ p: rand(), d: 2 ** ((((i - (n - 1) / 2) / n) * 2 * o.detune) / 1200), r: o.rate * (0.88 + rand() * 0.24), q: rand() * 6.28, at: rand() * 0.05 }));
  const fs = o.shape.map(([k, bf, q, a]) => ({ f: new Filter(k, bf, q), a }));
  for (let i = 0; i < w.length; i++) {
    const t = i / RATE;
    let s = 0;
    for (const p of ps) {
      const v = 2 ** ((Math.sin(TAU * p.r * t + p.q) * o.vib * Math.min(1, t * 2.2)) / 1200), dt = (f * p.d * v) / RATE;
      p.p += dt;
      if (p.p >= 1) p.p -= 1;
      s += saw(p.p, dt) * Math.min(1, Math.max(0, t - p.at) / o.rise);
    }
    s = s / n + noise() * o.breath;
    let y = 0;
    for (const q of fs) y += q.f.run(s) * q.a;
    w[i] = y;
  }
  return w;
}

function flute(ms: number, midi: number): Wave {
  const w = wave(ms), f = hz(midi), air = new Filter("band", f * 1.02, 5), air2 = new Filter("band", Math.min(9000, f * 3.1), 1.1);
  let p = 0, wob = 0;
  for (let i = 0; i < w.length; i++) {
    const t = i / RATE;
    wob += (noise() - wob) * 0.0007;
    // The head moves a little once the note is standing: that is the shake of a shakuhachi.
    const sway = Math.min(1, Math.max(0, t - 0.28) * 1.7), v = Math.sin(TAU * 4.7 * t) * sway;
    const cents = -46 * Math.exp(-t / 0.035) + v * 17 + wob * 160;
    p += (f * 2 ** (cents / 1200)) / RATE;
    const a = 1 - Math.exp(-t / 0.026), loud = a * (1 + v * 0.16 + wob * 3);
    const n = noise(), blow = 1 + 3.2 * Math.exp(-t / 0.05);
    const x = TAU * p;
    w[i] = loud * (Math.sin(x) + 0.34 * Math.sin(2 * x + 0.4) * (0.8 + 0.2 * v) + 0.17 * Math.sin(3 * x + 1.1) + 0.05 * Math.sin(4 * x) + 0.03 * Math.sin(5 * x)) + (air.run(n) * 0.55 + air2.run(n) * 0.1) * blow * a;
  }
  return w;
}
function piano(ms: number, midi: number): Wave {
  const w = wave(ms), f = hz(midi), B = 0.00025 * 2 ** ((midi - 60) / 14), tones: Tone[] = [], D = 1.9 * 2 ** (-(midi - 50) / 26);
  for (let n = 1; n <= 12; n++) {
    const fn = n * f * Math.sqrt(1 + B * n * n);
    if (fn > RATE * 0.42) break;
    const a = (Math.exp(-n * (0.34 + (midi - 38) * 0.006)) * (1 - 0.7 * Math.cos((n * TAU) / 8) ** 8)) / (n > 6 ? 1.6 : 1);
    for (const [c, k] of [[-0.7, 0.55], [0.8, 0.45]]) tones.push({ f: fn * 2 ** (c / 1200), a: a * k, d: D / (1 + n * 0.32) });
    tones.push({ f: fn, a: a * 0.5, d: (D * 0.22) / (1 + n * 0.1) });
  }
  struck(w, tones);
  return hiss(w, "band", 900, 0.8, 0.12, 0.012);
}

const DRUM: Record<string, (w: Wave) => Wave> = {
  // A big barrel of zelkova: the skin drops in pitch as it settles, and the wood answers.
  taikoL: (w) => hiss(hiss(hiss(struck(w, [{ f: 118, to: 66, drop: 0.035, a: 1, d: 0.42 }, { f: 108, a: 0.36, d: 0.2 }, { f: 151, a: 0.22, d: 0.13 }, { f: 196, a: 0.14, d: 0.09 }, { f: 262, a: 0.09, d: 0.06 }]), "low", 900, 0.8, 0.7, 0.018), "band", 1500, 0.8, 2.4, 0.012), "band", 210, 1.2, 0.5, 0.11),
  taikoH: (w) => hiss(struck(w, [{ f: 262, to: 184, drop: 0.018, a: 1, d: 0.13 }, { f: 295, a: 0.35, d: 0.08 }, { f: 421, a: 0.2, d: 0.05 }, { f: 556, a: 0.1, d: 0.04 }]), "low", 2400, 0.8, 0.7, 0.012),
  tom: (w) => hiss(struck(w, [{ f: 190, to: 112, drop: 0.03, a: 1, d: 0.14 }, { f: 178, a: 0.3, d: 0.07 }]), "low", 1600, 0.8, 0.4, 0.014),
  kick: (w) => hiss(hiss(struck(w, [{ f: 170, to: 47, drop: 0.022, a: 1, d: 0.1 }]), "low", 3000, 0.7, 0.35, 0.004), "band", 1900, 0.9, 2, 0.01),
  snare: (w) => hiss(hiss(struck(w, [{ f: 205, to: 182, a: 0.6, d: 0.045 }, { f: 330, a: 0.25, d: 0.03 }]), "high", 1700, 0.7, 0.5, 0.055), "band", 5200, 0.7, 0.3, 0.035),
  rim: (w) => hiss(struck(w, [{ f: 1710, a: 0.8, d: 0.008 }, { f: 478, a: 0.7, d: 0.012 }, { f: 2630, a: 0.3, d: 0.005 }]), "high", 3000, 0.7, 0.3, 0.003),
  hat: (w) => hiss(w, "high", 8200, 0.9, 1, 0.016),
  ohat: (w) => hiss(hiss(w, "high", 7600, 0.9, 1, 0.085), "band", 10200, 3, 0.7, 0.1),
  shaker: (w) => hiss(w, "band", 6400, 0.9, 1, 0.022, 0, 0.016),
  clave: (w) => struck(w, [{ f: 2480, a: 1, d: 0.022 }, { f: 4990, a: 0.18, d: 0.008 }]),
  wood: (w) => hiss(struck(w, [{ f: 930, a: 1, d: 0.026 }, { f: 1450, a: 0.6, d: 0.016 }, { f: 2210, a: 0.25, d: 0.009 }]), "high", 2500, 0.7, 0.2, 0.003),
  clap: (w) => [0, 0.011, 0.021, 0.03].reduce((v, t, i) => hiss(v, "band", 1350, 1.1, i === 3 ? 1.2 : 0.8, i === 3 ? 0.05 : 0.005, Math.floor(t * RATE)), w),
  crash: (w) => {
    struck(w, [2310, 3170, 4040, 4630, 5480, 6210, 7350, 8420, 9730, 11200].map((f, i) => ({ f: f * (0.99 + rand() * 0.02), a: 0.12 / (1 + i * 0.06), d: 0.34 + rand() * 0.3 })));
    return hiss(hiss(w, "high", 5200, 0.7, 0.7, 0.38), "band", 3400, 0.6, 0.6, 0.12);
  },
  tri: (w) => struck(w, [{ f: 4210, a: 0.8, d: 0.26 }, { f: 6890, a: 0.6, d: 0.2 }, { f: 10240, a: 0.4, d: 0.13 }, { f: 12900, a: 0.2, d: 0.08 }]),
  jingle: (w) => [0, 0.018, 0.04].reduce((v, t, i) => struck(v, [6120, 7480, 8930, 10410].map((f) => ({ f: f * (0.98 + rand() * 0.04), a: 0.4 - i * 0.1, d: 0.045 })), Math.floor(t * RATE)), hiss(w, "high", 7000, 0.7, 0.3, 0.03)),
};

// A sheet of paper bending: many tiny clicks, each a crease that gives.
export function paper(w: Wave, n: number, when: (u: number) => number, f: [number, number], a: (t: number) => number, d = 0.0022) {
  for (let k = 0; k < n; k++) {
    const t = when(rand()), i0 = Math.floor(t * RATE);
    if (i0 < 0 || i0 >= w.length) continue;
    const flt = new Filter("band", f[0] * (f[1] / f[0]) ** rand(), 1.4), v = a(t) * (0.15 + rand() ** 3), dd = d * (0.5 + rand() * 1.8), m = Math.min(w.length, i0 + Math.floor(dd * 7 * RATE));
    for (let i = i0; i < m; i++) w[i] += flt.run(noise()) * v * Math.exp(-(i - i0) / (dd * RATE)) * Math.min(1, (i - i0) / 5);
  }
  return w;
}
// Air going past: noise through a window that moves.
export function wind(w: Wave, f: (t: number) => number, a: (t: number) => number, q = 1.2) {
  const flt = new Filter("band", 500, q);
  for (let i = 0; i < w.length; i++) {
    const t = i / RATE;
    if (i % 32 === 0) flt.set(f(t), q);
    w[i] += flt.run(noise()) * a(t);
  }
  return w;
}
// Said once more, from across the valley.
export function echo(w: Wave, secs: number, a: number) {
  const d = Math.floor(secs * RATE);
  for (let i = d; i < w.length; i++) w[i] += w[i - d] * a;
  return w;
}
export const hill = (t: number, at: number, up: number, down: number) => (t < at ? Math.exp(-(((t - at) / up) ** 2)) : Math.exp(-(((t - at) / down) ** 2)));

export const FX: Record<string, (w: Wave) => Wave> = {
  boom: (w) => wind(struck(w, [{ f: 130, to: 42, drop: 0.05, a: 1, d: 0.26 }, { f: 74, a: 0.4, d: 0.2 }]), (t) => 160 + 1300 * Math.exp(-t / 0.07), (t) => 1.6 * Math.exp(-t / 0.2) * Math.min(1, t / 0.003), 0.6),
  boomL: (w) => wind(struck(w, [{ f: 118, to: 34, drop: 0.09, a: 1, d: 0.62 }, { f: 58, a: 0.5, d: 0.5 }]), (t) => 90 + 1500 * Math.exp(-t / 0.09), (t) => 1.7 * Math.exp(-t / 0.55) * Math.min(1, t / 0.004) * (0.8 + 0.2 * Math.sin(t * 37)), 0.5),
  // Through the paper of a drum.
  tear: (w) => paper(hiss(struck(w, [{ f: 300, to: 150, drop: 0.02, a: 0.7, d: 0.05 }]), "band", 2100, 0.7, 0.9, 0.045), 260, (u) => 0.004 + u * u * 0.36, [900, 6800], (t) => 2.6 * Math.exp(-t / 0.13)),
  shard: (w) => paper(w, 170, (u) => u ** 1.6 * 0.8, [2200, 8200], (t) => 2 * Math.exp(-t / 0.3), 0.0016),
  // A whole country standing up out of its page.
  unfold: (w) => wind(paper(w, 640, (u) => 0.03 + u ** 1.25 * 1.5, [420, 5200], (t) => 2.1 * hill(t, 0.28, 0.2, 0.7), 0.004), (t) => 240 + 900 * hill(t, 0.4, 0.3, 0.6), (t) => 0.7 * hill(t, 0.34, 0.24, 0.6), 0.8),
  fold: (w) => [0.02, 0.24, 0.45, 0.63, 0.8].reduce((v, at, i) => paper(hiss(v, "band", 1500 + i * 420, 1.2, 0.8, 0.012, Math.floor((at + 0.05) * RATE)), 46, (u) => at + u * 0.07, [1200, 5600 + i * 500], () => 1.9, 0.0024), w),
  flap: (w) => wind(w, (t) => 260 + 500 * hill(t, 0.07, 0.04, 0.08), (t) => hill(t, 0.07, 0.04, 0.07), 0.8),
  whoosh: (w) => wind(wind(w, (t) => 380 + 2300 * hill(t, 0.55, 0.32, 0.3), (t) => hill(t, 0.55, 0.26, 0.2), 1.6), (t) => 180 + 420 * hill(t, 0.55, 0.3, 0.3), (t) => 0.9 * hill(t, 0.55, 0.28, 0.24), 0.9),
  rush: (w) => wind(w, (t) => 320 + 2900 * hill(t, 0.13, 0.09, 0.3), (t) => hill(t, 0.13, 0.07, 0.24), 1.1),
  gust: (w) => wind(w, (t) => 210 + 520 * hill(t, 1.1, 0.7, 0.9), (t) => hill(t, 1.1, 0.6, 0.7), 1.3),
  gold: (w) => [0, 4, 7, 12, 16, 19, 24].reduce((v, s, i) => struck(v, [{ f: hz(76 + s), a: 0.5 - i * 0.035, d: 0.42 }, { f: hz(76 + s) * 2.76, a: 0.14, d: 0.12 }, { f: hz(76 + s) * 2.004, a: 0.16, d: 0.26 }], Math.floor(i * 0.047 * RATE)), w),
  // A blade: the air it parts, and the steel singing after it.
  slash: (w) => struck(wind(w, (t) => 1500 + 5200 * hill(t, 0.07, 0.05, 0.09), (t) => 1.2 * hill(t, 0.07, 0.045, 0.07), 1.3), [{ f: 3180, a: 0.05, d: 0.16 }, { f: 4730, a: 0.035, d: 0.12 }, { f: 7010, a: 0.02, d: 0.07 }], Math.floor(0.05 * RATE)),
  clang: (w) => struck(hiss(w, "high", 3600, 0.9, 0.7, 0.012), [{ f: 1870, a: 0.5, d: 0.36 }, { f: 2794, a: 0.42, d: 0.28 }, { f: 4210, a: 0.3, d: 0.2 }, { f: 5930, a: 0.18, d: 0.12 }, { f: 1883, a: 0.3, d: 0.4 }]),
  thud: (w) => hiss(struck(w, [{ f: 170, to: 84, drop: 0.02, a: 1, d: 0.07 }, { f: 232, a: 0.4, d: 0.04 }]), "low", 1300, 0.8, 0.9, 0.02),
  fizz: (w) => wind(w, (t) => 900 + 2600 * Math.exp(-t / 0.2), (t) => Math.exp(-t / 0.16) * Math.min(1, t / 0.02), 0.8),
  wood: (w) => struck(struck(w, [{ f: 690, a: 1, d: 0.03 }, { f: 1130, a: 0.5, d: 0.02 }]), [{ f: 610, a: 0.6, d: 0.034 }, { f: 1010, a: 0.3, d: 0.02 }], Math.floor(0.085 * RATE)),
  crackle: (w) => paper(w, 210, (u) => u ** 1.5 * 1.7, [2600, 9000], (t) => 2 * Math.exp(-t / 0.6), 0.0012),
  // Doors as high as a hill, on wooden rails.
  slide: (w) => {
    paper(w, 300, (u) => 0.02 + u * 2.1, [140, 700], (t) => 1.5 * hill(t, 0.5, 0.3, 1), 0.012);
    wind(w, (t) => 110 + 80 * hill(t, 0.5, 0.3, 0.8), (t) => 1.7 * hill(t, 0.5, 0.35, 0.9), 0.9);
    return struck(w, [{ f: 96, to: 52, a: 0.9, d: 0.24 }], Math.floor(1.78 * RATE));
  },
  // It sings: one long bending note, and its own echo under it.
  whale: (w) => {
    const at = (t: number) => (t < 1.5 ? 108 + 96 * (t / 1.5) ** 2 : t < 2.6 ? 204 + 26 * Math.sin((t - 1.5) * 2.8) : 204 - 96 * Math.min(1, (t - 2.6) / 1.9) ** 0.8);
    const f1 = new Filter("band", 420, 2.2), f2 = new Filter("band", 980, 3), lo = new Filter("low", 700, 0.8);
    let p = 0, q = 0, r = 0;
    for (let i = 0; i < w.length; i++) {
      const t = i / RATE, a = Math.min(1, t / 0.7) * Math.min(1, (5.1 - t) / 1.3), v = 1 + 0.012 * Math.sin(TAU * 5.1 * t) * Math.min(1, t / 1.2);
      p += (at(t) * v) / RATE;
      q += (at(Math.max(0, t - 0.34)) * 0.5) / RATE;
      r += (at(Math.max(0, t - 0.12)) * 1.503) / RATE;
      const s = Math.sin(TAU * p) + 0.5 * Math.sin(TAU * 2 * p) + 0.3 * Math.sin(TAU * 3 * p) + 0.16 * Math.sin(TAU * 5 * p);
      w[i] = Math.max(0, a) * (lo.run(s) * 0.5 + f1.run(s) * 0.9 + f2.run(s) * 0.5 + 0.34 * Math.sin(TAU * q) + 0.12 * Math.sin(TAU * r));
    }
    return w;
  },
  splash: (w) => wind(paper(w, 120, (u) => u ** 1.4 * 0.5, [700, 4200], (t) => 1.2 * Math.exp(-t / 0.2), 0.005), (t) => 700 + 1900 * Math.exp(-t / 0.12), (t) => Math.exp(-t / 0.14) * Math.min(1, t / 0.008), 0.7),
  tick: (w) => struck(w, [{ f: 2100, a: 1, d: 0.006 }]),
  // A dragon: a throat as long as a street, fluttering, with the wind of it round the edges.
  roar: (w) => {
    const at = (t: number) => 62 + 58 * hill(t, 0.55, 0.36, 0.7) + 14 * hill(t, 1.5, 0.2, 0.5);
    const f1 = new Filter("band", 420, 1.6), f2 = new Filter("band", 1150, 2.2), f3 = new Filter("band", 2500, 1.6), lo = new Filter("low", 260, 0.8);
    let p = 0, q = 0;
    for (let i = 0; i < w.length; i++) {
      const t = i / RATE, a = Math.min(1, t / 0.09) * (hill(t, 0.6, 0.5, 0.95) + 0.25 * hill(t, 1.6, 0.3, 0.6));
      if (i % 64 === 0) (f1.set(300 + 420 * hill(t, 0.6, 0.4, 0.7), 1.6), f2.set(800 + 900 * hill(t, 0.6, 0.34, 0.6), 2.2));
      p += (at(t) * (1 + 0.03 * Math.sin(TAU * 6.3 * t))) / RATE;
      q += (at(t) * 1.013) / RATE;
      const saw = 2 * (p % 1) - 1 + 0.8 * (2 * (q % 1) - 1), fl = 0.62 + 0.38 * Math.sin(TAU * (21 + 7 * Math.sin(t * 5)) * t), n = noise();
      const x = (saw + n * 0.75) * fl;
      w[i] = a * (lo.run(x) * 1.5 + f1.run(x) * 1.3 + f2.run(x) * 0.8 + f3.run(n * fl) * 0.45);
    }
    return w;
  },
  // A shell on its way up.
  hyu: (w) => {
    let p = 0;
    const br = new Filter("band", 1900, 1.4);
    for (let i = 0; i < w.length; i++) {
      const t = i / RATE, f = 1150 + 1500 * Math.min(1, t / 0.8) ** 0.7 + 38 * Math.sin(TAU * 11 * t), a = Math.min(1, t / 0.08) * Math.max(0, 1 - t / 0.95) ** 0.8;
      p += f / RATE;
      w[i] = a * (Math.sin(TAU * p) * 0.6 + 0.16 * Math.sin(TAU * 2 * p) + br.run(noise()) * 0.5);
    }
    return w;
  },
  // A stiff sheet under a finger, a finger's width further; and the same sheet thrown over, which comes down flat.
  crease: (w) => paper(hiss(w, "band", 2600, 0.9, 0.5, 0.014), 34, (u) => u ** 1.3 * 0.075, [900, 6200], (t) => 2 * Math.exp(-t / 0.05), 0.0026),
  page: (w) => paper(hiss(struck(wind(paper(w, 210, (u) => u * 0.36, [700, 5600], (t) => 1.5 * hill(t, 0.2, 0.16, 0.12), 0.003), (t) => 420 + 2600 * hill(t, 0.27, 0.2, 0.06), (t) => 1.1 * hill(t, 0.26, 0.15, 0.06), 0.9), [{ f: 172, to: 104, drop: 0.02, a: 1.1, d: 0.045 }], Math.floor(0.335 * RATE)), "low", 1900, 0.8, 1.6, 0.022, Math.floor(0.335 * RATE)), 60, (u) => 0.335 + u ** 2 * 0.2, [1200, 6000], () => 1.1, 0.002),
  // What one hears of a country the moment its page lies open. Spring: a bush warbler, a long breath and then its three notes.
  haru: (w) => {
    let p = 0;
    const air = new Filter("band", 1500, 5);
    for (let i = 0; i < w.length; i++) {
      const t = i / RATE, u = t - 0.82;
      const f = t < 0.78 ? 1420 + 26 * t : u < 0.13 ? 1900 + 9000 * Math.max(0, u) ** 1.3 : u < 0.27 ? 3350 - 7600 * (u - 0.13) : 2850 - 5200 * Math.min(0.24, u - 0.27);
      const a = t < 0.78 ? 0.75 * Math.min(1, t / 0.5) ** 1.6 * Math.min(1, (0.78 - t) / 0.05) : Math.max(0, hill(u, 0.08, 0.05, 0.05) * 0.8 + hill(u, 0.2, 0.05, 0.045) + hill(u, 0.36, 0.06, 0.1) * 0.9);
      p += f / RATE;
      w[i] += a * (Math.sin(TAU * p) + 0.06 * Math.sin(TAU * 2 * p)) + a * 0.12 * air.run(noise());
    }
    return echo(w, 0.33, 0.13);
  },
  // Summer: a glass bell under the eaves, and crickets.
  natsu: (w) => {
    [0.02, 0.31, 0.47].forEach((t, k) => struck(w, [{ f: 2790 * (1 + k * 0.004), a: 0.8 - k * 0.22, d: 0.42 }, { f: 4470, a: 0.4 - k * 0.1, d: 0.2 }, { f: 7120, a: 0.2, d: 0.08 }], Math.floor(t * RATE)));
    let p = 0;
    for (let i = 0; i < w.length; i++) {
      const t = i / RATE, trill = Math.max(0, Math.sin(TAU * 26 * t)) ** 2, a = 0.16 * Math.min(1, t / 0.2) * Math.min(1, Math.max(0, 1.45 - t) / 0.4) * (Math.sin(TAU * 1.9 * t - 1) > -0.25 ? 1 : 0.12);
      p += 4180 / RATE;
      w[i] += Math.sin(TAU * p) * trill * a;
    }
    return w;
  },
  // Autumn: the bamboo in the garden tips over and knocks on its stone; leaves.
  aki: (w) => paper(hiss(struck(w, [{ f: 612, to: 588, a: 1, d: 0.05 }, { f: 1130, a: 0.5, d: 0.028 }, { f: 1890, a: 0.22, d: 0.014 }, { f: 305, a: 0.5, d: 0.07 }], Math.floor(0.06 * RATE)), "band", 1300, 0.9, 0.4, 0.006, Math.floor(0.06 * RATE)), 90, (u) => 0.16 + u * 0.8, [1800, 6800], (t) => 0.35 * hill(t, 0.5, 0.3, 0.25), 0.003),
  // Winter: frost, a handful of icicles.
  fuyu: (w) => {
    [[91, 0.02, 0.8], [98, 0.13, 0.6], [103, 0.21, 0.5], [96, 0.4, 0.45], [110, 0.52, 0.3]].forEach(([m, t, a]) => struck(w, [{ f: hz(m), a, d: 0.34 }, { f: hz(m) * 2.71, a: a * 0.3, d: 0.1 }, { f: hz(m) * 1.004, a: a * 0.4, d: 0.4 }], Math.floor(t * RATE)));
    return wind(w, (t) => 1500 + 1100 * hill(t, 0.7, 0.4, 0.5), (t) => 0.12 * hill(t, 0.7, 0.45, 0.5), 3);
  },
  // Above the clouds: the wind, and a chord as thin as the air.
  ten: (w) => {
    wind(w, (t) => 330 + 620 * hill(t, 0.7, 0.45, 0.7), (t) => 0.9 * hill(t, 0.7, 0.4, 0.55), 1.1);
    for (let i = 0; i < w.length; i++) {
      const t = i / RATE, a = 0.12 * hill(t, 0.8, 0.45, 0.6);
      w[i] += a * [76, 83, 88].reduce((v, m, k) => v + Math.sin(TAU * hz(m) * t * (1 + k * 0.0006)) * (1 + 0.3 * Math.sin(TAU * (3 + k) * t)), 0);
    }
    return w;
  },
  // Dawn: the bell of a temple, far away.
  asa: (w) => echo(hiss(struck(w, [{ f: 131, a: 1, d: 0.95 }, { f: 132.3, a: 0.8, d: 0.9 }, { f: 262, a: 0.55, d: 0.7 }, { f: 351, a: 0.4, d: 0.5 }, { f: 545, a: 0.3, d: 0.28 }, { f: 770, a: 0.16, d: 0.14 }]), "low", 500, 0.8, 0.5, 0.05), 0.27, 0.2),
};
const LOUD: Record<string, [number, number]> = {
  boom: [0.29, 0.92], boomL: [0.37, 0.9], tear: [0.13, 0.8], shard: [0.05, 0.5], unfold: [0.12, 0.7], whoosh: [0.14, 0.6], rush: [0.14, 0.7], gold: [0.13, 0.5], thud: [0.15, 0.66], fizz: [0.06, 0.38], wood: [0.07, 0.57], crackle: [0.03, 0.46],
  slide: [0.16, 0.7], whale: [0.1, 0.5], fold: [0.07, 0.6], flap: [0.05, 0.3], splash: [0.1, 0.6], tick: [0.03, 0.4], gust: [0.05, 0.4], slash: [0.12, 0.6], clang: [0.07, 0.5], roar: [0.2, 0.8], hyu: [0.03, 0.2],
  crease: [0.09, 0.6], page: [0.14, 0.75], haru: [0.05, 0.24], natsu: [0.045, 0.34], aki: [0.07, 0.6], fuyu: [0.045, 0.32], ten: [0.05, 0.34], asa: [0.09, 0.4],
};

function make(inst: string, name: string, ms: number): Wave {
  const m = Number(name);
  switch (inst) {
    case "koto":
      return level(pluck(ms, m, { bright: 0.62, decay: 3.4 * 2 ** (-(m - 62) / 26), at: 0.13, nail: 0.5 * 2 ** (-(m - 50) / 16), damp: 0.2, body: [[196, 5, 0.5], [390, 4, 0.55], [860, 3, 0.35], [1900, 2, 0.2]] }), 0.075, 0.8);
    case "sham":
      // The plectrum strikes the skin along with the string, and the string buzzes against the neck.
      return level(hiss(pluck(ms, m, { bright: 0.9, decay: 0.75, at: 0.07, nail: 1.2, damp: 0.32, buzz: 5, body: [[480, 4, 1.1], [1150, 3, 0.9], [2700, 2, 0.5]] }), "band", 420, 1.4, 1, 0.018), 0.077, 0.7);
    case "pizz":
      return level(pluck(ms, m, { bright: 0.3, decay: 0.34 * 2 ** (-(m - 60) / 40), at: 0.2, nail: 0.1, damp: 0.5, body: [[290, 3, 0.9], [470, 3, 0.7]] }), 0.068, 0.5);
    case "bass":
      return level(struck(pluck(ms, m, { bright: 0.22, decay: 2.2, at: 0.22, nail: 0.12, damp: 0.5, body: [[110, 2, 0.6]] }), [{ f: hz(m), a: 0.5, d: 0.5 }]), 0.082, 0.36);
    case "shaku":
      return level(flute(ms, m), 0.079, 0.3);
    case "pno":
      return level(piano(ms, m), 0.077, 0.36);
    case "bell":
      return level(struck(wave(ms), [{ f: hz(m), a: 1, d: 0.55 }, { f: hz(m) * 2.756, a: 0.34, d: 0.2 }, { f: hz(m) * 5.404, a: 0.16, d: 0.07 }, { f: hz(m) * 1.003, a: 0.3, d: 0.6 }]), 0.07, 0.5);
    case "str":
      return level(players(ms, m, 7, { detune: 13, vib: 11, rate: 5.4, rise: 0.13, breath: 0.012, shape: [["low", Math.min(7000, 1500 + hz(m) * 2.2), 0.6, 1], ["band", 480, 2, 0.35], ["band", 1150, 2, 0.3], ["band", 2700, 1.6, 0.4]] }), 0.125, 0.7);
    case "choir":
      return level(players(ms, m, 6, { detune: 16, vib: 24, rate: 5.1, rise: 0.17, breath: 0.03, shape: [["low", 420, 0.7, 0.35], ["band", 640, 5, 1], ["band", 1060, 6, 0.75], ["band", 2750, 7, 0.28], ["band", 3500, 8, 0.12]] }), 0.155, 0.8);
    case "kokyu":
      // Three strings of silk over cat's skin, and one bow: it speaks through its nose, and never holds quite still.
      return level(players(ms, m, 1, { detune: 0, vib: 26, rate: 5.7, rise: 0.06, breath: 0.03, shape: [["low", 900 + hz(m) * 2.6, 0.7, 0.55], ["band", 560, 2.6, 0.7], ["band", 1320, 3, 1.3], ["band", 2900, 2.2, 1]] }), 0.09, 0.4);
    case "sho":
      // Free reeds in pipes of bamboo: rich, quite still, and two that beat a little.
      return level(players(ms, m, 2, { detune: 2.4, vib: 0, rate: 1, rise: 0.05, breath: 0.012, shape: [["low", 900 + hz(m) * 2.4, 0.7, 0.8], ["band", hz(m) * 2, 3, 0.5], ["band", 3100, 1.6, 0.35]] }), 0.09, 0.4);
    case "drum":
      return level(DRUM[name](wave(ms)), name === "taikoL" ? 0.2 : 0.17, 0.76);
    default:
      return level(FX[name](wave(ms)), ...LOUD[name]);
  }
}

export function strip(): Float32Array<ArrayBuffer> {
  seed = 20261225;
  const out = new Float32Array(LENGTH);
  for (const k in MS) for (const n in MS[k]) out.set(make(k, n, MS[k][n]), Math.floor((SPEC[k][n][0] / 1000) * RATE));
  return out;
}
