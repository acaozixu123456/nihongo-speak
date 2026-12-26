// What is heard over the water when nobody plays: the water itself, and whoever sings there at this time of the year and of the day.
// All of it worked out like the instruments. A bubble in water rings at 3 Hz·m over its radius, and rises as it comes up (Minnaert;
// van den Doel); a bell cricket beats its wings at 4.6 kHz; cicadas buzz at 5 to 6.3 kHz (abura), 4.7 (minmin), 6 (tsukutsuku), 8.2 (niinii);
// the tones of a temple bell stand to each other as 4, 9, 16, 25, 36.
import { echo, Filter, FX, hill, hiss, level, noise, paper, rand, RATE, sow, struck, wave, wind, type Wave } from "./synth";

const TAU = Math.PI * 2;
const clampU = (x: number) => Math.max(0, Math.min(1, x));
function bubble(w: Wave, at: number, f: number, a: number, rise = 0.1) {
  const r = 3 / f, d = 0.13 / r + 0.0072 * r ** -1.5, i0 = Math.floor(at * RATE);
  let p = rand();
  for (let i = i0; i < w.length; i++) {
    const t = (i - i0) / RATE, k = Math.exp(-d * t);
    if (k < 1e-3) break;
    p += (f * (1 + rise * d * t)) / RATE;
    w[i] += Math.sin(TAU * p) * a * k * Math.min(1, t * 900);
  }
  return w;
}
// Tones that come and go: f and a by the second.
function sung(w: Wave, f: (t: number) => number, a: (t: number) => number, over: number[] = []) {
  let p = 0;
  for (let i = 0; i < w.length; i++) {
    const t = i / RATE, v = a(t);
    p += f(t) / RATE;
    if (v > 1e-4) w[i] += v * over.reduce((s, h, k) => s + h * Math.sin(TAU * (k + 2) * p), Math.sin(TAU * p));
  }
  return w;
}
// A stroke of a wing: so long, soft at both ends.
const stroke = (t: number, at: number, len: number) => (t < at || t > at + len ? 0 : Math.max(0, Math.sin((Math.PI * (t - at)) / len)) ** 0.8);
const lap = (size: number) => (w: Wave) => {
  // A small wave sets its foot against a stone, and takes some air down with it.
  wind(w, (t) => 190 + 330 * size * hill(t, 0.18, 0.1, 0.3), (t) => 0.4 * hill(t, 0.2, 0.13, 0.24), 1);
  const soft = new Filter("low", 1100, 0.6);
  for (let i = 0; i < w.length; i++) w[i] = soft.run(w[i]);
  for (let k = 0; k < 26 + 22 * size; k++) {
    const at = 0.12 + rand() ** 1.5 * 0.85;
    bubble(w, at, 380 * (1 + 4.2 * rand() ** 2.2), (0.12 + 0.7 * rand() ** 3) * hill(at, 0.3, 0.16, 0.42), 0.08 + 0.1 * rand());
  }
  return w;
};
const ends = (t: number, all: number, up: number, down: number) => clampU(t / up) * clampU((all - t) / down);
// A cicada: a ribbed plate that clicks in and out so many times a second, never quite evenly, before a hollow body. deep: how much of the
// clicking one hears as a hum.
function buzz(w: Wave, clicks: number, f: (t: number) => number, q: number, a: (t: number) => number, deep = 0) {
  const body = new Filter("band", f(0), q), skin = new Filter("band", f(0), q * 0.6), high = new Filter("band", f(0) * 1.37, q);
  let p = 0, pace = clicks;
  for (let i = 0; i < w.length; i++) {
    const t = i / RATE, v = a(t);
    if (i % 32 === 0) (body.set(f(t), q), skin.set(f(t), q * 0.6), high.set(Math.min(14000, f(t) * 1.37), q));
    p += pace / RATE;
    const x = p >= 1 ? 1 : 0;
    if (x) (p -= 1), (pace = clicks * (1 + (deep ? 0.07 : 0.3) * noise()));
    const y = skin.run(x + 0.015 * noise());
    w[i] += v > 0 ? (body.run(y) + 0.2 * high.run(y)) * v * (1 - deep + deep * (1 - Math.cos(TAU * p))) : 0;
  }
  return w;
}
const rings = (lens: number[]) => (w: Wave) => {
  let at = 0.02;
  const all = lens.map((len, k) => { const q = [at, len, 0.7 + 0.3 * Math.sin((k + 1) / 1.7)]; at += len + 0.17 + 0.05 * rand(); return q; });
  return sung(w, (t) => 4560 + 35 * Math.sin(t * 6.1) + 20 * Math.sin(t * 2.3), (t) => {
    const q = all.find(([a, len]) => t >= a && t < a + len);
    if (!q) return 0;
    const u = t - q[0], k = Math.floor(u / 0.047);
    return stroke(u, k * 0.047, 0.043) * hill(u, q[1] * 0.55, q[1] * 0.36, q[1] * 0.28) * q[2];
  }, [0.05]);
};
const croak = (n: number, every: number) => (w: Wave) => {
  const f1 = new Filter("band", 1450, 5), f2 = new Filter("band", 2900, 7), throat = [new Filter("low", 3600, 0.8), new Filter("low", 4200, 0.7)];
  let p = 0;
  for (let i = 0; i < w.length; i++) {
    const t = i / RATE, k = Math.floor(t / every), u = t - k * every, a = k >= n ? 0 : stroke(u, 0, every * 0.6) * Math.min(1, 0.6 + 0.1 * k) * (k > n - 3 ? 0.8 : 1), was = p;
    p = (p + (118 + 26 * Math.min(1, u * 9)) / RATE) % 1;
    const x = (p < was ? 1 : 0) + 0.02 * noise();
    w[i] = throat.reduce((y, f) => f.run(y), f1.run(x) + 1.3 * f2.run(x)) * a;
  }
  return w;
};
const drop = (f: number) => (w: Wave) => echo(bubble(bubble(hiss(w, "band", 3200, 1, 0.12, 0.004), 0.018, f, 0.9, 0.16), 0.11, f * 1.7, 0.16, 0.12), 0.17, 0.16);
const chun = (n: number, up: number) => (w: Wave) => {
  for (let k = 0; k < n; k++) {
    const at = 0.02 + k * (0.13 + 0.05 * rand()), len = 0.05 + 0.03 * rand(), top = 5200 + 900 * rand(), low = 3000 + 500 * rand();
    sung(w, (t) => { const u = (t - at) / len; return u < 0 || u > 1 ? 4000 : up * (u - 0.3) > 0 ? low + (top - low) * Math.abs(u - 0.3) * 1.4 : top - (top - low) * u * 2.2; }, (t) => stroke(t, at, len) * (k ? 0.8 : 1), [0.14]);
  }
  return echo(w, 0.09, 0.06);
};

type Sound = { ms: number; loud: [rms: number, peak: number]; make: (w: Wave) => Wave };
export const NATURE = {
  lap0: { ms: 1200, loud: [0.07, 0.4], make: lap(0.6) },
  lap1: { ms: 1200, loud: [0.07, 0.4], make: lap(0.9) },
  lap2: { ms: 1300, loud: [0.07, 0.4], make: lap(1.2) },
  lap3: { ms: 1200, loud: [0.06, 0.4], make: lap(0.75) },
  drop0: { ms: 600, loud: [0.05, 0.4], make: drop(760) },
  drop1: { ms: 600, loud: [0.05, 0.4], make: drop(1040) },
  drop2: { ms: 600, loud: [0.05, 0.4], make: drop(1310) },
  // 鈴虫: riiin, riiin. Twenty strokes a second, growing and dying away, no two rings as long as each other.
  suzumushi0: { ms: 3700, loud: [0.05, 0.22], make: rings([0.7, 0.62, 0.78, 0.7]) },
  suzumushi1: { ms: 5200, loud: [0.05, 0.22], make: rings([0.5, 0.74, 0.66, 0.84, 0.72, 0.56]) },
  // エンマコオロギ: one long trill of a dozen strokes, and a few short ones after it.
  koorogi: {
    ms: 1900, loud: [0.05, 0.24],
    make: (w) => {
      const hits = [...Array.from({ length: 12 }, (_, i) => [0.02 + i * 0.043, 0.45 + 0.05 * i]), ...[0.66, 0.94, 1.22, 1.5].flatMap((at) => [0, 0.045, 0.09].map((d, i) => [at + d, 0.7 + 0.15 * i]))];
      for (const [at, a] of hits) sung(w, (t) => 4350 - 1900 * Math.max(0, t - at) * (t < at + 0.04 ? 1 : 0), (t) => a * stroke(t, at, 0.036), [0.08]);
      return w;
    },
  },
  // 松虫: chin, chiro-rin.
  matsumushi: {
    ms: 900, loud: [0.05, 0.24],
    make: (w) => { for (const [at, len, a] of [[0.03, 0.09, 0.8], [0.27, 0.045, 0.7], [0.335, 0.045, 0.75], [0.42, 0.2, 1]]) sung(w, () => 4900, (t) => a * stroke(t, at, len) * Math.exp(-Math.max(0, t - at) * 9), [0.1]); return echo(w, 0.05, 0.1); },
  },
  // ヒグラシ, when the light goes: kana kana kana, ever slower, a little lower, and away.
  higurashi: {
    ms: 5600, loud: [0.05, 0.22],
    make: (w) => {
      const rough = new Filter("low", 90, 0.7);
      let at = 0.05;
      const beats: [number, number][] = [];
      while (at < 5) (beats.push([at, hill(at, 1.3, 0.8, 2)]), (at += 0.105 + 0.012 * at));
      let j = 0;
      return sung(w, (t) => 4250 - 110 * t + 70 * Math.sin(t * 60), (t) => {
        while (j < beats.length - 1 && t >= beats[j + 1][0]) j++;
        const [b, a] = beats[j], u = t - b;
        return a * (1 + 3 * rough.run(noise())) * (stroke(u, 0, 0.034) + 0.7 * stroke(u, 0.04, 0.05));
      }, [0.22, 0.08]);
    },
  },
  // アマガエル: ge, ge, ge. Air through a throat that opens a hundred times a second.
  kaeru0: { ms: 1300, loud: [0.06, 0.4], make: croak(4, 0.27) },
  kaeru1: { ms: 2500, loud: [0.06, 0.4], make: croak(8, 0.29) },
  kaeru2: { ms: 3500, loud: [0.06, 0.4], make: croak(13, 0.25) },
  // ニイニイゼミ: chiiii, thin as a wire, now nearer, now farther.
  niinii: {
    ms: 7600, loud: [0.05, 0.2],
    make: (w) => buzz(w, 460, (t) => 8200 - 500 * hill(t % 3.7, 2.9, 0.5, 0.4), 9, (t) => ends(t, 7.5, 1.6, 1.4) * (0.55 + 0.45 * Math.sin((TAU * t) / 3.7 - 1.2))),
  },
  // アブラゼミ: fat in a pan. It starts as separate drops, and ends so.
  abura: {
    ms: 8600, loud: [0.05, 0.22],
    make: (w) => {
      const slow = new Filter("low", 11, 0.7);
      return buzz(w, 330, (t) => 5400 + 500 * Math.min(1, t / 3), 4.5, (t) => ends(t, 8.5, 2.6, 2.2) * Math.max(0.1, 1 + 9 * slow.run(noise()) + 0.3 * Math.sin(TAU * (7.5 + 0.4 * t) * t)));
    },
  },
  // ミンミンゼミ: miiin, min min min min, miii, and the last one slides down.
  minmin: {
    ms: 5600, loud: [0.05, 0.22],
    make: (w) => {
      const says: [at: number, len: number, a: number][] = [[0.05, 0.75, 0.7]];
      for (let k = 0, at = 0.86; k < 7; k++) (says.push([at, 0.36, 0.85 + 0.03 * k]), (at += 0.41));
      says.push([3.76, 1.7, 0.9]);
      const of = (t: number) => says.find(([at, len]) => t >= at && t < at + len);
      return buzz(w, 205, (t) => 4750 + (t > 4 ? -700 * ((t - 4) / 1.5) ** 1.4 : 160 * Math.sin(TAU * 2.44 * (t - 0.86))), 7, (t) => { const q = of(t); return q ? q[2] * Math.sin(Math.PI * Math.min(1, (t - q[0]) / q[1]) ** 0.7) ** 0.6 * (t > 4.2 ? Math.max(0, 1 - (t - 4.2) / 1.3) : 1) : 0; }, 0.2);
    },
  },
  // ツクツクボウシ: tsuku tsuku, ooshii, faster and faster; and it is over with a sigh.
  tsukutsuku: {
    ms: 9000, loud: [0.05, 0.22],
    make: (w) => {
      const says: [at: number, len: number, up: boolean][] = [];
      let at = 1.5;
      for (let k = 0; k < 9; k++) {
        const pace = 1 - 0.035 * k;
        says.push([at, 0.075, false], [at + 0.13 * pace, 0.075, false], [at + 0.27 * pace, 0.3 * pace, true]);
        at += 0.66 * pace;
      }
      for (let k = 0; k < 3; k++) (says.push([at, 0.4, true]), (at += 0.52));
      const of = (t: number) => says.find((q) => t >= q[0] && t < q[0] + q[1]);
      return buzz(w, 240, (t) => { const q = of(t); return q?.[2] ? 5300 + 900 * Math.sin(Math.PI * Math.min(1, (t - q[0]) / q[1]) ** 0.8) : 5930; }, 8, (t) => { const q = of(t); return t < 1.35 ? 0.35 * ends(t, 1.35, 0.7, 0.2) : q ? (q[2] ? 1 : 0.7) * stroke(t, q[0], q[1]) : t > at && t < at + 0.9 ? 0.3 * (1 - (t - at) / 0.9) : 0; }, 0.35);
    },
  },
  uguisu: { ms: 1750, loud: [0.05, 0.24], make: (w) => FX.haru(w) },
  // ホトトギス, also in the middle of the night: kyo-kyo, kyokakyokyo. Not much of a singer, and everybody waits for it.
  hototogisu: {
    ms: 1900, loud: [0.05, 0.26],
    make: (w) => {
      for (const [at, len, f, a] of [[0.04, 0.13, 2050, 0.7], [0.24, 0.13, 2150, 0.8], [0.5, 0.1, 2700, 1], [0.64, 0.12, 2850, 1], [0.8, 0.14, 2350, 0.9], [0.98, 0.17, 2050, 0.8]])
        sung(w, (t) => f * (1 + 0.09 * Math.sin(Math.PI * clampU((t - at) / len))), (t) => a * stroke(t, at, len), [0.3, 0.12]);
      return echo(w, 0.36, 0.2);
    },
  },
  // モズ, on the highest twig of autumn: ki ki ki, kichikichikichi.
  mozu: {
    ms: 2300, loud: [0.05, 0.28],
    make: (w) => {
      const says = [...[0.03, 0.29, 0.53].map((at) => [at, 0.17, 1]), ...Array.from({ length: 9 }, (_, k) => [0.86 + k * 0.105, 0.06, 0.75 - 0.05 * k])], of = (t: number) => says.find((q) => t >= q[0] && t < q[0] + q[1]);
      return echo(buzz(w, 720, (t) => { const q = of(t); return q ? 3500 - 900 * ((t - q[0]) / q[1]) : 3000; }, 5, (t) => { const q = of(t); return q ? q[2] * stroke(t, q[0], q[1]) : 0; }, 0.4), 0.27, 0.14);
    },
  },
  suzume0: { ms: 600, loud: [0.05, 0.3], make: chun(2, 1) },
  suzume1: { ms: 700, loud: [0.05, 0.3], make: chun(3, -1) },
  suzume2: { ms: 400, loud: [0.05, 0.3], make: chun(1, 1) },
  // カラス, far off, on the way home.
  karasu: {
    ms: 1900, loud: [0.06, 0.34],
    make: (w) => {
      const f1 = new Filter("band", 1250, 2.4), f2 = new Filter("band", 2100, 3), far = new Filter("low", 2600, 0.7);
      let p = 0;
      for (let i = 0; i < w.length; i++) {
        const t = i / RATE, u = t % 0.72, a = t > 1.4 ? 0 : hill(u, 0.12, 0.06, 0.17) * (t > 0.72 ? 0.85 : 1);
        p = (p + ((520 - 230 * u) * (1 + 0.02 * noise())) / RATE) % 1;
        const x = 2 * p - 1 + 0.5 * noise();
        w[i] = far.run(f1.run(x) + 0.6 * f2.run(x)) * a;
      }
      return echo(w, 0.29, 0.14);
    },
  },
  // トンビ, circling high over the bay: piii, hyorororo.
  tonbi: {
    ms: 2700, loud: [0.05, 0.26],
    make: (w) => echo(sung(w, (t) => (t < 0.9 ? 2350 + 800 * Math.min(1, t / 0.35) ** 0.6 : 3150 - 780 * (t - 0.9) + 330 * Math.sin(TAU * 9.5 * (t - 0.9)) * Math.min(1, (t - 0.9) * 5)), (t) => Math.min(1, t / 0.12) * Math.max(0, 1 - Math.max(0, t - 0.9) / 1.35) * (t < 0.9 ? 1 : 0.75 + 0.25 * Math.sin(TAU * 9.5 * (t - 0.9) + 1)), [0.07]), 0.33, 0.12),
  },
  // フクロウ: ho, ho. Goroske, ho, ho.
  fukurou: {
    ms: 4300, loud: [0.06, 0.24],
    make: (w) => {
      for (const [at, len, f, a] of [[0.03, 0.3, 392, 0.8], [0.42, 0.42, 370, 1], [2, 0.13, 350, 0.5], [2.17, 0.11, 372, 0.5], [2.31, 0.2, 385, 0.7], [2.72, 0.28, 395, 0.9], [3.12, 0.5, 368, 1]])
        sung(w, (t) => f * (1 - 0.06 * clampU((t - at) / len) ** 2) * (1 + 0.004 * Math.sin(TAU * 7 * t)), (t) => a * stroke(t, at, len), [0.2, 0.12, 0.05]);
      return echo(w, 0.31, 0.16);
    },
  },
  // 梵鐘, over the hills.
  kane: {
    ms: 9500, loud: [0.09, 0.4],
    make: (w) => echo(hiss(struck(w, [
      { f: 138, a: 0.6, d: 3.4 }, { f: 138.62, a: 0.5, d: 3.2 }, { f: 310.5, a: 0.8, d: 1.6 }, { f: 311.8, a: 0.5, d: 1.5 }, { f: 552, a: 0.5, d: 1 }, { f: 554.6, a: 0.26, d: 0.9 }, { f: 862.5, a: 0.26, d: 0.5 }, { f: 1242, a: 0.12, d: 0.24 },
    ]), "low", 420, 0.8, 0.5, 0.05), 0.37, 0.14).map((x, i) => x * clampU((9.45 - i / RATE) / 2.5) ** 1.5),
  },
  // Dry leaves, or snow that slides off a branch.
  leaf: {
    ms: 1500, loud: [0.03, 0.16],
    make: (w) => { const soft = new Filter("low", 2600, 0.6); return wind(paper(w, 60, (u) => 0.05 + u ** 1.2 * 1.1, [700, 2900], (t) => hill(t, 0.45, 0.28, 0.4), 0.007), (t) => 700 + 500 * hill(t, 0.5, 0.3, 0.4), (t) => 0.35 * hill(t, 0.5, 0.3, 0.4), 0.8).map((x) => soft.run(x)); },
  },
} satisfies Record<string, Sound>;
export type Creature = keyof typeof NATURE;
export type Strip = { x: Float32Array<ArrayBuffer>; at: Partial<Record<Creature, [from: number, secs: number]>> };

// Only what is needed now, one after the other on a strip of its own.
export function stripOf(names: Creature[]): Strip {
  const at: Strip["at"] = {}, gap = 0.02;
  let end = gap;
  for (const n of names) {
    at[n] = [end, NATURE[n].ms / 1000];
    end += NATURE[n].ms / 1000 + gap;
  }
  const x = new Float32Array(Math.ceil(end * RATE));
  names.forEach((n, i) => {
    sow(20261226 + i * 77);
    x.set(level(NATURE[n].make(wave(NATURE[n].ms)), ...NATURE[n].loud), Math.floor(at[n]![0] * RATE));
  });
  return { x, at };
}
