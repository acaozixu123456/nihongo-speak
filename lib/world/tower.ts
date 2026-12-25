// The towers a verb is answered with. 五段 means five steps, and so its five rows live in a tower of five storeys, か at the
// top and こ at the bottom, as the kana stand in a column of the table; the sound changes っ ん い live in a tower of
// three, on a stone foot; and verbs that only drop their る go through the gate in that foot. Whoever is right flies in at
// that storey's paper window, down the hall behind it and out at the back.
import * as THREE from "three";
import type { Key } from "@/lib/verbs-model";
import { COMMON, HAZE, TOWER_VERT, WINDOW_FRAG, WINDOW_VERT, wayD, wayX } from "./glsl";
import type { Engine } from "./engine";
import { toGeo } from "./geo";
import { GROW, Mesher, mix, rgb, rng, type P3, type RGB } from "./kit";
import type { Country } from "./land";
import { chochin } from "./things";

// A window: where its middle is, how far in front of the tower's own middle, how wide and high; and its storey.
export type Seat = { x: number; y: number; z: number; w: number; h: number; y0: number; deep: number };
type Storey = { key: Key; cx: number; y0: number; w: number; h: number };
const WALL = 3.72, SILL = 0.42, PANE = 3.02; // of a storey: the wall, the window's foot, its height
const pile = (cx: number, y: number, rows: [Key, number, number][]): Storey[] => rows.map(([key, w, h]) => ((y += h), { key, cx, y0: y - h, w, h }));
const FIVE = pile(4.1, 1.5, [["o", 9.2, 5.3], ["e", 8.6, 5], ["u", 8, 4.9], ["i", 7.4, 4.8], ["a", 6.8, 4.8]]);
const FOOT = 5.5; // of the tower of three
const THREE_ = pile(-7.1, FOOT, [["ii", 6.6, 4.9], ["n", 6.1, 4.7], ["tsu", 5.6, 4.7]]);
const GATE: Storey = { key: "ped", cx: -7.1, y0: 0.5, w: 6.8, h: 5 };
const ALL = [...FIVE, ...THREE_, GATE];
const ORDER = ALL.map((s) => s.key);
const paneW = (s: Storey) => (s.key === "ped" ? 4.4 : s.w * 0.74);
export const SEAT = Object.fromEntries(ALL.map((s) => [s.key, { x: s.cx, y: s.y0 + SILL + PANE / 2, z: s.w / 2, w: paneW(s), h: PANE, y0: s.y0, deep: s.w }])) as Record<Key, Seat>;
export const STOREY: Record<Key, number> = { o: 0, e: 1, u: 2, i: 3, a: 4, ii: 1, n: 2, tsu: 3, ped: 0 }; // counted from the ground
export const SPAN = { left: -12.4, right: 11, top: 26.6 }; // how much of the picture they need
const BLACK: Key[] = ["tsu", "n", "ii"];
export type PaneState = 0 | 1 | 2 | 3 | 4; // calm, right, wrong, this one, look here

type Style = { body: RGB; post: RGB; tile: RGB; rail: RGB; gold: RGB; stone: RGB[]; screen: RGB; art: { wood: RGB; leaf: RGB[] }; snow?: number };
const STYLE: Record<Country, Style> = {
  haru: { body: rgb(0x4a2c34), post: rgb(0xb23a28), tile: rgb(0x3a4274), rail: rgb(0xc8432c), gold: rgb(0xf0b850), stone: [rgb(0x6a6078), rgb(0x7a7086), rgb(0x5a526c)], screen: rgb(0xe8b04a), art: { wood: rgb(0x3a2020), leaf: [rgb(0xff9ab8), rgb(0xffc4d2), rgb(0xf0789c)] } },
  natsu: { body: rgb(0x33302c), post: rgb(0xb8371f), tile: rgb(0x27504e), rail: rgb(0xb8371f), gold: rgb(0xe39a42), stone: [rgb(0x46545a), rgb(0x55656a), rgb(0x3a484c)], screen: rgb(0xd07c3a), art: { wood: rgb(0x33241a), leaf: [rgb(0x2f8a5c), rgb(0x4aa468), rgb(0x1f6a54)] } },
  aki: { body: rgb(0x4a2e22), post: rgb(0x7a4426), tile: rgb(0x40384e), rail: rgb(0x8a3a22), gold: rgb(0xf0b04a), stone: [rgb(0x6a5a5a), rgb(0x7c6a62), rgb(0x584c54)], screen: rgb(0xeaa83e), art: { wood: rgb(0x33201c), leaf: [rgb(0xd8402a), rgb(0xf0702c), rgb(0xb82c2c)] } },
  fuyu: { body: rgb(0x3a3440), post: rgb(0xa83a2c), tile: rgb(0x3c4a66), rail: rgb(0xa83a2c), gold: rgb(0xf0c060), stone: [rgb(0x74849e), rgb(0x8494ae), rgb(0x64748e)], screen: rgb(0xe8b04a), art: { wood: rgb(0x33241f), leaf: [rgb(0x2a6a5c), rgb(0xf4f8ff), rgb(0x1f5450)] }, snow: 0.24 },
  ten: { body: rgb(0x34386e), post: rgb(0x6a70b8), tile: rgb(0x262c62), rail: rgb(0x8c92d8), gold: rgb(0xf4cc7a), stone: [rgb(0x5a62a8), rgb(0x6a72b8), rgb(0x4c5498)], screen: rgb(0xd8b868), art: { wood: rgb(0x2a2450), leaf: [rgb(0x9aa4ff), rgb(0xd8dcff), rgb(0x6a78e0)] } },
  asa: { body: rgb(0x8a5a5e), post: rgb(0xd86a4a), tile: rgb(0x6a5a92), rail: rgb(0xe07a56), gold: rgb(0xffd27a), stone: [rgb(0xb098b0), rgb(0xc0a8bc), rgb(0xa088a4)], screen: rgb(0xf0c060), art: { wood: rgb(0x5a3430), leaf: [rgb(0x3f9a6c), rgb(0x66b878), rgb(0x2a7a5e)] } },
  mizu: { body: rgb(0x3c2c40), post: rgb(0xa83a34), tile: rgb(0x343c70), rail: rgb(0xb8433a), gold: rgb(0xf0b850), stone: [rgb(0x5a5876), rgb(0x6a6886), rgb(0x4c4a68)], screen: rgb(0xe8b04a), art: { wood: rgb(0x2a1c24), leaf: [rgb(0x2f7a8a), rgb(0x58a8b4), rgb(0x24566e)] } },
};

// ---- Building ----
// One slope of a roof runs from its eave (t = 0) to where the next storey stands (t = 1); u: from corner to corner.
function eaves(m: Mesher, S: Style, w: number, y: number, inner: number, rise: number, over: number) {
  const e = w / 2 + over, N = w > 7 ? 14 : 12, J = 4, dark = mix(S.tile, [0, 0, 0], 0.42), under = mix(S.body, S.post, 0.45), pan = mix(S.tile, [0, 0, 0], 0.18), hump = mix(S.tile, [1, 1, 1], 0.1), end = mix(S.tile, S.gold, 0.4);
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
      m.color(S.post).quad([a[0] - r, a[1] - h, a[2]], [a[0] + r, a[1] - h, a[2]], [b[0] + r, b[1] - h * 0.6, b[2]], [b[0] - r, b[1] - h * 0.6, b[2]]);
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
// The hall one flies down: red frames one after another, between them gold screens with a tree painted across them, mats
// and a dark polished way in the middle, lamps on the floor. Open at both ends.
function hall(m: Mesher, S: Style, W: number, pw: number, y: number, top: number, seed: number) {
  const R = rng(seed * 7 + 5), nb = 4, bay = (W * 2 - 0.2) / nb, z = (k: number) => W - 0.1 - k * bay, H = top - y, black: RGB = [0.05, 0.025, 0.03];
  const lac = mix(S.post, black, 0.74), mat = mix(rgb(0x76683e), S.screen, 0.3), hem = mix(S.tile, black, 0.5), gold = mix(mix(S.screen, S.gold, 0.3), rgb(0xb0602c), 0.32), red = mix(S.post, black, 0.28);
  const mid = Math.min(1.15, pw * 0.42);
  m.jitter = 0.03;
  // Floor and ceiling, bay by bay.
  for (let k = 0; k < nb; k++) {
    const [a, b] = [z(k), z(k + 1)];
    for (const q of [1, -1]) {
      const put = (x0: number, x1: number, c: RGB, g: number) => m.color(c, g).quad([Math.min(x0, x1), y, a], [Math.max(x0, x1), y, a], [Math.max(x0, x1), y, b], [Math.min(x0, x1), y, b]);
      put(q * pw, q * (mid + 0.14), mat, 0.05);
      put(q * (mid + 0.14), q * mid, hem, 0);
      // Polished: towards the far end it gives back the light from outside.
      put(q * mid, 0, mix(mix(S.body, black, 0.5), mix(S.tile, [1, 1, 1], 0.12), (k + 0.5) / nb * 0.55), 0.1);
      for (let c = 0; c < 2; c++) {
        const x0 = (q * pw * c) / 2, x1 = (q * pw * (c + 1)) / 2;
        m.color(lac, 0.1).quad([Math.min(x0, x1), top + 0.16, b], [Math.max(x0, x1), top + 0.16, b], [Math.max(x0, x1), top + 0.16, a], [Math.min(x0, x1), top + 0.16, a]);
        m.color(S.gold, 0.16).box(0.07, 0.08, bay, x1, top + 0.08, (a + b) / 2, { no: "fkt" });
      }
      m.color(S.gold, 0.16).box(pw, 0.07, 0.07, (q * pw) / 2, top + 0.09, (a + b) / 2, { no: "lrt" });
    }
  }
  // The screens. What is painted on them runs on from one to the next.
  for (const q of [1, -1]) {
    const wall = (y0: number, y1: number, k: number, c: RGB, g: number, tone: [number, number]) => {
      const f: [P3, P3, P3, P3] = [[q * pw, y0, z(k)], [q * pw, y0, z(k + 1)], [q * pw, y1, z(k + 1)], [q * pw, y1, z(k)]];
      if (q > 0) f.reverse();
      m.color(c, g).quad(...f, q > 0 ? [tone[1], tone[1], tone[0], tone[0]] : [tone[0], tone[0], tone[1], tone[1]]);
    };
    // Gold leaf, sheet by sheet: none quite like the next, bright where the lamps reach and deep under the ceiling.
    const across = 3, up = 5, y0 = y + 0.34, dy = (top + 0.16 - y0) / up, tint = (v: number) => 1.02 - 0.72 * v ** 1.25;
    for (let k = 0; k < nb; k++) {
      wall(y, y0, k, lac, 0, [1, 1]);
      for (let a = 0; a < across; a++)
        for (let b = 0; b < up; b++) {
          const w = 0.86 + R() * 0.24, z0 = z(k) - (a / across) * bay, z1 = z0 - bay / across, lo = tint(b / up) * w, hi = tint((b + 1) / up) * w, x = q * pw;
          const f: [P3, P3, P3, P3] = [[x, y0 + b * dy, z0], [x, y0 + b * dy, z1], [x, y0 + (b + 1) * dy, z1], [x, y0 + (b + 1) * dy, z0]];
          if (q > 0) f.reverse();
          m.color(gold, 0.16).quad(...f, q > 0 ? [hi, hi, lo, lo] : [lo, lo, hi, hi]);
        }
    }
    // Flat shapes a finger's breadth before the wall: d how far, so that none lies in another.
    let d = 0.012;
    const face = (ps: [number, number][], c: RGB, g = 0.26) => {
      d += 0.0016;
      const x = q * (pw - d), P = ps.map(([a, b]): P3 => [x, b, a]);
      const turn = ps.reduce((n, p, i) => n + p[0] * ps[(i + 1) % ps.length][1] - ps[(i + 1) % ps.length][0] * p[1], 0) > 0;
      if (turn === q > 0) P.reverse();
      m.color(c, g);
      for (let i = 1; i + 1 < P.length; i++) m.tri(P[0], P[i], P[i + 1]);
    };
    const pad = (a: number, b: number, rx: number, ry: number, c: RGB, g?: number, n = 9) => face(Array.from({ length: n }, (_, i): [number, number] => [a + Math.cos((i / n) * 6.283) * rx, b + Math.sin((i / n) * 6.283) * ry * (Math.sin((i / n) * 6.283) < 0 ? 0.55 : 1)]), c, g);
    const limb = (a: [number, number], b: [number, number], w0: number, w1: number) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
      face([[a[0] + nx * w0, a[1] + ny * w0], [a[0] - nx * w0, a[1] - ny * w0], [b[0] - nx * w1, b[1] - ny * w1], [b[0] + nx * w1, b[1] + ny * w1]], S.art.wood, 0.1);
    };
    const back = q > 0 === (seed % 2 === 0), Z = (t: number) => (back ? -1 : 1) * (W - 0.4) * (1 - 2 * t), Y = (t: number) => y + 0.36 + (H - 0.4) * t;
    // Bands of cloud, gold on gold, and a silver moon in one of them.
    for (let i = 0; i < 4; i++) pad(Z(0.12 + i * 0.27), Y(0.86 + R() * 0.08), 0.9 + R() * 0.5, 0.2, mix(S.gold, [1, 1, 1], 0.2), 0.26, 10);
    pad(Z(0.8), Y(0.72), 0.42, 0.42, rgb(0xf4f0e2), 0.4, 14);
    const path: [number, number][] = [[Z(0.06), Y(0)], [Z(0.14), Y(0.24)], [Z(0.24), Y(0.36)], [Z(0.4), Y(0.42)], [Z(0.55), Y(0.58)], [Z(0.72), Y(0.55)], [Z(0.9), Y(0.66)]];
    for (let i = 0; i + 1 < path.length; i++) limb(path[i], path[i + 1], 0.19 - i * 0.025, 0.165 - i * 0.025);
    const twig: [number, number, number][] = [[2, 0.1, 0.32], [3, 0.08, -0.2], [4, 0.06, 0.24], [5, 0.12, -0.18]];
    for (const [i, a, b] of twig) limb(path[i], [Z(0) + (path[i][0] - Z(0)) + (back ? 1 : -1) * a * W * 2, path[i][1] + b * H], 0.07, 0.03);
    for (let i = 0; i < 13; i++) {
      const n = 1 + Math.floor(R() * 6), p = path[n], x = p[0] + (R() - 0.5) * W * 0.5, h = Math.min(Y(0.93), Math.max(Y(0.12), p[1] + (R() - 0.32) * H * 0.5)), s = 0.34 + R() * 0.34, c = S.art.leaf[Math.floor(R() * S.art.leaf.length)];
      if (Math.abs(x) > W - 0.75) continue;
      pad(x, h, s, s * 0.5, mix(c, black, 0.3), 0.24);
      pad(x + 0.03, h + 0.05, s * 0.8, s * 0.36, c, 0.34);
    }
  }
  // The frames, and the lamps at their feet.
  for (let k = 0; k <= nb; k++) {
    const inner = k && k < nb;
    if (inner) {
      m.color(red).box(pw * 2, 0.24, 0.24, 0, top - 0.14, z(k), { no: "t" });
      m.color(S.gold).box(0.34, 0.27, 0.27, 0, top - 0.155, z(k), { no: "t" });
    }
    for (const q of [1, -1]) {
      if (inner) {
        m.color(red).box(0.22, H, 0.24, q * (pw - 0.06), y, z(k), { no: "tb" });
        m.color(S.gold).box(0.26, 0.13, 0.28, q * (pw - 0.06), y, z(k), { no: "b" }).box(0.26, 0.1, 0.28, q * (pw - 0.06), top - 0.3, z(k), { no: "tb" });
      }
      if (!inner || k % 2 === 0) continue;
      const x = q * (pw - 0.42);
      m.color(rgb(0xffd696), 0.95).box(0.3, 0.52, 0.3, x, y + 0.1, z(k), { no: "b" });
      m.color(black).box(0.36, 0.06, 0.36, x, y + 0.62, z(k)).box(0.36, 0.1, 0.36, x, y, z(k), { no: "b" });
      m.lamp([x - q * 0.25, y + 0.7, z(k)], 0.8, 3.6, [1, 0.66, 0.32], 0.5);
    }
  }
  m.jitter = 0.05;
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
function rampart(m: Mesher, S: Style, cx: number, w: number, h: number, i: number, o: { gate?: number; low?: number; flare?: number } = {}) {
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
function gate(m: Mesher, S: Style, i: number) {
  const s = GATE, W = s.w / 2 + 0.36, pw = paneW(s) / 2, top = SILL + PANE, DEEP = 3.2;
  rampart(m, S, s.cx, s.w, FOOT, i, { gate: pw * 2 + 0.9 });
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
type Part = "five" | "three" | "gate" | "plain" | "cap";
const PARTS: Record<Part, (m: Mesher, S: Style) => void> = {
  five: (m, S) => {
    rampart(m, S, FIVE[0].cx, FIVE[0].w + 1.5, FIVE[0].y0, 0, { flare: 0.7 });
    FIVE.forEach((s, i) => storey(m, S, s, i, i < 4 ? { inner: FIVE[i + 1].w / 2 + 0.66, rise: s.h - WALL + 0.02 } : { inner: 0.6, rise: 3.1 }));
    spire(m, S, FIVE[4].cx, FIVE[4].y0 + WALL + 3.1, 4);
  },
  three: (m, S) => {
    THREE_.forEach((s, i) => storey(m, S, s, 5 + i, i < 2 ? { inner: THREE_[i + 1].w / 2 + 0.66, rise: s.h - WALL + 0.02 } : { inner: 0.5, rise: 2.5 }));
    spire(m, S, THREE_[2].cx, THREE_[2].y0 + WALL + 2.5, 7, 0.78);
  },
  gate: (m, S) => gate(m, S, 8),
  plain: (m, S) => rampart(m, S, GATE.cx, GATE.w, FOOT, 8),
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

type Built = { geo: Record<Part, THREE.BufferGeometry>; halo: Record<Part, THREE.InstancedBufferGeometry> };
const KEPT = new Map<Country, Built>();
export class Rack {
  readonly group = new THREE.Group();
  readonly at = new THREE.Vector3();
  s = 0; // how far along the river its middle is
  keys: Key[] = [...ORDER];
  live = false;
  private turn = { value: new THREE.Vector2(1, 0) };
  private pos = { value: new THREE.Vector4() };
  private dim = { value: 0 };
  private rise = { value: 0 };
  // Of every storey: how brightly lit, how red, how green, how much it shakes.
  private floors = { value: ORDER.map(() => new THREE.Vector4(1, 0, 0, 0)) };
  private how: THREE.InstancedBufferAttribute;
  private cv = document.createElement("canvas");
  private tex: THREE.CanvasTexture;
  private mat: THREE.ShaderMaterial;
  private glow: THREE.ShaderMaterial;
  private parts = {} as Record<Part, THREE.Group>;
  private of: Country | null = null;
  private fall = 0;
  private quick = 1;
  private broken = ORDER.map(() => 0);
  private state: PaneState[] = ORDER.map(() => 0);
  private hot = ORDER.map(() => 0); // just touched
  private only = false; // the touched one alone keeps its light
  constructor(private e: Engine) {
    this.cv.width = this.cv.height = 1024;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.flipY = false;
    this.tex.generateMipmaps = true;
    this.tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.tex.anisotropy = 4;
    const own = { uRack: this.pos, uTurn: this.turn, uRise: this.rise, uFloor: this.floors };
    this.mat = e.paper(own);
    this.mat.vertexShader = COMMON + TOWER_VERT;
    this.glow = e.glow(TOWER_HALO, HALO_IN, own);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const mk = (n: string, f: (s: Storey, i: number) => number[]) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(ALL.flatMap(f)), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, a);
      return a;
    };
    mk("iAt", (s) => [s.cx, s.y0, SEAT[s.key].y - s.y0, s.w / 2 + (s.key === "ped" ? 0.3 : 0.02)]);
    mk("iSize", (s, i) => [paneW(s) / 2, PANE / 2, i, s.w]);
    this.how = mk("iHow", () => [0, 0, 0, 0]);
    const panes = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: COMMON + WINDOW_VERT, fragmentShader: COMMON + HAZE + WINDOW_FRAG, uniforms: { ...e.u, ...own, uSigns: { value: this.tex }, uDim: this.dim } }));
    panes.frustumCulled = false;
    for (const p of Object.keys(PARTS) as Part[]) this.group.add((this.parts[p] = new THREE.Group()));
    this.group.add(panes);
    this.group.visible = false;
  }
  // Built the first time it is wanted; both towers' halves share it.
  dress(c: Country) {
    if (this.of === c) return;
    this.of = c;
    let b = KEPT.get(c);
    if (!b) {
      b = { geo: {}, halo: {} } as Built;
      for (const p of Object.keys(PARTS) as Part[]) {
        const m = new Mesher(rng(17));
        PARTS[p](m, STYLE[c]);
        const raw = m.raw();
        b.geo[p] = toGeo(raw);
        const lit = raw.lamps.filter((l) => l.s > 0), h = this.e.halos(lit, { value: 0 });
        (h.material as THREE.Material).dispose();
        b.halo[p] = h.geometry as THREE.InstancedBufferGeometry;
      }
      KEPT.set(c, b);
    }
    for (const p of Object.keys(PARTS) as Part[]) {
      const a = new THREE.Mesh(b.geo[p], this.mat), h = new THREE.Mesh(b.halo[p], this.glow);
      h.renderOrder = 60;
      a.frustumCulled = h.frustumCulled = false;
      this.parts[p].clear();
      this.parts[p].add(a, h);
    }
  }
  // labels: what each is, for this verb. keys: the windows there are this time.
  set(s: number, labels: Record<Key, string>, keys: Key[] = ORDER, blank = false, o: { c?: Country; quick?: boolean } = {}) {
    this.dress(o.c ?? "haru");
    this.s = s;
    this.live = true;
    this.hang(keys);
    this.rise.value = 0;
    this.quick = o.quick ? 2.3 : 1;
    this.fall = 0;
    const z = -s, m = wayD(z), l = 1 / Math.hypot(1, m);
    this.at.set(wayX(z), 0, z);
    this.pos.value.set(this.at.x, 0, z, 0);
    this.turn.value.set(l, m * l);
    this.broken.fill(0);
    this.state.fill(0);
    this.hot.fill(0);
    this.only = false;
    this.floors.value.forEach((f) => f.set(1, 0, 0, 0));
    this.label(labels, blank);
    this.group.visible = true;
  }
  hang(keys: Key[]) {
    this.keys = keys;
    const b = BLACK.some((k) => keys.includes(k)), p = keys.includes("ped");
    this.parts.three.visible = b;
    this.parts.gate.visible = p;
    this.parts.plain.visible = b && !p;
    this.parts.cap.visible = p && !b;
  }
  label(labels: Record<Key, string>, blank = false) {
    const g = this.cv.getContext("2d")!, S = 256;
    g.fillStyle = "#000";
    g.fillRect(0, 0, 1024, 1024);
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    ORDER.forEach((k, i) => {
      if (blank) return;
      const t = labels[k], x = (i % 4) * S + S / 2, y = Math.floor(i / 4) * S + S / 2;
      g.save();
      g.beginPath();
      g.rect(x - S / 2, y - S / 2, S, S);
      g.clip();
      g.translate(x, y);
      g.scale(1, -1); // the picture is laid in bottom up
      const fs = t.replace("−", "").length > 1 ? 122 : 226;
      g.font = `700 ${fs}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Noto Serif CJK JP",serif`;
      g.fillText(t.replace("−る", "る"), 0, fs * 0.04);
      if (t === "−る") {
        const w = fs * 0.5;
        g.lineWidth = 17;
        g.strokeStyle = "#fff";
        g.beginPath();
        g.moveTo(-w, 8);
        g.lineTo(w, -12);
        g.stroke();
      }
      g.restore();
    });
    this.tex.needsUpdate = true;
  }
  mark(k: Key, s: PaneState) {
    const i = ORDER.indexOf(k);
    if (s === 2) this.floors.value[i].w = 1;
    this.state[i] = s;
  }
  clear() {
    this.state.fill(0);
    this.only = false;
  }
  // Under the finger, at once: the paper is pressed in and flares up. alone: the rest of the tower goes dark for it.
  touch(k: Key, alone = false) {
    this.hot[ORDER.indexOf(k)] = 1;
    this.only = alone;
    if (alone) ORDER.forEach((o, i) => o !== k && (this.floors.value[i].x *= 0.6));
  }
  dimmed(k: number) {
    this.dim.value = k;
  }
  tear(k: Key) {
    this.broken[ORDER.indexOf(k)] = 0.001;
  }
  // The middle of a window in the world.
  where(k: Key): P3 {
    const s = SEAT[k], t = this.turn.value;
    return [this.at.x + s.x * t.x + s.z * t.y, s.y, this.at.z - s.x * t.y + s.z * t.x];
  }
  // It folds itself away.
  drop() {
    this.live = false;
    this.fall = Math.max(this.fall, 0.001);
  }
  hide() {
    this.group.visible = false;
    this.live = false;
  }
  get up() {
    return this.rise.value;
  }
  update(dt: number) {
    if (!this.group.visible) return;
    if (this.fall > 0) {
      this.fall = Math.min(1, this.fall + dt * 2.6);
      this.rise.value = Math.min(this.rise.value, 1 - this.fall);
      if (this.fall >= 1) return this.hide();
    } else this.rise.value = Math.min(1, this.rise.value + dt * 0.85 * this.quick);
    ORDER.forEach((k, i) => {
      if (this.broken[i] > 0) this.broken[i] = Math.min(1, this.broken[i] + dt * 4.5);
      const st = this.state[i], f = this.floors.value[i], to = (v: number, w: number, q = 7) => w + (v - w) * Math.exp(-q * dt);
      f.x = to(f.x, st === 1 ? 2 : st === 2 ? 0.3 : st === 3 ? 1.5 : st === 4 ? 2.1 : this.only ? 0.32 : 1 - this.dim.value * 0.6);
      this.hot[i] = Math.max(0, this.hot[i] - dt * 3.4);
      f.y = to(f.y, st === 2 ? 1 : 0);
      f.z = to(f.z, st === 3 ? 1 : 0);
      f.w = to(f.w, 0, 5);
      this.how.setXYZW(i, i, this.keys.includes(k) ? 1 : 0, this.hot[i], this.broken[i]);
    });
    this.how.needsUpdate = true;
  }
}
const TOWER_HALO = /* glsl */ `
in vec4 at; in vec4 tint; uniform vec3 uCam; uniform vec4 uRack; uniform vec2 uTurn; uniform float uRise; out vec2 vQ; out vec3 vC; out vec3 vW;
void main(){ vec3 l=at.xyz; l.xz=mat2(uTurn.x,-uTurn.y,uTurn.y,uTurn.x)*l.xz; vec3 q=l+uRack.xyz; float on=smoothstep(.75,1.,uRise*1.9-at.y*.034); vQ=position.xy; vW=q;
  vC=tint.rgb*on*(.92+.08*sin(uT*6.+at.x*4.+at.y)); vec4 v=viewMatrix*vec4(q,1.); float d=-v.z; v.xy+=position.xy*at.w*(1.+d*.006)*step(.01,on); v.z+=.4; gl_Position=projectionMatrix*v; vC*=smoothstep(1.5,7.,d); }`;
const HALO_IN = /* glsl */ `
in vec2 vQ; in vec3 vC; in vec3 vW; out vec4 o; uniform float uClip;
void main(){ if(uClip>.5&&vW.y<0.) discard; float r=length(vQ); if(r>1.) discard; float a=pow(max(1.-r,0.),2.6)*.5+pow(max(1.-r*3.2,0.),2.)*.7; int i=-vW.z>uDoor?15:0; float d=distance(vW,uCam); a*=1.-airOf(i,vW,d)*.75; o=vec4(vC*a*AIR(i).z,0.); }`;
