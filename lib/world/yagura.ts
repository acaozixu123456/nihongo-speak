// Summer's: a stage of poles for the festival, and on it five great paper lanterns, one on the other, with rows of small ones
// on bars to both sides, as they are carried through the streets at Akita.
import { FIVE, FOOT, GATE, gate, paneW, THREE_, type Made, type Storey } from "./forms";
import { hall, PANE, SILL, type Style } from "./hall";
import { GROW, Mesher, mix, rgb, type P3, type RGB } from "./kit";
import { chochin } from "./things";

const TOP = SILL + PANE, LOW = 0.14, HIGH = 3.72, INK = rgb(0x14161c), RED = rgb(0xe0452a), DEEP = rgb(0xb02a20), CREAM = rgb(0xf2dcae), GOLD = rgb(0xe8a84a), POLE = rgb(0xa88a4c), WOOD = rgb(0x4a3422), CLOTH = rgb(0xf0e2c4), PALE = rgb(0xfdeed0);
// The outline of a lantern at one height, from beside the window at the front round to beside the one at the back: flat before
// and behind, and full at the sides.
const M = 13;
function round(W: number, pw: number, v: number, more = 0): [number, number][] {
  const B = W - 0.15 + 1.12 * Math.sin(Math.PI * (0.06 + 0.88 * v)) ** 0.62 + more, x0 = pw + 0.16, zc = W * 0.3, z0 = W - 0.05 + more;
  return Array.from({ length: M }, (_, i) => {
    const a = (i / (M - 1)) * 2 - 1, q = Math.min(1, Math.abs(Math.abs(a) - 1) / 0.72) * (Math.PI / 2); // from the front (a = -1) to the side (a = 0) and on
    return [x0 + (B - x0) * Math.sin(q) ** 0.9, (a < 0 ? 1 : -1) * (Math.abs(a) < 0.28 ? (zc * Math.abs(a)) / 0.28 : zc + (z0 - zc) * Math.cos(q) ** 0.9)];
  });
}
// A flat piece of lacquer with that outline.
function plate(m: Mesher, W: number, pw: number, v: number, y0: number, y1: number, more: number, c: RGB) {
  const p = round(W, pw, v, more), z = p[0][1], x = p[0][0];
  m.color(c);
  m.box(x * 2, y1 - y0, z * 2, 0, y0, 0, { no: "lr" });
  for (const s of [1, -1])
    for (let i = 0; i + 1 < M; i++) {
      const [a, b] = s > 0 ? [p[i], p[i + 1]] : [p[i + 1], p[i]], P = (q: [number, number], y: number): P3 => [s * q[0], y, q[1]];
      m.quad(P(a, y0), P(b, y0), P(b, y1), P(a, y1));
      m.quad([s * x, y1, a[1]], P(a, y1), P(b, y1), [s * x, y1, b[1]], [1.05, 1.05, 1.05, 1.05], [0, 1, 0]);
      m.quad([s * x, y0, a[1]], P(a, y0), P(b, y0), [s * x, y0, b[1]], [0.7, 0.7, 0.7, 0.7], [0, -1, 0]);
    }
}
// A bar with small lanterns on it, n to each side of the middle, the nearest at x0.
function bar(m: Mesher, y: number, z: number, half: number, x0: number, n: number, r: number, c: [RGB, RGB]) {
  m.color(POLE).stick([-half, y, z], [half, y, z], 0.055, 0.055, 5);
  for (const q of [1, -1]) {
    for (let i = 0; i < n; i++) {
      const x = q * (x0 + ((half - 0.12 - x0) * i) / Math.max(1, n - 1));
      m.color(INK).stick([x, y, z], [x, y - 0.12, z], 0.02, 0.02, 3);
      chochin(m, [x, y - 0.12, z], r, c[i % 2], { glow: 0.6, light: 0.55, reach: 3.4, halo: r * 2.6 });
    }
  }
}
function lantern(m: Mesher, S: Style, s: Storey, i: number, big: boolean, last: boolean) {
  const { w, y0, cx, h } = s, W = w / 2, pw = paneW(s) / 2, N = 9, col = big ? RED : CREAM, band = big ? DEEP : RED;
  m.obj(cx, y0, i * 0.01, 0, GROW);
  m.foot = 0;
  hall(m, S, W, pw, 0.31, TOP, i);
  m.jitter = 0.03;
  plate(m, W, pw, 0, -0.06, LOW, 0.14, INK);
  plate(m, W, pw, 1, HIGH, HIGH + 0.22, 0.14, INK);
  m.color(GOLD);
  plate(m, W, pw, 1, HIGH + 0.06, HIGH + 0.13, 0.17, GOLD);
  plate(m, W, pw, 0, 0.02, 0.08, 0.17, GOLD);
  // The paper, ring by ring between its hoops, brightest where the light stands inside.
  const lit = (v: number) => 0.62 + 0.5 * Math.exp(-(((v - 0.42) / 0.3) ** 2));
  for (let j = 0; j < N; j++) {
    const v0 = j / N, v1 = (j + 1) / N, y = (v: number) => LOW + (HIGH - LOW) * v, c = j === 0 || j === N - 1 ? band : j === 1 || j === N - 2 ? (big ? CREAM : PALE) : col, g = big ? 0.5 : 0.36;
    // Between two hoops it stands out a little.
    for (const [a, b, o0, o1] of [[v0, (v0 + v1) / 2, 0, 0.06], [(v0 + v1) / 2, v1, 0.06, 0]] as const) {
      const p = round(W, pw, a, o0), q = round(W, pw, b, o1), t = lit(a) * (o0 ? 1.06 : 0.8), u = lit(b) * (o1 ? 1.06 : 0.8);
      m.color(c, g);
      for (const k of [1, -1])
        for (let e = 0; e + 1 < M; e++) {
          const [A, B, C, D] = [[p[e], y(a)], [p[e + 1], y(a)], [q[e + 1], y(b)], [q[e], y(b)]].map(([f, h2]) => [k * (f as number[])[0], h2, (f as number[])[1]] as P3);
          if (k > 0) m.quad(A, B, C, D, [t, t, u, u]);
          else m.quad(B, A, D, C, [t, t, u, u]);
        }
      // Above and below the window, before and behind.
      if (y(b) < SILL - 0.02 || y(a) > TOP + 0.02)
        for (const k of [1, -1]) {
          const P = (e: [number, number], x: number, h2: number): P3 => [x, h2, k * e[1]], X = p[0][0];
          const f: [P3, P3, P3, P3] = [P(p[0], -k * X, y(a)), P(p[0], k * X, y(a)), P(q[0], k * X, y(b)), P(q[0], -k * X, y(b))];
          m.quad(...f, [t, t, u, u]);
        }
    }
  }
  // The frame the window is let into.
  for (const k of [1, -1]) {
    m.color(INK).box(pw * 2 + 0.44, 0.2, 0.3, 0, TOP - 0.01, k * (W - 0.04)).box(pw * 2 + 0.44, 0.2, 0.34, 0, SILL - 0.19, k * (W - 0.04));
    for (const q of [1, -1]) m.color(INK).box(0.2, TOP - SILL + 0.2, 0.3, q * (pw + 0.12), SILL - 0.1, k * (W - 0.04), { no: "tb" });
    m.color(GOLD);
    for (const q of [1, -1]) for (const y of [SILL + 0.02, TOP - 0.34]) m.box(0.22, 0.3, 0.32, q * (pw + 0.12), y, k * (W - 0.04), { no: "tb" });
  }
  for (const z of [1, -1]) (m.lamp([0, 1.9, z * (W + 1.5)], 1, 6, [1, 0.5, 0.24], 0), m.lamp([z * (W + 1.9), 1.9, 0], 0.9, 5, [1, 0.45, 0.2], 0));
  if (last) return;
  // What carries the next: four short posts, and across them the bar.
  const y1 = HIGH + 0.2, H = h - 0.06 - y1, X = W * 0.62;
  for (const x of [X, -X]) for (const z of [X, -X]) m.color(rgb(0xb8371f)).box(0.34, H, 0.34, x, y1, z, { no: "tb" });
  m.color(rgb(0xb8371f)).box(X * 2 + 0.7, 0.16, 0.22, 0, y1 + H * 0.42, X + 0.1).box(X * 2 + 0.7, 0.16, 0.22, 0, y1 + H * 0.42, -X - 0.1);
  // The candle's light stands in the gap.
  m.color(rgb(0xff8a3c), 0.5).box(X * 1.5, H, X * 1.5, 0, y1, 0, { no: "tb" });
  for (const z of [1, -1]) bar(m, y1 + H * 0.72, z * W * 0.66, W + 1.52, W + 0.62, 2, 0.27, big ? [CREAM, rgb(0xff8a44)] : [rgb(0xff8a44), CREAM]);
}
// Above the last one: a pole with bars that grow shorter, and strips of white paper at its tip.
function mast(m: Mesher, cx: number, y: number, i: number, k: number) {
  m.obj(cx, y, i * 0.01, 0, GROW, k);
  m.foot = 0;
  m.color(INK).box(1.5, 0.34, 1.5, 0, 0, 0);
  m.color(rgb(0xb8371f)).box(0.9, 0.5, 0.9, 0, 0.3, 0);
  m.color(POLE).stick([0, 0.6, 0], [0, 7.6, 0], 0.11, 0.06, 6);
  for (const [h, half, n] of [[2.35, 2.7, 3], [4.05, 2.0, 2], [5.6, 1.25, 1]] as const) bar(m, h, 0, half, n === 1 ? half - 0.12 : 0.62, n, 0.36, [CREAM, rgb(0xff8a44)]);
  m.color(GOLD, 0.15).lathe([[0, 7.4], [0.24, 7.66], [0, 7.95]], 8);
  m.sway = 0.4;
  for (const q of [1, -1]) {
    // Each fold hangs a little lower and further out than the one before.
    for (let j = 0; j < 4; j++) {
      const x = q * (0.08 + j * 0.27), h = 7.36 - j * 0.42, d = q * 0.4;
      m.color(CLOTH, 0.26).quad([x, h - 0.62, 0.03 * j], [x + d, h - 0.86, 0.03 * j], [x + d, h - 0.24, 0.03 * j], [x, h, 0.03 * j], [0.8, 1, 1, 0.86]);
    }
  }
}
// The stage under it: poles tied crosswise, a floor, and round that the red and white cloth of a feast.
function stage(m: Mesher, cx: number, w: number, h: number, i: number, o: { way?: number; walls?: boolean } = {}) {
  const W = w / 2, low = -3, cloth = Math.min(1.25, h * 0.7), n = 4;
  m.obj(cx, 0, i * 0.01, 0, GROW);
  m.foot = 0;
  m.jitter = 0.08;
  for (let k = 0; k < 4; k++) {
    m.push().turn(0, 0, 0, (k * Math.PI) / 2);
    const front = !(k % 2), x = (j: number) => -W + (2 * W * j) / n, free = (a: number) => !(o.way && front && Math.abs(a) < o.way / 2 - 0.05);
    for (let j = 0; j < n; j++) free(x(j)) && m.color(POLE).stick([x(j), low, W], [x(j), h, W], 0.1, 0.1, 5);
    // The ledgers, and the crosses between them, with a knot of rope where they meet.
    const levels = Math.max(1, Math.round((h - 0.4) / 1.7));
    for (let l = 0; l <= levels; l++) {
      const y = 0.25 + ((h - cloth - 0.35) * l) / levels;
      if (o.way && front) for (const q of [1, -1]) m.color(POLE).stick([q * (o.way / 2), y, W + 0.12], [q * (W + 0.25), y, W + 0.12], 0.075, 0.075, 5);
      else m.color(POLE).stick([-W - 0.25, y, W + 0.12], [W + 0.25, y, W + 0.12], 0.075, 0.075, 5);
    }
    if (h > 3)
      for (let j = 0; j < n; j++) {
        const [a, b] = [x(j), x(j + 1)], up = (j + k) % 2 === 0;
        if (!free((a + b) / 2)) continue;
        m.color(mix(POLE, WOOD, 0.3)).stick([a, up ? 0.3 : h - cloth - 0.1, W + 0.2], [b, up ? h - cloth - 0.1 : 0.3, W + 0.2], 0.06, 0.06, 4);
      }
    // The cloth, in folds.
    const F = Math.round(w / 0.62);
    for (let j = 0; j < F; j++) {
      const a = -W - 0.2 + ((2 * W + 0.4) * j) / F, b = a + (2 * W + 0.4) / F, z = W + 0.3, d = 0.13, c = (a + b) / 2, e = h - 0.16;
      m.color(j % 2 ? RED : CLOTH, 0.3);
      m.quad([a, e - cloth, z], [c, e - cloth - 0.05, z + d], [c, e, z + d * 0.3], [a, e, z], [0.8, 0.95, 1, 0.9]).quad([c, e - cloth - 0.05, z + d], [b, e - cloth, z], [b, e, z], [c, e, z + d * 0.3], [0.9, 0.72, 0.86, 0.96]);
    }
    if (o.walls) {
      m.color(WOOD);
      if (o.way && front) for (const q of [1, -1]) m.box(W - 0.2 - o.way / 2, h - 0.3, 0.12, (q * (W - 0.2 + o.way / 2)) / 2, 0, W - 0.2);
      else for (let j = 0; j < 8; j++) m.color(mix(WOOD, POLE, (j % 3) * 0.12)).box((W * 2 - 0.4) / 8 - 0.03, h - 0.3, 0.1, -W + 0.2 + ((j + 0.5) * (W * 2 - 0.4)) / 8, 0, W - 0.2, { no: "tb" });
    }
    m.pop();
  }
  m.color(WOOD).box(w + 0.7, 0.18, w + 0.7, 0, h - 0.18, 0);
  m.color(INK).box(w + 0.8, 0.1, w + 0.8, 0, h - 0.14, 0, { no: "tb" });
  // The floor below, just over the water.
  if (h > 3 && !o.way) m.color(mix(WOOD, INK, 0.3)).box(w - 0.3, 0.12, w - 0.3, 0, 0.1, 0);
}
export const YAGURA: Record<Made, (m: Mesher, S: Style) => void> = {
  five: (m, S) => {
    const s = FIVE[0];
    stage(m, s.cx, s.w + 1.1, s.y0, 0);
    FIVE.forEach((f, i) => lantern(m, S, f, i, true, i === 4));
    mast(m, FIVE[4].cx, FIVE[4].y0 + HIGH + 0.2, 4, 1);
  },
  three: (m, S) => {
    THREE_.forEach((f, i) => lantern(m, S, f, 5 + i, false, i === 2));
    mast(m, THREE_[2].cx, THREE_[2].y0 + HIGH + 0.2, 7, 0.74);
  },
  gate: (m, S) => gate(m, S, 8, (way) => stage(m, GATE.cx, GATE.w, FOOT, 8, { way, walls: true })),
  plain: (m) => {
    stage(m, GATE.cx, GATE.w, FOOT, 8);
    m.obj(GATE.cx, 0, 0.08, 0, GROW);
    m.foot = 0;
    for (const z of [1, -1]) bar(m, FOOT - 1.75, z * (GATE.w / 2 + 0.5), GATE.w / 2 - 0.2, 0.55, 2, 0.32, [rgb(0xff8a44), CREAM]);
  },
  cap: (m, S) => {
    const s: Storey = { key: "ped", cx: GATE.cx, y0: FOOT, w: GATE.w * 0.72, h: 4 }, W = s.w / 2;
    m.obj(s.cx, s.y0, 0.08, 0, GROW);
    m.foot = 0;
    plate(m, W, W * 0.6, 0, 0, 0.16, 0.14, INK);
    for (let j = 0; j < 5; j++) {
      const f = (v: number) => round(W, W * 0.6, v), y = (v: number) => 0.16 + v * 1.9;
      const p = f(j / 5), q = f((j + 1) / 5), c = j === 0 || j === 4 ? DEEP : RED, t = 0.8 + 0.3 * Math.sin((j / 5) * 3.1), u = 0.8 + 0.3 * Math.sin(((j + 1) / 5) * 3.1);
      m.color(c, 0.5);
      for (const k of [1, -1]) {
        for (let e = 0; e + 1 < M; e++) {
          const A: P3 = [k * p[e][0], y(j / 5), p[e][1]], B: P3 = [k * p[e + 1][0], y(j / 5), p[e + 1][1]], C: P3 = [k * q[e + 1][0], y((j + 1) / 5), q[e + 1][1]], D: P3 = [k * q[e][0], y((j + 1) / 5), q[e][1]];
          if (k > 0) m.quad(A, B, C, D, [t, t, u, u]);
          else m.quad(B, A, D, C, [t, t, u, u]);
        }
        m.quad([-k * p[0][0], y(j / 5), k * p[0][1]], [k * p[0][0], y(j / 5), k * p[0][1]], [k * q[0][0], y((j + 1) / 5), k * q[0][1]], [-k * q[0][0], y((j + 1) / 5), k * q[0][1]], [t, t, u, u]);
      }
    }
    plate(m, W, W * 0.6, 1, 2.06, 2.26, 0.14, INK);
    m.lamp([0, 1, W + 1.4], 1, 6, [1, 0.5, 0.24], 0);
    mast(m, s.cx, s.y0 + 2.2, 8, 0.72);
  },
};
