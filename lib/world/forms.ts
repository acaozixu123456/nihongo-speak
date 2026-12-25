// The buildings themselves: where every storey is, and how it is built in each country.
import type { Key, Pane } from "@/lib/verbs-model";
import { OTHERS } from "@/lib/verbs-model";
import { hall, PANE, SILL, WALL, type Style } from "./hall";
import { GROW, Mesher, mix, rgb, type P3 } from "./kit";
import { chochin } from "./things";

export type Storey = { key: Pane; cx: number; y0: number; w: number; h: number };
const pile = (cx: number, y: number, rows: [Key, number, number][]): Storey[] => rows.map(([key, w, h]) => ((y += h), { key, cx, y0: y - h, w, h }));
export const FIVE = pile(4.1, 1.5, [["o", 9.2, 5.3], ["e", 8.6, 5], ["u", 8, 4.9], ["i", 7.4, 4.8], ["a", 6.8, 4.8]]);
export const FOOT = 5.5; // of the tower of three
export const THREE_ = pile(-7.1, FOOT, [["ii", 6.6, 4.9], ["n", 6.1, 4.7], ["tsu", 5.6, 4.7]]);
export const GATE: Storey = { key: "ped", cx: -7.1, y0: 0.5, w: 6.8, h: 5 };
// A second tower of five, for a verb that has to be found from its meaning: the row in it belongs to another one.
const SECOND: Storey[] = FIVE.map((s, i) => ({ ...s, key: OTHERS[4 - i] }));
export const ALL = [...FIVE, ...THREE_, GATE, ...SECOND];
export const paneW = (s: Storey) => (s.key === "ped" ? 4.4 : s.w * 0.74);

// ---- Building ----
// One slope of a roof runs from its eave (t = 0) to where the next storey stands (t = 1); u: from corner to corner.
function eaves(m: Mesher, S: Style, w: number, y: number, inner: number, rise: number, over: number) {
  const e = w / 2 + over, N = w > 7 ? 14 : 12, J = 4, dark = mix(S.tile, [0, 0, 0], 0.42), under = mix(S.body, S.post, 0.22), beam = mix(S.post, S.body, 0.45), pan = mix(S.tile, [0, 0, 0], 0.18), hump = mix(S.tile, [1, 1, 1], 0.1), end = mix(S.tile, S.gold, 0.4);
  const at = (t: number, u: number): P3 => {
    const x = e + (inner - e) * t, lift = Math.abs(u) ** 3.4 * (1 - t) ** 2.2 * 0.95;
    return [u * (x + Math.abs(u) ** 6 * (1 - t) * 0.22), y + rise * (t * 0.5 + t * t * 0.5) + lift, x + Math.abs(u) ** 6 * (1 - t) * 0.22];
  };
  const up = (p: P3, h: number, z = 0): P3 => [p[0], p[1] + h, p[2] + z];
  for (let k = 0; k < 4; k++) {
    m.push().turn(0, 0, 0, (k * Math.PI) / 2);
    for (let q = 0; q < N; q++) {
      const a = -1 + (2 * q) / N, b = -1 + (2 * (q + 1)) / N, r = 0.42 / N;
      for (let j = 0; j < J; j++) {
        const t0 = j / J, t1 = (j + 1) / J, g = 0.88 + 0.2 * t0;
        if (S.snow) {
          const o = (p: P3) => up(p, S.snow! * (j ? 1 : 0.4), j ? 0 : 0.1), c = q % 2 ? 0.93 : 1;
          m.color(rgb(0xd2ddf0)).quad(o(at(t0, a)), o(at(t0, b)), up(at(t1, b), S.snow), up(at(t1, a), S.snow), [c * 0.97, c * 0.97, c, c]);
          continue;
        }
        // Row beside row: a hollow sheet, and the round tiles that cover the seam.
        m.color(pan).quad(at(t0, a + r), at(t0, b - r), at(t1, b - r), at(t1, a + r), [g, g, g * 0.92, g * 0.92]);
        if (!q) continue;
        const h = 0.13;
        m.color(hump).quad(at(t0, a - r), up(at(t0, a), h), up(at(t1, a), h), at(t1, a - r), [g, g, g, g]).quad(up(at(t0, a), h), at(t0, a + r), at(t1, a + r), up(at(t1, a), h), [g * 0.8, g * 0.8, g * 0.8, g * 0.8]);
      }
      // The ends of the tiles, a gold line under them, and the lit boards beneath.
      const A = at(0, a), B = at(0, b), dn = (p: P3, d: number, z = 0): P3 => [p[0], p[1] - d, p[2] - z];
      m.color(dark).quad(dn(A, 0.17), dn(B, 0.17), B, A);
      if (q && !S.snow) {
        const c = up(A, 0.02, 0.03), R = 0.13, v = (i: number): P3 => [c[0] + Math.sin(i * 1.0472) * R, c[1] + Math.cos(i * 1.0472) * R, c[2]];
        m.color(end).quad(v(0), v(5), v(4), v(3)).quad(v(3), v(2), v(1), v(0));
      }
      m.color(S.gold).quad(dn(A, 0.24, 0.05), dn(B, 0.24, 0.05), dn(B, 0.17, 0.02), dn(A, 0.17, 0.02), [0.8, 0.8, 0.8, 0.8]);
      const I = (u: number): P3 => [u * (w / 2 - 0.1), y - 0.02, w / 2 - 0.1];
      m.color(under).quad(I(a), I(b), dn(B, 0.24, 0.06), dn(A, 0.24, 0.06), [0.75, 0.75, 1, 1]);
    }
    // Rafters.
    for (let q = 0; q <= N; q++) {
      const u = -0.96 + (1.92 * q) / N, o = at(0.03, u), i: P3 = [u * (w / 2), y - 0.1, w / 2], r = 0.065, h = 0.15, d = 0.26;
      const a: P3 = [i[0], i[1], i[2]], b: P3 = [o[0], o[1] - d, o[2]];
      m.color(beam).quad([a[0] - r, a[1] - h, a[2]], [a[0] + r, a[1] - h, a[2]], [b[0] + r, b[1] - h * 0.6, b[2]], [b[0] - r, b[1] - h * 0.6, b[2]]);
      m.quad([a[0] - r, a[1], a[2]], [a[0] - r, a[1] - h, a[2]], [b[0] - r, b[1] - h * 0.6, b[2]], [b[0] - r, b[1], b[2]], [0.8, 0.8, 0.9, 0.9]);
      m.quad([a[0] + r, a[1] - h, a[2]], [a[0] + r, a[1], a[2]], [b[0] + r, b[1], b[2]], [b[0] + r, b[1] - h * 0.6, b[2]], [0.8, 0.8, 0.9, 0.9]);
      m.color(S.gold).quad([b[0] - r, b[1] - h * 0.6, b[2] + 0.01], [b[0] + r, b[1] - h * 0.6, b[2] + 0.01], [b[0] + r, b[1], b[2] + 0.01], [b[0] - r, b[1], b[2] + 0.01]);
    }
    // The ridge down to the corner, its end turned up, and a lamp under it.
    for (let j = 0; j < J; j++) {
      const a = at(j / J, 1), b = at((j + 1) / J, 1);
      m.color(dark).stick([a[0], a[1] + 0.05, a[2]], [b[0], b[1] + 0.05, b[2]], 0.17, 0.13, 5);
    }
    const c = at(0, 1);
    m.color(S.gold).stick([c[0] - 0.05, c[1] + 0.08, c[2] - 0.05], [c[0] + 0.2, c[1] + 0.42, c[2] + 0.2], 0.12, 0.02, 5);
    chochin(m, [c[0] - 0.34, c[1] - 0.36, c[2] - 0.34], 0.2, rgb(0xffb060), { light: 0.8, reach: 4, halo: 0.95 });
    m.pop();
  }
}
// A storey: deck and rail, posts, walls with lattice at the sides, open through from front to back.
function storey(m: Mesher, S: Style, s: Storey, i: number, up: { inner: number; rise: number }) {
  const { w, y0, cx } = s, W = w / 2, pw = paneW(s) / 2, D = W + 0.75, top = SILL + PANE;
  m.obj(cx, y0, i * 0.01, 0, GROW);
  m.foot = 0;
  m.color(mix(S.post, S.body, 0.5)).box(D * 2, 0.3, D * 2, 0, 0, 0);
  m.color(S.gold).box(D * 2 + 0.04, 0.07, D * 2 + 0.04, 0, 0.115, 0, { no: "tb" });
  hall(m, S, W, pw, 0.31, top, i);
  for (let k = 0; k < 4; k++) {
    m.push().turn(0, 0, 0, (k * Math.PI) / 2);
    const open = k % 2 === 0;
    if (open) {
      for (const q of [1, -1]) {
        const x = q * (pw + W) * 0.5, l = W - pw;
        m.color(S.body).box(l, WALL - 0.3, 0.16, x, 0.3, W - 0.08, { no: "b" });
        // A slit of light in it.
        m.color(rgb(0xffd69a), 0.6).box(l * 0.3, 1.9, 0.04, x, 0.9, W + 0.01, { no: "kb" });
        // The rail, open in the middle where one flies in.
        const r0 = pw + 0.35, rl = D - r0 - 0.1;
        for (const [h, t] of [[0.92, 0.1], [0.62, 0.06]]) m.color(S.rail).box(rl, t, t, q * (r0 + rl / 2), h, D - 0.1);
        for (const v of [r0, r0 + rl]) m.color(S.rail).box(0.12, 0.86, 0.12, q * v, 0.3, D - 0.1, { no: "b" });
        m.color(S.gold).lathe([[0.1, 1.14], [0.12, 1.26], [0, 1.46]], 6, { x: q * r0, z: D - 0.1 });
      }
      m.color(S.body).box(w, WALL - top, 0.18, 0, top, W - 0.09);
      m.color(S.post).box(w + 0.1, 0.16, 0.28, 0, top - 0.02, W);
      m.color(S.post).box(pw * 2 + 0.3, 0.14, 0.3, 0, SILL - 0.12, W);
    } else if (S.hall.open) {
      m.color(S.body).box(w, WALL - top, 0.18, 0, top, W - 0.09);
      for (const [h, t] of [[0.92, 0.1], [0.62, 0.06]]) m.color(S.rail).box(D * 2 - 0.2, t, t, 0, h, D - 0.1);
      for (let v = 0; v < 5; v++) m.color(S.rail).box(0.1, 0.86, 0.1, -D + 0.1 + ((D * 2 - 0.2) * v) / 4, 0.3, D - 0.1, { no: "b" });
    } else {
      m.color(S.body).box(w, WALL - 0.3, 0.16, 0, 0.3, W - 0.08, { no: "b" });
      const lw = w * 0.62;
      m.color(rgb(0xffd69a), 0.72).quad([-lw / 2, 1, W + 0.03], [lw / 2, 1, W + 0.03], [lw / 2, 2.9, W + 0.03], [-lw / 2, 2.9, W + 0.03], [0.8, 0.8, 1, 1]);
      m.color(S.body);
      for (let v = 0; v <= 8; v++) m.box(0.09, 1.9, 0.06, -lw / 2 + (lw * v) / 8, 1, W + 0.05, { no: "kbt" });
      m.box(lw, 0.09, 0.07, 0, 1.92, W + 0.05, { no: "k" });
      for (const [h, t] of [[0.92, 0.1], [0.62, 0.06]]) m.color(S.rail).box(D * 2 - 0.2, t, t, 0, h, D - 0.1);
      for (let v = 0; v < 5; v++) m.color(S.rail).box(0.1, 0.86, 0.1, -D + 0.1 + ((D * 2 - 0.2) * v) / 4, 0.3, D - 0.1, { no: "b" });
    }
    // Posts, and the brackets that carry the eaves.
    for (const x of [-W, -pw - 0.12, pw + 0.12]) {
      m.color(S.post).box(0.3, WALL - 0.3, 0.3, x, 0.3, W, { no: "b" });
      m.color(S.gold).box(0.33, 0.12, 0.33, x, top + 0.02, W, { no: "tb" });
      m.color(mix(S.post, S.gold, 0.25)).box(0.62, 0.16, 0.62, x, WALL - 0.36, W + 0.1).box(0.36, 0.14, 0.9, x, WALL - 0.2, W + 0.25);
    }
    m.pop();
  }
  // Light falls out under the eaves.
  for (const z of [1, -1]) (m.lamp([0, 1.9, z * (W + 1.3)], 1.25, 6.4, [1, 0.62, 0.28], 0), m.lamp([z * (W + 1.2), 2, 0], 0.9, 5.4, [1, 0.62, 0.28], 0));
  eaves(m, S, w, WALL, up.inner, up.rise, 1.75);
}
function spire(m: Mesher, S: Style, cx: number, y: number, i: number, k = 1) {
  m.obj(cx, y, i * 0.01, 0, GROW, k);
  m.foot = 0;
  m.color(mix(S.tile, [0, 0, 0], 0.3)).box(1.5, 0.5, 1.5, 0, -0.3, 0);
  m.color(S.gold).lathe([[0.62, 0.2], [0.72, 0.42], [0.5, 0.7], [0.16, 0.86], [0.11, 1], [0.08, 6.1], [0.05, 6.5], [0, 7.4]], 8);
  for (let q = 0; q < 9; q++) {
    const r = 0.62 - q * 0.034, h = 1.35 + q * 0.42;
    m.lathe([[0.1, h - 0.04], [r, h - 0.03], [r, h + 0.07], [0.1, h + 0.05]], 10);
  }
  m.lathe([[0.05, 5.5], [0.34, 5.75], [0.05, 6.05]], 8);
  m.lathe([[0.03, 6.45], [0.2, 6.65], [0.03, 6.9]], 8);
}
// Dressed stone, wider at the foot, its lines hollow as a castle's are.
export function rampart(m: Mesher, S: Style, cx: number, w: number, h: number, i: number, o: { gate?: number; low?: number; flare?: number } = {}) {
  const low = o.low ?? -3, R = 6, N = 6, flare = o.flare ?? 1.1;
  m.obj(cx, 0, i * 0.01, 0, GROW);
  m.foot = 0;
  m.jitter = 0.14;
  const half = (y: number) => w / 2 + flare * (1 - Math.max(0, (y - low) / (h - low))) ** 1.8;
  const ys = Array.from({ length: R + 1 }, (_, j) => low + ((h - low) * j) / R);
  for (let k = 0; k < 4; k++) {
    m.push().turn(0, 0, 0, (k * Math.PI) / 2);
    for (let j = 0; j < R; j++)
      for (let q = 0; q < N; q++) {
        const off = j % 2 ? 0.5 : 0, cut = (v: number) => Math.min(1, Math.max(-1, -1 + (2 * (v - off + (v === 0 ? off : 0))) / N)), a = q === 0 ? -1 : cut(q), b = q === N - 1 ? 1 : cut(q + 1), A = half(ys[j]), B = half(ys[j + 1]);
        if (o.gate && k % 2 === 0) {
          // The way through is left open.
          const g = o.gate / 2;
          const put = (x0: number, x1: number) => x1 - x0 > 0.02 && m.quad([x0 * A, ys[j], A], [x1 * A, ys[j], A], [x1 * B, ys[j + 1], B], [x0 * B, ys[j + 1], B]);
          m.color(S.stone[(q * 5 + j * 3 + k) % 3]);
          if (ys[j + 1] <= SILL + 0.2 || ys[j] > SILL + PANE + 0.6) put(a, b);
          else (put(a, Math.min(b, -g / A)), put(Math.max(a, g / A), b));
          continue;
        }
        m.color(S.stone[(q * 5 + j * 3 + k) % 3]).quad([a * A, ys[j], A], [b * A, ys[j], A], [b * B, ys[j + 1], B], [a * B, ys[j + 1], B]);
      }
    m.pop();
  }
  m.jitter = 0.05;
  m.color(mix(S.stone[0], [1, 1, 1], 0.12)).box(w + 0.5, 0.34, w + 0.5, 0, h - 0.3, 0);
}
// The gate in the foot: its two leaves are the paper window, a passage behind.
// base: what it is let into, if not into stones.
export function gate(m: Mesher, S: Style, i: number, base?: (way: number) => void) {
  const s = GATE, W = s.w / 2 + 0.36, pw = paneW(s) / 2, top = SILL + PANE, DEEP = 3.2;
  if (base) base(pw * 2 + 0.9);
  else rampart(m, S, s.cx, s.w, FOOT, i, { gate: pw * 2 + 0.9 });
  m.obj(s.cx, s.y0, i * 0.01, 0, GROW);
  m.foot = 0;
  for (const z of [1, -1]) {
    for (const q of [1, -1]) {
      m.color(S.post).box(0.5, top + 0.4, 0.5, q * (pw + 0.28), -0.3, z * W);
      m.color(S.stone[2]).box(0.72, DEEP - 0.3, 0.66, q * (pw + 0.28), -DEEP, z * W, { no: "b" });
      m.color(S.gold).box(0.56, 0.2, 0.56, q * (pw + 0.28), 0.1, z * W, { no: "tb" }).box(0.56, 0.16, 0.56, q * (pw + 0.28), top - 0.3, z * W, { no: "tb" });
      chochin(m, [q * (pw + 1.05), top + 0.1, z * (W + 0.4)], 0.32, rgb(0xff9a50), { light: 1.1, reach: 6, halo: 1.3 });
    }
    m.color(S.post).box(pw * 2 + 2.4, 0.44, 0.62, 0, top + 0.02, z * W);
    m.color(S.gold).box(pw * 2 + 2.5, 0.1, 0.66, 0, top + 0.18, z * W, { no: "tb" });
    // The step up to it, which goes on down: above the clouds one sees under it.
    m.color(S.stone[1]).box(pw * 2 + 0.2, SILL + DEEP, 0.5, 0, -DEEP, z * W, { no: "b" });
    m.color(S.post).box(pw * 2 + 0.2, 0.1, 0.56, 0, SILL - 0.1, z * W, { no: "b" });
    // A small roof of its own over the way in.
    const n = 10, L = pw * 2 + 3.4;
    for (let k = 0; k < n; k++) {
      const a = -L / 2 + (L * k) / n, b = a + L / n, c = k % 2 ? 0.84 : 1.1, f = (x: number) => Math.abs((2 * x) / L) ** 3 * 0.24;
      const q: [P3, P3, P3, P3] = [[a, top + 0.52 + f(a), z * (W + 1.15)], [b, top + 0.52 + f(b), z * (W + 1.15)], [b, top + 1.2, z * (W - 0.1)], [a, top + 1.2, z * (W - 0.1)]];
      if (z < 0) q.reverse();
      m.color(S.tile).quad(...q, [c, c, c, c]);
      const e: [P3, P3, P3, P3] = [[a, top + 0.4 + f(a), z * (W + 1.15)], [b, top + 0.4 + f(b), z * (W + 1.15)], [b, top + 0.52 + f(b), z * (W + 1.15)], [a, top + 0.52 + f(a), z * (W + 1.15)]];
      if (z < 0) e.reverse();
      m.color(mix(S.tile, [0, 0, 0], 0.4)).quad(...e);
    }
  }
  hall(m, S, W, pw, 0, top, i);
  m.lamp([0, 2.4, W + 1.2], 1.2, 7, [1, 0.62, 0.28], 0);
}
// Lanterns under the edge of the stones: bare wall is all there is below a window when we come to it low down.
function row(m: Mesher, n: number, step: number, y: number, z: number) {
  for (let k = 0; k < n; k++) chochin(m, [(k - (n - 1) / 2) * step, y, z], 0.3, rgb(k % 2 ? 0xff8a44 : 0xffc46c), { light: 0.7, reach: 4.5, halo: 1.1 });
}
export type Made = "five" | "three" | "gate" | "plain" | "cap";
export const PARTS: Record<Made, (m: Mesher, S: Style) => void> = {
  five: (m, S) => {
    rampart(m, S, FIVE[0].cx, FIVE[0].w + 1.5, FIVE[0].y0, 0, { flare: 0.7 });
    row(m, 5, FIVE[0].w / 5, 0.98, FIVE[0].w / 2 + 1.24);
    FIVE.forEach((s, i) => storey(m, S, s, i, i < 4 ? { inner: FIVE[i + 1].w / 2 + 0.66, rise: s.h - WALL + 0.02 } : { inner: 0.6, rise: 3.1 }));
    spire(m, S, FIVE[4].cx, FIVE[4].y0 + WALL + 3.1, 4);
  },
  three: (m, S) => {
    THREE_.forEach((s, i) => storey(m, S, s, 5 + i, i < 2 ? { inner: THREE_[i + 1].w / 2 + 0.66, rise: s.h - WALL + 0.02 } : { inner: 0.5, rise: 2.5 }));
    spire(m, S, THREE_[2].cx, THREE_[2].y0 + WALL + 2.5, 7, 0.78);
  },
  gate: (m, S) => gate(m, S, 8),
  plain: (m, S) => {
    rampart(m, S, GATE.cx, GATE.w, FOOT, 8);
    row(m, 3, 1.9, FOOT - 0.6, GATE.w / 2 + 0.62);
  },
  // The gate by itself: a roof on its walls.
  cap: (m, S) => {
    m.obj(GATE.cx, FOOT, 0.08, 0, GROW);
    m.foot = 0;
    m.color(S.body).box(GATE.w * 0.84, 0.9, GATE.w * 0.84, 0, 0, 0);
    m.lamp([0, 0.2, GATE.w * 0.62], 1, 6, [1, 0.62, 0.28], 0);
    eaves(m, S, GATE.w * 0.84, 0.9, 0.5, 2.7, 1.7);
    m.color(S.gold).lathe([[0.34, 3.5], [0.42, 3.75], [0.12, 4], [0.3, 4.3], [0, 5]], 8);
  },
};
