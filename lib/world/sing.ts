// A word that was said, sung: the same voice, brought on to the notes of a tune. The sound is taken apart into single
// swings of the voice, two long each, and laid out again as far apart as the note wants it (PSOLA): that changes how high it
// is and how long it lasts, but not whose voice it is.
export type Sung = { at: number; len: number; midi: number }; // in seconds from the beginning of the word
export type Voice = {
  x: Float32Array;
  rate: number;
  marks: { at: number; T: number; on: boolean }[]; // where each swing begins, how long it is, and whether there is a voice at all
  from: number; // the word, in samples
  to: number;
  rise: Float32Array; // how much louder it gets, every HOP
  mid: number; // how high it is spoken, as a note
};
const HOP = 0.01;
const midiOf = (hz: number) => 69 + 12 * Math.log2(hz / 440), hzOf = (m: number) => 440 * 2 ** ((m - 69) / 12);
const middle = (a: number[]) => [...a].sort((p, q) => p - q)[a.length >> 1] ?? 0;

// How long one swing is around there, in samples, and how sure that is.
function swing(x: Float32Array, at: number, rate: number): [number, number] {
  const n = Math.floor(rate * 0.032), lo = Math.floor(rate / 460), hi = Math.floor(rate / 75), a = Math.max(0, Math.min(x.length - n - hi - 1, Math.floor(at - (n + hi) / 2)));
  if (a + n + hi >= x.length) return [0, 0];
  const r = new Float32Array(hi + 1);
  let e0 = 0;
  for (let i = 0; i < n; i++) e0 += x[a + i] ** 2;
  let e = e0, top = 0;
  for (let l = 0; l <= hi; l++) {
    let s = 0;
    for (let i = 0; i < n; i += 2) s += x[a + i] * x[a + i + l];
    r[l] = (4 * s) / (e0 + e + 1e-9);
    e += x[a + n + l] ** 2 - x[a + l] ** 2;
    if (l >= lo && r[l] > top) top = r[l];
  }
  // The first peak that is nearly as good as the best one, or it would be taken an octave too low.
  for (let l = lo + 1; l < hi; l++) if (r[l] > 0.86 * top && r[l] >= r[l - 1] && r[l] > r[l + 1]) return [l, r[l]];
  return [0, 0];
}

export function listen(x: Float32Array, rate: number): Voice | null {
  const hop = Math.floor(rate * HOP), n = Math.floor(x.length / hop);
  if (n < 10) return null;
  const loud = Float32Array.from({ length: n }, (_, k) => {
    let e = 0;
    for (let i = k * hop; i < (k + 1) * hop; i++) e += x[i] * x[i];
    return Math.sqrt(e / hop);
  });
  // Above whatever hums in the room.
  const by = [...loud].sort((a, b) => b - a), top = by[Math.floor(n * 0.06)], least = Math.min(top * 0.25, Math.max(top * 0.07, by[Math.floor(n * 0.92)] * 2.4)), on = (k: number) => loud[k] > least;
  let a = 0, b = n - 1;
  while (a < n && !(on(a) && on(Math.min(n - 1, a + 2)))) a++;
  while (b > a && !(on(b) && on(Math.max(0, b - 2)))) b--;
  if (b - a < 8) return null;
  // Who begins with something else, and then says it, or says it twice: what came last. A っ is a much shorter silence.
  for (let k = a, quiet = 0; k < b - 22; k++) {
    quiet = on(k) ? 0 : quiet + 1;
    if (quiet > 36 && on(k + 1)) a = k + 1;
  }
  a = Math.max(0, a - 1);
  // How high it is all along; single wild ones are put right by those around them.
  const raw = Array.from({ length: n }, (_, k) => (k < a || k > b || loud[k] < top * 0.05 ? [0, 0] : swing(x, (k + 0.5) * hop, rate)));
  const T = raw.map((_, k) => {
    const near = raw.slice(Math.max(0, k - 2), k + 3).filter((q) => q[1] > 0.5).map((q) => q[0]);
    return near.length > 1 ? middle(near) : 0;
  });
  const said = T.filter((t) => t > 0);
  if (said.length < 4) return null;
  const usual = middle(said);
  for (let k = 0; k < n; k++) if (T[k] > usual * 1.75 || T[k] < usual / 1.9) T[k] = 0;
  // A voice that creaks, as at the end of a word, is a voice still: it doesn't cross the middle as often as breath does.
  for (let k = a; k <= b; k++) {
    let z = 0;
    for (let i = k * hop + 1; i < (k + 1) * hop; i++) if (x[i] > 0 !== x[i - 1] > 0) z++;
    if (!T[k] && z < hop * 0.2 && loud[k] > top * 0.12) T[k] = usual;
  }
  // One swing after the other, each where it is most like the last.
  const marks: Voice["marks"] = [], end = (b + 1) * hop;
  let at = a * hop, was = false;
  while (at < end) {
    const t = T[Math.min(n - 1, Math.floor(at / hop))];
    if (!t) {
      marks.push({ at, T: Math.round(rate * 0.005), on: (was = false) });
      at += Math.round(rate * 0.005);
      continue;
    }
    let best = 0, far = at;
    if (!was) {
      for (let i = Math.floor(at); i < at + t && i < x.length; i++) if (x[i] > best) (best = x[i]), (far = i);
    } else {
      best = -Infinity;
      const last = marks[marks.length - 1].at;
      for (let d = Math.floor(0.8 * t); d <= 1.2 * t; d++) {
        let s = 0, e = 1e-9;
        for (let i = -Math.floor(t / 2); i < t / 2; i += 2) (s += (x[last + i] ?? 0) * (x[last + d + i] ?? 0)), (e += (x[last + d + i] ?? 0) ** 2);
        s /= Math.sqrt(e);
        if (s > best) (best = s), (far = last + d);
      }
    }
    marks.push({ at: far, T: t, on: (was = true) });
    at = was ? far + t * 0.8 : at + t;
  }
  const rise = Float32Array.from({ length: n }, (_, k) => Math.max(0, (loud[Math.min(n - 1, k + 2)] - loud[Math.max(0, k - 2)]) / top));
  return { x, rate, marks, from: a * hop, to: end, rise, mid: midiOf(rate / usual) };
}

// Whole octaves up or down that bring a tune to where this voice sings it, a little above where it speaks.
export const octaves = (mid: number, tune: number[]) => 12 * Math.round((mid + 3 - tune.reduce((a, b) => a + b, 0) / tune.length) / 12);

export function sing(v: Voice, tune: Sung[], up = 0): Float32Array<ArrayBuffer> {
  const { x, rate, marks, from, to } = v, last = tune[tune.length - 1], out = new Float32Array(Math.ceil((last.at + last.len + 0.08) * rate)), sum = new Float32Array(out.length);
  const n = tune.length, hop = rate * HOP;
  // Where in the word each note begins: about as far on as it is in the tune, there where it gets louder.
  const cut = tune.map((_, k) => {
    if (!k) return from;
    const about = from + ((to - from) * k) / n;
    let best = 0.02, at = about;
    for (let q = Math.floor((about - (0.32 * (to - from)) / n) / hop); q < (about + (0.32 * (to - from)) / n) / hop; q++) if (v.rise[q] > best) (best = v.rise[q]), (at = q * hop);
    return at;
  });
  cut.push(to);
  const where = (t: number) => {
    let k = 0;
    while (k + 1 < n && t >= tune[k + 1].at) k++;
    const len = (k + 1 < n ? tune[k + 1].at : last.at + last.len) - tune[k].at, q = (t - tune[k].at) * rate, L = len * rate, I = cut[k + 1] - cut[k];
    // What begins it goes by as it was said; the time that is left over is for what rings.
    const head = Math.min(I * 0.4, 0.07 * rate, L * 0.5);
    return { k, at: cut[k] + (q < head ? q : head + ((q - head) * (I - head)) / Math.max(1, L - head)) };
  };
  let t = 0, m = 0, pitch = tune[0].midi + up;
  while (t < out.length) {
    const s = t / rate, w = where(s), note = tune[w.k];
    while (m + 1 < marks.length && Math.abs(marks[m + 1].at - w.at) <= Math.abs(marks[m].at - w.at)) m++;
    while (m > 0 && Math.abs(marks[m - 1].at - w.at) < Math.abs(marks[m].at - w.at)) m--;
    const g = marks[m];
    // From note to note it slides, and a long one swings a little.
    pitch += (note.midi + up - pitch) * 0.34;
    const long = Math.min(1, Math.max(0, (s - note.at - 0.22) / 0.25)), T = g.on ? rate / hzOf(pitch + 0.28 * long * Math.sin(s * 35)) : g.T, half = g.on ? Math.max(g.T, Math.min(T, g.T * 1.3)) : g.T;
    // Where there is no voice the same bit again and again would hum.
    const c = g.on ? g.at : g.at + Math.floor((Math.sin(t * 12.9898) * 43758.5453 % 1) * g.T * 0.8), o = Math.round(t);
    for (let i = -Math.floor(half); i < half; i++) {
      const p = o + i, h = 0.5 + 0.5 * Math.cos((Math.PI * i) / half);
      if (p < 0 || p >= out.length) continue;
      out[p] += (x[Math.round(c) + i] ?? 0) * h;
      sum[p] += h;
    }
    t += T;
  }
  let e = 0, c = 0;
  for (let i = 0; i < out.length; i++) {
    out[i] /= Math.max(0.7, sum[i]);
    if (Math.abs(out[i]) > 0.01) (e += out[i] ** 2), c++;
  }
  // Every word as loud as the others, and none of them cut off.
  const gain = 0.16 / Math.sqrt(e / Math.max(1, c) + 1e-9), tail = Math.floor(0.09 * rate);
  for (let i = 0; i < out.length; i++) {
    const y = out[i] * gain;
    out[i] = Math.tanh(y * 1.4) / 1.4 * Math.min(1, i / (0.006 * rate), (out.length - 1 - i) / tail);
  }
  return out;
}
