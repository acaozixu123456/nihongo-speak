// The mountain of 登天: a needle of rock with a flat top for the towers, water falling down its front, smaller ones about it.
import { GROW, LAND, Mesher, mix, rgb, rng, smooth, type P3 } from "./kit";
import { LONG, page, type Country } from "./land";
import * as T from "./things";

export const LEVELS = [0, 46, 106] as const; // how high the towers stand
export const CLOUD = LEVELS[2];
export const NEEDLE = 9; // asked of the folding of pages in place of the number of one
const pick = <X>(R: () => number, a: X[]) => a[Math.floor(R() * a.length)];

type Look = { stone: number[]; top: number[]; tree: (m: Mesher, h: number) => void; snow?: boolean };
const crown = (bark: number, cols: number[], inner: number) => (m: Mesher, h: number) => T.crownTree(m, h, rgb(bark), cols.map(rgb), rgb(inner), 5, h < 3.6 ? 30 : 44, h < 3.6 ? 0.46 : 0.56);
const LOOKS: Partial<Record<Country, Look>> = {
  haru: { stone: [0xa294b4, 0xb09cb6, 0x9088ac, 0xc0a8be], top: [0x7d8f74, 0x8c9a80, 0x9c8f92], tree: crown(0x4a3036, [0xffc9d6, 0xffb0c4, 0xffdfe6, 0xff9ab4], 0xe88aa6) },
  natsu: { stone: [0x5c8684, 0x6a9488, 0x4e747e, 0x7aa48e], top: [0x3f8a5c, 0x54a066, 0x2f7450], tree: (m, h) => T.cedar(m, h * 1.35, h * 0.34, rgb(0x2f7a5a), { tiers: 5 }) },
  aki: { stone: [0x96808a, 0xa88c80, 0x80728e, 0xba9c88], top: [0xb0602e, 0xc9823a, 0xd49a44], tree: crown(0x3e2a2c, [0xe8341c, 0xf2581e, 0xffb52e, 0xff8a2a], 0xa82a18) },
  fuyu: { stone: [0x8098c4, 0x90a8d0, 0x6c86b6, 0xa8bcdc], top: [0xf2f7ff, 0xe6efff, 0xffffff], tree: (m, h) => T.cedar(m, h * 1.35, h * 0.36, rgb(0x2c5a6c), { tiers: 5, snow: 1 }), snow: true },
};
export const climbs = (c: Country) => !!LOOKS[c];

const TAU = Math.PI * 2;
const RX = 18.5, RZ = 14, MID: [number, number] = [-1.5, -1]; // its flat top, half across and half deep; where its middle is
const SHELVES = [0, 9.5, 19, 28, 37]; // the rock lies in layers, each jutting out over the one above it
const GORGE = 0.2; // half the angle of the cleft in front that the water falls down
// How far out the rock goes at an angle and a height, against its flat top.
function out(a: number, y: number): number {
  const rib = 1 + 0.085 * Math.sin(5 * a + 1.2) + 0.06 * Math.sin(9 * a + 4.1) + 0.04 * Math.sin(17 * a + 0.4) + 0.03 * Math.sin(27 * a + 2);
  const wide = 0.9 + 0.5 * Math.max(0, 1 - (y + 4) / 26) ** 1.7 + 0.1 * smooth(26, 44, y);
  const k = SHELVES.findLastIndex((h) => y > h + 0.1), h0 = SHELVES[Math.max(0, k)], h1 = SHELVES[k + 1] ?? 46;
  const deep = h1 === 46 ? 0.02 : 0.02 + 0.13 * Math.max(0, Math.sin(3 * a + k * 2.1) * 0.6 + Math.sin(7 * a + k * 4.7) * 0.4 + 0.15);
  const edge = Math.abs(((a + Math.PI * 9) % TAU) - Math.PI);
  return 0.93 + (wide * rib + deep * Math.max(0, Math.min(1, (y - h0) / (h1 - h0))) ** 2 - 0.93) * smooth(GORGE, GORGE + 0.16, edge);
}
const place = (a: number, y: number, more = 0): P3 => [MID[0] + Math.sin(a) * (RX * out(a, y) + more), y, MID[1] + Math.cos(a) * (RZ * out(a, y) + more)];
// The way up winds round it twice and a half, and comes out on top to the left.
const WAY = { from: -0.75 - 2.5 * TAU, to: -0.75, low: 2.6, high: 45.7 };
const wayAt = (a: number) => WAY.low + (WAY.high - WAY.low) * ((a - WAY.from) / (WAY.to - WAY.from));

function rock(m: Mesher, k: Look) {
  const R = m.rnd, S = 60, stone = k.stone.map(rgb), top = k.top.map(rgb), dark = rgb(0x20243c);
  const rows: [number, boolean][] = [[-4, false]];
  SHELVES.forEach((h, i) => {
    const next = SHELVES[i + 1] ?? 45.9;
    if (i) rows.push([h + 0.3, true]);
    for (const q of [0.34, 0.68, 1]) rows.push([h + (next - h) * q, false]);
  });
  const jog = rows.map(([, flat]) => Array.from({ length: S }, () => (flat ? [0, 0] : [(R() - 0.5) * 0.5, (R() - 0.5) * 1.3])));
  const last = rows.length - 1;
  const at = (i: number, j: number): P3 => {
    const q = ((i % S) + S) % S, a = (q / S) * TAU, [y, flat] = rows[j], e = j && j < last && !flat && SHELVES.every((h) => Math.abs(h - y) > 0.4) ? 1 : 0;
    return place(a, y + jog[j][q][1] * e + (j === last ? jog[j][q][1] * 0.25 : 0), jog[j][q][0] * e);
  };
  m.obj(0, 0, 0, 0, LAND);
  m.jitter = 0.1;
  for (let j = 0; j < last; j++)
    for (let i = 0; i < S; i++) {
      const [A, B, C, D] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], a = ((i + 0.5) / S) * TAU, u = rows[j][0] / 46;
      if (rows[j + 1][1]) {
        // The top of a layer: what grows there.
        m.color(mix(pick(R, top), pick(R, stone), k.snow ? 0 : 0.2 + R() * 0.3)).quad(A, B, C, D);
        continue;
      }
      const wet = Math.abs(((a + Math.PI) % TAU) - Math.PI) < GORGE + 0.03, fold = (out(a, rows[j][0]) - (out(a - 0.11, rows[j][0]) + out(a + 0.11, rows[j][0])) / 2) * 9;
      let c = mix(pick(R, stone), dark, Math.min(0.55, Math.max(0, 0.08 - fold * 0.5 + 0.16 * (1 - u))));
      if (wet) c = mix(c, rgb(0x26304e), 0.6);
      else if (R() < 0.1 + 0.12 * u) c = mix(c, pick(R, top), 0.55);
      m.color(c);
      if ((i + j) % 2) m.tri(A, B, C).tri(A, C, D);
      else m.tri(A, B, D).tri(B, C, D);
    }
  // The top, in rings, with what lies on it.
  const ring = (i: number, r: number): P3 => {
    const p = at(i, last), h = r > 0.9 ? p[1] : 46 - (r > 0.7 ? 0.06 * Math.sin(i * 2.3) + 0.04 : 0);
    return [MID[0] + (p[0] - MID[0]) * r, h, MID[1] + (p[2] - MID[1]) * r];
  };
  const rs = [1, 0.86, 0.62, 0.34];
  m.jitter = 0.03;
  rs.forEach((r, j) => {
    for (let i = 0; i < S; i++) {
      // In patches, not in rays.
      const q = ring(i, r), u = 0.5 + 0.28 * Math.sin(q[0] * 0.46 + 1) + 0.22 * Math.sin(q[2] * 0.6 + q[0] * 0.2);
      m.color(mix(mix(top[0], top[1], u), j ? top[2] : stone[i % 4], j ? 0.3 * (1 - u) : 0.4));
      if (j + 1 < rs.length) m.quad(ring(i, r), ring(i + 1, r), ring(i + 1, rs[j + 1]), ring(i, rs[j + 1]));
      else m.tri(ring(i, r), ring(i + 1, r), [MID[0], 46, MID[1]]);
    }
  });
}
// Where the water comes from: a spring between stones, that runs over the edge.
function spring(m: Mesher, k: Look, lip: number) {
  const R = m.rnd, X = MID[0], stone = k.stone.map(rgb), z0 = 8.6, rx = 3.1, rz = 1.7, w = 1.9;
  m.obj(0, 0, 0, 0, LAND);
  m.jitter = 0.03;
  const c = k.snow ? rgb(0xa8d0f4) : rgb(0xb0b4e8), y = 46.07;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU, b = ((i + 1) / 14) * TAU, p = (t: number): P3 => [X + Math.sin(t) * rx, y, z0 + Math.cos(t) * rz];
    m.color(c, 0.34).tri(p(a), p(b), [X, y, z0], [0.8, 0.8, 1.1]);
  }
  m.quad([X - w, y - 0.02, lip + 0.1], [X + w, y - 0.02, lip + 0.1], [X + w * 0.7, y - 0.01, z0 + 1], [X - w * 0.7, y - 0.01, z0 + 1]);
  m.jitter = 0.1;
  for (let i = 0; i < 17; i++) {
    const a = 0.62 + (i / 16) * (TAU - 1.24), r = 0.34 + R() * 0.4;
    m.color(mix(pick(R, stone), rgb(0xffffff), k.snow ? 0.5 : 0.08)).lump(X + Math.sin(a) * (rx + 0.25), y + 0.02, z0 + Math.cos(a) * (rz + 0.25), r, r * 0.7, 0.24, 1);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.color(pick(R, stone)).lump(X + s * (w + 0.35 + R() * 0.2), y - 0.05, z0 + 1.6 + (i / 3) * (lip - z0 - 1.7), 0.3 + R() * 0.3, 0.26 + R() * 0.2, 0.24, 1);
}
// A path on a ledge, a lamp every few steps, and a red bridge wherever it meets the water.
function climbing(m: Mesher, k: Look) {
  const R = m.rnd, stone = k.stone.map(rgb), n = 190, step = (WAY.to - WAY.from) / n, red = rgb(0xc8402c), G = GORGE + 0.17;
  const off = (a: number) => Math.abs(((a + Math.PI * 9) % TAU) - Math.PI);
  // Over the cleft it goes straight from one shoulder to the other, a little arched, clear of the water.
  const mid = (a: number, side: number): P3 => {
    const e = off(a), y = wayAt(a);
    if (e >= G) return place(a, y, side);
    const near = Math.round(a / TAU) * TAU, A = place(near - G, wayAt(near - G), side), B = place(near + G, wayAt(near + G), side), t = (a - near + G) / (2 * G), h = Math.sin(t * Math.PI);
    return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t + h * 0.9, A[2] + (B[2] - A[2]) * t + h * 2.4];
  };
  m.obj(0, 0, 0, 0, LAND);
  m.jitter = 0.08;
  for (let i = 0; i < n; i++) {
    const a = WAY.from + i * step, b = a + step, over = off(a + step / 2) < G, wide = over ? 0.9 : 1.15, low = over ? 0.3 : 0.9;
    const [I, J, O, P] = [mid(a, over ? -0.7 : -1.1), mid(b, over ? -0.7 : -1.1), mid(a, wide), mid(b, wide)], down = (p: P3, q = low): P3 => [p[0], p[1] - q, p[2]];
    m.color(over ? mix(red, rgb(0x5a2a2a), 0.35) : mix(pick(R, stone), rgb(0xffffff), k.snow ? 0.6 : 0.16)).quad(O, P, J, I);
    m.color(over ? red : pick(R, stone)).quad(down(O), down(P), P, O, [0.7, 0.7, 1, 1]).quad(down(I), down(J), down(P), down(O), [0.6, 0.6, 0.6, 0.6]);
    if (over) {
      const up = (p: P3, h: number): P3 => [p[0], p[1] + h, p[2]];
      for (const h of [0.55, 0.95]) m.color(red).stick(up(O, h), up(P, h), 0.055, 0.055, 4);
      if (i % 2) m.stick(O, up(O, 1.05), 0.07, 0.07, 4);
    }
    if (i % 3 || i < 2 || i > n - 4) continue;
    const [x, y, z] = mid(a, wide - 0.15), h = over ? 1.15 : 0.9;
    m.color(rgb(0x3a2a2c)).stick([x, y - 0.1, z], [x, y + h, z], 0.06, 0.05, 4);
    m.color(rgb(0xffcf8a), 0.95).box(0.32, 0.4, 0.32, x, y + h, z, { no: "b" });
    m.color(rgb(0x3a2a2c)).box(0.46, 0.08, 0.46, x, y + h + 0.4, z);
    m.lamp([x, y + h + 0.2, z], 1.25, 9.5, T.WARM, 0.75);
  }
}
// The smaller ones about it, so that it is not the only one of its kind.
function stack(m: Mesher, k: Look, x: number, z: number, r: number, h: number, n: number) {
  const R = m.rnd, S = 15, stone = k.stone.map(rgb), top = k.top.map(rgb), rows = [-4, h * 0.2, h * 0.42, h * 0.44, h * 0.7, h * 0.72, h], w = [1.6, 1.24, 1.12, 0.94, 1.04, 0.88, 1];
  const ribs = Array.from({ length: S }, () => 0.84 + R() * 0.3);
  const at = (i: number, j: number): P3 => {
    const q = ((i % S) + S) % S, a = (q / S) * TAU, g = w[j] * ribs[q] * r;
    return [x + Math.sin(a) * g, rows[j] + Math.sin(q * 3.1 + n) * 0.3, z + Math.cos(a) * g];
  };
  m.obj(0, 0, 0, 0, LAND);
  m.jitter = 0.1;
  for (let j = 0; j + 1 < rows.length; j++)
    for (let i = 0; i < S; i++) {
      const shelf = j === 2 || j === 4;
      m.color(shelf ? pick(R, top) : mix(pick(R, stone), rgb(0x20243c), 0.22 - 0.2 * (j / 6)));
      const [A, B, C, D] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      if ((i + j) % 2) m.tri(A, B, C).tri(A, C, D);
      else m.tri(A, B, D).tri(B, C, D);
    }
  for (let i = 0; i < S; i++) m.color(pick(R, top)).tri(at(i, rows.length - 1), at(i + 1, rows.length - 1), [x, h + 0.1, z]);
}
function mountain(c: Country): Mesher {
  const k = LOOKS[c]!, m = new Mesher(rng(61)), R = m.rnd, H = LEVELS[1], X = MID[0], lip = MID[1] + RZ * 0.93;
  rock(m, k);
  spring(m, k, lip);
  climbing(m, k);
  const small: [number, number, number, number][] = [[-34, -17, 6.4, 31], [28, -27, 7.4, 37], [34, 7, 4.8, 20], [-29, 15, 4.2, 14]];
  small.forEach(([x, z, r, h], n) => {
    stack(m, k, x, z, r, h, n);
    for (let i = 0; i < 4; i++) {
      const a = (n === 1 ? 2.4 : 0) + (i / 4) * (n === 1 ? 4 : TAU) + R(), q = r * (0.5 + R() * 0.2);
      m.obj(x + Math.sin(a) * q, h - 0.35, z + Math.cos(a) * q, R() * 6, GROW);
      k.tree(m, 3 + R() * 1.6);
    }
  });
  m.obj(28, 36.9, -23.4, 0.3, GROW);
  T.torii(m, 4.6, 5.2, 0.3, { snow: k.snow ? 0.2 : 0 });
  for (const s of [-1, 1]) {
    m.obj(28 + s * 3.4, 36.9, -22, 0, GROW);
    T.stoneLantern(m, 0.9, k.snow ? 0.12 : 0);
  }
  // Trees to both sides of the towers, never before a window nor in the way of who comes out at the back.
  for (let i = 0; i < 15; i++) {
    const a = 0.95 + (i / 14) * (TAU - 1.9), q = 0.8 + R() * 0.1, x = X + Math.sin(a) * RX * q, z = MID[1] + Math.cos(a) * RZ * q;
    if (Math.abs(x - X) < 12.4) continue;
    m.obj(x, H - 0.3, z, R() * 6, GROW);
    k.tree(m, 4 + R() * 2.2);
  }
  // And some that found a ledge to stand on, where the path doesn't pass.
  for (let i = 0, n = 0; i < 90 && n < 17; i++) {
    const s = 1 + Math.floor(R() * 4), a = (R() - 0.5) * 4.4, y = SHELVES[s];
    const deep = out(a, y - 0.01) - out(a, y + 0.3), off = Math.min(...[-3, -2, -1, 0].map((t) => (a + t * TAU > WAY.from && a + t * TAU < WAY.to ? Math.abs(wayAt(a + t * TAU) - y - 1) : 99)));
    if (deep < 0.05 || off < 3.6 || Math.abs(a) < 0.5) continue;
    const p = place(a, y + 0.3, (deep * RZ) / 2);
    m.obj(p[0], y - 0.35, p[2], R() * 6, GROW);
    k.tree(m, 2.4 + R() * 1.5);
    n++;
  }
  for (const s of [-1, 1]) {
    m.obj(X + s * 5.2, H - 0.1, 9.6, 0, GROW);
    T.stoneLantern(m, 0.95, k.snow ? 0.12 : 0);
  }
  // It breaks on a step half way down.
  m.obj(0, 0, 0, 0, LAND);
  for (let i = 0; i < 7; i++) m.color(mix(pick(R, k.stone.map(rgb)), rgb(0x26304e), 0.4)).lump(X + (i - 3) * 0.95, 23.2 + Math.abs(i - 3) * 0.25, lip + 0.3, 0.9 + R() * 0.4, 0.8, 0.22, 1);
  m.falls.push({ x: X, y0: 23.6, y1: H + 0.02, z: lip + 0.12, w: 3.7, yaw: 0 }, { x: X, y0: 0, y1: 24, z: lip + 1.1, w: 5.4, yaw: 0 });
  return m;
}
// A page of a country, or its mountain.
export const folded = (c: Country, kind: number) => (kind === NEEDLE ? mountain(c).raw() : page(c, kind).raw(LONG));
