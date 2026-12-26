// 道具. What the paper people handle, folded in the size of their world, where one of them is two high. They stand on the
// origin, or are held there. A little of each may take on a colour of its own: what comes after dye(m).
import { crane } from "./isles";
import { Mesher, mix, rgb, type P3, type RGB } from "./kit";
import type { Shapes } from "./kami";

const WHITE = rgb(0xfffaf0), INK = rgb(0x33262a), RED = rgb(0xd8432c), GOLD = rgb(0xf2b440), WOOD = rgb(0xb8845a), DARK = rgb(0x7a5240), PALE = rgb(0xe8c89a), GREEN = rgb(0x5fa05a), BLUE = rgb(0x4a86d8), STEEL = rgb(0xb8c0cc), CARD = rgb(0xd8a870), SKY = rgb(0xb4dcf4), GREY = rgb(0x8c8494), NIGHT = rgb(0x3c4468);
export const own = (m: Mesher, on: 0 | 1) => {
  m.obj(0, on, 0);
  m.foot = 0;
  m.jitter = 0.03;
  return m;
};
export const dye = (m: Mesher) => own(m, 1).color(WHITE);
export const bare = (m: Mesher) => own(m, 0);

// ---- Cut out of card, with a white edge left round it ----
export type Pt = [number, number];
export const ribbon = (m: Mesher, p: Pt[], w: number, z: number, c: RGB | number, glow = 0, close = false) => {
  m.color(c, glow);
  m.plain = true;
  const q = close ? [...p, p[0]] : p;
  for (let i = 0; i + 1 < q.length; i++) {
    const [a, b] = [q[i], q[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (-(b[1] - a[1]) / d) * w, y = ((b[0] - a[0]) / d) * w;
    m.tri([a[0] - x, a[1] - y, z], [b[0] - x, b[1] - y, z], [b[0] + x, b[1] + y, z]).tri([a[0] - x, a[1] - y, z], [b[0] + x, b[1] + y, z], [a[0] + x, a[1] + y, z]);
  }
  for (const [x, y] of p) for (let k = 0; k < 8; k++) m.tri([x, y, z], [x + Math.cos(k * 0.7854) * w, y + Math.sin(k * 0.7854) * w, z], [x + Math.cos((k + 1) * 0.7854) * w, y + Math.sin((k + 1) * 0.7854) * w, z]);
  m.plain = false;
};
export const fill = (m: Mesher, p: Pt[], z: number, c: RGB | number, glow = 0) => {
  m.color(c, glow);
  m.plain = true;
  const x = p.reduce((s, q) => s + q[0], 0) / p.length, y = p.reduce((s, q) => s + q[1], 0) / p.length;
  p.forEach((q, i) => { const r = p[(i + 1) % p.length]; m.tri([x, y, z], [q[0], q[1], z], [r[0], r[1], z]); });
  m.plain = false;
};
export const round = (r: number, n = 18, ry = r, x = 0, y = 0): Pt[] => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 6.283) * r, y + Math.sin((i / n) * 6.283) * ry]);
// A few points a brush goes through, and what lies between them.
export const drawn = (p: Pt[], n = 5): Pt[] => p.slice(1).flatMap((_, i) => Array.from({ length: n }, (_, k): Pt => {
  const t = (k + (i ? 1 : 0)) / (i ? n : n - 1), at = (j: number) => p[Math.min(p.length - 1, Math.max(0, i + j))], [a, b, c, d] = [at(-1), at(0), at(1), at(2)];
  const q = (e: 0 | 1) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t);
  return [q(0), q(1)];
}));
const by = (x: number, y: number, k: number) => ([a, b]: Pt): Pt => [x + (a - 0.5) * k, y + (b - 0.5) * k];
const NAI: Pt[][] = [
  ...([[[0.1, 0.74], [0.32, 0.76], [0.54, 0.81]], [[0.36, 0.97], [0.3, 0.72], [0.12, 0.42]], [[0.68, 0.82], [0.8, 0.75], [0.9, 0.64]], [[0.63, 0.6], [0.66, 0.38], [0.64, 0.16], [0.5, 0.05], [0.35, 0.1], [0.38, 0.22], [0.6, 0.21], [0.9, 0.05]]] as Pt[][]).map((l) => drawn(l).map(by(-0.44, 0, 0.8))),
  ...([[[0.17, 0.8], [0.14, 0.5], [0.22, 0.22], [0.36, 0.13], [0.45, 0.3]], [[0.72, 0.76], [0.86, 0.56], [0.88, 0.34]]] as Pt[][]).map((l) => drawn(l).map(by(0.42, 0, 0.8))),
];
// あ, to be written stroke by stroke.
export const AH: Pt[][] = ([[[0.16, 0.76], [0.48, 0.76], [0.84, 0.83]], [[0.46, 0.98], [0.43, 0.62], [0.46, 0.3], [0.53, 0.09]], [[0.74, 0.62], [0.64, 0.36], [0.42, 0.12], [0.2, 0.09], [0.13, 0.25], [0.28, 0.45], [0.58, 0.53], [0.82, 0.44], [0.9, 0.26], [0.8, 0.09], [0.6, 0.0]]] as Pt[][]).map((l) => drawn(l));
// The same from both sides, and white behind.
export const mark = (lines: { p: Pt[]; close?: boolean }[], w: number, c: number, glow = 0.35, solid: Pt[] | null = null) => (m: Mesher) => {
  for (const l of lines) ribbon(m, l.p, w + 0.055, 0, WHITE, 0.3, l.close);
  if (solid) fill(m, solid, 0.002, WHITE, 0.3);
  for (const z of [0.03, -0.03]) {
    for (const l of lines) ribbon(m, l.p, w, z, c, glow, l.close);
    if (solid) fill(m, solid, z, c, glow);
  }
};
const shape = (p: Pt[], c: number, glow = 0.35, rim = 0.055) => (m: Mesher) => {
  ribbon(m, p, rim, 0, WHITE, 0.3, true);
  fill(m, p, 0.001, WHITE, 0.3);
  for (const z of [0.03, -0.03]) fill(m, p, z, c, glow);
};
const starry = (n: number, R: number, r: number): Pt[] => Array.from({ length: n * 2 }, (_, i) => { const a = 1.5708 + (i * Math.PI) / n, k = i % 2 ? r : R; return [Math.cos(a) * k, Math.sin(a) * k]; });
const HEART: Pt[] = Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * 6.283; return [(16 * Math.sin(a) ** 3) / 46, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 46]; });
const sheetOf = (m: Mesher, w: number, h: number, c: RGB, x = 0, y = 0, z = 0) => m.color(c, 0.12).box(w, h, 0.03, x, y, z);

const wheel = (m: Mesher, x: number, y: number, z: number, r: number, c = INK, d = 0.14) => {
  m.color(c);
  for (let i = 0; i < 10; i++) {
    const a = i * 0.6283, b = a + 0.6283;
    m.tri([x, y, z], [x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z]);
    m.quad([x + Math.cos(a) * r, y + Math.sin(a) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z], [x + Math.cos(b) * r, y + Math.sin(b) * r, z - d], [x + Math.cos(a) * r, y + Math.sin(a) * r, z - d]);
  }
  m.color(STEEL).lump(x, y, z + 0.07 * d, r * 0.36, r * 0.36, 0, 1);
};
const wagon = (long: number, door: number | null) => (m: Mesher) => {
  const h = 1.5, d = 0.9, y = 0.24;
  dye(m).box(long, 0.62, d, 0, y, -d / 2 + 0.02, door === null ? {} : { no: "f" });
  if (door !== null) for (const [a, b] of [[-long / 2, door - 0.42], [door + 0.42, long / 2]]) m.quad([a, y, 0.02], [b, y, 0.02], [b, y + 0.62, 0.02], [a, y + 0.62, 0.02]);
  bare(m).color(WHITE).box(long, 0.16, d, 0, y + h - 0.16, -d / 2 + 0.02);
  m.color(rgb(0xf6e6cc)).box(long * 0.96, 0.05, d * 0.9, 0, y + h, -d / 2);
  // Windows, with the light on inside.
  const n = Math.round(long / 0.62);
  for (let i = 0; i < n; i++) {
    const x = -long / 2 + ((i + 0.5) * long) / n, w = long / n / 2 - 0.05;
    m.color(WHITE).box(0.08, h - 0.78, 0.05, x - long / n / 2 + 0.02, y + 0.62, 0);
    if (door !== null && Math.abs(x - door) < 0.5) continue;
    m.color(rgb(0xffe2a0), 0.42).quad([x - w, y + 0.64, -0.03], [x + w, y + 0.64, -0.03], [x + w, y + h - 0.16, -0.03], [x - w, y + h - 0.16, -0.03]);
  }
  m.color(WHITE).box(0.08, h - 0.78, 0.05, long / 2 - 0.02, y + 0.62, 0);
  m.color(rgb(0xd8c4a8)).quad([-long / 2, y + 0.62, -d + 0.04], [long / 2, y + 0.62, -d + 0.04], [long / 2, y + h - 0.1, -d + 0.04], [-long / 2, y + h - 0.1, -d + 0.04]);
  m.color(WHITE).box(long + 0.01, 0.07, d + 0.02, 0, y + 0.42, -d / 2 + 0.02);
  if (door !== null) {
    m.color(rgb(0x6a4c48)).quad([door - 0.42, y, -0.3], [door + 0.42, y, -0.3], [door + 0.42, y + h - 0.16, -0.3], [door - 0.42, y + h - 0.16, -0.3]);
    m.color(STEEL).box(0.84, 0.1, 0.3, door, y - 0.12, 0.12);
  }
  for (const x of [-long * 0.32, long * 0.32]) wheel(m, x, 0.2, 0.05, 0.2);
};

export const DOGU: Shapes = {
  // ---- marks ----
  cross: mark([{ p: [[-0.3, -0.3], [0.3, 0.3]] }, { p: [[-0.3, 0.3], [0.3, -0.3]] }], 0.085, 0xe0402c),
  // Somebody shouts, from outside the picture.
  shout: (m) => {
    const n = 13, p = (k: number, w: number): Pt[] => Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * 6.283 + 0.12, r = (i % 2 ? 0.6 : 0.9 + 0.13 * Math.sin(i * 2.7)) * k + w; return [Math.cos(a) * r * 1.12, Math.sin(a) * r * 0.86]; });
    const tail = (w: number): Pt[] => [[-0.52 - w * 0.4, 0.2 + w * 1.6], [-1.75 - w * 2.4, -0.34 - w * 0.4], [-0.62 - w * 0.4, -0.26 - w * 1.4]];
    fill(m, p(1, 0.06), -0.03, INK); fill(m, tail(0.06), -0.031, INK); fill(m, p(1, 0), 0, WHITE, 0.35); fill(m, tail(0), 0.001, WHITE, 0.35);
    ribbon(m, [[0, 0.44], [0, -0.1]], 0.12, 0.03, 0xe0402c, 0.35); ribbon(m, [[0, -0.42], [0, -0.421]], 0.125, 0.03, 0xe0402c, 0.35);
  },
  // Not so, but thought of.
  dotted: (m) => { m.plain = true; m.color(rgb(0xdfe8ff), 0.5); const W = 1.78, H = 2.75; for (let i = 0; i < 11; i++) for (const y of [0.05, H]) m.box(0.2, 0.06, 0.03, -W + 0.16 + i * 0.324, y - 0.03, 0); for (let i = 0; i < 8; i++) for (const x of [-W, W]) m.box(0.06, 0.2, 0.03, x, 0.14 + i * 0.332, 0); },
  // The way in, with the light on, and its door that slides.
  genkan: (m) => {
    m.color(rgb(0xffdc90), 0.8).quad([-0.6, 0.06, -0.62], [0.6, 0.06, -0.62], [0.6, 2.2, -0.62], [-0.6, 2.2, -0.62]);
    m.color(rgb(0xb8a894)).box(1.5, 0.08, 1.0, 0, 0, 0.1);
    m.color(rgb(0xf8ead0)).box(0.36, 2.24, 0.12, -0.84, 0, -0.05).box(1.06, 2.24, 0.12, 1.19, 0, -0.05);
    m.color(DARK).box(0.11, 2.3, 0.18, -0.62, 0, -0.03).box(0.11, 2.3, 0.18, 0.62, 0, -0.03).box(1.4, 0.13, 0.18, 0, 2.18, -0.03).box(0.1, 2.24, 0.16, -1.04, 0, -0.04).box(0.1, 2.24, 0.16, 1.72, 0, -0.04).box(1.06, 0.1, 0.14, 1.19, 0.5, -0.02);
    m.color(rgb(0xffd880), 0.75).quad([0.86, 0.95, 0.02], [1.52, 0.95, 0.02], [1.52, 1.65, 0.02], [0.86, 1.65, 0.02]); m.color(DARK).box(0.74, 0.05, 0.05, 1.19, 0.9, 0.03).box(0.74, 0.05, 0.05, 1.19, 1.65, 0.03).box(0.04, 0.72, 0.04, 1.19, 0.93, 0.03).box(0.7, 0.04, 0.04, 1.19, 1.28, 0.03);
    for (const x of [0.84, 1.54]) m.box(0.05, 0.76, 0.05, x, 0.92, 0.03);
    // Tiles, row over row.
    for (let i = 0; i < 4; i++) { const y = 2.28 + i * 0.17, z = 0.5 - i * 0.24; m.color(i % 2 ? rgb(0x5c6c94) : rgb(0x50608a)).quad([-1.32, y, z], [2.0, y, z], [2.0, y + 0.2, z - 0.27], [-1.32, y + 0.2, z - 0.27]).quad([-1.32, y - 0.05, z], [2.0, y - 0.05, z], [2.0, y, z], [-1.32, y, z]); }
    m.color(rgb(0x44527a)).box(3.36, 0.12, 0.16, 0.34, 2.95, -0.5); m.color(rgb(0x3c4a70)).quad([-1.32, 2.22, 0.5], [2.0, 2.22, 0.5], [2.0, 2.3, -0.5], [-1.32, 2.3, -0.5]);
    m.color(rgb(0xffb060), 0.75).lathe([[0.08, 1.52], [0.15, 1.62], [0.15, 1.8], [0.08, 1.9]], 10, { x: -0.86, z: 0.2 }); m.color(DARK).stick([-0.86, 1.9, 0.2], [-0.86, 2.26, 0.2], 0.012, 0.012, 4);
  },
  tobira: (m) => { m.color(rgb(0xfff3d6), 0.3).box(1.1, 2.08, 0.03, 0, 0, 0); m.color(DARK); for (const x of [-0.52, 0.52]) m.box(0.07, 2.08, 0.05, x, 0, 0); for (const y of [0, 2.02]) m.box(1.1, 0.07, 0.05, 0, y, 0); m.box(1.04, 0.5, 0.045, 0, 0, 0); for (let i = 1; i < 5; i++) m.box(0.025, 1.6, 0.045, -0.52 + i * 0.208, 0.46, 0); },
  // Out, into the day.
  exit: (m) => {
    m.plain = true;
    m.color(rgb(0xa6dcff), 0.75).quad([-0.56, 0.02, -0.12], [0.56, 0.02, -0.12], [0.56, 2.24, -0.12], [-0.56, 2.24, -0.12]);
    fill(m, [[-0.56, 0.02], [0.56, 0.02], [0.56, 0.72], [0.2, 0.86], [-0.2, 0.7], [-0.56, 0.56]], -0.1, rgb(0x86c870), 0.4);
    fill(m, [[-0.2, 0.02], [0.24, 0.02], [0.1, 0.4], [0.16, 0.72], [0.08, 0.72], [-0.02, 0.4]], -0.08, rgb(0xf4e2b0), 0.4);
    for (const [x, y, r] of [[-0.24, 1.72, 0.13], [-0.08, 1.78, 0.17], [0.1, 1.72, 0.12]]) fill(m, round(r, 12, r * 0.8, x, y), -0.09, WHITE, 0.6);
    m.plain = false;
    m.color(rgb(0x9a5a3c)).box(0.14, 2.36, 0.24, -0.63, 0, 0).box(0.14, 2.36, 0.24, 0.63, 0, 0).box(1.62, 0.16, 0.28, 0, 2.3, 0).box(1.4, 0.06, 0.4, 0, 0, 0.02);
  },
  leaf2: (m) => { m.color(rgb(0xd2643c)).box(1.12, 2.22, 0.06, 0.56, 0.05, 0); m.color(rgb(0xe88a5c)).box(0.8, 0.8, 0.075, 0.56, 1.24, 0).box(0.8, 0.84, 0.075, 0.56, 0.22, 0); m.color(GOLD, 0.2).lump(0.98, 1.1, 0.07, 0.06, 0.06, 0, 1).lump(0.98, 1.1, -0.07, 0.06, 0.06, 0, 1); },
  // Red, as they are there.
  postbox: (m) => { const c = rgb(0xdc3c2c); m.color(rgb(0x50424a)).lathe([[0.38, 0], [0.38, 0.12], [0.3, 0.16]], 14, {}); m.color(c, 0.04).lathe([[0.31, 0.14], [0.31, 1.14], [0.38, 1.16], [0.4, 1.24], [0.3, 1.38], [0.12, 1.46], [0, 1.48]], 14, {}); m.color(rgb(0xb42c22)).lathe([[0.325, 0.86], [0.325, 0.92]], 14, {}); m.color(rgb(0x401c1c)).box(0.32, 0.075, 0.05, 0, 1.0, 0.3); m.color(c).box(0.38, 0.04, 0.1, 0, 1.08, 0.31); m.color(WHITE, 0.1).box(0.24, 0.26, 0.03, 0, 0.5, 0.305); ribbon(m, [[-0.07, 0.7], [0.07, 0.7]], 0.014, 0.33, 0xdc3c2c); ribbon(m, [[-0.08, 0.64], [0.08, 0.64]], 0.014, 0.33, 0xdc3c2c); ribbon(m, [[0, 0.64], [0, 0.54]], 0.014, 0.33, 0xdc3c2c); },
  bill: (m) => { for (const z of [0.012, -0.012]) { fill(m, [[-0.36, -0.18], [0.36, -0.18], [0.36, 0.18], [-0.36, 0.18]], z, rgb(0xd6ecc0), 0.25); ribbon(m, [[-0.31, -0.13], [0.31, -0.13], [0.31, 0.13], [-0.31, 0.13]], 0.012, z * 1.5, rgb(0x5a9a68), 0, true); const k = z > 0 ? 1 : -1; ribbon(m, [[-0.09 * k, 0.12], [0, 0.01], [0.09 * k, 0.12]], 0.02, z * 1.6, rgb(0x2f6a48)); ribbon(m, [[0, 0.01], [0, -0.12]], 0.02, z * 1.6, rgb(0x2f6a48)); for (const y of [0, -0.055]) ribbon(m, [[-0.07, y], [0.07, y]], 0.014, z * 1.6, rgb(0x2f6a48)); } },
  // Let in by it, two of them.
  tix: (m) => { const w = 0.42, h = 0.23, bite = (x: number, d: number): Pt[] => Array.from({ length: 5 }, (_, i) => { const a = -1.5708 + (i / 4) * 3.1416; return [x - d * Math.cos(a) * 0.08, d * Math.sin(a) * 0.08] as Pt; }); const p: Pt[] = [[-w, -h], [w, -h], ...bite(w, 1), [w, h], [-w, h], ...bite(-w, -1)]; dye(m); for (const z of [0.012, -0.012]) { m.color(WHITE, 0.2); m.plain = true; const o = p.map((q) => [q[0], q[1], z] as P3); o.forEach((q, i) => m.tri([0, 0, z], q, o[(i + 1) % o.length])); m.plain = false; } bare(m); for (const z of [0.02, -0.02]) { fill(m, starry(5, 0.15, 0.066).map(([x, y]) => [x - 0.08, y]), z, WHITE, 0.45); for (let i = 0; i < 4; i++) ribbon(m, [[0.22, -0.15 + i * 0.1], [0.22, -0.12 + i * 0.1]], 0.012, z, WHITE, 0.4); } },
  // Whose doing it is, when there are two.
  you: (m) => { m.plain = true; for (let i = 0; i < 30; i++) { const a = (i / 30) * 6.283, b = ((i + 1) / 30) * 6.283, p = (x: number, r: number, y: number): P3 => [Math.cos(x) * r, y, Math.sin(x) * r]; m.color(GOLD, 0.55).quad(p(a, 0.62, 0.012), p(a, 0.72, 0.012), p(b, 0.72, 0.012), p(b, 0.62, 0.012)); if (i % 2) m.color(rgb(0xffe6a0), 0.3).quad(p(a, 0.76, 0.01), p(a, 0.8, 0.01), p(b, 0.8, 0.01), p(b, 0.76, 0.01)); } },
  // Not done. It is no red one: that is kept for what was said wrong.
  // ない, as it is written.
  not: mark(NAI.map((p) => ({ p })), 0.055, 0x3f56b0),
  ring: mark([{ p: round(0.33, 22), close: true }], 0.08, 0x3aa85a),
  tick: mark([{ p: [[-0.28, 0], [-0.08, -0.22], [0.32, 0.28]] }], 0.085, 0x3aa85a),
  bang: mark([{ p: [[0, 0.42], [0, 0.02]] }, { p: [[0, -0.22], [0, -0.23]] }], 0.1, 0xe0402c),
  quest: mark([{ p: [[-0.2, 0.24], [-0.14, 0.4], [0.02, 0.46], [0.19, 0.38], [0.2, 0.22], [0.06, 0.1], [0, 0]] }, { p: [[0, -0.21], [0, -0.22]] }], 0.082, 0x3a78c8),
  note: mark([{ p: [[0.12, -0.2], [0.12, 0.34], [0.32, 0.2]] }], 0.045, 0x3a4aa0, 0.35, round(0.13, 12, 0.1, 0.02, -0.22)),
  zed: mark([{ p: [[-0.2, 0.2], [0.2, 0.2], [-0.2, -0.2], [0.2, -0.2]] }], 0.06, 0x5a6ab8),
  arrow: mark([{ p: [[-0.6, 0], [0.5, 0]] }, { p: [[0.16, 0.34], [0.55, 0], [0.16, -0.34]] }], 0.11, 0xf0902c),
  vein: mark([{ p: [[-0.26, 0.08], [-0.08, 0.08], [-0.08, 0.26]] }, { p: [[0.26, 0.08], [0.08, 0.08], [0.08, 0.26]] }, { p: [[-0.26, -0.08], [-0.08, -0.08], [-0.08, -0.26]] }, { p: [[0.26, -0.08], [0.08, -0.08], [0.08, -0.26]] }], 0.045, 0xe0301c),
  star: shape(starry(5, 0.36, 0.16), 0xffbe34, 0.6),
  spark: shape(starry(4, 0.3, 0.07), 0xffd860, 0.8, 0.02),
  heart: shape(HEART, 0xf0506a, 0.4),
  sun: (m) => (shape(round(0.4, 20), 0xffa83c, 0.8)(m), Array.from({ length: 10 }, (_, i) => { const a = i * 0.6283; ribbon(m, [[Math.cos(a) * 0.52, Math.sin(a) * 0.52], [Math.cos(a) * 0.66, Math.sin(a) * 0.66]], 0.045, 0, rgb(0xffb84a), 0.7); })),
  moon: shape([...Array.from({ length: 13 }, (_, i): Pt => { const a = -1.9 + (3.8 * i) / 12; return [Math.cos(a) * 0.4, Math.sin(a) * 0.4]; }), ...Array.from({ length: 11 }, (_, i): Pt => { const a = 1.75 - (3.5 * i) / 10; return [0.14 + Math.cos(a) * 0.3 - 0.16, Math.sin(a) * 0.36]; })], 0xffe9a4, 0.7, 0.04),
  arcs: (m) => { for (let k = 0; k < 3; k++) ribbon(m, Array.from({ length: 9 }, (_, i): Pt => { const a = -0.62 + (1.24 * i) / 8, r = 0.26 + k * 0.24; return [Math.cos(a) * r, Math.sin(a) * r]; }), 0.04, 0, rgb(0xff9a3c), 0.5); },
  // Water that somebody has in the eyes, or on the brow.
  drop: (m) => { m.color(rgb(0x8ecbff), 0.3).lathe([[0, -0.1], [0.06, -0.06], [0.075, 0], [0.045, 0.07], [0, 0.17]], 7, {}); },
  // What one says, and what one thinks.
  bubble: (m) => {
    const p = round(0.92, 26, 0.56, 0, 0.72), t: Pt[] = [[-0.5, 0.36], [-0.72, 0], [-0.24, 0.24]];
    for (const [z, c, k] of [[-0.03, INK, 1.04], [0, WHITE, 1], [-0.06, WHITE, 1]] as const) (fill(m, p.map(([x, y]) => [x * k, 0.72 + (y - 0.72) * k * (k > 1 ? 1.02 : 1)]), z, c, k > 1 ? 0 : 0.34), fill(m, k > 1 ? [[-0.56, 0.36], [-0.77, -0.06], [-0.18, 0.22]] : t, z, c, k > 1 ? 0 : 0.34));
  },
  cloud: (m) => {
    m.plain = true;
    for (const [x, y, r] of [[-0.95, 0.05, 0.55], [-0.5, 0.42, 0.62], [0.1, 0.55, 0.68], [0.66, 0.4, 0.6], [1.02, 0.02, 0.52], [0.6, -0.36, 0.56], [0, -0.44, 0.62], [-0.58, -0.34, 0.56], [0, 0, 0.8]]) (fill(m, round(r + 0.045, 18, r + 0.045, x, y), -0.05, rgb(0x9aa8d0), 0.15), fill(m, round(r, 18, r, x, y), 0, WHITE, 0.4));
  },
  puff: (m) => { m.plain = true; for (const [x, y, z, r] of [[0, 0, 0, 0.2], [0.17, 0.05, 0.03, 0.14], [-0.17, 0.03, -0.02, 0.15], [0.03, 0.15, 0, 0.14]]) m.color(WHITE, 0.3).lump(x, y, z, r, r * 0.9, 0.04, 1); },
  dash: (m) => { m.color(WHITE, 0.4).box(1, 0.035, 0.01, 0.5, 0, 0); },
  // ---- general ----
  rod: (m) => { dye(m).lathe([[1, 0], [1, 1]], 6, {}); },
  ball: (m) => {
    m.plain = true;
    dye(m).lump(0, 0, 0, 0.3, 0.3, 0, 2);
    bare(m).color(WHITE, 0.1);
    for (let k = 0; k < 3; k++) for (let i = 0; i < 16; i++) {
      const p = (a: number, w: number): P3 => { const c = Math.cos(a) * 0.306, s = Math.sin(a) * 0.306, t = (k * Math.PI) / 3; return [Math.cos(t) * c + Math.sin(t) * w, s, -Math.sin(t) * c + Math.cos(t) * w]; }, a = i * 0.3927, b = a + 0.3927;
      m.quad(p(a, -0.022), p(b, -0.022), p(b, 0.022), p(a, 0.022));
    }
  },
  gift: (m) => { dye(m).box(0.5, 0.42, 0.5, 0, 0, 0).box(0.54, 0.1, 0.54, 0, 0.4, 0); bare(m).color(WHITE, 0.1).box(0.09, 0.515, 0.555, 0, 0, 0).box(0.555, 0.515, 0.09, 0, 0, 0); for (const s of [1, -1]) m.quad([0, 0.51, 0], [s * 0.2, 0.68, 0.08], [s * 0.24, 0.56, 0.02], [s * 0.1, 0.5, -0.04]); },
  crate: (m) => { m.color(CARD).box(0.9, 0.62, 0.72, 0, 0, 0); m.color(PALE).box(0.13, 0.63, 0.73, 0, 0, 0).box(0.2, 0.06, 0.02, -0.27, 0.42, 0.37); },
  open: (m) => { m.color(CARD).box(1, 0.5, 0.74, 0, 0, 0, { no: "t" }); m.color(DARK).quad([-0.48, 0.44, 0.35], [0.48, 0.44, 0.35], [0.48, 0.44, -0.35], [-0.48, 0.44, -0.35]); m.color(PALE).quad([-0.5, 0.5, 0.37], [0.5, 0.5, 0.37], [0.56, 0.4, 0.6], [-0.56, 0.4, 0.6]).quad([-0.5, 0.5, -0.37], [-0.5, 0.5, 0.37], [-0.76, 0.42, 0.4], [-0.76, 0.42, -0.4]).quad([0.5, 0.5, 0.37], [0.5, 0.5, -0.37], [0.76, 0.42, -0.4], [0.76, 0.42, 0.4]); },
  desk: (m) => { m.color(WOOD).box(1.5, 0.07, 0.72, 0, 0.62, 0); m.color(DARK); for (const x of [-0.66, 0.66]) for (const z of [-0.28, 0.28]) m.box(0.08, 0.62, 0.08, x, 0, z); m.color(mix(WOOD, DARK, 0.3)).box(1.36, 0.14, 0.02, 0, 0.48, 0.28); },
  chair: (m) => { m.color(RED).box(0.58, 0.08, 0.56, 0, 0.38, 0); m.color(DARK); for (const x of [-0.24, 0.24]) for (const z of [-0.23, 0.23]) m.box(0.06, 0.38, 0.06, x, 0, z); for (const x of [-0.24, 0.24]) m.box(0.06, 0.66, 0.06, x, 0.44, -0.25); m.color(RED).box(0.52, 0.26, 0.05, 0, 0.8, -0.25); },
  stand: (m) => { m.color(WHITE, 0.05).lathe([[0.34, 0], [0.34, 0.07], [0.12, 0.12], [0.1, 0.5], [0.32, 0.56], [0.32, 0.62]], 10, { cap: true }); },
  cushion: (m) => { dye(m).lathe([[0.4, 0], [0.52, 0.06], [0.5, 0.12], [0.3, 0.17], [0, 0.16]], 4, { twist: 0, x: 0 }); },
  sheet: (m) => { sheetOf(m, 0.5, 0.66, WHITE, 0, -0.33, 0); },
  // ---- to eat, to drink ----
  cup: (m) => { dye(m).lathe([[0.11, 0], [0.14, 0.05], [0.16, 0.3]], 9, {}); bare(m).color(WHITE, 0.05).lathe([[0.162, 0.2], [0.165, 0.3], [0.14, 0.3], [0.13, 0.22]], 9, {}); m.color(rgb(0x9ab84a), 0.1).lathe([[0.137, 0.24], [0, 0.24]], 9, {}); m.color(DARK).lathe([[0, 0], [0.11, 0]], 9, {}); },
  steam: (m) => { for (const [x, d] of [[-0.07, 0], [0.05, 1.5], [0.0, 3]]) ribbon(m, Array.from({ length: 6 }, (_, i): Pt => [x + Math.sin(i * 1.3 + d) * 0.035, i * 0.075 + (d ? 0.06 : 0)]), 0.017, d * 0.02 - 0.03, WHITE, 0.55); },
  bowl: (m) => { m.color(RED).lathe([[0.1, 0], [0.1, 0.04], [0.16, 0.07], [0.27, 0.23]], 11, {}); m.color(rgb(0x5a2420)).lathe([[0.27, 0.23], [0.2, 0.15], [0, 0.14]], 11, {}); },
  rice: (m) => { m.plain = true; m.color(WHITE, 0.16).lump(0, 0, 0, 0.225, 0.15, 0.05, 1); },
  chop: (m) => { m.color(rgb(0xa03828)).stick([0, 0, 0], [0.02, -0.06, 0.5], 0.016, 0.009, 4).stick([0.05, 0, 0], [0.03, -0.06, 0.5], 0.016, 0.009, 4); },
  milk: (m) => { m.color(WHITE, 0.08).box(0.26, 0.36, 0.26); m.color(BLUE).box(0.265, 0.13, 0.265, 0, 0.12); m.color(WHITE, 0.08).quad([-0.13, 0.36, 0.13], [0.13, 0.36, 0.13], [0.13, 0.52, 0], [-0.13, 0.52, 0]).quad([-0.13, 0.36, -0.13], [0.13, 0.36, -0.13], [0.13, 0.52, 0], [-0.13, 0.52, 0]); m.color(BLUE).box(0.27, 0.07, 0.03, 0, 0.5); },
  fruit: (m) => { dye(m); m.plain = true; m.lump(0, 0.2, 0, 0.22, 0.2, 0.02, 1); bare(m).color(DARK).stick([0, 0.38, 0], [0.03, 0.5, 0], 0.018, 0.014, 4); m.color(GREEN).tri([0.02, 0.44, 0], [0.18, 0.54, 0.04], [0.14, 0.42, -0.04]); },
  carrot: (m) => { m.color(rgb(0xf08a30), 0.08).stick([0, 0, 0], [1, 0, 0], 0.125, 0.145, 9).stick([1, 0, 0], [1.05, 0, 0], 0.145, 0.06, 9); m.color(rgb(0xffc070), 0.06); for (let i = 0; i < 9; i++) { const u = i * 0.698, v = u + 0.698; m.tri([-0.002, 0, 0], [-0.002, Math.cos(u) * 0.125, Math.sin(u) * 0.125], [-0.002, Math.cos(v) * 0.125, Math.sin(v) * 0.125]); } },
  leafy: (m) => { for (let i = 0; i < 5; i++) { const a = -0.8 + i * 0.4; m.color(i % 2 ? GREEN : rgb(0x7cba62)).tri([0, 0, 0], [0.4, 0.12 + a * 0.3, a * 0.3 - 0.05], [0.4, a * 0.3 - 0.02, a * 0.3 + 0.08]); } },
  slice: (m) => { m.color(rgb(0xf08a30), 0.08).stick([-0.028, 0, 0], [0.028, 0, 0], 0.135, 0.135, 9); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const u = i * 0.698, v = u + 0.698, at = (r: number, w: number, d = 0): P3 => [s * (0.029 + d), Math.cos(w) * r, Math.sin(w) * r]; m.color(rgb(0xffa850), 0.08).tri(at(0, 0), at(0.135, u), at(0.135, v)); m.color(rgb(0xffd890), 0.08).tri(at(0, 0, 0.002), at(0.055, u, 0.002), at(0.055, v, 0.002)); } },
  knife: (m) => { m.color(rgb(0xb8c8dc), 0.06).box(0.02, 0.28, 0.56, 0, -0.3, 0.36); m.color(rgb(0xf4f8fc), 0.12).box(0.022, 0.05, 0.56, 0, -0.3, 0.36); m.color(rgb(0x4a3038)).box(0.07, 0.1, 0.32, 0, -0.1, -0.08); },
  plank: (m) => { m.color(PALE).box(1.4, 0.08, 0.6); },
  pudding: (m) => { m.plain = true; m.color(rgb(0xffd870), 0.06).lathe([[0.62, 0], [0.6, 0.1], [0.46, 0.68]], 16, {}); m.color(rgb(0x9a4a1c)).lathe([[0.475, 0.6], [0.47, 0.7], [0.4, 0.76], [0, 0.78]], 16, {}); m.color(rgb(0xe03a34), 0.1).lump(0, 0.88, 0, 0.12, 0.12, 0, 1); m.color(WHITE).lathe([[0.86, 0.02], [0.8, -0.04], [0, -0.04]], 16, {}).lathe([[0.86, 0.02], [0.6, 0], [0, 0]], 16, {}); },
  // ---- on the way ----
  bag: (m) => { dye(m).lump(0, 0.2, 0, 0.24, 0.21, 0.06, 1); m.tri([-0.04, 0.34, 0], [0.04, 0.34, 0], [-0.17, 0.52, 0.02]).tri([-0.04, 0.34, 0], [0.04, 0.34, 0], [0.17, 0.52, -0.02]); m.lump(0, 0.37, 0, 0.06, 0.05, 0, 1); },
  suitcase: (m) => { dye(m).box(0.5, 0.36, 0.17, 0, -0.42); bare(m).color(DARK).stick([-0.1, -0.06, 0], [-0.1, 0.01, 0], 0.02, 0.02, 4).stick([0.1, -0.06, 0], [0.1, 0.01, 0], 0.02, 0.02, 4).stick([-0.11, 0.01, 0], [0.11, 0.01, 0], 0.022, 0.022, 4); m.color(GOLD, 0.1).box(0.07, 0.06, 0.02, -0.13, -0.17, 0.09).box(0.07, 0.06, 0.02, 0.13, -0.17, 0.09); },
  post: (m) => { m.color(DARK).stick([0, 0, 0], [0, 1.75, 0], 0.055, 0.045, 6); m.color(WHITE, 0.1).box(0.86, 0.34, 0.07, 0.08, 1.28, 0.04); m.color(WHITE, 0.1).quad([0.51, 1.18, 0.075], [0.84, 1.45, 0.075], [0.84, 1.45, 0.075], [0.51, 1.72, 0.075]).quad([0.51, 1.18, 0.005], [0.84, 1.45, 0.005], [0.84, 1.45, 0.005], [0.51, 1.72, 0.005]); ribbon(m, [[-0.25, 1.45], [0.5, 1.45]], 0.05, 0.085, RED); ribbon(m, [[0.3, 1.58], [0.52, 1.45], [0.3, 1.32]], 0.05, 0.085, RED); },
  fork: (m) => { m.color(DARK).stick([0, 0, 0], [0, 2, 0], 0.06, 0.05, 6); for (const [s, y, c] of [[1, 1.62, RED], [-1, 1.2, BLUE]] as const) { m.color(WHITE, 0.1).box(0.8, 0.3, 0.06, s * 0.36, y - 0.15, 0.04); for (const z of [0.07, 0.01]) m.tri([s * 0.76, y - 0.25, z], [s * 1.06, y, z], [s * 0.76, y + 0.25, z]); ribbon(m, [[s * 0.06, y], [s * 0.8, y]], 0.045, 0.08, c); ribbon(m, [[s * 0.62, y + 0.12], [s * 0.82, y], [s * 0.62, y - 0.12]], 0.045, 0.08, c); } },
  chart: (m) => { for (const s of [-1, 1]) { m.color(rgb(0xf6ecc8), 0.1).quad([0, 0, 0], [s * 0.46, -0.02, 0.12], [s * 0.46, 0.56, 0.12], [0, 0.58, 0]); } ribbon(m, [[-0.36, 0.1], [-0.2, 0.26], [-0.06, 0.2]], 0.02, 0.13, BLUE); ribbon(m, [[0.08, 0.36], [0.24, 0.2], [0.36, 0.42]], 0.02, 0.13, RED); },
  house: (m) => {
    m.color(rgb(0xf8ead0)).box(1.3, 0.9, 1, 0, 0, 0); m.color(DARK);
    for (const x of [-0.65, 0.65]) m.box(0.07, 0.92, 0.07, x, 0, 0.5);
    m.color(rgb(0xb0543c)); for (const s of [1, -1]) m.quad([-0.86, 0.8, s * 0.74], [0.86, 0.8, s * 0.74], [0.8, 1.5, 0], [-0.8, 1.5, 0]);
    m.color(rgb(0xf8ead0)).tri([-0.65, 0.88, 0.5], [-0.65, 0.88, -0.5], [-0.65, 1.42, 0]).tri([0.65, 0.88, 0.5], [0.65, 0.88, -0.5], [0.65, 1.42, 0]);
    m.color(rgb(0x7a3a2c)).box(1.66, 0.08, 0.1, 0, 1.47, 0);
    m.color(rgb(0x8a5a40)).box(0.42, 0.74, 0.04, -0.28, 0, 0.5); m.color(GOLD, 0.1).lump(-0.14, 0.36, 0.55, 0.03, 0.03, 0, 1);
  },
  pane: (m) => { m.color(rgb(0xffd880), 0.8).quad([0.1, 0.34, 0.51], [0.52, 0.34, 0.51], [0.52, 0.7, 0.51], [0.1, 0.7, 0.51]); m.color(DARK).box(0.03, 0.38, 0.03, 0.31, 0.33, 0.515).box(0.44, 0.03, 0.03, 0.31, 0.5, 0.515); },
  train: wagon(3, 0.2),
  bus: wagon(2.4, 0.55),
  car: (m) => { dye(m).box(1.7, 0.42, 0.8, 0, 0.2, 0).box(0.34, 0.12, 0.2, -0.05, 1.06, 0); bare(m).color(rgb(0xd4ecfa), 0.2).box(0.94, 0.38, 0.7, -0.05, 0.6, 0); dye(m).box(0.98, 0.06, 0.74, -0.05, 0.98, 0); bare(m).color(WHITE, 0.7).box(0.05, 0.14, 0.18, 0.86, 0.36, 0.24).box(0.05, 0.14, 0.18, 0.86, 0.36, -0.24); for (const x of [-0.5, 0.52]) (wheel(m, x, 0.2, 0.43, 0.2), wheel(m, x, 0.2, -0.43, 0.2, INK, -0.14)); },
  stop: (m) => { m.color(STEEL).stick([0, 0, 0], [0, 1.9, 0], 0.045, 0.04, 6); m.color(GREY).lathe([[0.24, 0], [0.2, 0.08], [0, 0.1]], 9, {}); fill(m, round(0.32, 18, 0.32, 0, 1.75), 0.05, RED); fill(m, round(0.25, 18, 0.25, 0, 1.75), 0.06, WHITE, 0.15); m.color(BLUE).box(0.32, 0.17, 0.02, 0, 1.67, 0.06); m.color(WHITE).box(0.42, 0.5, 0.04, 0, 0.86, 0.04); },
  // ---- time ----
  clock: (m) => { m.color(DARK).stick([0, 0, -0.05], [0, 1.3, -0.05], 0.05, 0.05, 6).lathe([[0.26, 0], [0.2, 0.07], [0, 0.09]], 9, {}); fill(m, round(0.46, 22, 0.46, 0, 1.55), -0.03, DARK); fill(m, round(0.46, 22, 0.46, 0, 1.55), 0.02, DARK); fill(m, round(0.4, 22, 0.4, 0, 1.55), 0.03, WHITE, 0.2); for (let i = 0; i < 12; i++) { const a = i * 0.5236, k = i % 3 ? 0.34 : 0.31; ribbon(m, [[Math.sin(a) * k, 1.55 + Math.cos(a) * k], [Math.sin(a) * 0.36, 1.55 + Math.cos(a) * 0.36]], i % 3 ? 0.01 : 0.02, 0.035, INK); } },
  hand: (m) => { ribbon(m, [[0, -0.05], [0, 1]], 0.05, 0, INK); },
  alarm: (m) => { dye(m).stick([0, 0.3, -0.1], [0, 0.3, 0.1], 0.24, 0.24, 18).stick([0, 0.3, 0.1], [0, 0.3, 0.101], 0.24, 0.02, 18); bare(m); fill(m, round(0.195, 18, 0.195, 0, 0.3), 0.115, WHITE, 0.25); ribbon(m, [[0, 0.3], [0, 0.43]], 0.014, 0.125, INK); ribbon(m, [[0, 0.3], [-0.08, 0.36]], 0.018, 0.125, INK); m.color(GOLD, 0.15); for (const s of [-1, 1]) m.lump(s * 0.15, 0.54, 0, 0.1, 0.085, 0, 1); m.color(DARK); for (const s of [-1, 1]) m.stick([s * 0.1, 0.12, 0], [s * 0.17, 0, 0.03], 0.03, 0.025, 5); m.stick([0, 0.54, 0], [0, 0.66, 0], 0.02, 0.035, 5); },
  // ---- to write, to read ----
  pencil: (m) => { m.color(INK).lathe([[0, 0], [0.025, 0.06]], 6, {}); m.color(PALE).lathe([[0.025, 0.06], [0.075, 0.2]], 6, {}); m.color(rgb(0xffb82e), 0.05).lathe([[0.075, 0.2], [0.075, 1.12]], 6, {}); m.color(STEEL).lathe([[0.078, 1.12], [0.078, 1.2]], 6, {}); m.color(rgb(0xf08a94)).lathe([[0.074, 1.2], [0.074, 1.3], [0.04, 1.34], [0, 1.34]], 6, {}); },
  easel: (m) => { m.color(DARK).stick([-0.62, 0, 0.02], [-0.42, 1.8, -0.18], 0.04, 0.04, 5).stick([0.62, 0, 0.02], [0.42, 1.8, -0.18], 0.04, 0.04, 5).stick([0, 0, -0.7], [0, 1.7, -0.2], 0.04, 0.04, 5); m.push().turn(0, 0.42, 0.09, 0, -0.1); sheetOf(m, 1.3, 1.3, WHITE); m.pop(); },
  ink: (m) => { dye(m); m.plain = true; m.tri([0, -0.04, 0], [1, -0.04, 0], [1, 0.04, 0]).tri([0, -0.04, 0], [1, 0.04, 0], [0, 0.04, 0]); },
  board: (m) => { m.color(DARK).box(1.1, 1.36, 0.06, 0, 0, 0); m.color(WHITE, 0.14).box(0.98, 1.22, 0.02, 0, 0.05, 0.04); m.color(STEEL).box(0.3, 0.1, 0.05, 0, 1.28, 0.06); for (let i = 0; i < 3; i++) { ribbon(m, [[-0.36, 0.88 - i * 0.34], [-0.16, 0.88 - i * 0.34], [-0.16, 1.08 - i * 0.34], [-0.36, 1.08 - i * 0.34]], 0.018, 0.062, INK, 0, true); ribbon(m, [[-0.02, 0.98 - i * 0.34], [0.36, 0.98 - i * 0.34]], 0.022, 0.062, rgb(0xa89a94)); } },
  black: (m) => { m.color(DARK).stick([-0.8, 0, 0], [-0.8, 1.8, 0], 0.045, 0.045, 5).stick([0.8, 0, 0], [0.8, 1.8, 0], 0.045, 0.045, 5).box(1.9, 1.16, 0.06, 0, 0.62, 0); m.color(rgb(0x3c6a54)).box(1.76, 1.02, 0.02, 0, 0.69, 0.035); },
  book: (m) => { for (const s of [-1, 1]) { dye(m).quad([0, 0, 0], [s * 0.42, 0, 0.12], [s * 0.42, 0.56, 0.12], [0, 0.56, 0]); bare(m).color(WHITE, 0.18).quad([0, 0.02, 0.03], [s * 0.39, 0.02, 0.135], [s * 0.39, 0.54, 0.135], [0, 0.54, 0.03]); for (let i = 0; i < 4; i++) { const y = 0.13 + i * 0.1; m.color(rgb(0xb0a4a0)).quad([s * 0.07, y, 0.055], [s * 0.33, y, 0.128], [s * 0.33, y + 0.025, 0.128], [s * 0.07, y + 0.025, 0.055]); } } },
  leaf: (m) => { m.color(WHITE, 0.2).quad([0, 0.02, 0.035], [0.39, 0.02, 0.05], [0.39, 0.54, 0.05], [0, 0.54, 0.035]); },
  tome: (m) => { dye(m).box(0.44, 0.58, 0.13, 0, -0.29, 0); bare(m).color(WHITE, 0.1).box(0.03, 0.54, 0.1, 0.22, -0.27, 0).box(0.42, 0.03, 0.1, 0, 0.275, 0); m.color(GOLD, 0.1).box(0.24, 0.05, 0.14, 0, 0.08, 0); },
  letter: (m) => { sheetOf(m, 0.5, 0.32, WHITE, 0, -0.16, 0); ribbon(m, [[-0.24, 0.15], [0, -0.03], [0.24, 0.15]], 0.012, 0.02, GREY); fill(m, round(0.045, 8, 0.045, 0, -0.02), 0.03, RED); },
  photo: (m) => { sheetOf(m, 0.54, 0.6, WHITE, 0, -0.3, 0); m.color(SKY, 0.2).quad([-0.22, -0.16, 0.02], [0.22, -0.16, 0.02], [0.22, 0.24, 0.02], [-0.22, 0.24, 0.02]); m.color(GREEN).tri([-0.22, -0.16, 0.025], [0.12, -0.16, 0.025], [-0.08, 0.1, 0.025]); fill(m, round(0.05, 8, 0.05, 0.1, 0.12), 0.026, GOLD, 0.3); },
  plane: (m) => { for (const s of [-1, 1]) (m.color(WHITE, 0.25).tri([0, 0.03, 0.42], [s * 0.3, 0.09, -0.3], [0, 0.03, -0.3]), m.color(rgb(0xd8dcec), 0.1).tri([0, 0.03, 0.42], [0, -0.13, -0.26], [0, 0.03, -0.3])); },
  crane: (m) => crane(m, 0.3, rgb(0xffd27a), { up: 0.9 }),
  // ---- to hold ----
  coin: (m) => { m.plain = true; for (const z of [0.02, -0.02]) (fill(m, round(0.13, 14), z, GOLD, 0.35), fill(m, round(0.045, 4), z * 1.2, rgb(0xa86a1c))); m.color(rgb(0xc8882a)).push().turn(0, 0, 0, 0, 1.5708).lathe([[0.13, -0.02], [0.13, 0.02]], 14, {}).pop(); },
  wallet: (m) => { m.color(rgb(0x9a4a34)).box(0.42, 0.26, 0.09, 0, -0.13); m.color(rgb(0x7a3424)).box(0.43, 0.1, 0.1, 0, 0.05); m.color(GOLD, 0.2).lump(0, 0.05, 0.06, 0.035, 0.035, 0, 1); },
  key: (m) => { ribbon(m, round(0.13, 12, 0.13, 0, 0.26), 0.036, 0, GOLD, 0.4, true); ribbon(m, [[0, 0.13], [0, -0.28]], 0.036, 0, GOLD, 0.4); ribbon(m, [[0, -0.27], [0.12, -0.27]], 0.034, 0, GOLD, 0.4); ribbon(m, [[0, -0.14], [0.09, -0.14]], 0.034, 0, GOLD, 0.4); },
  ticket: (m) => { dye(m).box(0.42, 0.2, 0.02, 0, -0.1); bare(m).color(WHITE, 0.2).box(0.26, 0.1, 0.03, -0.04, -0.05); },
  wad: (m) => { m.color(WHITE, 0.1).lump(0, 0, 0, 0.14, 0.13, 0.3, 1); },
  bin: (m) => { m.color(rgb(0x6a9ab0)).lathe([[0.27, 0], [0.36, 0.66]], 11, {}).lathe([[0.36, 0.66], [0.385, 0.66], [0.385, 0.72], [0.35, 0.72]], 11, {}); m.color(rgb(0x3a5466)).lathe([[0.3, 0.3], [0, 0.28]], 11, {}); },
  brolly: (m) => { const n = 10; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283, p = (x: number, r: number, y: number): P3 => [Math.sin(x) * r, y, Math.cos(x) * r]; (i % 2 ? dye(m) : bare(m).color(WHITE, 0.08)).quad(p(a, 0.5, 1.02), p(b, 0.5, 1.02), p(b, 0.02, 1.2), p(a, 0.02, 1.2)).quad(p(a, 0.86, 0.72), p(b, 0.86, 0.72), p(b, 0.5, 1.02), p(a, 0.5, 1.02)); } bare(m).color(DARK).stick([0, 0, 0], [0, 1.32, 0], 0.024, 0.02, 5); },
  shut: (m) => { dye(m).lathe([[0.02, 0.06], [0.1, 0.5], [0.05, 0.95], [0.02, 1]], 7, {}); bare(m).color(DARK).stick([0, 0.9, 0], [0, 1.28, 0], 0.026, 0.026, 5).stick([0, 1.28, 0], [0.12, 1.3, 0], 0.026, 0.026, 5).stick([0, 0.08, 0], [0, 0, 0], 0.012, 0.008, 4); },
  can: (m) => { m.color(rgb(0xf4c8a0)).lathe([[0.09, 0], [0.13, 0.24]], 9, {}).lathe([[0, 0], [0.09, 0]], 9, {}); m.color(RED).lathe([[0.112, 0.12], [0.121, 0.17]], 9, {}); },
  lens: (m) => { ribbon(m, round(0.27, 18, 0.27, 0, 0.5), 0.045, 0, GOLD, 0.2, true); ribbon(m, round(0.27, 18, 0.27, 0, 0.5), 0.045, 0.04, rgb(0xd8932a), 0.1, true); m.color(DARK).stick([0, 0.2, 0.02], [0, -0.16, 0.02], 0.04, 0.05, 6); },
  hammer: (m) => { m.color(WOOD).stick([0, -0.1, 0], [0, 0.72, 0], 0.035, 0.035, 6); m.color(STEEL).stick([-0.26, 0.7, 0], [0.26, 0.7, 0], 0.13, 0.13, 8); for (const s of [-1, 1]) m.color(rgb(0x98a2b0)).stick([s * 0.26, 0.7, 0], [s * 0.3, 0.7, 0], 0.15, 0.15, 8); },
  wrench: (m) => { ribbon(m, [[0, -0.12], [0, 0.44]], 0.05, 0, STEEL, 0.1); ribbon(m, [[-0.12, 0.66], [-0.13, 0.52], [0, 0.44], [0.13, 0.52], [0.12, 0.66]], 0.05, 0, STEEL, 0.1); ribbon(m, [[0, -0.12], [0, 0.44]], 0.05, 0.04, rgb(0xd4dae2), 0.1); },
  stamp: (m) => { m.color(RED).lathe([[0.2, 0], [0.2, 0.1], [0.15, 0.14], [0.14, 0.46], [0.18, 0.56], [0.12, 0.66], [0, 0.68]], 10, {}); m.color(rgb(0x8a2418)).lathe([[0, 0], [0.2, 0]], 10, {}); },
  seal: (m) => { ribbon(m, round(0.34, 22), 0.045, 0, RED, 0.1, true); ribbon(m, [[-0.14, 0.14], [0.14, 0.14]], 0.035, 0, RED, 0.1); ribbon(m, [[0, 0.2], [0, -0.2]], 0.035, 0, RED, 0.1); ribbon(m, [[-0.16, -0.06], [0.16, -0.06]], 0.035, 0, RED, 0.1); },
  lantern: (m) => { m.color(DARK).stick([0, 0, 0], [0, 0.1, 0.4], 0.02, 0.02, 4); m.color(rgb(0xffc468), 0.75).lathe([[0.06, -0.36], [0.15, -0.28], [0.17, -0.18], [0.15, -0.08], [0.06, 0]], 9, { z: 0.4, y: 0.06 }); m.color(INK).lathe([[0.07, -0.02], [0.07, 0.03]], 9, { z: 0.4, y: 0.06 }).lathe([[0.07, -0.39], [0.07, -0.35]], 9, { z: 0.4, y: 0.06 }); },
  laptop: (m) => { m.color(STEEL).box(0.7, 0.035, 0.46, 0, 0, 0); m.color(NIGHT).box(0.6, 0.01, 0.26, 0, 0.035, -0.04); m.push().turn(0, 0.03, -0.23, 0, -0.28); m.color(STEEL).box(0.7, 0.48, 0.03, 0, 0, 0); m.color(rgb(0xbfe4ff), 0.55).box(0.62, 0.4, 0.01, 0, 0.04, 0.02); m.pop(); },
  screen: (m) => { m.color(NIGHT).box(2, 1.24, 0.07, 0, 0.34, 0); m.color(rgb(0x8ab4f0), 0.5).box(1.86, 1.1, 0.01, 0, 0.41, 0.04); m.color(DARK).box(0.7, 0.05, 0.4, 0, 0, 0).box(0.1, 0.36, 0.08, 0, 0, 0); },
  shield: (m) => { const p: Pt[] = [[-0.42, 0.44], [0, 0.54], [0.42, 0.44], [0.4, -0.1], [0, -0.58], [-0.4, -0.1]]; ribbon(m, p, 0.05, 0, GOLD, 0.15, true); for (const z of [0.03, -0.03]) fill(m, p, z, BLUE, 0.05); ribbon(m, [[0, 0.38], [0, -0.42]], 0.05, 0.04, WHITE, 0.2); ribbon(m, [[-0.3, 0.12], [0.3, 0.12]], 0.05, 0.04, WHITE, 0.2); },
  flag: (m) => { m.color(DARK).stick([0, -0.2, 0], [0, 1.1, 0], 0.025, 0.02, 5); for (let i = 0; i < 4; i++) { const f = (k: number): [number, number] => [k * 0.17, Math.sin(k * 1.5) * 0.06]; const [a, z] = f(i), [b, y] = f(i + 1); m.color(WHITE, 0.25).quad([a, 0.6, z], [b, 0.6, y], [b, 1.06, y], [a, 1.06, z]); } },
  // To shout orders through: the wide end is where it is pointed.
  mega: (m) => { const n = 12, ring = (r: number, z: number, i: number): P3 => [Math.cos((i / n) * 6.283) * r, Math.sin((i / n) * 6.283) * r, z]; const part = (a: number, b: number, z: number, y: number) => { for (let i = 0; i < n; i++) m.quad(ring(a, z, i), ring(a, z, i + 1), ring(b, y, i + 1), ring(b, y, i)); }; m.color(WHITE, 0.15); part(0.07, 0.08, 0, 0.08); dye(m); part(0.08, 0.2, 0.08, 0.46); bare(m).color(WHITE, 0.2); part(0.2, 0.24, 0.46, 0.54); m.color(rgb(0x7a2a20)); for (let i = 0; i < n; i++) m.tri(ring(0.15, 0.4, i), ring(0.15, 0.4, i + 1), [0, 0, 0.2]); m.color(DARK).stick([0, -0.09, 0.16], [0, -0.26, 0.14], 0.03, 0.03, 5); },
  fan: (m) => { m.color(DARK).stick([0, -0.2, 0], [0, 0.16, 0], 0.028, 0.028, 5); dye(m); m.plain = true; for (const z of [0.02, -0.02]) { const p = round(0.26, 14, 0.22, 0, 0.36), x = [0, 0.36]; p.forEach((q, i) => { const r = p[(i + 1) % 14]; m.tri([x[0], x[1], z], [q[0], q[1], z], [r[0], r[1], z]); }); } bare(m); fill(m, round(0.11, 12, 0.11, 0, 0.36), 0.03, WHITE, 0.1); fill(m, round(0.11, 12, 0.11, 0, 0.36), -0.03, WHITE, 0.1); },
  wand: (m) => { m.color(INK).stick([0, 0, 0], [0, 0.6, 0], 0.025, 0.02, 5); m.color(WHITE, 0.3).stick([0, 0.6, 0], [0, 0.72, 0], 0.024, 0.022, 5); },
  medal: (m) => { for (const s of [-1, 1]) m.color(BLUE).quad([0, -0.05, 0], [s * 0.16, -0.36, 0], [s * 0.05, -0.4, 0], [-s * 0.05, -0.1, 0]); fill(m, starry(9, 0.2, 0.165), 0.02, GOLD, 0.4); fill(m, round(0.11, 12), 0.03, WHITE, 0.3); fill(m, starry(5, 0.08, 0.036), 0.04, RED); },
  // ---- to wear ----
  band: (m) => { m.color(WHITE, 0.12).lathe([[0.5, 0], [0.5, 0.09]], 16, {}); fill(m, round(0.05, 10, 0.05, 0, 0.045), 0.505, RED, 0.2); for (const s of [-1, 1]) m.color(WHITE, 0.12).quad([0, 0.08, -0.49], [s * 0.08, 0.02, -0.52], [s * 0.26, -0.24, -0.62], [s * 0.16, -0.24, -0.6]); },
  towel: (m) => { m.color(WHITE, 0.15).box(0.5, 0.1, 0.36); m.color(BLUE).box(0.06, 0.105, 0.365, 0.17).box(0.06, 0.105, 0.365, -0.17); },
  phones: (m) => { dye(m); for (const s of [-1, 1]) m.stick([s * 0.47, 0, 0], [s * 0.6, 0, 0], 0.17, 0.14, 10).stick([s * 0.6, 0, 0], [s * 0.61, 0, 0], 0.14, 0.02, 10); for (let i = 0; i < 9; i++) { const p = (k: number): P3 => { const a = (k / 9) * Math.PI; return [Math.cos(a) * 0.56, Math.sin(a) * 0.52, 0]; }; m.stick(p(i), p(i + 1), 0.04, 0.04, 5); } },
  boot: (m) => { dye(m).lathe([[0.12, 0.1], [0.13, 0.5]], 8, {}).box(0.24, 0.14, 0.42, 0, 0, 0.07); bare(m).color(INK).box(0.26, 0.04, 0.44, 0, -0.03, 0.07); m.color(WHITE, 0.1).lathe([[0.14, 0.44], [0.145, 0.54], [0.11, 0.54]], 8, {}); },
  coat: (m) => { dye(m).lathe([[0.37, -0.16], [0.33, 0.1], [0.27, 0.36], [0.22, 0.48], [0.13, 0.56]], 10, {}); for (const s of [-1, 1]) m.stick([s * 0.2, 0.47, 0], [s * 0.52, 0.02, 0.06], 0.1, 0.13, 7); bare(m).color(GOLD, 0.2); for (let i = 0; i < 3; i++) m.lump(0, 0.34 - i * 0.15, 0.3 + i * 0.03, 0.03, 0.03, 0, 1); },
  // ---- at home ----
  tub: (m) => { m.color(PALE).lathe([[0.74, 0], [0.82, 0.66]], 14, {}).lathe([[0.82, 0.66], [0.75, 0.66], [0.72, 0.5]], 14, {}); m.color(DARK).lathe([[0.77, 0.14], [0.785, 0.2]], 14, {}).lathe([[0.8, 0.48], [0.815, 0.54]], 14, {}); },
  water: (m) => { m.color(rgb(0x9ad8ee), 0.24).lathe([[1, 0], [0, 0.02]], 16, {}); },
  futon: (m) => { m.color(WHITE, 0.06).box(2.3, 0.16, 1.1); m.color(rgb(0xf4e6d4)).box(0.5, 0.14, 0.72, -0.82, 0.15, 0); },
  // Over somebody who lies there, so it is high in the middle and touches the bed at its sides.
  quilt: (m) => { const n = 6, zs = [-0.64, -0.5, -0.3, -0.1, 0.1, 0.3, 0.5, 0.64], h = (z: number, k: number, o = 0) => 0.15 + o + 0.66 * Math.max(0, Math.cos((z / 0.64) * 1.5707)) ** 0.5 * (1 - 0.3 * (k / n) ** 2); for (let i = 0; i < n; i++) { const f = (k: number, z: number): P3 => [-0.42 + k * 0.265, h(z, k), z]; for (let j = 0; j < 7; j++) dye(m).quad(f(i, zs[j]), f(i + 1, zs[j]), f(i + 1, zs[j + 1]), f(i, zs[j + 1])); } bare(m).color(WHITE, 0.1); for (let j = 0; j < 7; j++) { const f = (x: number, z: number): P3 => [x, h(z, 0, 0.02), z * 1.01]; m.quad(f(-0.56, zs[j]), f(-0.36, zs[j]), f(-0.36, zs[j + 1]), f(-0.56, zs[j + 1])); } const e = (z: number, y = h(z, n)): P3 => [-0.42 + n * 0.265, y, z]; for (let j = 0; j < 7; j++) dye(m).quad(e(zs[j], 0.15), e(zs[j + 1], 0.15), e(zs[j + 1]), e(zs[j])); },
  lampOn: (m) => { m.color(DARK).stick([0, 0, 0], [0, 1.4, 0], 0.04, 0.035, 6).lathe([[0.28, 0], [0.22, 0.06], [0, 0.08]], 10, {}); m.color(rgb(0xffd888), 0.85).lathe([[0.44, 1.2], [0.24, 1.72]], 12, {}); },
  lampOff: (m) => { m.color(DARK).stick([0, 0, 0], [0, 1.4, 0], 0.04, 0.035, 6).lathe([[0.28, 0], [0.22, 0.06], [0, 0.08]], 10, {}); m.color(rgb(0x8c84a0)).lathe([[0.44, 1.2], [0.24, 1.72]], 12, {}); },
  plate: (m) => { m.plain = true; fill(m, round(0.32, 18), 0.03, WHITE, 0.2); fill(m, round(0.32, 18), -0.01, rgb(0xe8e4e0)); ribbon(m, round(0.25, 18), 0.02, 0.035, BLUE, 0.05, true); },
  sponge: (m) => { m.color(rgb(0xffd84a), 0.05).box(0.24, 0.14, 0.12, 0, -0.07); m.color(GREEN).box(0.245, 0.04, 0.125, 0, 0.04); },
  foam: (m) => { m.plain = true; m.color(rgb(0xd4f0ff), 0.45).lump(0, 0, 0, 0.1, 0.1, 0, 1); m.color(WHITE, 0.8).lump(-0.035, 0.045, 0.075, 0.024, 0.024, 0, 1); },
  hammock: (m) => { m.color(DARK).stick([-1.5, 0, 0], [-1.4, 1.5, 0], 0.07, 0.05, 6).stick([1.5, 0, 0], [1.4, 1.5, 0], 0.07, 0.05, 6); const f = (u: number): [number, number] => [u * 1.05, 0.48 + 0.42 * u * u]; for (const s of [-1, 1]) for (const z of [-0.4, 0, 0.4]) m.color(WHITE).stick([s * 1.41, 1.36, 0], [s * 1.05, 0.9, z], 0.013, 0.013, 3); for (let i = 0; i < 10; i++) { const [a, y] = f(-1 + i / 5), [b, w] = f(-1 + (i + 1) / 5), c = (z: number) => Math.abs(z) * 0.5; m.color(i % 2 ? WHITE : rgb(0x4aa8b8), 0.05); for (const [p, q] of [[-0.42, -0.14], [-0.14, 0.14], [0.14, 0.42]]) m.quad([a, y + c(p), p], [b, w + c(p), p], [b, w + c(q), q], [a, y + c(q), q]); } },
  // ---- others ----
  stall: (m) => { m.color(WOOD).box(1.7, 0.62, 0.6, 0, 0, 0); m.color(PALE).box(1.8, 0.06, 0.7, 0, 0.62, 0); m.color(DARK).stick([-0.82, 0.6, -0.26], [-0.82, 1.95, -0.26], 0.04, 0.04, 5).stick([0.82, 0.6, -0.26], [0.82, 1.95, -0.26], 0.04, 0.04, 5); for (let i = 0; i < 8; i++) { const a = -0.96 + i * 0.24; m.color(i % 2 ? WHITE : RED, 0.04).quad([a, 1.6, 0.44], [a + 0.24, 1.6, 0.44], [a + 0.24, 2.02, -0.34], [a, 2.02, -0.34]).tri([a, 1.6, 0.44], [a + 0.24, 1.6, 0.44], [a + 0.12, 1.46, 0.45]); } },
  robot: (m) => { m.color(rgb(0x8ec4c8)).box(0.62, 0.52, 0.42, 0, 0.16, 0).box(0.5, 0.36, 0.38, 0, 0.74, 0); m.color(INK).box(0.4, 0.2, 0.02, 0, 0.83, 0.19); m.color(rgb(0x5a8a94)); for (const s of [-1, 1]) m.box(0.14, 0.16, 0.2, s * 0.17, 0, 0).stick([s * 0.31, 0.56, 0], [s * 0.46, 0.3, 0.05], 0.05, 0.06, 5); m.stick([0, 1.1, 0], [0, 1.26, 0], 0.02, 0.02, 4); m.color(RED, 0.4).lump(0, 1.3, 0, 0.06, 0.06, 0, 1); m.color(GOLD, 0.1).lump(-0.14, 0.42, 0.21, 0.05, 0.05, 0, 1).lump(0.14, 0.42, 0.21, 0.05, 0.05, 0, 1); },
  awake: (m) => { for (const s of [-1, 1]) fill(m, round(0.055, 10, 0.055, s * 0.1, 0.93), 0.215, rgb(0x9affc0), 0.9); },
  asleep: (m) => { for (const s of [-1, 1]) (ribbon(m, [[s * 0.1 - 0.05, 0.88], [s * 0.1 + 0.05, 0.98]], 0.014, 0.215, rgb(0xff7a5a), 0.7), ribbon(m, [[s * 0.1 - 0.05, 0.98], [s * 0.1 + 0.05, 0.88]], 0.014, 0.215, rgb(0xff7a5a), 0.7)); },
  shard: (m) => { dye(m).tri([-0.14, -0.08, 0], [0.16, -0.05, 0.03], [0.02, 0.16, 0]).tri([-0.14, -0.08, 0], [0.02, 0.16, 0], [0.02, 0, 0.09]).tri([0.16, -0.05, 0.03], [0.02, 0, 0.09], [0.02, 0.16, 0]); },
  boulder: (m) => { m.color(rgb(0xa49aa8)).lump(0, 0.72, 0, 0.72, 0.72, 0.09, 2); },
  slope: (m) => { m.color(rgb(0x9cc27c)).quad([-1.9, 0, 0.75], [1.9, 1.15, 0.75], [1.9, 1.15, -0.75], [-1.9, 0, -0.75]); m.color(rgb(0xb88a60)).tri([-1.9, 0, 0.75], [1.9, 0, 0.75], [1.9, 1.15, 0.75]).tri([-1.9, 0, -0.75], [1.9, 0, -0.75], [1.9, 1.15, -0.75]); m.color(rgb(0xa67a54)).quad([1.9, 0, 0.75], [1.9, 0, -0.75], [1.9, 1.15, -0.75], [1.9, 1.15, 0.75]); },
  ghost: (m) => { m.plain = true; m.color(WHITE, 0.3).lathe([[0.02, -0.1], [0.24, 0.1], [0.42, 0.42], [0.46, 0.82], [0.36, 1.16], [0.16, 1.32], [0, 1.35]], 14, {}); for (const s of [-1, 1]) (fill(m, round(0.055, 10, 0.085, s * 0.15, 0.92), 0.475, INK), m.color(WHITE, 0.3).lump(s * 0.44, 0.66, 0.26, 0.12, 0.09, 0, 1)); fill(m, round(0.11, 10, 0.1, 0, 0.68), 0.475, rgb(0x7a2426)); m.color(RED).quad([-0.07, 0.66, 0.49], [0.07, 0.66, 0.49], [0.09, 0.36, 0.58], [-0.09, 0.36, 0.58]); },
  // It looks and runs towards +x.
  dog: (m) => {
    const tan = rgb(0xe0934a), pale = rgb(0xfff2dc);
    m.color(tan).lump(-0.06, 0.32, 0, 0.23, 0.17, 0.05, 1).lump(-0.2, 0.32, 0, 0.18, 0.16, 0.05, 1).lump(0.27, 0.56, 0, 0.2, 0.18, 0.04, 1);
    m.color(pale).lump(0.12, 0.3, 0, 0.16, 0.16, 0.05, 1).lump(0.43, 0.51, 0, 0.1, 0.08, 0.03, 1);
    m.color(INK).lump(0.53, 0.54, 0, 0.035, 0.03, 0, 1);
    for (const e of [-1, 1]) {
      m.color(INK).lump(0.41, 0.63, e * 0.09, 0.025, 0.03, 0, 1);
      m.color(tan).stick([0.2, 0.68, e * 0.11], [0.16, 0.86, e * 0.13], 0.075, 0.01, 4);
      for (const [x, k] of [[0.12, 0.06], [-0.24, -0.06]] as const) m.color(tan).stick([x, 0.28, e * 0.1], [x + k, 0.05, e * 0.1], 0.055, 0.045, 5).color(pale).stick([x + k, 0.07, e * 0.1], [x + k + 0.03, 0, e * 0.1], 0.05, 0.055, 5);
    }
    // The tail is rolled up over the back.
    for (let i = 0; i < 5; i++) { const at = (u: number): P3 => [-0.34 + 0.13 * Math.sin(u * 4.2) - 0.03 * u, 0.4 + 0.13 * (1 - Math.cos(u * 4.2)), 0]; m.color(i < 3 ? tan : pale).stick(at(i / 5), at((i + 1) / 5), 0.07 - 0.005 * i, 0.066 - 0.005 * i, 5); }
    m.color(rgb(0x3f7fd0)).lathe([[0.17, 0], [0.18, 0.05], [0.17, 0.09]], 9, { x: 0.13, y: 0.38 });
  },
  bush: (m) => { for (const [x, y, z, r] of [[0, 0.24, 0, 0.34], [0.3, 0.18, 0.04, 0.26], [-0.3, 0.19, 0.02, 0.27], [0.05, 0.42, -0.04, 0.24]]) m.color(rgb(0x5c9c56)).lump(x, y, z, r, r * 0.9, 0.12, 1); for (const [x, y, z] of [[0.12, 0.38, 0.28], [-0.24, 0.3, 0.26], [0.36, 0.26, 0.24]]) m.color(rgb(0xffb0c4), 0.1).lump(x, y, z, 0.06, 0.06, 0, 1); },
  sprout: (m) => { m.color(GREEN).stick([0, 0, 0], [0.02, 0.5, 0], 0.03, 0.022, 5).tri([0, 0.18, 0], [0.24, 0.34, 0.04], [0.16, 0.18, -0.03]).tri([0, 0.12, 0], [-0.24, 0.28, 0.04], [-0.16, 0.12, -0.03]); dye(m); for (let i = 0; i < 6; i++) { const a = i * 1.0472; m.tri([0.02, 0.52, 0.02], [0.02 + Math.cos(a) * 0.22, 0.52 + Math.sin(a) * 0.22, 0.07], [0.02 + Math.cos(a + 0.75) * 0.19, 0.52 + Math.sin(a + 0.75) * 0.19, 0.04]); } bare(m).color(GOLD, 0.3).lump(0.02, 0.52, 0.06, 0.07, 0.07, 0, 1); },
  scribble: (m) => { const R = m.rnd; let p: P3 = [0.3, 0, 0]; for (let i = 0; i < 46; i++) { const a = i * 1.1 + R() * 0.9, r = 0.26 + R() * 0.24, q: P3 = [Math.cos(a) * r * 1.25, Math.sin(a) * r * 0.8, (R() - 0.5) * 0.3]; m.color(i % 3 ? rgb(0x3a3050) : rgb(0x5a4878)).stick(p, q, 0.034, 0.034, 4); p = q; } },
  confetti: (m) => { dye(m).quad([-0.06, -0.035, 0], [0.06, -0.035, 0.02], [0.06, 0.035, 0.02], [-0.06, 0.035, 0]); },
  jack: (m) => { m.color(BLUE).box(0.62, 0.5, 0.62, 0, 0, 0, { no: "t" }); m.color(GOLD, 0.1).box(0.64, 0.07, 0.64, 0, 0.44, 0, { no: "t" }); fill(m, starry(5, 0.18, 0.08), 0.32, GOLD, 0.3); m.color(INK).quad([-0.3, 0.42, 0.3], [0.3, 0.42, 0.3], [0.3, 0.42, -0.3], [-0.3, 0.42, -0.3]); },
  clown: (m) => { m.plain = true; m.color(WHITE, 0.12).lump(0, 0.3, 0, 0.28, 0.26, 0, 1); for (const s of [-1, 1]) (fill(m, round(0.05, 8, 0.07, s * 0.1, 0.36), 0.29, INK), m.color(rgb(0xf4583c)).lump(s * 0.28, 0.36, 0, 0.13, 0.13, 0.1, 1)); m.color(RED, 0.2).lump(0, 0.28, 0.28, 0.06, 0.06, 0, 1); ribbon(m, [[-0.12, 0.2], [0, 0.14], [0.12, 0.2]], 0.022, 0.29, RED); m.color(rgb(0xf2a72e)).lathe([[0.18, 0.52], [0, 0.88]], 8, {}); m.color(rgb(0x4aa8b8)).lathe([[0.34, 0], [0.1, 0.08]], 10, {}); },
  spring: (m) => { for (let i = 0; i < 20; i++) { const p = (k: number): P3 => [Math.cos(k * 1.2566) * 0.14, k / 20, Math.sin(k * 1.2566) * 0.14]; m.color(STEEL).stick(p(i), p(i + 1), 0.026, 0.026, 4); } },
  slot: (m) => { m.color(rgb(0xf4e4c4)).box(0.9, 0.78, 0.62, 0, 0, 0); m.color(RED).box(0.92, 0.12, 0.64, 0, 0.7, 0); m.color(INK).box(0.52, 0.02, 0.1, 0, 0.815, 0); fill(m, HEART.map(([x, y]) => [x * 0.5, 0.36 + y * 0.5]), 0.32, RED, 0.1); },
  beam: (m) => { m.color(GOLD, 0.1).stick([-0.95, 0, 0], [0.95, 0, 0], 0.035, 0.035, 6).lump(0, 0, 0, 0.08, 0.08, 0, 1); },
  pillar: (m) => { m.color(DARK).lathe([[0.36, 0], [0.3, 0.08], [0.07, 0.14], [0.05, 1.35]], 9, {}); },
  pan: (m) => { m.color(GOLD, 0.1).lathe([[0, -0.62], [0.22, -0.6], [0.34, -0.52]], 11, {}); for (const a of [0, 2.094, 4.189]) m.color(DARK).stick([Math.cos(a) * 0.33, -0.52, Math.sin(a) * 0.33], [0, 0, 0], 0.01, 0.01, 3); },
  bulb: (m) => { m.plain = true; m.color(rgb(0xffe48a), 0.92).lathe([[0.08, 0], [0.12, 0.08], [0.21, 0.24], [0.2, 0.38], [0.1, 0.48], [0, 0.5]], 12, {}); m.color(STEEL).lathe([[0.03, -0.14], [0.08, -0.1], [0.08, 0]], 9, {}); },
  gear: (m) => { for (const z of [0.03, -0.03]) { fill(m, starry(8, 0.24, 0.17), z, STEEL, 0.05); fill(m, round(0.07, 10), z * 1.3, INK); } },
  // One to swim in, with a rim one can hold on to. Full.
  basin: (m) => {
    m.color(rgb(0x3f8fd8)).lathe([[0.9, 0], [0.98, 0.1], [0.98, 0.16]], 28, {});
    m.color(WHITE).lathe([[0.98, 0.16], [0.98, 0.26]], 28, {});
    m.color(rgb(0x3f8fd8)).lathe([[0.98, 0.26], [0.98, 0.36], [1.03, 0.41], [1, 0.47], [0.94, 0.46], [0.92, 0.36]], 28, {});
    m.color(rgb(0x4aa8dc), 0.16).lathe([[0.93, 0.37], [0, 0.38]], 28, {});
  },
  pool: (m) => { m.color(rgb(0x5ab4dc), 0.12).lathe([[1, 0.02], [0, 0.03]], 22, {}); },
  wave: (m) => { for (let i = 0; i < 8; i++) { const x = -1 + i * 0.25; for (let k = 0; k < 6; k++) { const f = (q: number): P3 => { const a = Math.PI * (q / 6); return [x + 0.125 - Math.cos(a) * 0.125, Math.sin(a) * 0.13, 0]; }; m.color(k < 3 ? rgb(0x58b0e0) : rgb(0x449cd4), 0.12).quad([f(k)[0], -0.16, 0], [f(k + 1)[0], -0.16, 0], f(k + 1), f(k)); } ribbon(m, Array.from({ length: 5 }, (_, k): Pt => { const a = Math.PI * (k / 4); return [x + 0.125 - Math.cos(a) * 0.125, Math.sin(a) * 0.13]; }), 0.018, 0.012, WHITE, 0.4); } },
  bar: (m) => { m.color(DARK).stick([-1.05, 0, 0], [-1.05, 3, 0], 0.05, 0.05, 6).stick([1.05, 0, 0], [1.05, 3, 0], 0.05, 0.05, 6).stick([-1.2, 2.9, 0], [1.2, 2.9, 0], 0.05, 0.05, 6); },
  // ---- for the play itself ----
  hoop: (m) => { const p = (k: number): P3 => { const a = (k / 22) * 6.283; return [Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62]; }; for (let i = 0; i < 22; i++) m.color([RED, GOLD, BLUE][Math.floor(i / 2) % 3], 0.25).stick(p(i), p(i + 1), 0.045, 0.045, 6); },
  // Six leaves of pale paper with gold clouds above and below, so that whoever bows before it is seen.
  byobu: (m) => {
    const W = 0.9, H = 2.5, z = (k: number) => (k % 2 ? 0.16 : -0.16), wood = rgb(0x8a2c24), gold = rgb(0xe2ae4a);
    for (let i = 0; i < 6; i++) {
      const x = -2.7 + i * W, on = (u: number, y: number, d = 0.012): P3 => [x + u * W, y, z(i) + (z(i + 1) - z(i)) * u + d];
      m.color(i % 2 ? rgb(0xf4ead6) : rgb(0xeadcc4), 0.06).quad(on(0, 0.05, 0), on(1, 0.05, 0), on(1, H, 0), on(0, H, 0));
      // How far the clouds reach differs from leaf to leaf, and so do their round ends.
      const up = [0.62, 0.44, 0.3, 0.28, 0.46, 0.7][i], low = [0.26, 0.4, 0.2, 0.22, 0.34, 0.24][i], N = 9;
      m.color(gold, 0.12);
      for (const [edge, side] of [[H - up, 1], [low, -1]] as const) for (let k = 0; k < N; k++) {
        const wave = (u: number) => edge - side * 0.085 * Math.abs(Math.sin(u * Math.PI * 2 + i)), a = k / N, b = (k + 1) / N, end = side > 0 ? H : 0.05;
        if (side > 0) m.quad(on(a, wave(a)), on(b, wave(b)), on(b, end), on(a, end));
        else m.quad(on(a, end), on(b, end), on(b, wave(b)), on(a, wave(a)));
      }
      m.color(wood).stick(on(0, H, 0), on(1, H, 0), 0.045, 0.045, 4).stick(on(0, 0.05, 0), on(1, 0.05, 0), 0.045, 0.045, 4).stick([x, 0, z(i)], [x, H, z(i)], 0.03, 0.03, 4);
    }
    m.stick([2.7, 0, -0.16], [2.7, H, -0.16], 0.03, 0.03, 4);
  },
  frame: (m) => { const W = 2.25, H = 2.9; for (const [x, y, w, h] of [[0, -0.16, W * 2 + 0.36, 0.36], [0, H, W * 2 + 0.36, 0.2], [-W - 0.07, 0.1, 0.22, H], [W + 0.07, 0.1, 0.22, H]]) m.color(WHITE, 0.3).box(w, h, 0.05, x, y, 0); },
  bolt: shape([[0.1, 1.3], [-0.42, 0.2], [-0.05, 0.28], [-0.3, -0.9], [0.44, 0.52], [0.06, 0.46], [0.42, 1.3]], 0xffd24a, 0.8, 0.06),
};
