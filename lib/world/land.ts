// The stretches of country the river runs through. Each is a page of the book: a piece of land that joins on to
// itself, folded once and laid down again and again.
import { GROW, HINGE, LAND, Mesher, hills, mix, rgb, rng, smooth, type P3, type RGB } from "./kit";
import * as T from "./things";

export const LONG = 96; // metres in a page
type Ground = (x: number, z: number) => number;

// Ground on both sides of the river: a sheet folded into slopes. xs: the creases, from the water's edge out. Gives the
// height of the folded sheet itself, which on a wide face is not that of the slope it follows.
function lay(m: Mesher, g: Ground, xs: number[], rows: number, c: (x: number, y: number, z: number, steep: number) => RGB, o: { wall?: RGB; wallTop?: number } = {}): Ground {
  const strips = new Map<string, [P3, P3, P3][]>();
  m.obj(0, 0, 0, 0, LAND);
  m.jitter = 0.07;
  const st = LONG / rows;
  for (const s of [1, -1])
    for (let i = 0; i + 1 < xs.length; i++)
      for (let j = 0; j < rows; j++) {
        // Creases wander, but only inside the page.
        const wob = (a: number, b: number) => (a === 0 || a === xs.length - 1 ? 0 : (((a * 7.3 + (((b % rows) + rows) % rows) * 3.7) % 1) - 0.5) * Math.min(4, (xs[a] - xs[a - 1]) * 0.5));
        const pt = (a: number, b: number): P3 => {
          const x = (xs[a] + wob(a, b)) * s, z = -b * st;
          return [x, g(x, z), z];
        };
        const A = pt(i, j), B = pt(i + 1, j), C = pt(i + 1, j + 1), D = pt(i, j + 1);
        const put = (p: P3, q: P3, r: P3) => {
          const y = (p[1] + q[1] + r[1]) / 3, sl = Math.max(p[1], q[1], r[1]) - Math.min(p[1], q[1], r[1]);
          const key = `${s}${j}`;
          strips.set(key, [...(strips.get(key) ?? []), [p, q, r]]);
          m.color(c((p[0] + q[0] + r[0]) / 3, y, (p[2] + q[2] + r[2]) / 3, sl / (xs[i + 1] - xs[i])));
          if (s > 0) m.tri(p, q, r);
          else m.tri(r, q, p);
        };
        if ((i + j) % 2) (put(A, B, C), put(A, C, D));
        else (put(A, B, D), put(B, C, D));
      }
  if (o.wall) {
    m.jitter = 0.12;
    const top = o.wallTop ?? 1.5, n = rows * 2, e = LONG / n;
    for (const s of [1, -1])
      for (let j = 0; j < n; j++)
        for (let k = 0; k < 2; k++) {
          const y0 = k ? top * 0.5 : -0.6, y1 = k ? top : top * 0.5, x0 = (xs[0] - (k ? 0.16 : 0.34)) * s, x1 = (xs[0] - (k ? 0 : 0.16)) * s, z0 = -j * e, z1 = -(j + 1) * e;
          m.color(o.wall);
          const q: [P3, P3, P3, P3] = [[x0, y0, z1], [x0, y0, z0], [x1, y1, z0], [x1, y1, z1]];
          if (s < 0) q.reverse();
          m.quad(...q, k ? [0.92, 0.92, 1.05, 1.05] : [0.6, 0.6, 0.9, 0.9]);
        }
  }
  m.jitter = 0.05;
  return (x, z) => {
    const zz = ((z % LONG) - LONG) % LONG;
    let y = -1e9;
    for (const [A, B, C] of strips.get(`${x < 0 ? -1 : 1}${Math.min(rows - 1, Math.floor(-zz / st))}`) ?? []) {
      const d = (B[2] - C[2]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[2] - C[2]), u = ((B[2] - C[2]) * (x - C[0]) + (C[0] - B[0]) * (zz - C[2])) / d, v = ((C[2] - A[2]) * (x - C[0]) + (A[0] - C[0]) * (zz - C[2])) / d;
      if (u >= -1e-3 && v >= -1e-3 && u + v <= 1.001) y = Math.max(y, u * A[1] + v * B[1] + (1 - u - v) * C[1]);
    }
    return y > -1e8 ? y : g(x, z);
  };
}
const pick = <A,>(R: () => number, a: A[]) => a[Math.floor(R() * a.length)];

// What already stands in a page, so that nothing grows through anything else.
type Spot = [number, number];
function plot() {
  // The posts of the drums, which stand every eight metres at most.
  const had: [number, number, number][] = Array.from({ length: LONG / 8 + 1 }, (_, i) => [-1, 1].map((s): [number, number, number] => [s * 5.95, -i * 8, 0.3])).flat();
  const take = (x: number, z: number, r: number) => void had.push([x, z, r]);
  const free = (x: number, z: number, r: number) => had.every(([a, b, q]) => Math.hypot(x - a, z - b) > r + q);
  // The first of a few tries that is free. Not one: then nothing is put there.
  const find = (r: number, at: (k: number) => Spot, tries = 14): Spot | null => {
    for (let k = 0; k < tries; k++) {
      const [x, z] = at(k);
      if (z < -0.2 && z > -LONG + 0.2 && free(x, z, r)) return take(x, z, r), [x, z];
    }
    return null;
  };
  return { take, free, find };
}
// The lowest ground under a foot r wide, so that on a slope no edge of it is in the air.
const low = (g: Ground, x: number, z: number, r: number) => Math.min(g(x, z), g(x + r, z), g(x - r, z), g(x, z + r), g(x, z - r));

// Where in a page something already spans the river, so nothing else is put there.
export const SPANS: Record<string, [number, number][][]> = {
  haru: [[[40, 56]], [], []], natsu: [[], [], []], aki: [[[50, 62]], [], []], fuyu: [[[44, 56]], [], [[40, 52]]], ten: [[], [], []], asa: [[], [], []], mizu: [[], [], []], umi: [[], [], []],
};

// ---- Spring: a town on the water ----
export function haru(seed: number, kind: number): Mesher {
  const m = new Mesher(rng(seed)), R = m.rnd, n1 = hills(77);
  const E = 10;
  const slope: Ground = (x, z) => {
    const a = Math.abs(x);
    return 1.5 + smooth(23, 60, a) * (9 + 9 * n1(a * Math.sign(x), z, 34, LONG)) + smooth(60, 150, a) * 34 * (0.45 + n1(x + 300, z, 48, LONG));
  };
  const grass = [rgb(0x6f7f6a), rgb(0x857a86), rgb(0x9b7f8e)];
  const g = lay(m, slope, [E, 14.6, 23, 32, 43, 58, 78, 104, 150], 12, (x, y, z, sl) => (Math.abs(x) < 15 ? rgb(0xa08a86) : mix(pick(R, grass), rgb(0x5a5678), Math.min(1, sl * 0.8))), { wall: rgb(0x7d7484) });
  const woods = [rgb(0x4d322c), rgb(0x5d3b30), rgb(0x3d2a2c)], walls = [rgb(0xe9d9c2), rgb(0xd9c3ae), rgb(0xf0e6d6), rgb(0x7a4a3a)];
  const tiles = [rgb(0x48507c), rgb(0x3d4468), rgb(0x5a5078), rgb(0x40566e)], cloth = [rgb(0x24407c), rgb(0xb83a2c), rgb(0x2c6a62), rgb(0x6a3a7c)];
  const style = (): T.HouseStyle => ({ wall: pick(R, walls), wood: pick(R, woods), tile: pick(R, tiles), cloth: pick(R, cloth), lit: 0.62 + R() * 0.3 });
  const pink = [rgb(0xffc9d6), rgb(0xffb0c4), rgb(0xffdfe6), rgb(0xff9ab4), rgb(0xffeef2)];
  const P = plot();
  const lines = kind === 0 ? [] : kind === 1 ? [-30, -72] : [-20, -52, -82];
  if (kind === 0) for (const s of [-1, 1]) (P.take(s * 11.6, -48, 3.4), P.take(s * 8.1, -48, 3));
  for (const zz of lines) for (const s of [-1, 1]) P.take(s * 10.7, zz, 1.2);
  // The street on each bank.
  for (const s of [-1, 1]) {
    let z = -2 - R() * 2;
    while (z > -LONG + 9.5) {
      const w = 5.4 + R() * 3;
      if (R() < 0.8) {
        const d = 6.4 + R() * 1.4;
        m.obj(s * (15.4 + d / 2), 1.5, z - w / 2, s < 0 ? Math.PI / 2 : -Math.PI / 2, HINGE);
        T.machiya(m, w, d, style(), R() < 0.8);
        P.take(s * (15.4 + d / 2), z - w / 2, w / 2 + 1);
        z -= w + 1.5 + R() * 0.4;
      } else {
        m.obj(s * 19.4, 1.4, z - 3.4, R() * 6, GROW);
        T.crownTree(m, 6.4 + R(), rgb(0x4a3036), pink, rgb(0xe88aa6), 6, 95, 0.44);
        P.take(s * 19.4, z - 3.4, 3);
        z -= 7.4;
      }
    }
    for (let i = 0; i < 6; i++) {
      const at = P.find(0.7, (k) => [s * 10.9, -5 - i * 16 - (s > 0 ? 7 : 0) - k * 1.3]);
      if (!at) continue;
      m.obj(at[0], 1.5, at[1], 0, GROW);
      T.stoneLantern(m, 0.95);
    }
    // Blossom leaning out over the water, lit from under by the stone lanterns.
    for (let i = 0; i < 3; i++) {
      const at = P.find(2.2, () => [s * 11.9, -8 - i * 31 - R() * 14 - (s > 0 ? 10 : 0)]);
      if (!at) continue;
      m.obj(at[0], 1.5, at[1], R() * 6, GROW);
      T.crownTree(m, 6.4 + R() * 1.6, rgb(0x4a3036), pink, rgb(0xe88aa6), 7, 100, 0.42);
    }
    // Houses climbing the hill behind.
    for (let i = 0; i < 8; i++) {
      const at = P.find(5.4, () => [s * (31 + R() * 46), -6 - i * 11 - R() * 5]);
      if (!at) continue;
      const [x, zz] = at;
      m.obj(x, low(g, x, zz, 3.4) - 0.1, zz, (s < 0 ? Math.PI / 2 : -Math.PI / 2) + (R() - 0.5) * 0.8, HINGE);
      T.machiya(m, 5.5 + R() * 3, 6, style(), R() < 0.6);
    }
    for (let i = 0; i < 14; i++) {
      const at = P.find(2.6, () => [s * (28 + R() * 68), -R() * LONG]);
      if (!at) continue;
      m.obj(at[0], low(g, ...at, 0.5) - 0.2, at[1], R() * 6, GROW);
      T.crownTree(m, 6.4 + R() * 3.4, rgb(0x4a3036), pink, rgb(0xd87a98), 5, 42, 0.62);
    }
  }
  if (kind === 0) {
    m.obj(0, 1.35, -48, 0, HINGE);
    T.moonBridge(m, 24.6, 9.6, 3.4, rgb(0xd8432c));
    for (const s of [-1, 1]) (m.obj(s * 12.9, 1.5, -45.2, 0, GROW), T.stoneLantern(m, 1.25), m.obj(s * 12.9, 1.5, -50.8, 0, GROW), T.stoneLantern(m, 1.25));
  } else {
    for (const zz of lines) {
      m.obj(0, 1.5, zz, 0, HINGE);
      T.lanternLine(m, 21.4, 12.2, 9, 1.9, [rgb(0xff6a3c), rgb(0xffd79a), rgb(0xff6a3c), rgb(0xffb0a0)]);
    }
  }
  for (let i = 0; i < 3; i++) {
    const s = i % 2 ? 1 : -1, at = P.find(3.4, () => [s * 7.9, -10 - i * 29 - R() * 18]);
    if (!at) continue;
    m.obj(at[0], 0.02, at[1], (R() - 0.5) * 0.24, GROW);
    T.boat(m, 6.4 + R() * 1.8, { cabin: R() < 0.6 });
  }
  // Lamps set afloat, and the petals that have already come down.
  for (let i = 0; i < 11; i++) {
    const s = i % 2 ? 1 : -1, at = P.find(0.8, () => [s * (2.9 + R() * 2), -4 - i * 8.4 - R() * 3]);
    if (!at) continue;
    m.obj(at[0], 0, at[1], R() * 6, GROW);
    T.floatLamp(m, 0.85 + R() * 0.3, pick(R, [rgb(0xffb060), rgb(0xffc98a), rgb(0xff8f6a)]));
  }
  for (let i = 0; i < 26; i++) {
    m.obj((R() - 0.5) * 15, 0, -2 - R() * (LONG - 4), (R() - 0.5) * 0.7, GROW);
    T.adrift(m, 9 + Math.floor(R() * 12), 0.7, 2.6, 0.13, pink);
  }
  return m;
}

// ---- Summer: vermilion gates standing in a forest stream ----
export function natsu(seed: number, kind: number): Mesher {
  const m = new Mesher(rng(seed)), R = m.rnd, n1 = hills(31);
  const E = 9;
  const slope: Ground = (x, z) => {
    const a = Math.abs(x);
    return smooth(E - 1, 12, a) * 0.9 - 0.25 + smooth(14, 70, a) * 13 * (0.5 + n1(x + 90, z, 22, LONG)) + smooth(60, 150, a) * 30 * n1(x, z, 48, LONG);
  };
  const moss = [rgb(0x2f5a48), rgb(0x3b6a4c), rgb(0x2a4e4a), rgb(0x4a7450)];
  const g = lay(m, slope, [E - 1, 11, 14, 19, 26, 36, 50, 70, 100, 150], 16, (_x, _y, _z, sl) => mix(pick(R, moss), rgb(0x3a3a44), Math.min(0.8, sl * 0.5)));
  const step = kind === 2 ? 4 : 8;
  const small = 13, tall = 15;
  for (let i = 0; i < LONG / step; i++) {
    const big = step === 8 && i % 4 === 1;
    m.obj(0, 0, -step / 2 - i * step, 0, HINGE);
    T.torii(m, big ? 13 : 12.4, big ? tall : small, big ? 0.52 : 0.44, { plaque: big });
    if (step === 4 ? i % 3 === 0 : i % 2 === 0) for (const s of [-1, 1]) T.chochin(m, [s * 3.3, (big ? tall : small) * 0.715, 0], 0.4, rgb(0xffb45c), { light: 1.15, reach: 11 });
  }
  const green = [rgb(0x2f6a50), rgb(0x27584a), rgb(0x3a7a54), rgb(0x1f4c48)];
  const P = plot();
  for (let i = 0; i < LONG / step; i++) for (const s of [-1, 1]) P.take(s * 6.3, -step / 2 - i * step, 0.7);
  for (const s of [-1, 1]) {
    // A little shrine among the trees.
    if (kind !== 2) {
      const z = -30 - (s > 0 ? 34 : 0), x = s * 15.4;
      P.take(x, z, 3.2);
      m.obj(x, g(x, z) + 0.2, z, s < 0 ? Math.PI / 2 : -Math.PI / 2, HINGE);
      m.color(rgb(0x7c8088)).box(4.4, 1.8, 4.4, 0, -1.4, 0, { no: "b" });
      m.push().turn(0, 0.4, 0);
      m.color(rgb(0xd8432c)).box(2.6, 1.9, 2.4, 0, 0, 0);
      T.shoji(m, 0, 0.4, 1.23, 1.7, 1.2, 5, 2, 0.95, rgb(0x5a1c14));
      m.push().turn(0, 1.9, 0);
      T.roof(m, 2.9, 2.8, 1.25, 0.8, rgb(0x2d5a58), { rib: 0.5 });
      m.pop();
      T.chochin(m, [-1.5, 1.9, 1.75], 0.24, rgb(0xffc070), { light: 1, reach: 7 });
      T.chochin(m, [1.5, 1.9, 1.75], 0.24, rgb(0xffc070), { light: 1, reach: 7 });
      m.pop();
    }
    for (let i = 0; i < 6; i++) {
      const at = P.find(0.8, (k) => [s * 9.6, -4 - i * 16 - k]);
      if (!at) continue;
      m.obj(at[0], low(g, ...at, 0.5) - 0.05, at[1], 0, GROW);
      T.stoneLantern(m, 1.15);
    }
    for (let i = 0; i < 22; i++) {
      const at = P.find(1.5, () => [s * (13 + R() ** 1.6 * 44), -(i / 22) * LONG - R() * 4]);
      if (!at) continue;
      const near = Math.abs(at[0]) < 24;
      m.obj(at[0], low(g, ...at, 0.7) - 0.2, at[1], R() * 6, GROW);
      T.cedar(m, 19 + R() * 13, 3.3 + R() * 1.3, pick(R, green), { tiers: near ? 6 : 5, from: near ? 0.36 : 0.22, sides: near ? 9 : 7, bark: rgb(0x6a4234) });
    }
    for (let i = 0; i < 15; i++) {
      const at = P.find(0.5, () => [s * (11.8 + R() * 5), -R() * LONG]);
      if (!at) continue;
      m.obj(at[0], low(g, ...at, 0.2) - 0.1, at[1], R() * 6, GROW);
      T.bamboo(m, 11 + R() * 5, 0.5 + R() * 0.8, rgb(0x6fae5c), [rgb(0x7fc46a), rgb(0x5aa35c), rgb(0xa5d676)]);
    }
    for (let i = 0; i < 14; i++) {
      const q = 0.5 + R() * 1.1, at = P.find(q * 1.05, () => [s * (8.2 + R() * 3), -R() * LONG]);
      if (!at) continue;
      m.obj(at[0], low(g, ...at, q * 0.6) - 0.1, at[1], R() * 6, GROW);
      T.rock(m, q, rgb(0x5c6470), { moss: pick(R, moss) });
    }
    // Ferns along the edge.
    for (let i = 0; i < 26; i++) {
      const at = P.find(0.75, () => [s * (8.8 + R() * 6), -R() * LONG]);
      if (!at) continue;
      m.obj(at[0], low(g, ...at, 0.2) - 0.05, at[1], R() * 6, GROW);
      m.foot = 0.5;
      m.footH = 0.8;
      m.sway = 0.12;
      const c = pick(R, [rgb(0x5fa05a), rgb(0x3f8a5c), rgb(0x86b85e)]);
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * 6.283 + R(), l = 0.8 + R() * 0.7, w = 0.16, cx = Math.cos(a), cz = Math.sin(a);
        m.color(c).quad([cz * w * 0.4, 0, -cx * w * 0.4], [cx * l * 0.5 + cz * w, l * 0.72, cz * l * 0.5 - cx * w], [cx * l, l * 0.55, cz * l], [cx * l * 0.5 - cz * w, l * 0.72, cz * l * 0.5 + cx * w]);
      }
    }
  }
  for (let i = 0; i < 20; i++) {
    const s = i % 2 ? 1 : -1, at = P.find(1.5, () => [s * (2.9 + R() * 1.9), -3 - i * 4.6 - R() * 2]);
    if (!at) continue;
    m.obj(at[0], 0, at[1], R() * 6, GROW);
    T.lotus(m, 3 + Math.floor(R() * 4), R() < 0.55);
  }
  return m;
}

// ---- Autumn: a gorge of red leaves and falling water ----
export function aki(seed: number, kind: number): Mesher {
  const m = new Mesher(rng(seed)), R = m.rnd, n1 = hills(53);
  const E = 10;
  // White water down the cliff, on the side the page calls for. Where it comes down the river reaches in to it.
  const falls: { s: number; z: number }[] = kind === 0 ? [{ s: -1, z: -34 }, { s: 1, z: -78 }] : kind === 1 ? [{ s: 1, z: -42 }] : [{ s: -1, z: -82 }, { s: 1, z: -18 }];
  const slope: Ground = (x, z) => {
    const a = Math.abs(x), s = Math.sign(x);
    if (a < 16.4 && falls.some((f) => f.s === s && z - f.z > -2.6 && z - f.z < 6.4)) return -0.8;
    const cliff = smooth(13 + n1(s * 40, z, 24, LONG) * 5, 24 + n1(s * 70, z, 24, LONG) * 7, a);
    return -0.5 + smooth(E - 1, 12.5, a) * (0.8 + n1(x, z, 12, LONG) * 1.2) + cliff * (17 + 17 * n1(s * 200 + a * 0.3, z, 32, LONG)) + smooth(28, 110, a) * 34 * (0.4 + n1(x, z, 32, LONG));
  };
  const stone = [rgb(0x6a5a62), rgb(0x7c685e), rgb(0x584e64), rgb(0x8a7464)], turf = [rgb(0xb0602e), rgb(0xc9823a), rgb(0x9a4a2c), rgb(0xd49a44)];
  const g = lay(m, slope, [E - 1, 11, 13.5, 16.5, 20, 24, 29, 36, 48, 66, 96, 150], 24, (_x, _y, _z, sl) => (sl > 1.1 ? pick(R, stone) : pick(R, turf)));
  const red = [rgb(0xe8341c), rgb(0xf2581e), rgb(0xd21f1c), rgb(0xff8a2a)], gold = [rgb(0xffb52e), rgb(0xffd05a), rgb(0xf79a22), rgb(0xffe08a)], wine = [rgb(0xb8182a), rgb(0xd8302a), rgb(0x9a1430), rgb(0xe85030)];
  const P = plot();
  for (const f of falls) (P.take(f.s * 12, f.z + 2, 4.6), P.take(f.s * 19, f.z, 7));
  if (kind === 0) for (const s of [-1, 1]) (P.take(s * 13, -56, 2.6), P.take(s * 9, -56, 2.4));
  if (kind === 2) (P.take(-18, -45, 6.5), P.take(-18, -50, 7.5), P.take(-18, -55, 6.5));
  for (const { s, z } of falls) {
    const w = 5.4 + R() * 1.2, h = 13 + R() * 4, yaw = s * -(Math.PI / 2 - 0.72);
    let back = 4;
    while (back < 16 && Math.min(g(s * (15 + back), z - 3), g(s * (15 + back), z + 3)) < h) back += 0.5;
    // Turned a little towards who comes up the river, so that it is seen as a sheet and not from its edge.
    m.obj(s * 15.6, -1.2, z, yaw, HINGE);
    T.crag(m, w, h + 1.2, back, stone, pick(R, [red, gold]));
    m.falls.push({ x: s * 15.6 + Math.sin(yaw) * 0.45, y0: -0.1, y1: h - 0.05, z: z + Math.cos(yaw) * 0.45, w, yaw, stones: true });
    for (const k of [-1, 1]) {
      m.obj(s * 15.6 + Math.sin(yaw) * 1.6 + Math.cos(yaw) * k * (w / 2 + 1), -0.5, z + Math.cos(yaw) * 1.6 - Math.sin(yaw) * k * (w / 2 + 1), R() * 6, GROW);
      T.rock(m, 1.3 + R() * 0.5, pick(R, stone), { tall: 0.9 });
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const at = P.find(0.8, (k) => [s * 10.6, -10 - i * 24 - k * 1.2]);
      if (!at) continue;
      m.obj(at[0], low(g, ...at, 0.5) - 0.1, at[1], 0, GROW);
      T.stoneLantern(m, 1.1);
    }
    for (let i = 0; i < 28; i++) {
      const c = pick(R, [red, red, gold, wine]), at = P.find(1.3, () => [s * (12.4 + R() ** 1.4 * 52), -(i / 28) * LONG - R() * 3]);
      if (!at) continue;
      const near = Math.abs(at[0]) < 26, foot = low(g, ...at, 1.4), drop = g(at[0] + s * 1.4, at[1]) - g(at[0] - s * 1.4, at[1]);
      // On a steep place it holds on to a rock that juts out.
      m.obj(at[0], foot, at[1], 0, GROW);
      if (near && drop > 1.6) {
        m.push().turn(-s * 0.7, -0.75, 0, R() * 6);
        T.rock(m, 1.7 + R() * 0.5, pick(R, stone), { tall: 0.62 });
        m.pop();
      }
      m.turn(0, 0, 0, R() * 6);
      T.crownTree(m, (near ? 6.5 : 8) + R() * 4, rgb(0x3e2a2c), c, mix(c[2], [0, 0, 0], 0.15), near ? 6 : 5, near ? 84 : 40, near ? 0.42 : 0.72);
    }
    for (let i = 0; i < 12; i++) {
      const q = 0.8 + R() * 1.3, at = P.find(q * 1.05, () => [s * (8.4 + R() * 2.4), -R() * LONG]);
      if (!at) continue;
      m.obj(at[0], -0.35, at[1], R() * 6, GROW);
      T.rock(m, q, pick(R, stone), { tall: 0.8 + R() * 0.5 });
    }
  }
  if (kind === 0) {
    // A bridge high over the water, from cliff to cliff.
    m.obj(0, -0.4, -56, 0, HINGE);
    T.moonBridge(m, 27, 13.5, 3, rgb(0xc8371f));
  }
  if (kind === 2) {
    // A temple standing on stilts against the rock.
    const z = -50, s = -1, x = s * 19;
    m.obj(x, 0, z, Math.PI / 2, HINGE);
    const wood = rgb(0x5a3626), H = 11;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) m.color(wood).box(0.42, H + 2, 0.42, -6.5 + i * 2.6, -2, 5.6 - j * 3.2, { no: "bt" });
    for (let k = 1; k < 4; k++) {
      for (let j = 0; j < 4; j++) m.color(wood).box(14, 0.3, 0.26, 0, k * 2.8, 5.6 - j * 3.2);
      for (let i = 0; i < 6; i++) m.box(0.26, 0.3, 10.4, -6.5 + i * 2.6, k * 2.8 - 0.3, 0.8);
    }
    m.color(rgb(0x8a5a3c)).box(15.6, 0.5, 13, 0, H, 0.4);
    m.color(rgb(0xc8371f)).box(15.4, 0.14, 0.14, 0, H + 1.35, 6.7);
    for (let i = 0; i < 11; i++) m.box(0.12, 0.95, 0.12, -7.5 + i * 1.5, H + 0.45, 6.7);
    m.push().turn(0, H + 0.5, -0.8);
    m.color(rgb(0xb8402c)).box(10.5, 3.6, 6.4, 0, 0, 0, { no: "b" });
    T.shoji(m, 0, 0.5, 3.24, 8.2, 2.3, 16, 3, 0.95, rgb(0x3a1c18));
    for (const q of [-5.2, -2.6, 0, 2.6, 5.2]) m.color(rgb(0xb8402c)).box(0.34, 3.6, 0.34, q, 0, 3.5);
    m.push().turn(0, 3.6, 0);
    m.color(rgb(0xe8dcc8));
    T.roof(m, 11.4, 7.6, 3.8, 1.7, rgb(0x4a4a62), { steps: 4, hollow: 0.5, rib: 0.7 });
    m.pop();
    for (const q of [-4, 0, 4]) T.chochin(m, [q, 3.5, 4.4], 0.45, rgb(0xffa04c), { light: 1.3, reach: 13 });
    m.pop();
    for (const q of [-5, 0, 5]) m.lamp([q, H - 3, 6], 0.6, 11, T.WARM, 0);
  }
  for (let i = 0; i < 30; i++) {
    m.obj((R() - 0.5) * 15, 0, -2 - R() * (LONG - 4), (R() - 0.5) * 0.7, GROW);
    T.adrift(m, 7 + Math.floor(R() * 10), 0.8, 2.4, 0.2, R() < 0.5 ? red : gold);
  }
  return m;
}

// ---- Winter: a village asleep under the snow ----
export function fuyu(seed: number, kind: number): Mesher {
  const m = new Mesher(rng(seed)), R = m.rnd, n1 = hills(91);
  const E = 10;
  const slope: Ground = (x, z) => {
    const a = Math.abs(x);
    return -0.4 + smooth(E - 1, 13, a) * 1.8 + smooth(16, 60, a) * 10 * (0.35 + n1(x, z, 24, LONG)) + smooth(50, 150, a) * 52 * (0.3 + n1(x + 500, z, 48, LONG));
  };
  const snow = [rgb(0xe9f1ff), rgb(0xf6faff), rgb(0xdbe8fc)];
  const g = lay(m, slope, [E - 1, 10.6, 13, 17, 23, 31, 42, 58, 84, 150], 14, (_x, _y, _z, sl) => mix(pick(R, snow), rgb(0x9db4dc), Math.min(0.5, sl * 0.35)));
  const fir = [rgb(0x3c6a72), rgb(0x2f5a6a), rgb(0x47787a)];
  const P = plot();
  if (kind === 0) {
    m.obj(0, 0, -50, 0, HINGE);
    T.torii(m, 13.4, 13.6, 0.62, { snow: 0.3, plaque: true });
    for (const s of [-1, 1]) (T.chochin(m, [s * 3.8, 13.6 * 0.715, 0], 0.48, rgb(0xffb45c), { light: 1.3, reach: 14 }), P.take(s * 6.7, -50, 1.2));
  }
  if (kind === 1) {
    const x = -27, z = -48;
    m.obj(x, low(g, x, z, 5) + 0.3, z, 0.3, HINGE);
    T.pagoda(m, 8.6, 5, { snow: 0.26 });
    P.take(x, z, 7.4);
  }
  if (kind === 2) {
    m.obj(0, 0.6, -46, 0, HINGE);
    T.moonBridge(m, 25.5, 10.6, 3.2, rgb(0xc8371f), { snow: 1 });
    for (const s of [-1, 1]) (P.take(s * 12.4, -46, 2.8), P.take(s * 8.4, -46, 2.2));
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const at = P.find(7.2, () => [s * (21 + R() * 5), -14 - i * 31 - R() * 8 - (s > 0 ? 6 : 0)]);
      if (!at) continue;
      m.obj(at[0], low(g, ...at, 4.4) - 0.1, at[1], (s < 0 ? Math.PI / 2 : -Math.PI / 2) + (R() - 0.5) * 0.5, HINGE);
      T.gassho(m, 8 + R() * 1.4, 9.5 + R() * 2, 0.36, 0.85);
    }
    for (let i = 0; i < 3; i++) {
      const at = P.find(6.4, () => [s * (38 + R() * 18), -20 - i * 30 - R() * 8]);
      if (!at) continue;
      m.obj(at[0], low(g, ...at, 4.4) - 0.1, at[1], (s < 0 ? Math.PI / 2 : -Math.PI / 2) + (R() - 0.5) * 0.9, HINGE);
      T.gassho(m, 7.4, 9, 0.34, 0.85);
    }
    for (let i = 0; i < 5; i++) {
      const at = P.find(0.9, (k) => [s * 11.8, -6 - i * 19 - k * 1.3]);
      if (!at) continue;
      m.obj(at[0], low(g, ...at, 0.5) - 0.05, at[1], 0, GROW);
      T.stoneLantern(m, 1.15, 0.24);
    }
    for (let i = 0; i < 28; i++) {
      const far = i > 13, q = 2.5 + R() * 1.2, at = P.find(q * 0.9, () => [s * (far ? 30 + R() * 66 : 14 + R() * 20), -((i * 0.618 + R() * 0.2) % 1) * LONG]);
      if (!at) continue;
      m.obj(at[0], low(g, ...at, 0.6) - 0.25, at[1], R() * 6, GROW);
      T.cedar(m, 9 + R() * 9, q, pick(R, fir), { tiers: far ? 4 : 6, snow: 1, from: 0.1, sides: far ? 7 : 9 });
    }
    for (let i = 0; i < 9; i++) {
      const q = 0.7 + R() * 1.1, at = P.find(q * 1.05, () => [s * (8.2 + R() * 2.8), -R() * LONG]);
      if (!at) continue;
      m.obj(at[0], -0.3, at[1], R() * 6, GROW);
      T.rock(m, q, rgb(0x5a6884), { snow: true });
    }
  }
  for (let i = 0; i < 22; i++) {
    const s = i % 2 ? 1 : -1, q = 0.5 + R() * 0.8, at = P.find(q, () => [s * (2.6 + R() * 5), -3 - i * 4.1 - R() * 2]);
    if (!at) continue;
    m.obj(at[0], 0, at[1], R() * 6, GROW);
    T.floe(m, q);
  }
  return m;
}

// ---- Above the clouds: the tops of mountains, like islands ----
export const LONE = [[-20, 62], [19, 58], [-24, 76]] as const; // where the nearest tower of each of the three pieces stands: across, and how far in
export function peaks(seed: number, kind: number, dawn: boolean): Mesher {
  const m = new Mesher(rng(seed)), R = m.rnd;
  const stone = dawn ? [rgb(0x7a6aa8), rgb(0x8c78b0), rgb(0x6c609e)] : [rgb(0x434c96), rgb(0x505aa8), rgb(0x373f88)], white = [rgb(0xf4f7ff), rgb(0xe4ebff)];
  const spots: [number, number, number, number][] = kind === 0 ? [[-60, -26, 44, 23], [104, -64, 74, 46]] : kind === 1 ? [[64, -34, 46, 21], [-122, -72, 84, 58]] : [[-84, -56, 56, 31], [132, -22, 92, 66]];
  for (const [x, z, r, h] of spots) {
    // The same fold as Fuji: pleats that run from the foot to the top, the snow lying in every other one.
    m.obj(x, 0, z, 0, GROW);
    m.foot = 0;
    m.jitter = 0.05;
    const S = 26, rows = [0, 0.3, 0.48, 0.64, 0.78, 0.9, 1], foot = -24, lop = (R() - 0.5) * r * 0.2;
    const jag = Array.from({ length: S }, () => 0.62 + R() * 0.16);
    const at = (i: number, j: number): P3 => {
      const a = ((i % S) / S) * Math.PI * 2, t = rows[j], q = r * ((1 - t) ** 1.6 * 0.94 + 0.055) * (1 + (i % 2 ? 0.09 : -0.06) * (1 - t * 0.5));
      return [Math.sin(a) * q + lop * t * t, foot + (h - foot) * t - (j === 6 && i % 2 ? 0.5 : 0), Math.cos(a) * q];
    };
    for (let j = 0; j < 6; j++)
      for (let i = 0; i < S; i++) {
        const snow = rows[j] + 0.08 > jag[i] - (i % 2 ? 0.12 : 0), k = i % 2 ? 0.86 : 1.06;
        m.color(snow ? white[i % 2] : stone[(i * 7 + j) % 3]).quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), [k, k, k, k]);
      }
    m.color(white[0]);
    for (let i = 0; i < S; i++) m.tri(at(i, 6), at(i + 1, 6), [lop, h - 0.1, 0]);
    // A gate at the very top, with its lamp lit.
    if (h < 26) {
      m.obj(x + lop, h - 0.35, z, x < 0 ? 0.7 : -0.7, HINGE);
      T.torii(m, 3.2, 4.2, 0.2, { snow: 0.1 });
      T.chochin(m, [0, 4.2 * 0.715, 0], 0.3, rgb(0xffb45c), { light: 1.4, reach: 9, halo: 2.6 });
    }
  }
  // What stands so high that it comes up through the clouds: the last storeys of pagodas, the lintels of great gates,
  // needles of rock with a pine on each. All of them go down far below the white.
  const body = dawn ? rgb(0xa8504a) : rgb(0x4a4a8c), tile = dawn ? rgb(0x5c5490) : rgb(0x262c62), leaf = dawn ? [rgb(0x4a7a7a), rgb(0x5c8c82), rgb(0x3f6a74)] : [rgb(0x2f4f8c), rgb(0x3c619c), rgb(0x27437c)];
  const needle = (x: number, z: number, w: number, h: number) => {
    const n = 8, k = Array.from({ length: n }, () => 0.78 + R() * 0.44), rows: [number, number][] = [[1.5, -13], [1.18, -3], [0.98, h * 0.45], [0.7, h * 0.8], [0.44, h]], lx = (R() - 0.5) * w * 0.7;
    m.obj(x, 0, z, R() * 6, GROW);
    m.foot = 0;
    m.jitter = 0.07;
    const at = (i: number, j: number): P3 => {
      const a = ((i % n) / n) * 6.283 + j * 0.16, q = rows[j][0] * w * k[(i + j * 3) % n];
      return [Math.cos(a) * q + lx * (rows[j][1] / h) ** 2 * (j ? 1 : 0), rows[j][1] + (j > 1 ? (k[(i * 3 + j) % n] - 1) * w * 0.5 : 0), Math.sin(a) * q];
    };
    for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) m.color(stone[(i * 5 + j) % 3]).quad(at(i + 1, j), at(i, j), at(i, j + 1), at(i + 1, j + 1));
    m.color(dawn ? rgb(0xe8c8d8) : rgb(0xb8c4f4));
    for (let i = 0; i < n; i++) m.tri(at(i + 1, 4), at(i, 4), [lx, h + 0.12, 0]);
    // The pine leans out over the drop.
    m.obj(x, 0, z, R() * 6, GROW);
    m.foot = 0;
    const trunk: P3[] = [[lx, h - 0.4, 0], [lx + 0.5, h + 1.0, 0.1], [lx + 1.5, h + 1.7, 0], [lx + 2.7, h + 2.5, -0.2]];
    m.color(rgb(0x3a2a34));
    for (let i = 0; i < 3; i++) m.stick(trunk[i], trunk[i + 1], 0.24 - i * 0.06, 0.18 - i * 0.05, 5);
    m.sway = 0.2;
    for (const [px, py, r] of [[2.7, 2.7, 1.25], [1.2, 2.1, 1.0], [3.7, 2.2, 0.8]] as const) m.leaves(lx + px, h + py, (R() - 0.5) * 0.8, r, r * 0.32, 60, 0.26, leaf, { hollow: 0.6, flat: 0.8 });
    m.sway = 0;
  };
  const tower = (x: number, z: number, w: number, floors: number, sunk: number) => {
    m.obj(x, -sunk, z, R() * 0.5 - 0.25, GROW);
    T.pagoda(m, w, floors, { body, tile, lit: 0.9, snow: dawn ? 0 : 0.25 });
  };
  const gate = (x: number, z: number, w: number, h: number, sunk: number, yaw: number) => {
    m.obj(x, -sunk, z, yaw, HINGE);
    T.torii(m, w, h, w * 0.05, { plaque: true });
    for (const k of [-0.24, 0.24]) T.chochin(m, [w * k, h * 0.68, 0], w * 0.035, rgb(0xffb45c), { light: 1.2, reach: 9, halo: 2 });
  };
  if (kind === 0) {
    tower(LONE[0][0], -LONE[0][1], 7.6, 5, 0.6);
    needle(17, -20, 2.4, 9);
    needle(23, -28, 1.8, 6);
    gate(20, -78, 15, 17, 5, -0.4);
  } else if (kind === 1) {
    needle(-16, -14, 2.1, 8.2);
    needle(-21.5, -22, 3.1, 13.5);
    needle(-28, -13, 1.9, 7);
    tower(LONE[1][0], -LONE[1][1], 7, 3, 0.6);
    tower(30, -70, 10.5, 5, 4.5);
  } else {
    gate(-20, -34, 17, 19, 5.5, 0.4);
    needle(17.5, -44, 2.6, 11);
    tower(LONE[2][0], -LONE[2][1], 8.4, 5, 0.6);
    needle(24, -70, 2.2, 8.4);
    needle(18.5, -80, 1.7, 6.2);
  }
  return m;
}

// ---- A lake as still as a mirror: small islands to the sides, lamps and lotus, nothing over the middle ----
// The country it opens in says what grows there: blossom, willows, maples, or firs under snow and ice on the water.
const LAKES: Partial<Record<Country, number>> = { haru: 0, natsu: 3, aki: 6, fuyu: 10 }; // not 9, which asks for a mountain
export const lakeOf = (c: Country, kind: number) => kind + (LAKES[c] ?? 0);
export function mizu(seed: number, no: number): Mesher {
  const of = no > 9 ? "fuyu" : no > 5 ? "aki" : no > 2 ? "natsu" : "haru", kind = no > 9 ? no - 10 : no % 3, snow = of === "fuyu";
  const m = new Mesher(rng(seed)), R = m.rnd, P = plot();
  const stone = [rgb(0x6a6a86), rgb(0x7c7a90), rgb(0x5a5c7a)], wood = rgb(0x4a3036), moss = { haru: [rgb(0x5f7a66), rgb(0x6f8a6c), rgb(0x55706a)], natsu: [rgb(0x3f8a5a), rgb(0x55a060), rgb(0x2f7450)], aki: [rgb(0x8a6a3a), rgb(0xa07a3c), rgb(0x74603a)], fuyu: [rgb(0xf2f7ff), rgb(0xe2ecfb), rgb(0xfafcff)] }[of];
  const red = [rgb(0xe8341c), rgb(0xf2581e), rgb(0xd21f1c), rgb(0xff8a2a)], gold = [rgb(0xffb52e), rgb(0xffd05a), rgb(0xf79a22), rgb(0xffe08a)], fir = [rgb(0x2c5a5e), rgb(0x346a68), rgb(0x24505a)];
  const tree = (h: number) => {
    if (of === "natsu") return T.willow(m, h, [rgb(0x6fbf6a), rgb(0x8fd47a), rgb(0x4f9f62), rgb(0xa6de86)]);
    if (snow) return T.cedar(m, h * 1.25, h * 0.34, pick(R, fir), { tiers: 6, snow: 1, from: 0.12, sides: 9 });
    const c = of === "aki" ? (R() < 0.62 ? red : gold) : [rgb(0xffc9d6), rgb(0xffb0c4), rgb(0xffdfe6), rgb(0xffeef2)];
    T.crownTree(m, h, wood, c, of === "aki" ? mix(c[2], [0, 0, 0], 0.15) : rgb(0xe88aa6), 6, 90, 0.5);
  };
  // An island: a low folded mound, its foot well under the water. Its height is that of the mound itself.
  const isle = (x: number, z: number, r: number, h: number) => {
    const n = 11, t0 = R() * 6.283, k = Array.from({ length: n }, () => 0.82 + R() * 0.3), rows: [number, number][] = [[1.12, -0.9], [1, 0.12], [0.72, h * 0.62], [0.34, h * 0.94], [0, h]];
    const at = (i: number, j: number): P3 => {
      const a = t0 + ((i % n) / n) * 6.283, q = rows[j][0] * r * (j < 3 ? k[i % n] : 1);
      return [Math.cos(a) * q, rows[j][1], Math.sin(a) * q];
    };
    // Ground: up before anything that stands on it.
    m.obj(x, 0, z, 0, LAND);
    m.foot = 0;
    m.jitter = 0.07;
    for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) m.color(j === 0 ? pick(R, stone) : pick(R, moss)).quad(at(i + 1, j), at(i, j), at(i, j + 1), at(i + 1, j + 1));
    m.jitter = 0.05;
  };
  const far = (s: number, i: number, r: number) => P.find(r, () => [s * (27 + r + R() * 48), -6 - i * 30 - R() * 26], 24);
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const r = 4.2 + R() * 4.6, h = 0.7 + r * 0.12, at = far(s, i, r + 2.5);
      if (!at) continue;
      const [x, z] = at;
      isle(x, z, r, h);
      m.obj(x + (R() - 0.5) * r * 0.3, h * 0.9 - 0.12, z, R() * 6, GROW);
      tree(5.8 + R() * 2.6);
      m.obj(x - s * r * 0.55, h * 0.72 - 0.16, z + r * 0.32, R() * 6, GROW);
      T.stoneLantern(m, 1.15, snow ? 0.24 : undefined);
      if (R() < 0.6) {
        m.obj(x - s * (r * 1.12 + 1.5), 0.02, z + 1, 1.4 + R() * 0.4, GROW);
        T.boat(m, 5.4, { cabin: false, snow: snow ? 1 : undefined });
      }
    }
  // A gate standing in the water, far out.
  if (kind !== 1) {
    const s = kind ? 1 : -1, at = P.find(6, () => [s * (36 + R() * 10), -30 - R() * 40], 30);
    if (at) {
      m.obj(at[0], 0, at[1], -s * 0.35, HINGE);
      T.torii(m, 8.6, 10.4, 0.46, { plaque: true, snow: snow ? 0.2 : undefined });
      T.chochin(m, [0, 10.4 * 0.7, 0], 0.62, rgb(0xffb45c), { light: 1.4, reach: 12, halo: 2.4 });
    }
  }
  for (let i = 0; i < 26; i++) {
    const s = i % 2 ? 1 : -1, close = i < 14, at = P.find(0.9, () => [s * (close ? 3.4 + R() * 11 : 15 + R() * 46), -2 - (i % 14) * 6.6 - R() * 5]);
    if (!at) continue;
    m.obj(at[0], 0, at[1], R() * 6, GROW);
    T.floatLamp(m, close ? 0.85 + R() * 0.4 : 1.3 + R() * 0.7, pick(R, [rgb(0xffb060), rgb(0xffc98a), rgb(0xff8f6a), rgb(0xffd9a8)]));
  }
  for (let i = 0; i < 22; i++) {
    const s = i % 2 ? 1 : -1, at = P.find(2, () => [s * (4.6 + R() * 26), -2 - (i % 11) * 8.4 - R() * 5]);
    if (!at) continue;
    m.obj(at[0], 0, at[1], R() * 6, GROW);
    if (snow) T.floe(m, 1 + R() * 1.5);
    else T.lotus(m, 5 + Math.floor(R() * 4), R() < (of === "aki" ? 0 : 0.6));
  }
  return m;
}

// ---- The open lake at sunrise, where the words of a flight stand (isles.ts): nothing else close by, and small islands far out ----
export function umi(seed: number, kind: number): Mesher {
  const m = new Mesher(rng(seed)), R = m.rnd, P = plot(), moss = [rgb(0x7f9a74), rgb(0x93ab7c), rgb(0x6d8c70)], stone = [rgb(0x7c7488), rgb(0x8c8494)];
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1, r = 3 + R() * 4, at = P.find(r + 3, () => [s * (36 + R() * 56), -8 - i * 14 - R() * 12], 24);
    if (!at) continue;
    const n = 9, k = Array.from({ length: n }, () => 0.8 + R() * 0.34), rows: [number, number][] = [[1.1, -0.9], [1, 0.1], [0.6, r * 0.16], [0, r * 0.22]];
    const p = (a: number, j: number): P3 => [Math.cos((a / n) * 6.283) * rows[j][0] * r * k[a % n], rows[j][1], Math.sin((a / n) * 6.283) * rows[j][0] * r * k[a % n]];
    m.obj(at[0], 0, at[1], 0, LAND);
    m.foot = 0;
    for (let j = 0; j < 3; j++) for (let a = 0; a < n; a++) m.color(pick(R, j ? moss : stone)).quad(p(a + 1, j), p(a, j), p(a, j + 1), p(a + 1, j + 1));
    m.obj(at[0], r * 0.18, at[1], R() * 6, GROW);
    if (i % 3) T.crownTree(m, 5 + R() * 3, rgb(0x5a3a40), [rgb(0xffc9d6), rgb(0xffb0c4), rgb(0xffdfe6), rgb(0xffeef2)], rgb(0xe88aa6), 5, 70, 0.55);
    else T.cedar(m, 7 + R() * 3, 2.1, rgb(0x4a7a66), { tiers: 6, from: 0.14 });
  }
  if (kind === 1) {
    m.obj(-52, 0, -52, 0.5, HINGE);
    T.torii(m, 10, 12, 0.55, { plaque: true });
  }
  // The lamps of the night, drifting out, and lotus that has just opened.
  for (let i = 0; i < 18; i++) {
    const s = i % 2 ? 1 : -1, at = P.find(0.9, () => [s * (i < 6 ? 0.6 + R() * 2.4 : 24 + R() * 34), -3 - (i % 9) * 10 - R() * 7]);
    if (!at) continue;
    m.obj(at[0], 0, at[1], R() * 6, GROW);
    T.floatLamp(m, 0.8 + R() * 0.5, pick(R, [rgb(0xffb060), rgb(0xffc98a), rgb(0xff8f6a)]));
  }
  for (let i = 0; i < 16; i++) {
    const s = i % 2 ? 1 : -1, at = P.find(2, () => [s * (i < 5 ? 1.5 + R() * 1.6 : 22 + R() * 24), -4 - (i % 8) * 11 - R() * 7]);
    if (!at) continue;
    m.obj(at[0], 0, at[1], R() * 6, GROW);
    T.lotus(m, 5 + Math.floor(R() * 4), R() < 0.7);
  }
  return m;
}

export type Country = "haru" | "natsu" | "aki" | "fuyu" | "ten" | "asa" | "mizu" | "umi";
// Nobody lives out on the open lake: whatever is asked for there is as on the other.
export type Lived = Exclude<Country, "umi">;
export const lived = (c: Country): Lived => (c === "umi" ? "mizu" : c);
export const KINDS = 3;
export function page(c: Country, kind: number): Mesher {
  const seed = { haru: 100, natsu: 200, aki: 300, fuyu: 400, ten: 500, asa: 600, mizu: 700, umi: 800 }[c] + kind;
  if (c === "ten" || c === "asa") return peaks(seed, kind, c === "asa");
  return { haru, natsu, aki, fuyu, mizu, umi }[c](seed, kind);
}
