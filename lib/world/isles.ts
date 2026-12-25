// 世界は忘れない. What the words of a flight have made is kept: at sunrise each of them has an island in the open lake, with
// that on it which its ending did, and its word on a tall banner beside it. No two flights leave the same lake behind.
import * as THREE from "three";
import type { Omen } from "../verbs-omen";
import type { Engine } from "./engine";
import { toGeo } from "./geo";
import { COMMON, HAZE } from "./glsl";
import { GROW, LAND, Mesher, mix, rgb, rng, type Fold, type P3, type RGB, type Rnd } from "./kit";
import * as T from "./things";
import { Mills, undone } from "./tokens";

// ja: the word as it was said, src: and how it is read; head: so many of its letters are the word itself, and what comes after them
// is what became of it.
export type Made = { omen: Omen; ja: string; src: string; head: number };

const RED = rgb(0xd8432c), DARK = rgb(0x4a3036), GOLD = rgb(0xf0b850), WHITE = rgb(0xfdf8ee), LACQUER = rgb(0x2a1c22), WOOD = rgb(0x9a6a4a);
const STONE = [rgb(0x7c7488), rgb(0x8c8494), rgb(0x6c667c)], MOSS = [rgb(0x7f9a74), rgb(0x93ab7c), rgb(0x6d8c70)], SNOW = [rgb(0xf2f7ff), rgb(0xe2ecfa), rgb(0xfafcff)], ASH = [rgb(0x5a4c50), rgb(0x6a5a5a), rgb(0x4c4246)];
const BLOOM = [rgb(0xffc9d6), rgb(0xffb0c4), rgb(0xffdfe6), rgb(0xffeef2)], PINE = [rgb(0x3f7a5c), rgb(0x54906a), rgb(0x2f6650)];
const SEPIA = [rgb(0xead9b2), rgb(0xd2ba8a), rgb(0xa98c62), rgb(0x7a6044), rgb(0x4e3c2e)];

// At x, z of the island, which is turned towards the way.
type On = { m: Mesher; R: Rnd; at: (x: number, y: number, z: number, ry?: number, fold?: Fold) => Mesher; mound: (x: number, z: number, r: number, h: number, top?: RGB[]) => void };
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const pick = <V,>(R: Rnd, a: V[]) => a[Math.floor(R() * a.length)];

// ---- What they are made of ----
// A crane folded of one sheet; it looks towards us. up: how high its wings are; bow: how deep its neck is bent.
export function crane(m: Mesher, s: number, c: RGB, o: { up?: number; bow?: number; wing?: RGB } = {}) {
  const u = o.up ?? 0.7, b = o.bow ?? 0, p = (x: number, y: number, z: number): P3 => [x * s, y * s, z * s], low = mix(c, [0, 0, 0], 0.14);
  m.foot = 0;
  const F = p(0, 0.02, 0.5), K = p(0, 0.02, -0.5), B = p(0, -0.24, 0), top = p(0, 0.2, 0), L = p(-0.2, 0.02, 0), Q = p(0.2, 0.02, 0);
  m.color(low, 0.2).tri(F, L, B).tri(L, K, B).tri(Q, F, B).tri(K, Q, B);
  m.color(c, 0.34).tri(L, F, top).tri(K, L, top).tri(F, Q, top).tri(Q, K, top);
  for (const q of [-1, 1]) {
    const tip = p(q * 1.3, u, -0.22), mid = p(q * 0.62, u * 0.62 + 0.1, 0.06);
    m.color(o.wing ?? c, 0.4).tri(p(q * 0.06, 0.1, 0.36), mid, p(q * 0.06, 0.1, -0.02)).tri(mid, tip, p(q * 0.06, 0.1, -0.02));
    m.color(mix(o.wing ?? c, [0, 0, 0], 0.1), 0.24).tri(p(q * 0.06, 0.1, -0.02), tip, p(q * 0.06, 0.1, -0.38));
  }
  // The neck, the head, and the tail.
  const nk = p(0, 0.92 - 1.15 * b, 0.98 + 0.12 * b), hd = p(0, 0.72 - 1.2 * b, 1.32 - 0.1 * b);
  m.color(c, 0.34).tri(p(-0.09, 0.05, 0.34), p(0, 0, 0.56), nk).tri(p(0, 0, 0.56), p(0.09, 0.05, 0.34), nk);
  m.color(rgb(0xd8352a)).tri(nk, hd, p(0.04, 0.8 - 1.12 * b, 0.96 + 0.1 * b)).tri(nk, p(-0.04, 0.8 - 1.12 * b, 0.96 + 0.1 * b), hd);
  m.color(low, 0.2).tri(p(-0.08, 0.05, -0.34), p(0, 0.86, -1.08), p(0, 0, -0.56)).tri(p(0, 0, -0.56), p(0, 0.86, -1.08), p(0.08, 0.05, -0.34));
}
// A bridge that leaps from one bank to the other, piece by piece: has says which of its 18 pieces are there.
export function bridge(m: Mesher, span: number, h: number, wide: number, has: (i: number) => boolean) {
  const N = 18, z = wide / 2, at = (i: number): [number, number] => [(-0.5 + i / N) * span, h * Math.sin((Math.PI * i) / N) ** 0.86];
  for (let i = 0; i < N; i++) {
    if (!has(i)) continue;
    const [x0, y0] = at(i), [x1, y1] = at(i + 1), t = i % 2 ? 0.92 : 1.04;
    m.color(WOOD).quad([x0, y0, z], [x1, y1, z], [x1, y1, -z], [x0, y0, -z], [t, t, t, t]);
    m.color(RED);
    for (const s of [z, -z]) {
      m.quad([x0, y0 - 0.5, s], [x1, y1 - 0.5, s], [x1, y1, s], [x0, y0, s]);
      for (const [lo, hi] of [[0.95, 1.13], [0.48, 0.58]]) m.quad([x0, y0 + lo, s], [x1, y1 + lo, s], [x1, y1 + hi, s], [x0, y0 + hi, s]);
      if (i % 2 === 0) {
        m.color(RED).box(0.18, 1.36, 0.18, x0, y0 - 0.05, s, { no: "b" });
        m.color(GOLD, 0.05).lathe([[0.14, 1.3], [0.16, 1.43], [0.08, 1.56], [0, 1.72]], 6, { x: x0, y: y0, z: s });
        m.color(RED);
      }
    }
  }
}
// A photograph as tall as a house, in a white frame. blank: nothing was ever there to be taken; new: it hasn't come out yet.
export function photo(m: Mesher, blank: boolean | "new") {
  const W = 7.4, H = 5.8, w = W / 2, q = (x0: number, y0: number, x1: number, y1: number, z: number) => m.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
  m.foot = 0;
  m.color(rgb(0xd9d0c0)).box(W, H, 0.16, 0, 0, -0.1);
  m.color(WHITE, 0.4);
  q(-w, 0, w, H, 0);
  const x = w - 0.45, y0 = 1.15, y1 = H - 0.45;
  if (blank === "new") {
    m.color(rgb(0x9a968c), 0.1);
    q(-x, y0, x, y1, 0.02);
  } else if (blank) {
    m.color(rgb(0xfff8ea), 0.62);
    q(-x, y0, x, y1, 0.02);
    m.color(rgb(0xb8a890), 0.2);
    for (const s of [-1, 1]) for (const t of [0, 1]) (q(Math.min(s * x, s * (x - 0.8)), t ? y1 - 0.07 : y0, Math.max(s * x, s * (x - 0.8)), t ? y1 : y0 + 0.07, 0.04), q(s > 0 ? x - 0.07 : -x, t ? y1 - 0.8 : y0, s > 0 ? x : -x + 0.07, t ? y1 : y0 + 0.8, 0.04));
  } else {
    // Somebody, somewhere, some time: who it is can't be told from this far.
    const fan = (x: number, y: number, r: number, z: number) => { for (let i = 0; i < 10; i++) m.tri([x, y, z], [x + r * Math.cos(i * 0.6284), y + r * Math.sin(i * 0.6284), z], [x + r * Math.cos((i + 1) * 0.6284), y + r * Math.sin((i + 1) * 0.6284), z]); };
    for (let i = 0; i < 4; i++) (m.color(mix(SEPIA[1], SEPIA[0], i / 3), 0.5), q(-x, y0 + 1 + ((y1 - y0 - 1) * i) / 4, x, y0 + 1 + ((y1 - y0 - 1) * (i + 1)) / 4, 0.02));
    m.color(SEPIA[2], 0.4);
    q(-x, y0, x, y0 + 1, 0.02);
    m.color(WHITE, 0.8);
    fan(2.0, 4.4, 0.42, 0.03);
    m.color(SEPIA[2], 0.3).tri([-x, y0 + 1, 0.04], [-0.2, y0 + 1, 0.04], [-1.9, y0 + 2, 0.04]).tri([-1.4, y0 + 1, 0.04], [x, y0 + 1, 0.04], [1.9, y0 + 1.8, 0.04]);
    m.color(SEPIA[3], 0.2).quad([-0.75, y0 + 0.35, 0.06], [0.75, y0 + 0.35, 0.06], [0.34, y0 + 1.75, 0.06], [-0.34, y0 + 1.75, 0.06]);
    m.color(SEPIA[1], 0.4);
    fan(0, y0 + 2.2, 0.62, 0.07);
    m.color(SEPIA[4]);
    fan(0, y0 + 2.5, 0.56, 0.08);
  }
}
export function pine(m: Mesher, h: number, cols: RGB[]) {
  const tr: P3[] = [[0, -1, 0], [0.12 * h, 0.3 * h, 0], [-0.02 * h, 0.55 * h, 0.05 * h], [0.16 * h, 0.8 * h, 0]];
  m.color(rgb(0x5a3a34));
  for (let i = 0; i < 3; i++) m.stick(tr[i], tr[i + 1], h * (0.055 - i * 0.012), h * (0.043 - i * 0.012), 6);
  m.foot = 0;
  m.sway = 0.15;
  for (const [x, y, r] of [[0.16, 0.86, 0.22], [-0.2, 0.62, 0.2], [0.38, 0.6, 0.2], [0.02, 0.74, 0.18], [0.3, 0.4, 0.15]] as const) m.color(mix(cols[2], [0, 0, 0], 0.2)).stick([0.06 * h, (y - 0.08) * h, 0], [x * h, y * h, 0], 0.012 * h, 0.008 * h, 4), m.leaves(x * h, y * h, 0, r * h, r * h * 0.34, 130, h * 0.05, cols, { hollow: 0.6, flat: 0.8 });
  m.sway = 0;
}
// A carp as it leaps: along a bow from tail to mouth.
export function carp(m: Mesher, s: number) {
  // Its back: up out of the water, over, and the head already on its way down again.
  const N = 18, M = 12, spine: [number, number, number][] = [];
  for (let j = 0, x = -1.35, y = -0.1; j <= N; j++) {
    const t = j / N, a = 1.25 - 1.75 * t ** 1.25;
    spine.push([x, y, a]);
    (x += (3.7 / N) * Math.cos(a)), (y += (3.7 / N) * Math.sin(a));
  }
  // Thin before the tail, thickest behind the gills, and a blunt snout.
  const girth = (t: number) => (t > 0.985 ? 0.1 : t > 0.8 ? 0.47 - 0.32 * ((t - 0.8) / 0.2) ** 1.7 : 0.15 + 0.35 * Math.sin((Math.min(t, 0.7) / 0.7) * 1.5708) ** 1.5 - (t > 0.7 ? 0.03 * ((t - 0.7) / 0.1) : 0));
  // On its skin: how far along, and how far round from the back; out: how far off it.
  const on = (t: number, a: number, out = 1): P3 => {
    const q = clamp(t, 0, 1) * N, k = Math.min(N - 1, Math.floor(q)), f = q - k, [x0, y0, a0] = spine[k], [x1, y1, a1] = spine[k + 1], r = girth(clamp(t, 0, 1)) * out, w = a0 + (a1 - a0) * f;
    return [(x0 + (x1 - x0) * f - Math.sin(w) * Math.cos(a) * r) * s, (y0 + (y1 - y0) * f + Math.cos(w) * Math.cos(a) * r) * s, Math.sin(a) * r * 0.74 * s];
  };
  const red = rgb(0xe8402a), pale = rgb(0xffe3d2), PATCH = [[0.1, 0.27, 1.5], [0.38, 0.6, 1.25], [0.68, 0.78, 1.0], [0.86, 0.96, 0.85]];
  m.foot = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < M; i++) {
    const t = (j + 0.5) / N, a = ((i + 0.5) / M) * 6.2832, b = Math.abs(a > Math.PI ? a - 6.2832 : a), c = ((i + 1) / M) * 6.2832, d = (i / M) * 6.2832;
    const spot = PATCH.some(([u, v, w]) => t > u && t < v && b < w + 0.35 * Math.sin(i * 2.3 + j * 1.7));
    m.color(spot ? red : b > 2.3 ? pale : WHITE, 0.1).quad(on(j / N, d), on(j / N, c), on((j + 1) / N, c), on((j + 1) / N, d));
  }
  // The gills, a mouth, eyes that lie flat, and two feelers.
  for (const q of [-1, 1]) {
    m.color(rgb(0xe9b9a4)).stick(on(0.8, q * 0.75, 1.02), on(0.775, q * 1.5, 1.03), 0.018 * s, 0.02 * s, 4).stick(on(0.775, q * 1.5, 1.03), on(0.8, q * 2.2, 1.02), 0.02 * s, 0.014 * s, 4);
    m.color(LACQUER).lump(...on(0.9, q * 1.05, 0.93), 0.062 * s, 0.062 * s, 0, 1);
    m.color(WHITE, 0.6).lump(...on(0.912, q * 0.98, 1.06), 0.018 * s, 0.018 * s, 0, 1);
    const w = on(0.97, q * 2.0, 1), v: P3 = [w[0] + 0.1 * s, w[1] - 0.2 * s, w[2] + q * 0.1 * s];
    m.color(rgb(0xf6c9a8)).stick(w, v, 0.022 * s, 0.016 * s, 4).stick(v, [v[0] - 0.06 * s, v[1] - 0.17 * s, v[2] + q * 0.05 * s], 0.016 * s, 0.006 * s, 4);
  }
  // Fins, folded in pleats: along the back, one on either side, and the tail in two halves.
  const fan = (root: P3, root2: P3, tips: P3[], c: RGB, d: RGB) => tips.slice(1).forEach((q, k) => {
    const u = (k: number): P3 => [0, 1, 2].map((x) => root[x] + ((root2[x] - root[x]) * k) / (tips.length - 1)) as P3;
    m.color(k % 2 ? c : d, 0.16).tri(u(k), q, tips[k]).tri(u(k), u(k + 1), q);
  });
  const up = (t: number, h: number, back: number): P3 => { const a = on(t, 0, 1), b = on(t, 0, 2), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = spine[Math.round(t * N)][2]; return [a[0] + ((b[0] - a[0]) / l) * h * s - Math.cos(w) * back * s, a[1] + ((b[1] - a[1]) / l) * h * s - Math.sin(w) * back * s, 0]; };
  fan(on(0.36, 0, 0.96), on(0.64, 0, 0.96), [up(0.34, 0.12, 0.18), up(0.42, 0.24, 0.2), up(0.5, 0.36, 0.16), up(0.58, 0.44, 0.1), up(0.64, 0.4, 0)], red, mix(red, WHITE, 0.45));
  for (const q of [-1, 1]) {
    const r = on(0.74, q * 2.1, 0.95), r2 = on(0.68, q * 2.2, 0.95), p = (x: number, y: number, z: number): P3 => [r[0] + x * s, r[1] + y * s, r[2] + q * z * s];
    fan(r, r2, [p(0.02, -0.36, 0.42), p(-0.2, -0.44, 0.46), p(-0.4, -0.4, 0.4), p(-0.52, -0.24, 0.26)], WHITE, mix(red, WHITE, 0.55));
    const b = on(0.36, q * 2.3, 0.95);
    fan(b, on(0.3, q * 2.3, 0.95), [[b[0] - 0.08 * s, b[1] - 0.26 * s, b[2] + q * 0.18 * s], [b[0] - 0.24 * s, b[1] - 0.2 * s, b[2] + q * 0.2 * s], [b[0] - 0.32 * s, b[1] - 0.06 * s, b[2] + q * 0.1 * s]], WHITE, mix(red, WHITE, 0.55));
  }
  const [x, y] = [spine[0][0] * s, spine[0][1] * s], tl = (u: number, v: number, z: number): P3 => [x + u * s, y + v * s, z * s];
  fan(tl(0, 0, 0.09), tl(0.02, 0.06, 0.02), [tl(-0.86, 0.1, 0.3), tl(-0.9, -0.16, 0.26), tl(-0.62, -0.26, 0.14), tl(-0.36, -0.34, 0.06)], red, mix(red, WHITE, 0.4));
  fan(tl(0, 0, -0.09), tl(-0.02, 0.06, -0.02), [tl(-0.36, -0.34, -0.04), tl(-0.38, -0.6, -0.12), tl(-0.22, -0.9, -0.24), tl(0.04, -0.94, -0.3)], WHITE, mix(red, WHITE, 0.4));
}
// Water thrown up, in paper: a ring with a torn edge, and round drops over it.
export function splash(m: Mesher, r: number, n: number) {
  m.foot = 0;
  const K = Math.max(12, n), blue = rgb(0xbfe0f6), rim = Array.from({ length: K }, (_, i) => ({ a: (i / K) * 6.2832, h: r * (0.2 + 0.28 * m.rnd() + (i % 2 ? 0.14 : 0)), o: 1.16 + 0.16 * m.rnd() })), at = (a: number, d: number, y: number): P3 => [Math.cos(a) * d * r, y, Math.sin(a) * d * r];
  rim.forEach((p, i) => {
    const q = rim[(i + 1) % K];
    m.color(i % 3 ? WHITE : blue, 0.16).quad(at(p.a, 0.92, 0), at(q.a, 0.92, 0), at(q.a, q.o, q.h), at(p.a, p.o, p.h));
  });
  for (let i = 0; i < n * 2; i++) {
    const a = m.rnd() * 6.2832, d = 0.5 + 0.95 * m.rnd(), w = r * (0.045 + 0.075 * m.rnd());
    m.color(m.rnd() < 0.6 ? WHITE : blue, 0.2).lump(...at(a, d, r * (0.45 + 1.3 * m.rnd() * (1.5 - d))), w, w, 0, 1);
  }
}
export const moon = (m: Mesher, x: number, y: number, z: number, r: number, c: RGB, glow: number) => ((m.foot = 0), m.color(c, glow).lump(x, y, z, r, r, 0.012, 2));
const stake = (m: Mesher, x: number, y: number, z: number) => m.color(rgb(0xf4dca8), 0.42).stick([x, -1.4, z], [x, y, z], 0.03, 0.02, 4);

// ---- What each ending leaves behind ----
const LEFT: Record<Omen, (o: On) => void> = {
  // And then: a bridge that arrives.
  te: ({ m, at, mound }) => {
    mound(-6, 0, 3, 0.9);
    mound(6, 0, 3, 0.9);
    bridge(at(0, 0.55, 0), 10.6, 3.2, 2.5, () => true);
    for (const x of [-6.6, 6.6]) T.stoneLantern(at(x, 0.7, 1.5), 1.1);
    T.crownTree(at(-7.2, 0.6, -1.2), 5, DARK, BLOOM, rgb(0xe88aa6), 5, 80, 0.46);
    m.foot = 0.35;
  },
  // It goes on: windmills, which turn for as long as one looks. They are put there by Isles, since they move.
  keep: ({ m, R, at, mound }) => {
    mound(0, 0, 5, 0.9);
    T.machiya(at(-1.2, 0.8, -2.4), 3.2, 2.2, { wall: rgb(0xf6e6cc), wood: rgb(0x9a6a4a), tile: rgb(0x6a6a9a), cloth: rgb(0xc8402c), lit: 0.6 }, false);
    for (let i = 0; i < 16; i++) at((R() - 0.5) * 7, 0.55, 1 + R() * 2.6).color(pick(R, BLOOM), 0.1).lump(0, 0.12, 0, 0.2, 0.16, 0.05, 1);
    m.foot = 0.35;
  },
  // You may: two golden doors, slid open, and a light behind them.
  may: ({ m, at, mound }) => {
    mound(0, 0, 5, 0.9);
    const W = 3.7, H = 5.6, w = 2.1;
    at(0, 0.75, -0.2).color(rgb(0xb98a5a)).box(W * 2 + 1.2, 0.3, 2.2, 0, 0, 0).box(3.4, 0.26, 1, 0, -0.26, 1.5);
    m.color(LACQUER, 0.05);
    for (const x of [-W, W]) m.box(0.34, H + 0.3, 0.4, x, 0.3, 0);
    m.box(W * 2 + 1.1, 0.42, 0.56, 0, H + 0.5, 0).color(RED, 0.1).box(W * 2 + 1.5, 0.2, 0.7, 0, H + 0.92, 0);
    m.foot = 0;
    for (const s of [-1, 1]) for (const k of [0, 1]) {
      // Each a leaf of gold with waves below, in a black frame; the inner ones have gone back behind the outer.
      const x = s * (W - 0.2 - w / 2 - k * 0.42), z = k ? -0.14 : 0.08;
      m.color(LACQUER, 0.05).box(w, H, 0.12, x, 0.3, z);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) m.color(mix(rgb(0xf2b640), rgb(0xffd67a), ((i + j) % 2) * 0.8), 0.3).box(w / 2 - 0.12, H * 0.17, 0.05, x + (i - 0.5) * (w / 2 - 0.08), 0.3 + H * (0.28 + j * 0.175), z + 0.07);
      m.color(rgb(0x2a5aa0), 0.16).box(w - 0.2, H * 0.24, 0.05, x, 0.42, z + 0.07).color(WHITE, 0.2).box(w - 0.2, 0.1, 0.06, x, 0.42 + H * 0.24, z + 0.075);
      m.color(LACQUER).lump(x - s * (w / 2 - 0.34), 0.3 + H * 0.42, z + 0.16, 0.16, 0.16, 0, 1);
    }
    m.lamp([0, 2.6, -1], 1.7, 12, [1, 0.78, 0.44], 2.6);
    for (const [x, z, r] of [[0.3, 3.2, 0.6], [-0.3, 4.2, 0.5]] as const) at(x, 0.62, z).color(STONE[1]).lathe([[r, -0.3], [r, 0.08], [0, 0.12]], 7);
    for (const x of [-3.9, 3.9]) T.stoneLantern(at(x, 0.5, 2), 1.05);
  },
  // Not yet: half a gate, the rest of it a dotted line, and what it wants lies ready.
  mada: ({ at, mound }) => {
    mound(0, 0, 5.2, 0.8);
    undone(at(0, 0.4, 0), 6.6, 7.4, 0.32);
    const m = at(2, 0.72, 2.6, 0.3);
    for (let i = 0; i < 5; i++) m.color(i % 2 ? WOOD : RED).box(2.6, 0.2, 0.46, (i % 2) * 0.12, i * 0.21, 0.1 * (i % 3));
    T.stoneLantern(at(-4.2, 0.5, 2), 1.05);
  },
  // It is done, and cannot be undone: it lies in the water.
  oops: ({ R, at, mound }) => {
    mound(-6, 0, 3, 0.9);
    mound(6, 0, 3, 0.9);
    bridge(at(0, 0.55, 0), 10.6, 3.2, 2.5, (i) => i < 4 || i > 13);
    for (let i = 0; i < 13; i++) at(-3.4 + i * 0.56, 0, (R() - 0.5) * 5, R() * 6.28).turn(0, 0.05, 0, 0, (R() - 0.5) * 0.7, (R() - 0.5) * 0.8).color(i % 3 ? RED : WOOD).box(0.7 + R() * 1.6, 0.16, 0.42);
    for (const x of [-1.2, 1.5]) at(x, 0, 0.4, 0.4).turn(0, 0, 0, 0, 0.2, x * 0.25).color(RED).box(0.26, 2.4, 0.26, 0, -1, 0);
  },
  // It was: a photograph.
  ta: ({ at, mound }) => {
    mound(0, 0, 4.6, 0.8);
    photo(at(0, 0.62, 0).turn(0, 0, 0, 0, -0.1), false);
    at(0, 0.5, 0).color(DARK).stick([0, 3.4, -0.4], [0, -0.4, -2.6], 0.1, 0.1, 4);
    T.stoneLantern(at(-3.3, 0.45, 2), 0.95);
  },
  // Never yet: one with nothing on it.
  never: ({ at, mound }) => {
    mound(0, 0, 4.6, 0.8);
    photo(at(0, 0.62, 0).turn(0, 0, 0, 0, -0.1), true);
    at(0, 0.5, 0).color(DARK).stick([0, 3.4, -0.4], [0, -0.4, -2.6], 0.1, 0.1, 4);
  },
  // Not: the gate is there, the steps, the stones a house stood on. The house is not.
  nai: ({ m, at, mound }) => {
    mound(0, 0, 5.4, 0.9);
    T.torii(at(0, 0.62, 2.9), 3.4, 3.7, 0.2, {});
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) at(-2.7 + i * 1.8, 0.66, -3 + j * 1.7).color(STONE[(i + j) % 3]).lathe([[0.46, -0.4], [0.42, 0.16], [0.3, 0.2], [0, 0.21]], 7);
    // Its walls lie folded on the ground.
    for (const [x, z, a, w] of [[-1.6, -1.3, 0.2, 2.6], [1.5, -0.9, -0.35, 2.2]] as const) at(x, 0.98, z, a).color(rgb(0xf4eee2)).box(w, 0.05, 1.7).color(rgb(0xd8cfc0)).box(w * 0.5, 0.05, 1.7, 0.2, 0.06, 0.05);
    m.foot = 0.35;
  },
  // It need not be: half folded away, and left at that.
  spare: ({ at, mound }) => {
    mound(0, 0, 5, 0.9);
    T.machiya(at(0, 0.8, -0.6).turn(0, 0, 0, 0, -0.62), 5, 3.6, { wall: rgb(0xf0dcc0), wood: rgb(0x8a5a44), tile: rgb(0x5a5a86), cloth: rgb(0x3a5a9a), lit: 0.5 }, false);
    at(1.9, 0.7, -3.2).color(rgb(0x8a9a6a)).stick([0, -0.4, 0], [0, 2.2, 1], 0.07, 0.05, 5);
    T.stoneLantern(at(3.4, 0.5, 2.2), 1);
  },
  // Wished for: the moon has come down to be looked at.
  tai: ({ m, R, at, mound }) => {
    mound(0, 0, 4.8, 0.8);
    at(0, 0.75, 0).color(rgb(0xd9b98a)).box(2.7, 0.24, 2.7, 0, 1.1, 0).box(1.7, 1.2, 1.7, 0, 0, 0);
    moon(at(0, 0.75, 0), 0, 3.75, 0, 2.45, rgb(0xffe9b8), 0.86);
    m.lamp([0, 3.75, 0], 1.3, 11, [1, 0.82, 0.5], 4.6);
    for (let i = 0; i < 26; i++) {
      const s = i % 2 ? 1 : -1, x = s * (2.2 + R() * 2.2), z = 0.4 + R() * 2.2, h = 2.4 + R() * 1.6, l = s * (0.4 + R() * 0.7);
      at(x, 0.4, z).color(rgb(0xb8a468)).stick([0, 0, 0], [l * 0.4, h, 0], 0.035, 0.02, 4);
      m.sway = 0.4;
      for (let k = 0; k < 4; k++) m.color(rgb(0xfff2dc), 0.1).tri([l * 0.4, h - 0.1 * k, 0], [l * (1 + k * 0.1), h + 0.55 - k * 0.22, 0.1], [l * 0.5, h + 0.16 - k * 0.12, 0]);
    }
  },
  // Not wanted: it has gone down behind the screen that was put before it.
  loath: ({ m, at, mound }) => {
    mound(0, 0, 4.8, 0.8);
    moon(at(1.4, 0.5, -2.4), 0, 1.5, 0, 2.2, rgb(0xaab6ec), 0.5);
    for (let i = 0; i < 6; i++) {
      const z = i % 2 ? 0.55 : 0, x = -3 + i * 1.12;
      at(x, 0.62, 0.8).color(i % 2 ? rgb(0x5a6cb4) : rgb(0x7084c8), 0.24).quad([0, 0, z], [1.12, 0, 0.55 - z], [1.12, 2.9, 0.55 - z], [0, 2.9, z]);
      m.color(GOLD, 0.05).quad([0, 2.82, z + 0.01], [1.12, 2.82, 0.56 - z], [1.12, 2.95, 0.56 - z], [0, 2.95, z + 0.01]);
    }
  },
  // Politely: even the tower bows.
  masu: ({ m, at, mound }) => {
    mound(0, 0, 5, 0.9);
    T.pagoda(at(0, 0.8, -1.4).turn(0, 0, 0, 0, 0.42), 3.5, 4, { body: rgb(0xc84a34), tile: rgb(0x5a68a8), lit: 0.95 });
    for (const x of [-2.9, 2.9]) (at(x, 0.5, 1.7).turn(0, 0, 0, 0, 0.34), T.stoneLantern(m, 1.05));
  },
  // Please: a crane with its head to the ground, and a present before it.
  please: ({ m, at, mound }) => {
    mound(0, 0, 4.8, 0.8);
    crane(at(0, 2.4, -0.9).turn(0, 0, 0, 0, 0.34), 3, WHITE, { up: 0.95, bow: 0.8 });
    at(0, 0.72, 2.7).color(rgb(0xd8352a)).box(1.2, 0.8, 1.2, 0, 0, 0).color(GOLD, 0.1).box(1.24, 0.84, 0.22, 0, 0, 0).box(0.22, 0.84, 1.24, 0, 0, 0);
    for (const s of [-1, 1]) m.tri([0, 0.84, 0], [s * 0.6, 1.3, 0.1], [s * 0.5, 0.86, 0.12]);
    for (const x of [-0.7, 0.7]) at(x, 0.6, -0.9).color(rgb(0xe0d6c4)).stick([0, 1.4, 0], [0, 0, 0.1], 0.07, 0.07, 4);
  },
  // It must: everything on it leans before one wind.
  must: ({ m, R, at, mound }) => {
    mound(0, 0, 5.2, 0.9);
    for (const [x, z, h] of [[-2.4, 0.4, 7.4], [0.6, -1.6, 8.6], [2.8, 0.8, 6.4]] as const) T.cedar(at(x, 0.7, z).turn(0, 0, 0, 0, 0, -0.62), h, h * 0.24, pick(R, PINE), { tiers: 6, from: 0.14 });
    for (let i = 0; i < 9; i++) {
      const y = 2 + R() * 6, x = -4 + R() * 4, z = 1 + R() * 2.4, l = 2.6 + R() * 2.6;
      at(0, 0, 0).color(i % 3 ? WHITE : BLOOM[1], 0.1);
      m.foot = 0;
      for (let k = 0; k < 4; k++) m.quad([x + (l * k) / 4, y + 0.16 * Math.sin(k * 1.7), z], [x + (l * (k + 1)) / 4, y + 0.16 * Math.sin((k + 1) * 1.7), z], [x + (l * (k + 1)) / 4, y + 0.1 + 0.16 * Math.sin((k + 1) * 1.7), z], [x + (l * k) / 4, y + 0.1 + 0.16 * Math.sin(k * 1.7), z]);
    }
  },
  // It can: and stands as tall as a house.
  pot: ({ m, at, mound }) => {
    mound(0, 0, 4.8, 0.8);
    crane(at(0, 3.1, 0), 4.6, rgb(0xffc65a), { up: 1.15, wing: rgb(0xffe2a0) });
    for (const x of [-0.8, 0.8]) at(x, 0.5, 0).color(rgb(0xd8932a)).stick([0, 2.2, 0], [0, 0, 0.2], 0.13, 0.13, 5);
    m.lamp([0, 3, 3], 1.4, 9, [1, 0.72, 0.34], 0);
  },
  // It cannot: so small, before so steep a rock.
  unable: ({ m, R, at, mound }) => {
    mound(0, 0, 4.4, 0.7);
    const k = Array.from({ length: 9 }, () => 0.8 + R() * 0.4), rows: [number, number][] = [[2.7, 0], [2.2, 2.6], [1.9, 5.4], [1.7, 8], [1.2, 9.6]];
    at(0.4, 0.3, -1.6);
    m.foot = 0.15;
    const p = (i: number, j: number): P3 => [Math.cos((i / 9) * 6.283 + j * 0.2) * rows[j][0] * k[(i + j * 2) % 9], rows[j][1], Math.sin((i / 9) * 6.283 + j * 0.2) * rows[j][0] * k[(i + j * 2) % 9]];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) m.color([rgb(0x9a94b0), rgb(0xaca4ba), rgb(0x8a86a6)][(i * 2 + j) % 3], 0.12).quad(p(i + 1, j), p(i, j), p(i, j + 1), p(i + 1, j + 1));
    for (let i = 0; i < 9; i++) m.color(MOSS[i % 3], 0.12).tri(p(i + 1, 4), p(i, 4), [0, 10.2, 0]);
    crane(at(-1.2, 1.5, 3, 2.6), 1.15, WHITE, { up: 0.1, bow: 0.4 });
  },
  // Too much: rice cakes, one on the other, and one more.
  much: ({ m, at, mound }) => {
    mound(0, 0, 4.6, 0.8);
    at(0, 0.75, 0).color(RED).box(4.6, 0.3, 4.6, 0, 0.7, 0).box(3, 0.8, 3, 0, 0, 0);
    let y = 1, x = 0;
    for (let i = 0; i < 8; i++) {
      const r = 2 - i * 0.12, h = 0.98 - i * 0.04;
      x += [0, 0.12, 0.2, 0.26, 0.3, 0.34, 0.42, 0.5][i];
      m.foot = 0;
      m.color(i % 2 ? rgb(0xfffaf0) : rgb(0xf6eede), 0.04).lathe([[r * 0.72, 0], [r, h * 0.28], [r, h * 0.6], [r * 0.72, h * 0.94], [0, h]], 12, { x, y, z: 0 });
      y += h * 0.93;
    }
    m.color(rgb(0xff8a2a), 0.12).lump(x + 0.3, y + 0.42, 0, 0.62, 0.5, 0.03, 1).color(PINE[0]).tri([x + 0.3, y + 0.9, 0], [x + 0.95, y + 1.25, 0.1], [x + 0.6, y + 0.85, 0.2]);
  },
  // While, and at the same time: two of them, each on its way round the other.
  ren: ({ at, mound, m }) => {
    mound(0, 0, 4.4, 0.8);
    stake(at(-1.5, 0.6, 0), 0, 4.1, 0);
    stake(at(1.6, 0.6, 0.6), 0, 5.6, 0);
    crane(at(-1.5, 5, 0, 0.9), 2, WHITE, { up: 0.8 });
    crane(at(1.6, 6.5, 0.6, -2.2), 2, rgb(0xbfd8ff), { up: 0.8 });
    T.stoneLantern(at(0, 0.62, 2.6), 0.9);
    m.foot = 0.35;
  },
  // As it is: a pine on a rock.
  dic: ({ at, mound }) => {
    mound(0, 0, 4.4, 0.9);
    T.rock(at(-2, 0.6, 1.2), 1.4, STONE[1], { moss: MOSS[1] });
    pine(at(0.4, 0.8, -0.4), 7.6, PINE);
    T.stoneLantern(at(2.8, 0.5, 1.8), 1);
  },
  // Let us: one goes ahead, and all of them come.
  vol: ({ at, mound }) => {
    mound(0, 0, 4.4, 0.8);
    [[0, 8.2, 2.2, 1.9], [-1.9, 6.9, 0.8, 1.45], [1.9, 7, 0.8, 1.45], [-3.6, 5.5, -0.6, 1.25], [3.6, 5.7, -0.6, 1.25], [-5.2, 4.2, -2, 1.05], [5.2, 4.4, -2, 1.05]].forEach(([x, y, z, s], i) => {
      stake(at(x * 0.6, 0.5, z * 0.4), x * 0.4, y - 0.7, z * 0.6);
      crane(at(x, y, z), s, i % 3 === 1 ? BLOOM[1] : i % 3 === 2 ? rgb(0xffd98a) : WHITE, { up: i % 2 ? 0.95 : 0.5 });
    });
  },
  // If: here it is winter.
  ba: ({ R, at, mound, m }) => {
    mound(0, 0, 5, 1, SNOW);
    for (const [x, z, h] of [[-2, -0.8, 7.6], [1.5, -1.6, 9], [3, 1, 5.4]] as const) T.cedar(at(x, 0.7, z), h, h * 0.3, rgb(0x34606a), { tiers: 6, snow: 1, from: 0.12, sides: 9 });
    for (let i = 0; i < 9; i++) T.floe(at(Math.cos(i * 0.7) * (6 + R() * 1.4), 0, Math.sin(i * 0.7) * (6 + R() * 1.4), R() * 6), 0.9 + R() * 0.8);
    T.stoneLantern(at(-0.4, 0.8, 2.7), 1.15, 0.2);
    for (let i = 0; i < 40; i++) at((R() - 0.5) * 10, 1.5 + R() * 9, (R() - 0.5) * 6).color(SNOW[2], 0.2).tri([0, 0, 0], [0.16, 0.05, 0], [0.06, 0.16, 0.05]);
    m.foot = 0.35;
  },
  // Done to it: a cloud of its own, and an umbrella.
  pass: ({ R, at, mound, m }) => {
    mound(0, 0, 4.6, 0.8);
    at(0, 0, 0);
    m.foot = 0;
    for (const [x, y, z, r] of [[-2.2, 8.6, 0, 1.7], [0, 9.2, -0.4, 2.3], [2.3, 8.7, 0.2, 1.8], [0.9, 8.1, 0.9, 1.6], [-1.1, 8, 0.8, 1.5]] as const) m.color(mix(rgb(0x5a6488), rgb(0x8a94b8), R())).lump(x, y, z, r, r * 0.62, 0.1, 2);
    for (let i = 0; i < 46; i++) {
      const x = -3 + R() * 6, z = -1.6 + R() * 3.6, y = 1.2 + R() * 5.8;
      m.color(rgb(0xa8ccff), 0.16).stick([x, y, z], [x - 0.12, y - 0.9 - R() * 0.7, z], 0.03, 0.018, 3);
    }
    at(0.1, 0.7, 0.8).turn(0, 0, 0, 0, 0.1, -0.14).color(DARK).stick([0, 0, 0], [0, 3.7, 0], 0.07, 0.05, 5);
    m.foot = 0;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.283, b = ((i + 1) / 16) * 6.283;
      m.color(i % 2 ? RED : rgb(0xc03624), 0.04).tri([0, 3.75, 0], [Math.cos(b) * 2.3, 2.75, Math.sin(b) * 2.3], [Math.cos(a) * 2.3, 2.75, Math.sin(a) * 2.3]);
      m.color(WHITE).quad([Math.cos(a) * 1.35, 3.19, Math.sin(a) * 1.35], [Math.cos(b) * 1.35, 3.19, Math.sin(b) * 1.35], [Math.cos(b) * 1.75, 3.02, Math.sin(b) * 1.75], [Math.cos(a) * 1.75, 3.02, Math.sin(a) * 1.75]);
    }
  },
  // Made to: up it leaps.
  caus: ({ at, mound }) => {
    mound(-5.4, -2, 2.2, 0.7);
    pine(at(-5.4, 0.6, -2), 4.4, PINE);
    carp(at(0.4, 2.2, 0, 0.2), 1.75);
    splash(at(-1.8, 0, 0), 1.7, 14);
    splash(at(4, 0, 0), 1, 9);
  },
  // At one word: struck.
  imp: ({ m, R, at, mound }) => {
    mound(0, 0, 4.8, 0.9, ASH);
    for (const s of [-1, 1]) {
      at(s * 0.35, 0.6, -0.4).turn(0, 0, 0, 0, 0, -s * 0.42).color(rgb(0x33262a)).lathe([[0.55, -0.6], [0.42, 2.6], [0.12, 5.4], [0, 6]], 6);
      for (let i = 0; i < 3; i++) m.stick([0, 2.2 + i, 0], [s * (1.5 - i * 0.3), 3.1 + i, 0.3], 0.13, 0.03, 4);
      m.color(rgb(0xff8a3a), 0.9).lathe([[0.3, 2.62], [0.16, 4]], 6, { x: -s * 0.08 });
    }
    const z: P3[] = [[1.8, 14.5, -0.6], [0.3, 10.6, -0.5], [1.5, 9.9, -0.4], [-0.2, 5.8, -0.2], [0.9, 5.2, -0.1], [0, 0.9, 0]];
    at(0, 0, 0);
    m.foot = 0;
    for (let i = 0; i < 5; i++) m.color(rgb(0xffe49a), 1).stick(z[i], z[i + 1], 0.34 - i * 0.045, 0.3 - i * 0.045, 4);
    m.lamp([0, 3, 0.8], 1.6, 9, [1, 0.8, 0.42], 0);
    for (let i = 0; i < 12; i++) at((R() - 0.5) * 6, 0.9, (R() - 0.5) * 5, R() * 6).color(rgb(0x33262a)).box(0.5 + R() * 0.8, 0.12, 0.14);
  },
};

function island(omen: Omen, side: number, seed: number) {
  const m = new Mesher(rng(seed)), R = m.rnd, a = -side * 0.3, c = Math.cos(a), s = Math.sin(a);
  const at: On["at"] = (x, y, z, ry = 0, fold = GROW) => m.obj(side * ASIDE + (x * c + z * s) * BIG, y * BIG, (-x * s + z * c) * BIG - BACK, a + ry, fold, BIG);
  const mound: On["mound"] = (x, z, r, h, top = MOSS) => {
    const n = 11, t0 = R() * 6.283, k = Array.from({ length: n }, () => 0.84 + R() * 0.26), rows: [number, number][] = [[1.12, -0.9], [1, 0.12], [0.74, h * 0.66], [0.34, h * 0.95], [0, h]];
    const p = (i: number, j: number): P3 => {
      const b = t0 + ((i % n) / n) * 6.283, q = rows[j][0] * r * (j < 3 ? k[i % n] : 1);
      return [Math.cos(b) * q, rows[j][1], Math.sin(b) * q];
    };
    at(x, 0, z, 0, LAND);
    m.foot = 0;
    m.jitter = 0.07;
    for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) m.color(pick(R, j ? top : STONE)).quad(p(i + 1, j), p(i, j), p(i, j + 1), p(i + 1, j + 1));
  };
  LEFT[omen]({ m, R, at, mound });
  return m;
}

// ---- The banner with its word ----
// The island lies beyond its banner, so that both are seen at once as one comes near.
const ASIDE = 13.2, BACK = 13, BIG = 1.32, POLE = 4.6, WIDE = 2.3, CELL = 128, ROWS = 8, STEP = 30;
// The windmills on the island of what goes on: where, how tall and how big.
const PINS = [[-3.6, 2.4, 3.4, 1.5], [-0.6, 3.2, 5, 1.95], [2.6, 2.2, 3.9, 1.6], [4.6, 0.4, 2.6, 1.2], [1.6, -2.2, 6.2, 1.7]] as const;
const FLAG_VERT = /* glsl */ `
uniform float uOff, uFront, uX, uCut; uniform vec3 uCam; uniform vec3 uLong; uniform float uLit; out vec2 vQ; out vec3 vW, vN; out float vS;
// uLong: how high the cloth hangs, how long it is, which side its pole is on.
void main(){ float u=position.x, v=position.y, s=-uOff; float k=clamp((uFront-s)/46.-.55,0.,1.); k=1.-(1.-k)*(1.-k)*(1.-k); k*=smoothstep(uCut,uCut+7.,uCam.z-uOff);
  float z=uOff, m=wayD(z), l=inversesqrt(1.+m*m); vec2 X=vec2(1.,-m)*l, Z=vec2(m,1.)*l;
  float a=u*(.35+.65*v)*.62, w=sin(uT*2.6-u*2.4+v*4.2+uX)*a, d=cos(uT*2.6-u*2.4+v*4.2+uX)*a;
  float y=mix(.6,uLong.x,k)-v*uLong.y*k; vec3 p=vec3(wayX(z),y,z); p.xz+=X*(uX+uLong.z*(u*${WIDE.toFixed(2)}+.12-.1*w))+Z*(w*.9+.05);
  vQ=vec2(uLong.z>0.?u:1.-u,v); vW=p; vN=normalize(vec3(Z.x-X.x*d*.9,.12*w,Z.y-X.y*d*.9)); vS=k; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const FLAG_FRAG = /* glsl */ `
in vec2 vQ; in vec3 vW, vN; in float vS; out vec4 o; uniform sampler2D uWords; uniform vec4 uCell; uniform float uClip, uLit; uniform vec3 uDye;
void main(){ if((uClip>.5&&vW.y<0.)||vS<.02) discard; int i=side(vW); vec3 v=uCam-vW; float dist=length(v); v/=dist; vec3 n=normalize(vN); if(dot(n,v)<0.) n=-n;
  vec4 t=texture(uWords,vec2(uCell.x+vQ.x*uCell.y,uCell.z+vQ.y*uCell.w));
  float nl=dot(n,SUN(i).xyz); vec3 light=mix(AGND(i).rgb,ASKY(i).rgb,n.y*.5+.5)*1.1+KEY(i).rgb*(.5+.5*max(nl,0.)+.55*max(-nl,0.));
  float hem=step(vQ.y,.035)+step(.985,vQ.y); vec3 c=mix(t.rgb*t.rgb,uDye,min(hem,1.)); c*=light*.8+.16+uLit*vec3(.9,.6,.3); c=mix(c,hazeOf(i,-v),airOf(i,vW,dist)*.55); o=vec4(c,1.); }`;

type Isle = { s: number; side: number; all: THREE.Object3D[]; off: { value: number }; lit: { value: number }; geo: THREE.BufferGeometry[]; mats: THREE.Material[]; what: Made; rise: { value: number }; top: number; met: boolean; said: boolean };

export class Isles {
  readonly group = new THREE.Group();
  readonly list: Isle[] = [];
  private cv = document.createElement("canvas");
  private tex: THREE.CanvasTexture;
  private grid = new THREE.PlaneGeometry(1, 1, 5, 14).translate(0.5, 0.5, 0);
  // from: where the first of them stands.
  // From how near on a banner folds away: before the edge of the picture reaches it.
  readonly cut = { value: 17 };
  private mills: Mills | null = null;
  private pin: number[] = [];
  constructor(private e: Engine, made: Made[], from: number, world: (s: number, x: number, y: number) => P3) {
    this.cv.width = this.cv.height = CELL * ROWS;
    const g = this.cv.getContext("2d")!;
    g.fillStyle = "#fbf5e8";
    g.fillRect(0, 0, CELL * ROWS, CELL * ROWS);
    g.textAlign = "center";
    g.textBaseline = "middle";
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.flipY = false;
    this.tex.generateMipmaps = true;
    this.tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.tex.anisotropy = 4;
    made.forEach((w, i) => {
      const cs = [...w.ja], n = cs.length, step = Math.min(CELL * 0.92, (CELL * ROWS - 60) / n), top = 44;
      g.font = `900 ${step * 0.98}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Noto Serif CJK JP",serif`;
      cs.forEach((c, k) => {
        const small = "っゃゅょぁぃぅぇぉ".includes(c);
        g.fillStyle = k < w.head ? "#1c1418" : "#d2321c";
        g.fillText(c, i * CELL + CELL / 2 + (small ? step * 0.1 : 0), top + step * (k + 0.52 - (small ? 0.1 : 0)));
      });
      const px = top + step * n + 14, long = (px / CELL) * WIDE, high = long + 1.6, side = i % 2 ? -1 : 1, off = { value: -(from + i * STEP) }, lit = { value: 0 };
      const m = island(w.omen, side, 900 + i * 31 + n);
      // Its pole stands in the water at that side of the island which is nearer to the way.
      const x = side * POLE;
      // It folds away with the cloth, so that no bare pole stands before the glass.
      const rod = new Mesher(rng(i + 3)), rise = { value: -1e9 };
      rod.obj(x, 0, 2.4).color(rgb(0x6a4a3e)).stick([0, -1.5, 0], [0, high + 0.35, 0], 0.11, 0.07, 6).stick([0, high, 0], [side * (WIDE + 0.25), high, 0], 0.05, 0.04, 4);
      rod.color(GOLD, 0.15).lump(0, high + 0.5, 0, 0.2, 0.2, 0, 1);
      const staff = new THREE.Mesh(toGeo(rod.raw()), e.paper({ uOff: off, uFront: rise }));
      const raw = m.raw(), geo = toGeo(raw), mat = e.paper({ uOff: off }), body = new THREE.Mesh(geo, mat), all: THREE.Object3D[] = [body, staff], mats: THREE.Material[] = [mat, staff.material], geos = [geo, staff.geometry];
      const lamps = raw.lamps.filter((l) => l.s > 0);
      if (lamps.length) {
        const h = e.halos(lamps, off);
        all.push(h);
        mats.push(h.material as THREE.Material);
        geos.push(h.geometry);
      }
      const dye: RGB[] = [[0.62, 0.06, 0.03], [0.04, 0.1, 0.36], [0.03, 0.26, 0.16], [0.42, 0.16, 0.02]];
      const flag = new THREE.Mesh(this.grid, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: COMMON + FLAG_VERT, fragmentShader: COMMON + HAZE + FLAG_FRAG, uniforms: { ...e.u, uOff: { value: 0 }, uX: { value: x }, uCut: this.cut, uLong: { value: new THREE.Vector3(high, long, side) }, uLit: lit, uWords: { value: this.tex }, uCell: { value: new THREE.Vector4(i / ROWS, 1 / ROWS, 0, px / (CELL * ROWS)) }, uDye: { value: new THREE.Vector3(...dye[i % 4]) } } }));
      flag.material.uniforms.uOff = { get value() { return off.value + 2.4; } } as THREE.IUniform;
      all.push(flag);
      mats.push(flag.material);
      all.forEach((q) => ((q.frustumCulled = false), this.group.add(q)));
      if (w.omen === "keep") {
        const s = from + i * STEP + BACK;
        (this.mills ??= new Mills(e, world, () => {})).plant(PINS.map(([x, z, h, r], k) => ({ s: s - z, x: side * ASIDE + x, y: 0.7, h, r, g: (k * 0.37 + 0.12) % 1 })));
        this.pin = [i];
      }
      this.list.push({ s: -off.value, side, all, off, lit, geo: geos, mats, what: w, rise, top: high, met: false, said: false });
    });
    e.scene.add(this.group);
  }
  get first() {
    return this.list[0]?.s ?? 0;
  }
  get last() {
    return Math.max(...this.list.map((i) => i.s));
  }
  // s: where the glass is. round: those that were flown past come again further on.
  step(dt: number, s: number, front: number, round: boolean, up: (i: number) => void) {
    this.list.forEach((l, i) => {
      l.lit.value *= Math.exp(-1.6 * dt);
      if (!l.met && front > l.s + 14) (l.met = true), up(i);
      if (round && l.s < s - 6 - BACK) {
        const was = l.s;
        l.s = Math.max(this.last + STEP, front + 12);
        if (this.pin.includes(i)) this.mills?.move(l.s - was);
        l.off.value = -l.s;
      }
      const u = clamp((l.s - s - this.cut.value) / 7, 0, 1);
      l.rise.value = Math.min(front, l.s - 10 + 90 * u);
      const seen = l.s > s - 14 - BACK && l.s < s + 260;
      l.all.forEach((q) => (q.visible = seen));
    });
    this.mills?.step(dt, s - 4, front);
  }
  // The middle of a banner, s, x and y of it.
  banner(i: number): [number, number, number] {
    const l = this.list[i];
    return [l.s - 2.4, l.side * (POLE + WIDE / 2), l.top * 0.55];
  }
  destroy() {
    this.mills?.dispose();
    this.e.scene.remove(this.group);
    this.list.forEach((l) => (l.geo.forEach((g) => g.dispose()), l.mats.forEach((m) => m.dispose())));
    this.grid.dispose();
    this.tex.dispose();
  }
}
// How many of them there may be, and how far apart.
export const MOST = ROWS;
// Which are kept: every ending once, the last word that was said with it; then, if there is room, other words.
export function kept(made: Made[]): Made[] {
  const seen = new Set<Omen>(), words = new Set<string>(), out: Made[] = [];
  for (const m of [...made].reverse()) if (!seen.has(m.omen) && !words.has(m.ja)) (seen.add(m.omen), words.add(m.ja), out.push(m));
  for (const m of [...made].reverse()) if (out.length < 5 && !words.has(m.ja)) (words.add(m.ja), out.push(m));
  return out.slice(0, 5).sort((a, b) => made.indexOf(a) - made.indexOf(b));
}
