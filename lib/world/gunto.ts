// 群島. Every verb is an island in one sea. Those that change in the same way lie together and have one season; the tree on an
// island grows with the days its verb was remembered, and each ending one can say has put something of its own there.
import * as THREE from "three";
import type { FormId } from "../verbs-model";
import { BACK, Butai, DECK } from "./butai";
import { Hanabi } from "./hanabi";
import { lasts } from "./geki";
import { Cranes, newBird, type Bird, type Bits } from "./crane";
import { DOGU } from "./dogu";
import type { Engine } from "./engine";
import { Company } from "./kami";
import { toGeo } from "./geo";
import { COMMON, HAZE } from "./glsl";
import { bridge, carp, crane, photo, pine } from "./isles";
import { GROW, LAND, Mesher, mix, rgb, rng, type Fold, type P3, type RGB, type Rnd } from "./kit";
import { Shashin } from "./shashin";
import * as T from "./things";
import { mark } from "./shirushi";
import { washi } from "./washi";

export type Climate = "haru" | "natsu" | "aki" | "fuyu" | "kin" | "fuji";
// days: how often it was remembered; fog: it is time to come back to it; known: it has been met at all;
// feast: all its lanterns have burnt at once.
export type Plot = { id: string; climate: Climate; has: FormId[]; days: number; fog: boolean; known: boolean; feast?: boolean };

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const ease = (k: number) => k * k * (3 - 2 * k);
const near = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
const STAGE = 13.2, SIZE_ON = 1.25; // how far before an island its stage is, and the size of those on it
const D = 0.5; // so much of that is newer than the bridge
const LOOSE = 1.1, COME = 2; // when at the feast the lanterns are let go, and what is new begins to come up
const LEAP = [-9.7, 8.8] as const; // where its carp leaps
const pick = <V,>(R: Rnd, a: V[]) => a[Math.floor(R() * a.length)];

const G = 1.1; // how much higher the ground is than it was drawn for
const WHITE = rgb(0xfdf8ee), GOLD = rgb(0xf0b850), WOOD = rgb(0x6a4a3e), BARK = rgb(0x54383a), SNOW = [rgb(0xf2f7ff), rgb(0xe4eefb), rgb(0xfafcff)];
// Pale rock, as in Matsushima.
const CLIFF = [rgb(0xe9dcc8), rgb(0xdccbb4), rgb(0xf2e8d6), rgb(0xcdb9a4)], WET = rgb(0x8c7c80);
type Look = { top: RGB[]; low: RGB[]; leaf: RGB[]; inner: RGB; dye: RGB };
export const LOOK: Record<Climate, Look> = {
  haru: { top: [rgb(0xaccb86), rgb(0xbfd896), rgb(0x9abf80)], low: [rgb(0xffc4d4), rgb(0xffe0e8), rgb(0x8fb878)], leaf: [rgb(0xffc4d4), rgb(0xffaec4), rgb(0xffdce6), rgb(0xfff0f4)], inner: rgb(0xe884a4), dye: [0.72, 0.1, 0.2] },
  natsu: { top: [rgb(0x63a262), rgb(0x78b26a), rgb(0x4f905a)], low: [rgb(0x7a9cf4), rgb(0xa6b8ff), rgb(0x3f8450)], leaf: [rgb(0x2f8054), rgb(0x449a5e), rgb(0x62b46a), rgb(0x256a4a)], inner: rgb(0x2c7a4c), dye: [0.02, 0.3, 0.16] },
  aki: { top: [rgb(0xd2984e), rgb(0xe0ae5c), rgb(0xbc7e46)], low: [rgb(0xe8602c), rgb(0xf2a03c), rgb(0xb04a30)], leaf: [rgb(0xf0502a), rgb(0xff7630), rgb(0xd42f28), rgb(0xffa044)], inner: rgb(0xa02822), dye: [0.7, 0.09, 0.02] },
  fuyu: { top: SNOW, low: [rgb(0xc8dcf4), rgb(0xfafcff), rgb(0x9cbce0)], leaf: SNOW, inner: rgb(0x9cbce0), dye: [0.08, 0.22, 0.6] },
  kin: { top: [rgb(0xdcc262), rgb(0xe8d27a), rgb(0xc8a850)], low: [rgb(0xffd860), rgb(0xfff0a8), rgb(0xb89c48)], leaf: [rgb(0xffcf3e), rgb(0xffe070), rgb(0xf2b428), rgb(0xffec9c)], inner: rgb(0xd08e1c), dye: [0.62, 0.32, 0.01] },
  fuji: { top: [rgb(0x9a90c4), rgb(0xaca2d4), rgb(0x8278b0)], low: [rgb(0xc8a8ff), rgb(0xe6d6ff), rgb(0x7a6cb0)], leaf: [rgb(0xb692f4), rgb(0xceb2ff), rgb(0x9672e0), rgb(0xe8dcff)], inner: rgb(0x6844ac), dye: [0.24, 0.08, 0.55] },
};

// ---- The land ----
type On = { m: Mesher; R: Rnd; at: (x: number, y: number, z: number, ry?: number, fold?: Fold) => Mesher; look: Look; flip: number; c: Climate; x: number; fresh?: boolean; verb: string };
// A piece of land: sheer sides pleated as paper is, eaten away where the water stands, a lip of grass, and ground that rises to
// where the tree is. hill: how high that is; cove: how far the rim comes down to the water in front, with sand there.
type Land = { x: number; y: number; z: number; rx: number; rz: number; h: number; top: RGB[]; n?: number; hill?: number; cove?: number; sides?: RGB[] };
const SAND = [rgb(0xf6e4c0), rgb(0xecd6ae), rgb(0xfbeed2)], FOAM = rgb(0xfffaf4);
const MOUND: [number, number] = [0.4, -2.5], STAND: P3 = [0.2, 1.86 + G, 1.7];
function land(o: On, l: Land): (x: number, z: number) => number {
  const { m, R } = o, { rx, rz, h, top } = l, n = l.n ?? 22, hill = l.hill ?? 0, cove = l.cove ?? 0, sides = l.sides ?? CLIFF, f1 = R() * 6.283, f2 = R() * 6.283, f3 = R() * 6.283;
  // Bays and heads: only ever wider than it has to be, so that nothing on it stands in the air.
  const wide = (a: number) => 1 + 0.09 * (1 + Math.sin(2 * a + f1)) + 0.06 * (1 + Math.sin(3 * a + f2)), low = (a: number) => {
    const d = Math.abs(Math.atan2(Math.sin(a - 1.5), Math.cos(a - 1.5)));
    return cove * ease(clamp((0.5 - d) / 0.3, 0, 1));
  };
  // The ground at q of the way out to the rim.
  const lie = (a: number, q: number) => {
    const w = wide(a), x = Math.cos(a) * rx * w * q, z = Math.sin(a) * rz * w * q, d = Math.hypot((x - MOUND[0]) / (rx * 0.88), (z - MOUND[1]) / (rz * 0.84));
    const y = h + 0.26 * (1 - q ** 4) + hill * Math.exp(-1.1 * d * d) - low(a) * (0.35 * q + 0.65 * q ** 2.2) * (h - 0.12);
    // Level where the great thing stands.
    return hill ? y + (STAND[1] - 0.2 - y) * (1 - ease(clamp((Math.hypot(x - STAND[0], z - STAND[2]) - 2.6) / 1.5, 0, 1))) : y;
  };
  const ground = (x: number, z: number) => {
    const a = Math.atan2(z / rz, x / rx);
    return lie(a, Math.min(1, Math.hypot(x / rx, z / rz) / wide(a)));
  };
  o.at(l.x, l.y, l.z, 0, LAND);
  m.foot = 0;
  m.jitter = 0.035;
  const col = Array.from({ length: n }, (_, i) => ({ a: ((i + (R() - 0.5) * 0.5) / n) * 6.283, k: (i % 2 ? 0.965 : 1.03) + (R() - 0.5) * 0.05, c: sides[(i * 3 + Math.floor(R() * 2)) % sides.length] })), jag = Array.from({ length: n * 8 }, () => (R() - 0.5) * 0.12);
  // Its sides, from under the water to the grass: how far out, and how high of the way up to the rim.
  const steep = h > 5, rows: [number, number][] = steep ? [[1.1, -1], [0.98, 0.01], [1.1, 0.1], [0.92, 0.25], [0.8, 0.43], [0.84, 0.6], [0.98, 0.78], [1, 0.95]] : [[1.16, -1], [1.03, 0.03], [0.96, 0.2], [0.985, 0.56], [0.99, 0.88]], up = rows.length - 1;
  const side = (i: number, j: number): P3 => {
    const { a, k } = col[i % n], g = j > 1 && j < up ? jag[(i % n) * 8 + j] : 0, w = wide(a) * k * rows[j][0] * (steep ? 1 + g * 1.5 : 1), e = lie(a, 1), y = j ? e * clamp(rows[j][1] + g * (steep ? 0.7 : 1), 0, 1) : -1.5;
    return [Math.cos(a) * rx * w, y, Math.sin(a) * rz * w];
  };
  const rim = (i: number, q = 1.025, dy = 0): P3 => {
    const { a, k } = col[i % n], w = wide(a) * (1 + (k - 1) * 0.6) * q;
    return [Math.cos(a) * rx * w, lie(a, 1) + dy, Math.sin(a) * rz * w];
  };
  for (let i = 0; i < n; i++) {
    const c = col[i].c, beach = low(col[i].a) > 0.5 && low(col[(i + 1) % n].a) > 0.5;
    for (let j = 0; j < up; j++) {
      const t = j ? 0.84 + (0.22 * j) / up : 0.8, v = 0.8 + (0.26 * (j + 1)) / up;
      m.color(beach ? SAND[1] : j ? (j % 2 ? c : mix(c, sides[(i + j) % sides.length], 0.5)) : mix(WET, c, 0.35)).quad(side(i + 1, j), side(i, j), side(i, j + 1), side(i + 1, j + 1), [t, t, v, v]);
    }
    // The turf hangs over the edge a little.
    m.color(beach ? SAND[0] : mix(top[i % top.length], [0, 0, 0], 0.22)).quad(side(i + 1, up), side(i, up), rim(i), rim(i + 1), [0.72, 0.72, 1, 1]);
    // Here and there a tongue of it reaches down the side, and what has broken off lies at the foot.
    if (n > 12 && !steep && !beach) {
      const p = rim(i), q = rim(i + 1), f = side(i, 2), g = side(i + 1, 2), long = 0.18 + 0.62 * R() ** 1.6, u = 0.3 + 0.4 * R(), tip = (k: 0 | 1 | 2, out: number) => ((p[k] + (q[k] - p[k]) * u) * (1 - long) + (f[k] + (g[k] - f[k]) * u) * long) * out;
      m.color(mix(top[(i + 1) % top.length], [0, 0, 0], 0.12 + 0.12 * R())).tri(p, [tip(0, 1.035), tip(1, 1), tip(2, 1.035)], q, [1, 0.8, 1]);
      if (R() < 0.42) {
        const s = side(i, 1), r = 0.3 + 0.55 * R() ** 2;
        m.color(mix(mix(WET, c, 0.45), sides[(i + 1) % sides.length], 0.4 * R()), 0.02).lump(s[0] * 1.03, 0.04, s[2] * 1.03, r, r * (0.6 + 0.4 * R()), 0.24, 0);
      }
    }
    // Where the water breaks on it.
    if (R() < 0.72) {
      const p = side(i, 1), q = side(i + 1, 1), e = 1.026 + R() * 0.03, u = 1.01;
      m.color(FOAM, 0.22).quad([p[0] * e, 0.05, p[2] * e], [p[0] * u, 0.06, p[2] * u], [q[0] * u, 0.06, q[2] * u], [q[0] * (1.018 + R() * 0.02), 0.05, q[2] * (1.018 + R() * 0.02)]);
    }
  }
  m.plain = true;
  // The ground: rings with ever fewer corners, sewn to each other, so that no line runs from the middle to the rim.
  const small = n < 12, qs = small ? [1.025, 0.6] : [1.025, 0.84, 0.64, 0.44, 0.23], f4 = R() * 6;
  const ring = qs.map((q, j) => {
    if (!j) return col.map((c, i) => ({ a: c.a, p: rim(i) }));
    const k = Math.max(4, Math.round(n * (small ? 0.6 : [1, 0.86, 0.68, 0.5, 0.32][j]))), a0 = R() * 6.283;
    return Array.from({ length: k }, (_, i) => {
      const a = (a0 + ((i + (R() - 0.5) * 0.6) / k) * 6.283) % 6.283, w = q * (1 + (R() - 0.5) * 0.16);
      return { a, p: [Math.cos(a) * rx * wide(a) * w, lie(a, w) + (R() - 0.5) * 0.1, Math.sin(a) * rz * wide(a) * w] as P3 };
    }).sort((x, y) => x.a - y.a);
  });
  const face = (a: P3, b: P3, c: P3) => {
    const x = (a[0] + b[0] + c[0]) / 3, z = (a[2] + b[2] + c[2]) / 3, an = Math.atan2(z / rz, x / rx), q = Math.hypot(x / rx, z / rz) / wide(an), s = low(an) * q;
    // In patches, not one by one; paler as it rises; sand where it comes down to the water.
    const g = 0.5 + 0.5 * Math.sin(x * 0.62 + f3) * Math.cos(z * 0.8 + f4), t = g < 0.4 ? top[2 % top.length] : g < 0.66 ? top[0] : top[1 % top.length], up = 0.9 + 0.13 * (1 - q);
    const sand = s > 0.4 && q > 0.86;
    m.color(sand ? SAND[Math.floor(R() * 3)] : s > 0.3 && q > 0.72 ? mix(t, SAND[1], 0.4) : q > 0.86 ? mix(t, [0, 0, 0], 0.07) : t, sand ? 0.16 : 0).tri(a, b, c, [up, up, up]);
  };
  for (let j = 0; j + 1 < ring.length; j++) {
    const A = ring[j], B = ring[j + 1], on = (r: typeof A, i: number) => r[((i % r.length) + r.length) % r.length], ang = (r: typeof A, i: number) => on(r, i).a + Math.floor(i / r.length) * 6.283;
    let b0 = 0;
    for (let i = 1; i < B.length; i++) if (Math.abs(B[i].a - A[0].a) < Math.abs(B[b0].a - A[0].a)) b0 = i;
    let i = 0, k = b0;
    while (i < A.length || k < b0 + B.length) {
      const a = on(A, i).p, b = on(B, k).p;
      if (k >= b0 + B.length || (i < A.length && ang(A, i + 1) <= ang(B, k + 1))) face(a, b, on(A, ++i).p);
      else face(a, b, on(B, ++k).p);
    }
  }
  const last = ring[ring.length - 1], mid: P3 = [0, lie(0, 0) + 0.04, 0];
  last.forEach((q, i) => face(q.p, mid, last[(i + 1) % last.length].p));
  m.plain = false;
  return ground;
}
// The tree of the verb itself.
// dry: it is about to be forgotten.
const DRY = [rgb(0x9c8068), rgb(0xb08e6a), rgb(0x86705e)];
function tree(o: On, x: number, y: number, z: number, h: number, dry = false) {
  const { m, look, c } = o;
  if (dry && c === "fuyu") return void T.cedar(o.at(x, y, z), h * 1.05, h * 0.24, rgb(0x8a7262), { tiers: 5, snow: 0, from: 0.2, sides: 7 });
  if (dry) return void T.crownTree(o.at(x, y, z, o.R() * 6), h * 0.94, rgb(0x74625c), DRY, DRY[0], h > 4 ? 7 : 4, 5, 0.17 + h * 0.03);
  if (c === "fuyu") {
    T.cedar(o.at(x, y, z), h * 1.12, h * 0.34, rgb(0x2f6470), { tiers: 6, snow: 1, from: 0.12, sides: 9 });
    if (h > 5) (T.cedar(o.at(x - 2.1, y - 0.3, z + 0.5), h * 0.72, h * 0.25, rgb(0x3a7078), { tiers: 5, snow: 1, from: 0.12 }), T.cedar(o.at(x + 1.9, y - 0.3, z + 0.9), h * 0.56, h * 0.21, rgb(0x2a5a68), { tiers: 4, snow: 1, from: 0.12 }));
    return;
  }
  const big = h > 4;
  T.crownTree(o.at(x, y, z, o.R() * 6), h, BARK, look.leaf, look.inner, big ? 7 : 4, big ? 84 : 40, 0.17 + h * 0.036);
  m.sway = 0;
}
// Low things that make a ground a place: bushes and flowers, thickest along the edge, and never where something stands or will stand.
function scatter(o: On, n: number, rx: number, rz: number, ground: (x: number, z: number) => number) {
  const { m, R, look, at, c: land } = o, taken = [...Object.values(THINGS).map((t) => t.at), [MOUND[0], 0, MOUND[1]]], free = (x: number, z: number, d: number) => !taken.some(([u, , w]) => Math.hypot(u - x, w - z) < d);
  for (let i = 0; i < n; i++) {
    const a = R() * 6.283, edge = i % 3 > 0, q = edge ? 0.8 + R() * 0.12 : 0.2 + 0.5 * Math.sqrt(R()), x = Math.cos(a) * rx * q, z = Math.sin(a) * rz * q, s = (edge ? 0.34 : 0.22) + R() * 0.44;
    if (!free(x, z, 1.7) || Math.hypot(x - STAND[0], z - STAND[2]) < 3 || (z > 1.6 && x > -2 && x < 3)) continue;
    const c = pick(R, look.low), p = at(x, ground(x, z) - 0.1, z);
    m.sway = 0.05;
    m.foot = 0.2;
    p.color(c, 0.03).lump(0, s * 0.42, 0, s, s * 0.8, 0.12, 1);
    if (edge && R() < 0.6) p.color(pick(R, look.low), 0.03).lump(s * 0.9, s * 0.26, 0.2, s * 0.62, s * 0.5, 0.12, 1);
  }
  // Grass, three blades at a time.
  for (let i = 0; i < 46; i++) {
    const a = R() * 6.283, q = Math.sqrt(R()) * 0.97, x = Math.cos(a) * rx * q, z = Math.sin(a) * rz * q;
    if (!free(x, z, 1) || Math.hypot(x - STAND[0], z - STAND[2]) < 3 || (z > 1.6 && x > -2 && x < 3)) continue;
    const p = at(x, ground(x, z) - 0.05, z, R() * 3), h = 0.24 + R() * 0.34, g = land === "fuyu" ? rgb(0xc2d4ea) : mix(pick(R, look.top), R() < 0.5 ? WHITE : [0, 0, 0], 0.16);
    m.sway = 0.3;
    m.foot = 0;
    for (const [d, w] of [[-0.12, -0.5], [0, 0.05], [0.12, 0.55]]) p.color(g, 0.04).tri([d - 0.07, 0, 0], [d + 0.07, 0, 0], [d + w * h * 0.7, h * (1.1 - Math.abs(w) * 0.5), 0.04]);
  }
  // Stones to step on, from the water up to the great thing, and one side way to the bamboo.
  for (const [u, w, r] of [[0.9, 0.95, 0.42], [0.4, 0.84, 0.38], [-3.2, 0.08, 0.34], [-3.9, -0.12, 0.3], [3.4, 0.12, 0.34], [4.2, -0.06, 0.3]]) {
    const z = w * rz;
    at(u, ground(u, z) - 0.03, z).color(pick(R, land === "fuyu" ? [CLIFF[0], CLIFF[3]] : CLIFF), 0.02).lump(0, 0, 0, r, 0.15, 0.1, 1);
  }
  m.sway = 0;
}
// A pillar of rock in the water behind it; from there, once the verb is known well, water comes down.
function spire(o: On, x: number, z: number, r: number, h: number, wet: boolean) {
  const { m, look, R, at } = o;
  land(o, { x, y: 0, z, rx: r * 0.9, rz: r * 0.72, h, top: look.top, n: 10 });
  land(o, { x: x + r * 0.95, y: 0, z: z + 0.5, rx: r * 0.64, rz: r * 0.52, h: h * 0.62, top: look.top, n: 9 });
  // Pines hold on to it, as they do there.
  const needles = o.c === "fuyu" ? [SNOW[0], SNOW[1], rgb(0x4c7c84)] : [rgb(0x2f7450), rgb(0x3f8a5a), rgb(0x265c44)];
  pine(at(x - r * 0.25, h + 0.1, z, 0.4), 3.2 + R(), needles);
  pine(at(x + r * 0.4, h, z + r * 0.2, 2.6), 2.2 + R() * 0.6, needles);
  pine(at(x + r, h * 0.62, z + 0.4, 3.6), 2.1, needles);
  if (wet) m.falls.push({ x: o.x + (x + r * 0.1) * o.flip, y0: 0, y1: h + 0.1, z: z + r * 0.86, w: r * 0.32, yaw: 0 });
}

// ---- What each ending has put there ----
// Where they stand is the same on every island, only the other way round on some: so one learns where to look.
// at: where its middle is, for the finger and for the word that is shown there.
type Thing = { at: P3; draw: ((o: On) => void) | null };
export const THINGS: Record<FormId, Thing> = {
  // As it is in the book: what it means, see shirushi.
  dic: { at: [0.2, 5.4, 1.7], draw: ({ m, at, verb }) => {
    at(...STAND);
    mark(m, verb);
  } },
  // And then: a bridge to the next.
  te: { at: [10.4, 2.6, 1.2], draw: (o) => {
    land(o, { x: 14.8, y: 0, z: 1.2, rx: 2.1, rz: 1.8, h: 1.75 + D, top: o.look.top, n: 12 });
    bridge(o.at(10.6, 1.8 + D, 1.2), 6.2, 1.5, 1.5, () => true);
    T.stoneLantern(o.at(15.4, 1.9 + D, 1.7), 0.9);
    o.m.sway = 0;
    T.crownTree(o.at(14.7, 1.9 + D, 0.2), 2.8, BARK, o.c === "fuyu" ? SNOW : o.look.leaf, o.look.inner, 3, 26, 0.3);
  } },
  // It was: a photograph.
  ta: { at: [-4.2, 4.2, 3.2], draw: ({ at, fresh }) => {
    photo(at(-4.2, 1.3 + G, 3.2, 0.12).turn(0, 0, 0, 0, -0.1, 0, 0.4), fresh ? "new" : false);
    at(-4.2, 1.35 + G, 3.2, 0.12).color(WOOD).stick([0, 1.7, -0.2], [0, -0.3, -1.2], 0.06, 0.06, 4);
  } },
  // Not: a gate out in the water that leads to nothing, with a rope across it.
  nai: { at: [6.6, 3.4, 8.9], draw: ({ at }) => {
    T.torii(at(6.6, 0, 8.9, -0.5), 3.1, 3.7, 0.19, {});
    const m = at(6.6, 0, 8.9, -0.5), y = (u: number) => 1.75 - 0.5 * (1 - (2 * u - 1) ** 2), N = 8;
    m.foot = 0;
    for (let i = 0; i < N; i++) m.color(rgb(0xe6d6a8), 0.05).stick([-1.5 + (3 * i) / N, y(i / N), 0], [-1.5 + (3 * (i + 1)) / N, y((i + 1) / N), 0], 0.085, 0.085, 5);
    // Tied round either post.
    for (const e of [-1, 1]) for (const h of [1.68, 1.83]) m.color(rgb(0xe6d6a8), 0.05).lathe([[0.2, h - 0.08], [0.27, h - 0.03], [0.27, h + 0.03], [0.2, h + 0.08]], 10, { x: e * 1.55 });
    // White paper hangs from it, folded once this way and once that.
    for (const u of [0.22, 0.5, 0.78]) for (let k = 0; k < 3; k++) {
      const x = -1.5 + 3 * u + (k % 2 ? 0.07 : -0.05), t = y(u) - 0.03 - k * 0.2;
      m.color(WHITE, 0.3).quad([x - 0.13, t - 0.3, 0.1], [x + 0.13, t - 0.24, 0.1], [x + 0.13, t, 0.1], [x - 0.13, t - 0.06, 0.1]);
    }
  } },
  // Politely: a pagoda.
  masu: { at: [5.5, 5.6, -1.9], draw: ({ at }) => T.pagoda(at(5.5, 1.75 + G, -1.9, 0.2), 1.4, 3, { body: rgb(0xd04a34), tile: rgb(0x4c5c9c), lit: 0.95 }) },
  // Wished for: the bamboo of the seventh of July, with a wish on every strip.
  tai: { at: [-5, 5.6, -2], draw: ({ m, at, R }) => {
    at(-5, 1.5 + G, -2);
    m.foot = 0.2;
    const N = 9, H = 5, bend = (q: number): P3 => [1.5 * q ** 2.6, H * q - 0.75 * q ** 4, 0.5 * q ** 2];
    m.sway = 0.02;
    for (let i = 0; i < N; i++) {
      const a = bend(i / N), b = bend((i + 1) / N);
      m.color(mix(rgb(0x4f9a56), rgb(0x86bc5c), i / N), 0.03).stick(a, b, 0.115 - i * 0.009, 0.108 - i * 0.009, 6).color(rgb(0xc4dc8c), 0.05).stick([b[0], b[1] - 0.03, b[2]], [b[0], b[1] + 0.03, b[2]], 0.125 - i * 0.009, 0.125 - i * 0.009, 6);
    }
    const DYE = [rgb(0xf0523c), rgb(0xffcf4a), rgb(0xfffaf0), rgb(0x4a86e0), rgb(0x9a6ad8), rgb(0xf58ab0), rgb(0x4fae72)];
    m.foot = 0;
    for (let i = 0; i < 15; i++) {
      const q = 0.36 + (i / 15) * 0.63, a = i * 2.4 + R() * 0.6, l = 1.5 - q * 0.75, p = bend(q), e: P3 = [p[0] + Math.cos(a) * l, p[1] + 0.32 - 0.25 * l, p[2] + Math.sin(a) * l * 0.8];
      m.sway = 0.1;
      m.color(rgb(0x5a9c58)).stick(p, e, 0.028, 0.014, 3);
      // Leaves in threes, and from the end of it a strip of paper.
      for (let k = 0; k < 5; k++) {
        const t = 0.45 + k * 0.14, c: P3 = [p[0] + (e[0] - p[0]) * t, p[1] + (e[1] - p[1]) * t, p[2] + (e[2] - p[2]) * t], b = a + (k % 2 ? 0.8 : -0.8), n = 0.5 + R() * 0.2;
        m.color(mix(rgb(0x4e9e52), rgb(0xa8d068), R()), 0.05).tri(c, [c[0] + Math.cos(b) * n * 0.55 - 0.09, c[1] - 0.02, c[2] + Math.sin(b) * n * 0.55 + 0.07], [c[0] + Math.cos(b) * n, c[1] - 0.24, c[2] + Math.sin(b) * n]).tri(c, [c[0] + Math.cos(b) * n, c[1] - 0.24, c[2] + Math.sin(b) * n], [c[0] + Math.cos(b) * n * 0.55 + 0.09, c[1] - 0.04, c[2] + Math.sin(b) * n * 0.55 - 0.07]);
      }
      m.sway = 0.24;
      const y = e[1] - 0.12, w = 0.13, h = 0.72;
      m.color(rgb(0xf4ead8)).stick(e, [e[0], y, e[2]], 0.012, 0.012, 3);
      m.color(DYE[i % 7], 0.16).quad([e[0] - w, y - h, e[2] + 0.05], [e[0] + w, y - h, e[2] - 0.03], [e[0] + w, y, e[2] - 0.03], [e[0] - w, y, e[2] + 0.05]);
      m.color(i % 7 === 2 ? rgb(0x4a3a40) : WHITE, 0.1).quad([e[0] - 0.025, y - h * 0.8, e[2] + 0.04], [e[0] + 0.025, y - h * 0.8, e[2] + 0.025], [e[0] + 0.025, y - h * 0.2, e[2] + 0.025], [e[0] - 0.025, y - h * 0.2, e[2] + 0.04]);
    }
    m.sway = 0;
  } },
  // It can: gold, with its wings up.
  pot: { at: [4.7, 4.2, 2.7], draw: (o) => {
    const { m, at } = o;
    // On a stone, and from the side, as a folded crane is known by.
    crane(at(4.7, 2.56 + G, 2.7, 1.85), 1.4, rgb(0xffc65a), { up: 1.1, wing: rgb(0xffe2a0) });
    at(4.7, 1.1 + G, 2.7, 0.3).color(rgb(0x8d8794)).box(1.4, 0.45, 1.2).color(rgb(0xa8a2ac)).box(0.8, 0.5, 0.7, 0, 0.45, 0).box(1.1, 0.18, 0.96, 0, 0.92, 0);
    at(4.7, 0.6 + G, 2.7);
    m.lamp([0, 2, 1], 0.7, 4, [1, 0.72, 0.34], 0);
  } },
  // If: beside it, where it might be winter; and where it is winter, spring.
  ba: { at: [-11.6, 3.4, -2], draw: (o) => {
    const winter = o.c === "fuyu";
    land(o, { x: -11.6, y: 0, z: -2, rx: 2.6, rz: 2.1, h: 1.5, top: winter ? LOOK.haru.top : SNOW, n: 13 });
    if (winter) T.crownTree(o.at(-11.6, 1.6, -2), 4.6, BARK, LOOK.haru.leaf, LOOK.haru.inner, 5, 40, 0.42);
    else for (const [x, z, h] of [[-12.3, -2.4, 5], [-10.5, -1.6, 3.6], [-12.4, -0.6, 2.6]] as const) T.cedar(o.at(x, 1.6, z), h, h * 0.31, rgb(0x34606a), { tiers: 5, snow: 1, from: 0.1 });
  } },
  // Done to it: rained on, by a small cloud that is there for nobody else.
  pass: { at: [11, 3, 6.4], draw: (o) => {
    const { m, at, R } = o;
    land(o, { x: 11, y: 0, z: 6.4, rx: 0.95, rz: 0.8, h: 0.75, top: [rgb(0x8c8a9c), rgb(0x7c7a90), rgb(0xa09cac)], n: 9 });
    at(11, 0.86, 6.4, 0.2).turn(0, 0, 0, 0, 0, 0.1, 1.15).use(DOGU.brolly, rgb(0xe04a34));
    at(11, 0, 6.4);
    m.foot = 0;
    for (const [x, y, z, r] of [[-0.75, 3.9, 0, 0.62], [0.05, 4.15, -0.1, 0.88], [0.85, 3.95, 0.05, 0.66], [0.3, 3.75, 0.3, 0.6], [-0.3, 3.72, 0.25, 0.55]] as const) m.color(mix(rgb(0x8e9ac4), rgb(0xc0cae4), R())).lump(x, y, z, r, r * 0.62, 0.08, 1);
    for (let i = 0; i < 22; i++) {
      const x = -1.15 + R() * 2.3, z = -0.6 + R() * 1.2, y = (Math.hypot(x, z) < 0.95 ? 2.5 : 0.5) + R() * 1.0;
      m.color(rgb(0xb8d4ff), 0.2).stick([x, y + 0.45, z], [x - 0.05, y, z], 0.022, 0.014, 3);
    }
  } },
  // Made to: up it leaps.
  // Over the leaves of a lotus; the carp itself is alive, see carps().
  caus: { at: [LEAP[0], 2.6, LEAP[1]], draw: (o) => {
    const { m, at, R } = o;
    for (const [x, z, r] of [[-1.5, 0.5, 0.85], [-0.35, 1.05, 0.62], [0.55, -0.75, 0.78], [1.55, 0.55, 0.7], [-1.0, -0.85, 0.55], [2.2, -0.45, 0.5]] as const) {
      const a0 = R() * 6.283, n = 13, p = at(LEAP[0] + x, 0.05, LEAP[1] + z);
      m.foot = 0;
      for (let i = 0; i < n; i++) {
        const q = (k: number): P3 => { const a = a0 + (k / n) * 5.7; return [Math.cos(a) * r, 0.05 + 0.07 * (k % 2), Math.sin(a) * r * 0.86]; };
        p.color(mix(rgb(0x4f9a68), rgb(0x86c078), (i % 2) * 0.6 + R() * 0.3), 0.04).tri([0, 0.03, 0], q(i), q(i + 1));
      }
    }
    for (const [x, z, k] of [[-0.75, 0.15, 1], [1.15, -0.15, 0.8]] as const) {
      const p = at(LEAP[0] + x, 0.05, LEAP[1] + z);
      m.foot = 0;
      for (const [n, r, h, w, c] of [[8, 0.5, 0.2, 0.2, rgb(0xffb4cc)], [7, 0.36, 0.42, 0.17, rgb(0xffcfde)], [5, 0.18, 0.52, 0.13, rgb(0xfff0f4)]] as const) for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + n, c0 = Math.cos(a), s0 = Math.sin(a), at2 = (d: number, u: number, y: number): P3 => [(c0 * d - s0 * u) * k, y * k, (s0 * d + c0 * u) * k];
        p.color(c, 0.24).quad(at2(0.04, 0, 0.05), at2(r * 0.6, w, h * 0.55), at2(r, 0, h), at2(r * 0.6, -w, h * 0.55));
      }
      p.color(rgb(0xffcf4a), 0.4).lump(0, 0.22 * k, 0, 0.1 * k, 0.08 * k, 0, 1);
    }
  } },
  // At one word: struck. The bolt still stands in the rock it went into.
  imp: { at: [9.3, 5.2, -5.4], draw: (o) => {
    const { m, at } = o;
    land(o, { x: 9.3, y: 0, z: -5.4, rx: 1.3, rz: 1.1, h: 3.5, top: [rgb(0x5a5468), rgb(0x4a4660), rgb(0x6c6478)], n: 9 });
    at(9.3, 4.85, -5.4, -0.15).turn(0, 0, 0, 0, 0, -0.1 * o.flip, 1.5).use(DOGU.bolt);
    at(9.3, 3.3, -5.4);
    m.foot = 0;
    for (let i = 0; i < 5; i++) m.color(rgb(0xffe49a), 0.8).stick([0, 0.42, 0.1], [Math.cos(i * 1.25 + 0.4) * 1.15, 0.12, Math.sin(i * 1.25 + 0.4) * 0.95], 0.05, 0.015, 3);
    m.lamp([0, 1.2, 0.8], 1, 5, [1, 0.8, 0.42], 0);
  } },
  // These two are alive, see flocks().
  vol: { at: [0, 11.8, 1], draw: null },
  ren: { at: [0.2, 3.3, 8.4], draw: null },
};
// Seven of the lanterns have stayed in the air over it.
function floats({ m, at }: On) {
  for (let i = 0; i < 7; i++) {
    const r = (i * 0.618 + 0.13) % 1, e = (i / 7) * 6.283 + 0.55, k = 0.92, p = at(Math.cos(e) * (6.4 + 3.4 * r), 9.4 + 5.2 * (1 - r), -0.4 + Math.sin(e) * (4 + 2 * r), i);
    m.foot = 0;
    m.sway = 0.5;
    m.plain = true;
    p.color(rgb(0xffb04e), 0.92).lathe([[0.25, -0.46], [0.36, -0.34], [0.41, 0], [0.36, 0.34], [0.25, 0.46]].map(([a, b]) => [a * k, b * k]), 9);
    p.color(rgb(0xc8321e), 0.5).lathe([[0.26, 0.44], [0.33, 0.33], [0.375, 0.27]].map(([a, b]) => [a * k, b * k]), 9).lathe([[0.375, -0.27], [0.33, -0.33], [0.26, -0.44]].map(([a, b]) => [a * k, b * k]), 9);
    p.color(rgb(0x3a2028)).lathe([[0, 0.56], [0.27, 0.54], [0.27, 0.44]].map(([a, b]) => [a * k, b * k]), 9).lathe([[0.27, -0.44], [0.27, -0.54], [0, -0.56]].map(([a, b]) => [a * k, b * k]), 9);
    p.color(GOLD, 0.2).stick([0, -0.5, 0], [0, -0.92, 0], 0.03, 0.06, 5);
    m.plain = false;
    m.lamp([0, 0, 0], 0.5, 5, [1, 0.62, 0.28], 0.95);
  }
  m.sway = 0;
}
// How high the tree is after so many days.
const HIGH = [3, 4.4, 5.8, 7, 8.2];
const grounds = (p: Plot, R: Rnd) => (p.known ? { rx: 7.6 + Math.min(4, p.days) * 0.22 + R() * 0.5, rz: 5.1 + R() * 0.5, h: 1.25 + G } : { rx: 3.6 + R() * 1.6, rz: 2.8 + R() * 1.1, h: 0.8 + R() * 0.7 });

type Made = { all: THREE.Object3D[]; geo: THREE.BufferGeometry[]; mats: THREE.Material[] };
type Isle = {
  p: Plot; x: number; z: number; flip: number; all: THREE.Object3D[]; geo: THREE.BufferGeometry[]; mats: THREE.Material[]; rise: { value: number }; up: number; made: boolean; seen: boolean;
  tops: number; flag: [number, number, number]; hang?: number; lit: number; fog: number; seed: number; flown?: number; turn?: number; leap?: number; extra: { rise: { value: number }; t: number }[]; wood: Made | null; model: Made | null; haze: { value: number }; dye: THREE.Vector4;
};

const CELL: [number, number] = [100, 256], GRID: [number, number] = [20, 5], WIDE = 2.5;
const FLAG_VERT = /* glsl */ `
in vec4 aAt, aCell, aDye, aLive; uniform vec3 uCam; uniform float uFace; out vec2 vQ, vU; out vec3 vW, vN; out vec3 vDye; out vec2 vLive;
// aAt: x, height of its bar, z, how long the cloth is. aLive: how far it is let down, how brightly it is lit, how faded it is, its own number.
void main(){ float u=position.x, v=position.y, k=aLive.x; k=1.-(1.-k)*(1.-k)*(1.-k);
  float c=cos(uFace), s=sin(uFace); vec2 X=vec2(c,-s), Z=vec2(s,c);
  float a=u*(.35+.65*v)*.5, ph=uT*2.4-u*2.2+v*3.8+aLive.w*6.3, w=sin(ph)*a, d=cos(ph)*a;
  vec3 p=vec3(aAt.x,mix(aAt.y*.5,aAt.y,k)-v*aAt.w*k,aAt.z); p.xz+=X*(u*${WIDE.toFixed(2)}+.12-.1*w)+Z*(w*.9+.05);
  vQ=vec2(u,v); vU=vec2(aCell.x+u*aCell.y,aCell.z+v*aCell.w); vDye=aDye.rgb; vLive=vec2(aLive.y,aLive.z); vW=p; vN=normalize(vec3(Z.x-X.x*d*.9,.1*w,Z.y-X.y*d*.9));
  gl_Position=k<.02?vec4(0.,0.,-9.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`;
const FLAG_FRAG = /* glsl */ `
in vec2 vQ, vU; in vec3 vW, vN, vDye; in vec2 vLive; out vec4 o; uniform sampler2D uWords; uniform float uClip;
void main(){ if(uClip>.5&&vW.y<0.) discard; int i=side(vW); vec3 v=uCam-vW; float dist=length(v); v/=dist; vec3 n=normalize(vN); if(dot(n,v)<0.) n=-n;
  vec4 t=texture(uWords,vU); float nl=dot(n,SUN(i).xyz); vec3 light=mix(AGND(i).rgb,ASKY(i).rgb,n.y*.5+.5)*1.15+KEY(i).rgb*(.55+.45*max(nl,0.)+.5*max(-nl,0.));
  float hem=max(step(vQ.y,.05),step(.975,vQ.y)); vec3 c=mix(t.rgb*t.rgb,vDye,min(hem,1.)); c=mix(c,vec3(dot(c,vec3(.3,.55,.15)))*vec3(.86,.9,1.)*.8+.08,vLive.y);
  c*=light*.85+.18+vLive.x*vec3(.9,.6,.3); c=mix(c,hazeOf(i,-v),airOf(i,vW,dist)*.8); o=vec4(c,blurry(dist)); }`;

// Water is wanted here: a drop in a bubble over the dry tree, as large on the page from anywhere.
const DROP_VERT = /* glsl */ `
in vec4 aAt; uniform float uSign; out vec2 vP; out float vK;
void main(){ vP=position.xy; vec4 v=viewMatrix*vec4(aAt.xyz,1.); float d=-v.z, k=aAt.w*uSign*smoothstep(190.,120.,d); vK=k;
  v.xy+=position.xy*vec2(1.,1.)*clamp(d*.03,1.7,3.4)*k; v.y+=.22*sin(uT*2.4+aAt.x)+.6; gl_Position=k<.02?vec4(0.,0.,-9.,1.):projectionMatrix*v; }`;
const DROP_FRAG = /* glsl */ `
in vec2 vP; in float vK; out vec4 o; uniform float uClip;
void main(){ if(uClip>.5) discard; vec2 p=vP*1.12, q=p-vec2(0.,.14); float w=fwidth(p.x)*1.2, tail=max(abs(p.x)-.26*(p.y+1.02),p.y+.55), b=min(length(q)-.8,tail), a=smoothstep(w,-w,b); if(a<.01) discard;
  vec2 e=q+vec2(0.,.1); float t=clamp((e.y+.02)/.62,0.,1.), g=e.y>0.?abs(e.x)-.34*(1.-t)*sqrt(1.-t*.55):length(e)-.34; float dr=smoothstep(w,-w,g), hi=smoothstep(w,-w,length(e-vec2(-.11,-.08))-.07);
  vec3 c=mix(vec3(.98,.94,.86),vec3(.05,.34,.86),dr); c=mix(c,vec3(.8,.93,1.),hi*dr); c=mix(c,vec3(.55,.62,.75),smoothstep(-.07-w,-.07+w,b)*.35); o=vec4(c,a); }`;

const STEP = 29; // from one island to the next
// To see it come up: where its middle is and how far it reaches, where that isn't plain from where its word hangs.
const NEAR: Partial<Record<FormId, [number, number, number?, number?]>> = { dic: [4.8, 3.6], ta: [3.7, 2.3], tai: [4.8, 4, undefined, 0.8], vol: [4.2, 5.2, 3.4, 0], caus: [2, 3.6], ren: [3.2, 3.2], te: [2.6, 4.6], ba: [2.8, 4.2], pass: [2.6, 3], imp: [4.8, 3.6] };
const SEEDS = [7, 44, 52, 14, 36, 21, 43, 32, 39]; // red waves, blue hemp, gold rings, green hemp, purple rings, ...
const INSIDE = new Set<FormId>(["dic", "pot", "caus", "tai"]); // looked at from over the island, with open water behind
const AFLOAT = new Set<FormId>(["nai", "caus", "ba", "te", "pass", "ren", "imp"]), UP_AT = 1.25, SPROUT = 3.5;
const ALOFT = [0.75, 2.95, 4.5] as const; // from when until when those that fly together go up, and when they are over the island for good
const seg01 = (x: number) => clamp(x, 0, 1);
const FLAT = 0.2; // risen so far they still lie flat on the water, and are not shown
const START = -46; // here the first of them lie low in the picture
const ORDER: Climate[] = ["haru", "natsu", "aki", "fuyu", "kin"];
// Where they all lie: five seas, one behind the other, four and five islands wide. The two odd verbs are in the midst of the first.
// Where each of them lies, for whoever wants them somewhere else than in the sea of all of them.
export type Place = { x: number; z: number; flip: number };
function chart(plots: Plot[]): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [], R = rng(77), odd = plots.flatMap((p, i) => (p.climate === "fuji" ? [i] : []));
  let z = 0, row = 0;
  for (const c of ORDER) {
    const own = plots.flatMap((p, i) => (p.climate === c ? [i] : []));
    if (c === "haru") own.splice(6, 0, ...odd);
    for (let k = 0; k < own.length; row++) {
      const m = Math.min(row % 2 ? 5 : 4, own.length - k);
      for (let j = 0; j < m; j++, k++) out[own[k]] = { x: (j - (m - 1) / 2) * STEP * 1.06 + (R() - 0.5) * 8, z: z + (R() - 0.5) * 9 };
      z -= STEP * 0.76;
    }
    z -= 8;
  }
  return out;
}

export class Gunto {
  readonly group = new THREE.Group();
  readonly list: Isle[] = [];
  private flags!: THREE.Mesh;
  private drops!: THREE.Mesh;
  private dropAt!: THREE.InstancedBufferAttribute;
  private sign = { value: 1 };
  signs = true; // whether what is dry says so
  private live!: THREE.InstancedBufferAttribute;
  private tex: THREE.CanvasTexture;
  private face = { value: 0 };
  private flock: Cranes;
  private hero: Cranes;
  private me = newBird({ size: 1.6, glow: 0.3 });
  // ---- where the glass is ----
  private at = { x: 0, z: START }; // what lies in the middle of the picture
  private v = { x: 0, z: 0 };
  private end = 0;
  private held = false;
  private to: { i: number; k: number; dir: 1 | -1; yaw: number; turn: number; from: { x: number; z: number }; out?: { x: number; z: number } } | null = null;
  private sway = 0;
  tall = 27;
  lift = 0; // how far up the page the island one is at is moved, in heights of it
  shown = 99; // up to which one they show their flags
  zoom = 1; // less than one draws everything near
  shift = 0; // and how far to the right, where the page about it lies on the left
  wide = 30; // how much is seen beside the island one is at
  private lifted = 0;
  private shifted = 0;
  private aim = 0; // how far to the side the glass turns, for what stands out there
  private aimed = 0;
  private next: number | null = null;
  // Somebody else holds the glass.
  glass: ((dt: number, P: THREE.Vector3, L: THREE.Vector3) => number) | null = null;
  reach = 310; // how far off they come up
  // ---- the stage before the island one is at ----
  private butai: Butai | null = null;
  private wants = false; // to be near it
  private by = 0; // how near one is
  private span = 8;
  private off = 0;
  private near: { f: FormId; i: number; t: number; p: P3; r: number; eye?: number; up: boolean; beat: number } | null = null; // something that comes up while one is close to it
  private by2 = 0; // how close
  private print: Shashin | null = null;
  private last: { p: P3; r: number; eye?: number; side: number } | null = null;
  private via: { P: THREE.Vector3; L: THREE.Vector3; k: number } | null = null;
  private now = 0;
  private P = new THREE.Vector3();
  private L = new THREE.Vector3();
  private fogs: THREE.Mesh | null = null;
  private fogAt!: THREE.InstancedBufferAttribute;
  private fogHow!: THREE.InstancedBufferAttribute;

  constructor(private e: Engine, plots: Plot[], own: THREE.Texture, private bits: Bits, private fx: (name: "unfold" | "gold" | "tear" | "splash" | "hyu" | "boomL" | "crackle", k: number, rate: number, wait?: number) => void, lane?: Place[]) {
    const where = lane ?? chart(plots);
    plots.forEach((p, i) => {
      let h = 7;
      for (const c of p.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
      this.list.push({ p, x: where[i].x, z: where[i].z, flip: lane ? lane[i].flip : h % 2 ? 1 : -1, all: [], geo: [], mats: [], rise: { value: -1e9 }, up: FLAT, made: false, seen: false, tops: 0, flag: [0, 0, 0], lit: 0, fog: p.fog ? 1 : 0, seed: h, extra: [], wood: null, model: null, haze: { value: 1 }, dye: new THREE.Vector4(where[i].x, where[i].z, -3, 0) });
    });
    this.end = Math.min(...where.map((w) => w.z)) + 10;
    // First of all over the finest of one's own.
    const best = this.list.filter((l) => l.p.known).reduce<Isle | null>((a, b) => (a && this.worth(a) >= this.worth(b) ? a : b), null);
    if (best) this.at = { x: best.x * 0.86, z: Math.min(START, best.z + 1) };
    this.tex = this.words();
    this.makeFlags();
    this.makeFog();
    this.makeDrops();
    this.flock = new Cranes(e, 120, this.papers(), 3);
    this.hero = new Cranes(e, 1, own, 1);
    this.group.add(this.flock.mesh, this.hero.mesh);
    e.scene.add(this.group);
  }
  // What the birds are folded from: every one in a flock from a pattern of its own.
  private papers() {
    const S = 128, cv = document.createElement("canvas"), g = cv.getContext("2d")!;
    cv.width = cv.height = S * 3;
    SEEDS.forEach((seed, i) => washi(g, S, seed, "", { x: (i % 3) * S, y: Math.floor(i / 3) * S }));
    const tex = new THREE.CanvasTexture(cv);
    tex.flipY = false;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    return tex;
  }
  private worth = (l: Isle) => l.p.has.length + l.p.days * 1.5 - (l.p.fog ? 3 : 0);
  private words() {
    const c = document.createElement("canvas"), [w, h] = CELL;
    c.width = w * GRID[0];
    c.height = h * GRID[1];
    const g = c.getContext("2d")!;
    g.fillStyle = "#fbf5e8";
    g.fillRect(0, 0, c.width, c.height);
    g.textAlign = "center";
    g.textBaseline = "middle";
    this.list.forEach((l, i) => {
      const cs = [...l.p.id], X = (i % GRID[0]) * w, Y = Math.floor(i / GRID[0]) * h, step = Math.min(72, (h - 30) / cs.length);
      g.font = `900 ${step * 1.02}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Noto Serif CJK JP",serif`;
      g.fillStyle = "#1c1418";
      cs.forEach((ch, k) => g.fillText(ch, X + w / 2, Y + 20 + step * (k + 0.5)));
    });
    const t = new THREE.CanvasTexture(c);
    t.flipY = false;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = 4;
    return t;
  }
  // At the shore on the left, or on the right: where its flag hangs, how much of the picture it is, and how large.
  private hoist(l: Isle): [number[], number, number] {
    const cs = [...l.p.id].length, step = Math.min(72, (CELL[1] - 30) / cs), px = Math.min(CELL[1], 20 + step * cs + 12), k = l.p.known ? 1 : 0.72, long = (px / CELL[0]) * WIDE;
    const x = l.x - (l.p.known ? l.flip * 6.7 : 2.6) - WIDE / 2, z = l.z + (l.p.known ? 6.3 : 3), bar = long * 1 + (l.p.known ? 3.1 : 1.9);
    l.flag = [x, bar, z];
    l.tops = bar;
    return [[x, bar, z, long], px, k];
  }
  // One that was only a name so far is a whole island now, and comes up anew.
  private meet(i: number) {
    const l = this.list[i], g = this.flags.geometry, at = g.getAttribute("aAt") as THREE.InstancedBufferAttribute, dye = g.getAttribute("aDye") as THREE.InstancedBufferAttribute;
    l.p.known = true;
    const [a, , k] = this.hoist(l);
    at.set(a, i * 4);
    dye.setW(i, k);
    at.needsUpdate = dye.needsUpdate = true;
    if (!l.made) return;
    this.fold(l);
    this.make(l);
    l.up = FLAT;
  }
  private makeFlags() {
    const grid = new THREE.PlaneGeometry(1, 1, 5, 8).translate(0.5, 0.5, 0), g = new THREE.InstancedBufferGeometry(), n = this.list.length, at = new Float32Array(n * 4), cell = new Float32Array(n * 4), dye = new Float32Array(n * 4);
    g.setIndex(grid.index);
    g.setAttribute("position", grid.getAttribute("position"));
    this.list.forEach((l, i) => {
      const [a, px, k] = this.hoist(l);
      at.set(a, i * 4);
      cell.set([(i % GRID[0]) / GRID[0], 1 / GRID[0], Math.floor(i / GRID[0]) / GRID[1], px / CELL[1] / GRID[1]], i * 4);
      dye.set([...LOOK[l.p.climate].dye, k], i * 4);
    });
    const put = (n: string, a: Float32Array) => g.setAttribute(n, new THREE.InstancedBufferAttribute(a, 4));
    put("aAt", at);
    put("aCell", cell);
    put("aDye", dye);
    this.live = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.live.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("aLive", this.live);
    g.instanceCount = n;
    this.flags = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: COMMON + FLAG_VERT, fragmentShader: COMMON + HAZE + FLAG_FRAG, uniforms: { ...this.e.u, uWords: { value: this.tex }, uFace: this.face } }));
    this.flags.frustumCulled = false;
    this.group.add(this.flags);
  }
  private makeDrops() {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2);
    g.setIndex(q.index);
    g.setAttribute("position", q.getAttribute("position"));
    this.dropAt = new THREE.InstancedBufferAttribute(new Float32Array(this.list.flatMap((l) => [l.x + 0.3 * l.flip, 3 + G + HIGH[clamp(l.p.days, 0, 4)], l.z - 2.6, 0])), 4);
    this.dropAt.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("aAt", this.dropAt);
    g.instanceCount = this.list.length;
    this.drops = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, vertexShader: COMMON + DROP_VERT, fragmentShader: COMMON + DROP_FRAG, uniforms: { ...this.e.u, uSign: this.sign } }));
    this.drops.frustumCulled = false;
    this.drops.renderOrder = 64;
    this.group.add(this.drops);
  }
  // Where a verb is about to be forgotten there is mist.
  private makeFog() {
    const at: number[] = [], how: number[] = [], R = rng(9);
    this.list.forEach((l) => {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * 6.283 + R() * 0.5, q = i % 3 ? 1 : 0.4;
        at.push(l.x + Math.cos(a) * 10.4 * q, 0.7 + R() * 1.3 + (i % 3 ? 0 : 2.6), l.z + Math.sin(a) * 7.4 * q + 1, 3.8 + R() * 2);
        how.push(0, R(), 0, 0);
      }
    });
    this.fogs = this.e.mist(at, how, { value: 0 }, true);
    const g = this.fogs.geometry;
    this.fogAt = g.getAttribute("at") as THREE.InstancedBufferAttribute;
    this.fogHow = g.getAttribute("how") as THREE.InstancedBufferAttribute;
    this.group.add(this.fogs);
  }
  // Folded only when it is about to be seen.
  private make(l: Isle) {
    l.made = true;
    const m = new Mesher(rng(l.seed)), R = m.rnd, look = LOOK[l.p.climate], g = grounds(l.p, R);
    const at: On["at"] = (x, y, z, ry = 0, fold = GROW) => m.obj(l.x + x * l.flip, y, z, ry * l.flip, fold);
    const o: On = { m, R, at, look, flip: l.flip, c: l.p.climate, x: l.x, verb: l.p.id };
    if (l.p.known) {
      const ground = land(o, { x: 0, y: 0, z: 0, rx: g.rx, rz: g.rz, h: g.h, top: look.top, n: 24, hill: 0.86, cove: l.seed % 3 ? 0.96 : 0 });
      if (l.seed % 5 < 2 && l.z < -34) spire(o, -10.4, -6.8, 1.7 + R() * 0.5, 7 + R() * 3.4, l.p.days >= 3);
      scatter(o, 26, g.rx, g.rz, ground);
      // A few stones that have come off it.
      for (let i = 0; i < 4; i++) {
        const a = 0.4 + R() * 5.4, x = Math.cos(a) * g.rx * 1.42, z = Math.sin(a) * g.rz * 1.5;
        if ([...Object.values(THINGS).map((t) => t.at), [-7, 0, 6.3], [14.8, 0, 1.2]].some(([u, , w]) => Math.hypot(u - x, w - z) < 2.9)) continue;
        land(o, { x, y: 0, z, rx: 0.5 + R() * 0.6, rz: 0.4 + R() * 0.45, h: 0.4 + R() * 0.8, top: look.top, n: 7 });
      }
      this.plantWood(l, l.p.fog, l.rise);
      if (!l.p.has.includes("dic")) this.model(l);
      if (l.p.feast) floats(o);
      for (const f of l.p.has) THINGS[f].draw?.(o);
    } else {
      land(o, { x: 0, y: 0, z: 0, rx: g.rx * 0.9, rz: g.rz * 0.9, h: g.h, top: [mix(look.top[0], CLIFF[1], 0.55), mix(look.top[1], CLIFF[1], 0.6), CLIFF[3]], n: 14 });
      for (let i = 0; i < 3; i++) o.at((R() - 0.5) * 3, g.h + 0.22, (R() - 0.5) * 2).color(mix(pick(R, look.low), CLIFF[1], 0.3)).lump(0, 0.1, 0, 0.3 + R() * 0.3, 0.26, 0.1, 1);
    }
    // The staff of its banner.
    const [fx, fy, fz] = l.flag;
    m.obj(fx, 0, fz - l.z).color(WOOD).stick([0, -1.2, 0], [0, fy + 0.35, 0], 0.1, 0.07, 6).stick([0, fy, 0], [WIDE + 0.25, fy, 0], 0.045, 0.04, 4);
    m.color(GOLD, 0.15).lump(0, fy + 0.5, 0, 0.2, 0.2, 0, 1);
    this.put(l, m, l.rise);
  }
  // Its tree, and a small wood after some days. Dry while the verb is about to be forgotten; for that it is apart from the rest.
  private plantWood(l: Isle, dry: boolean, rise: { value: number }) {
    const m = new Mesher(rng(l.seed + 5)), R = m.rnd, o: On = { m, R, look: LOOK[l.p.climate], flip: l.flip, c: l.p.climate, x: l.x, verb: l.p.id, at: (x, y, z, ry = 0, fold = GROW) => m.obj(l.x + x * l.flip, y, z, ry * l.flip, fold) };
    tree(o, 0.3, 2.3 + G, -2.6, HIGH[clamp(l.p.days, 0, 4)] * (0.94 + R() * 0.12), dry);
    if (l.p.days > 1) tree(o, -2.5, 1.7 + G, -4, HIGH[1] * 0.92, dry);
    if (l.p.days > 2) tree(o, 3.1, 1.7 + G, -4.1, HIGH[1] * 0.78, dry);
    l.wood = this.put(l, m, rise);
  }
  // What it is about, as a model in white paper; it is dyed when one says its name.
  private model(l: Isle) {
    const m = new Mesher(rng(l.seed + 3));
    m.obj(l.x + STAND[0] * l.flip, STAND[1], STAND[2]);
    mark(m, l.p.id, true);
    l.model = this.put(l, m, l.rise);
  }
  private clearAway(l: Isle, w: Made) {
    const gone = <V,>(a: V[], b: V[]) => a.filter((q) => !b.includes(q));
    w.all.forEach((q) => this.group.remove(q));
    [...w.geo, ...w.mats].forEach((q) => q.dispose());
    l.all = gone(l.all, w.all);
    l.geo = gone(l.geo, w.geo);
    l.mats = gone(l.mats, w.mats);
  }
  // It is said again: the dry tree goes, and it comes up in bloom.
  private bloom(l: Isle) {
    if (!l.made || !l.wood) return;
    const rise = { value: -1e9 };
    this.clearAway(l, l.wood);
    this.plantWood(l, false, rise);
    l.extra.push({ rise, t: FLAT + 0.1 });
    const c = LOOK[l.p.climate].leaf[0], y = 3 + HIGH[clamp(l.p.days, 0, 4)];
    this.bits.burst([l.x, y, l.z - 1], 60, 8, [c[0] * 1.2, c[1] * 1.2, c[2] * 1.2], { kind: 0, size: 0.3, life: 2, k: 1.1, r: 1.6, v: [0, 2.2, 0] });
    this.bits.burst([l.x, y - 1, l.z], 26, 6, [1, 0.8, 0.36], { kind: 1, size: 0.15, life: 1.2, k: 1.6, r: 1, v: [0, 3, 0] });
  }
  // What has changed on them since.
  keep(plots: Plot[]) {
    plots.forEach((p, i) => {
      const l = this.list[i], more = p.has.filter((f) => !l.p.has.includes(f)), was = l.p;
      if (was.known && more.length) this.grow(i, more, true);
      l.p = { ...p, has: [...p.has] };
      if (!was.known && p.known) return this.meet(i);
      if (!l.made) return;
      if (p.feast && !was.feast) {
        const m = new Mesher(rng(l.seed + 9));
        floats({ m, R: m.rnd, look: LOOK[p.climate], flip: l.flip, c: p.climate, x: l.x, verb: p.id, at: (x, y, z, ry = 0, fold = GROW) => m.obj(l.x + x * l.flip, y, z, ry * l.flip, fold) });
        this.put(l, m, l.rise);
      }
      if (p.fog && !was.fog) this.fold(l);
      else if ((was.fog && !p.fog) || was.days !== p.days) this.bloom(l);
    });
    return this;
  }
  private fold(l: Isle) {
    l.all.forEach((q) => this.group.remove(q));
    [...l.geo, ...l.mats].forEach((q) => q.dispose());
    l.all = [];
    l.geo = [];
    l.mats = [];
    l.made = false;
    l.wood = l.model = null;
    l.extra = [];
  }
  // Something new comes up on it.
  grow(i: number, forms: FormId[], quiet = false, light = 5) {
    const l = this.list[i];
    for (const f of forms) {
      if (l.p.has.includes(f)) continue;
      l.p.has.push(f);
      if (!l.made) continue;
      if (f === "vol" && !quiet) (l.flown = 0), (l.turn = Math.PI / 2 - 1.3 * l.flip + (this.now + ALOFT[2]) * 0.32 * l.flip - l.seed);
      const m = new Mesher(rng(l.seed + f.length * 7)), at: On["at"] = (x, y, z, ry = 0, fold = GROW) => m.obj(l.x + x * l.flip, y, z, ry * l.flip, fold), rise = { value: -1e9 };
      THINGS[f].draw?.({ m, R: m.rnd, at, look: LOOK[l.p.climate], flip: l.flip, c: l.p.climate, x: l.x, verb: l.p.id, fresh: !quiet });
      if (f === "dic" && l.model) this.clearAway(l, l.model), (l.model = null);
      if (m.n) this.put(l, m, rise);
      l.extra.push({ rise, t: FLAT });
      if (!quiet) this.touch(f, i, light);
    }
  }
  // An island of white paper, and then the colours come: from what stands in the middle of it out to its shore.
  blank(i: number) {
    this.list[i].dye.w = 1;
  }
  dye(i: number) {
    const l = this.list[i], c = LOOK[l.p.climate].leaf[0], x = l.x + STAND[0] * l.flip, z = l.z + STAND[2];
    if (l.dye.w < 0.5 || l.dye.z > 0) return;
    l.dye.set(x, z, 0.01, 1);
    this.e.u.uBurst.value.set(x, 5, z + 3, 3);
    this.e.u.uBurstC.value.set(0.5, 0.38, 0.2, 0);
    this.bits.burst([x, 4.4, z], 70, 10, [c[0] * 1.2, c[1] * 1.2, c[2] * 1.2], { kind: 0, size: 0.34, life: 1.9, k: 1.2, r: 1.8, v: [0, 3.4, 0] });
    this.bits.burst([x, 3.4, z], 50, 9, [1, 0.8, 0.36], { kind: 1, size: 0.18, life: 1.2, k: 1.5, r: 1.2, v: [0, 3.6, 0] });
    this.fx("unfold", 0.4, 1.25);
    this.fx("gold", 0.34, 0.9 + 0.1 * (i % 6));
  }
  // One is taken close to where something new will stand; it stirs there, and up it comes. How long that takes comes back.
  sprout(f: FormId): number {
    const i = this.to?.i;
    if (i === undefined || this.to!.dir < 0) return 0;
    this.ripe();
    if (!this.list[i].p.known) this.meet(i);
    const l = this.list[i], [x, y, z] = THINGS[f].at, [cy, r, eye, mid = 1] = NEAR[f] ?? [y * 0.56, Math.max(2.7, y * 0.66)];
    this.near = { f, i, t: 0, p: [l.x + x * mid * l.flip, cy, l.z + z], r, eye, up: false, beat: 0 };
    this.wants = false;
    return SPROUT + (f === "vol" ? 0.7 : 0) + (this.butai && this.butai.up > 0.5 ? 0.65 : 0);
  }
  // What was about to come up is there at once: somebody has gone on to something else.
  private ripe() {
    const c = this.coming;
    this.coming = null;
    if (c) this.grow(c.i, c.left, true), c.left.includes("ta") && this.snap(c.i);
    const n = this.near;
    if (n && !n.up) this.grow(n.i, [n.f], true);
    if (n?.f === "ta" && this.print?.of !== this.list[n.i].p.id) this.snap(n.i);
    this.near = null;
  }
  private stir(dt: number) {
    const n = this.near;
    if (!n) return;
    // Not before the stage has been put away.
    if (this.butai && this.butai.up > 0.45) return;
    n.t += dt;
    const wet = AFLOAT.has(n.f), [x, , z] = n.p;
    if (n.t > 0.55 && !n.up && (n.beat -= dt) <= 0) {
      n.beat = 0.13;
      const k = seg01((n.t - 0.55) / 0.7), a = this.now * 9;
      if (wet) this.e.ripple(x + 0.7 * Math.cos(a), z + 0.7 * Math.sin(a), 0.5 + 0.9 * k);
      else this.bits.burst([x + 0.9 * Math.cos(a), 1.9 + G, z + 0.9 * Math.sin(a)], 4, 1.5 + 2 * k, [1, 0.86, 0.52], { kind: 1, size: 0.09, life: 0.6, k: 1.8, r: 0.4, v: [0, 1.6 + 2 * k, 0] });
      this.e.u.uBurst.value.set(x, 2.4, z + 2.4, 0.8 + 1.6 * k);
      this.e.u.uBurstC.value.set(0.5, 0.38, 0.2, 0);
    }
    if (n.t >= UP_AT && !n.up) {
      n.up = true;
      this.grow(n.i, [n.f]);
      this.fx("unfold", 0.5, 1.05);
      if (wet) {
        this.fx("splash", 0.5, 1.15);
        for (const k of [2.2, 1.6, 1.2]) this.e.ripple(x, z, k);
        this.bits.burst([x, 0.3, z], 46, 6.5, [0.86, 0.95, 1], { kind: 0, size: 0.17, life: 0.9, k: 0.9, r: 1.3, v: [0, 6.5, 0] });
      } else this.bits.burst([x, 2 + G, z], 30, 5.5, [1, 0.96, 0.9], { kind: 0, size: 0.2, life: 1.2, k: 1.5, r: 1.2, v: [0, 3.6, 0] });
    }
    // The glass goes up with them.
    if (n.f === "vol") {
      const l = this.list[n.i], q = ease(seg01((n.t - UP_AT - ALOFT[0]) / 1.9));
      n.p[0] = l.x + 2.8 * l.flip * q;
      n.p[1] = 4.2 + 3.4 * q;
    }
    // Once it stands there it is taken.
    if (n.f === "ta" && n.t > UP_AT + 0.75 && this.print?.of !== this.list[n.i].p.id) this.snap(n.i, true), this.fx("gold", 0.3, 1.9);
    if (n.t >= SPROUT + (n.f === "vol" ? 0.7 : 0)) this.near = null;
  }
  chime() {
    this.fx("gold", 0.34, 1.5);
  }
  // Light falls on one of its things, and gold flies up from it.
  touch(f: FormId, i = this.to?.i, light = 5) {
    if (i === undefined) return;
    const l = this.list[i], [x, y, z] = THINGS[f].at, p: P3 = [l.x + x * l.flip, y, l.z + z], u = this.e.u;
    u.uBurst.value.set(p[0], p[1] + 1.5, p[2] + 3, light);
    u.uBurstC.value.set(0.5, 0.38, 0.2, 0);
    if (this.to?.i === i) this.aim = Math.abs(x) > 6 ? x * l.flip * 0.42 : 0;
    this.bits.burst(p, 46, 7, [1, 0.8, 0.36], { kind: 1, size: 0.16, life: 1.1, k: 1.6, r: 0.8, v: [0, 3.4, 0] });
    this.bits.burst([p[0], p[1] - 1, p[2]], 16, 5, [1, 0.95, 0.85], { kind: 0, size: 0.24, life: 1.3, k: 1.4, r: 1, v: [0, 2.6, 0] });
    this.fx("gold", 0.34, 0.9 + 0.12 * (Object.keys(THINGS).indexOf(f) % 6));
    // What they do when one asks them to: it leaps, it pours, it strikes again.
    if (f === "caus") l.leap = this.now;
    if (f === "pass") this.bits.burst([p[0], 3.6, p[2]], 60, 1.6, [0.66, 0.82, 1], { kind: 0, size: 0.12, life: 0.9, k: 0.2, r: 1.1, v: [0, -4.4, 0] }), this.fx("splash", 0.22, 1.5);
    if (f === "imp") u.uBurst.value.set(p[0], p[1] + 1, p[2] + 2, light * 2.2), this.fx("boomL", 0.3, 0.7), this.fx("crackle", 0.2, 0.8);
  }
  private put(l: Isle, m: Mesher, rise: { value: number }): Made {
    const n = [l.all.length, l.geo.length, l.mats.length];
    const off = { value: l.z }, raw = m.raw(), geo = toGeo(raw), mat = this.e.paper({ uOff: off, uFront: rise, uThin: l.haze, uDye: { value: l.dye } }), body = new THREE.Mesh(geo, mat), lamps = raw.lamps.filter((q) => q.s > 0);
    l.all.push(body);
    l.geo.push(geo);
    l.mats.push(mat);
    if (lamps.length) {
      const h = this.e.halos(lamps, off);
      (h.material as THREE.ShaderMaterial).uniforms.uFront = rise;
      l.all.push(h);
      l.geo.push(h.geometry);
      l.mats.push(h.material as THREE.Material);
    }
    const all: THREE.Object3D[] = l.all;
    if (raw.falls.length) {
      const f = this.e.falls(raw.falls, off);
      f.traverse((q) => {
        const { geometry: g, material: k } = q as THREE.Mesh;
        if (g) (l.geo.push(g), l.mats.push(k as THREE.Material), ((k as THREE.ShaderMaterial).uniforms.uFront = rise));
        // Its spray is soft where it lies on the water.
        const free = k && (k as THREE.ShaderMaterial).uniforms.uFreeM;
        if (free) free.value = 1;
      });
      all.push(f);
    }
    all.forEach((q) => ((q.frustumCulled = false), this.group.add(q)));
    return { all: l.all.slice(n[0]), geo: l.geo.slice(n[1]), mats: l.mats.slice(n[2]) };
  }

  // ---- The finger ----
  grab() {
    this.held = true;
    this.v.x = this.v.z = 0;
  }
  private get fov() {
    return (this.e.cam.aspect > 1 ? 44 : 55) * this.zoom;
  }
  private get deep() {
    return this.tall * 2.9;
  }
  drag(dx: number, dy: number, H: number, dt = 1 / 60) {
    if (this.to) return void (this.to.yaw = clamp(this.to.yaw - dx * 0.006, -1.1, 1.1));
    const per = (2 * Math.hypot(this.tall, this.deep) * Math.tan((this.fov * Math.PI) / 360)) / H, x = -dx * per, z = -dy * per * 1.9;
    this.at.x += x;
    this.at.z += z;
    this.v.x += (x / dt - this.v.x) * 0.35;
    this.v.z += (z / dt - this.v.z) * 0.35;
  }
  loose() {
    this.held = false;
  }
  // Which island is there on the page, 0 to 1 each way from the left and the top.
  hit(px: number, py: number): number | null {
    let best = -1, d0 = 1e9;
    const cam = this.e.cam, q = new THREE.Vector3();
    this.list.forEach((l, i) => {
      if (l.up < 0.3) return;
      const put = (x: number, y: number, z: number) => (q.set(x, y, z).project(cam), [q.x * 0.5 + 0.5, 0.5 - q.y * 0.5, q.z] as const);
      const r = l.p.known ? 8.5 : 5, [cx, cy, cz] = put(l.x, 2.5, l.z), [ex] = put(l.x + r, 2.5, l.z), [, ty] = put(l.x, l.tops + 1, l.z);
      if (cz > 1) return;
      const w = Math.max(0.05, Math.abs(ex - cx)), up = Math.max(0.03, cy - ty), y = py < cy ? (cy - py) / up : (py - cy) / (w * cam.aspect * 0.62), x = (px - cx) / w, d = Math.hypot(x, y);
      if (d < 1.15 && d + cz * 0.5 < d0) (d0 = d + cz * 0.5), (best = i);
    });
    return best < 0 ? null : best;
  }
  // yaw, turn: from which side at first, and how fast it goes round it.
  goTo(i: number, soon = false, yaw = 0, turn = 0) {
    const l = this.list[i], was = this.to;
    if (was?.i === i) return void (was.dir = 1);
    // From one straight to another: over from where the glass is now.
    if (was) (this.via = { P: this.P.clone(), L: this.L.clone(), k: 0 }), (this.at = { x: l.x, z: l.z });
    this.to = { i, k: soon || was ? 1 : 0, dir: 1, yaw, turn, from: { ...this.at } };
    this.v.x = this.v.z = this.aim = 0;
    this.wants = false;
    l.lit = 1;
    if (l.p.has.includes("ta")) this.snap(i);
  }
  // The photograph on it shows its own verb.
  private snap(i: number, fresh = false) {
    const l = this.list[i], p = (this.print ??= new Shashin(this.e)), [x, , z] = THINGS.ta.at;
    if (!p.mesh.parent) this.group.add(p.mesh);
    p.take(l.p.id, l.x, l.z, fresh);
    p.mesh.matrix.makeRotationFromEuler(new THREE.Euler(-0.1, 0.12 * l.flip, 0, "YXZ")).scale(new THREE.Vector3(0.4, 0.4, 0.4)).setPosition(l.x + x * l.flip, 1.3 + G, l.z + z);
  }
  // Its verb is played on the stage out in front, in this form; without one nobody there knows what is meant.
  // How long that takes comes back.
  act(form: FormId | null, brisk = false): number {
    const i = this.to?.i;
    if (i === undefined || this.to!.dir < 0) return 0;
    this.ripe();
    const l = this.list[i], b = (this.butai ??= new Butai(this.e));
    b.lamps?.release(null);
    b.lamps?.hang(this.names);
    b.hung = this.dark;
    if (b.where.x !== l.x || b.where.z !== l.z + STAGE) b.stop(), (b.up = 0), b.put(l.x, l.z + STAGE);
    b.play(l.p.id, form, brisk);
    this.aim = 0;
    this.wants = true;
    return lasts(l.p.id, form);
  }
  // ---- The lanterns over it ----
  private names: string[] = [];
  private dark = false;
  hang(names: string[]) {
    this.names = names;
    this.butai?.lamps?.hang(names);
  }
  // Night falls, and they are to be lit; or it is day again.
  dusk(on: boolean) {
    this.dark = on;
    if (this.butai) this.butai.hung = on;
  }
  get lamps() {
    return this.butai?.lamps ?? null;
  }
  // Where one of them is on the page.
  lampAt(i: number): [number, number] | null {
    const b = this.butai;
    if (!b?.lamps) return null;
    const [x, y] = b.lamps.spot(i), q = new THREE.Vector3(b.where.x + x, DECK + y, b.where.z + BACK).project(this.e.cam);
    return [q.x * 0.5 + 0.5, 0.5 - q.y * 0.5];
  }
  // All of them burn: one is drawn back, over the water stands the moon, there are fireworks, and what is new comes up on the
  // island. How long that takes comes back.
  // brief: it has been seen before.
  gala(forms: FormId[], sign: string, brief = false): number {
    const i = this.to?.i;
    if (i === undefined || !this.butai) return 0;
    this.ripe();
    if (!this.list[i].p.known) this.meet(i);
    this.fete = { t: 0, i, left: [...forms], on: true, sign, brief };
    this.aim = 0;
    return (brief ? 4.6 : 6.4) + forms.length * 0.22;
  }
  // Some new ones, not yet all: the stage is put away, and they come up on the island one after the other.
  raise(forms: FormId[]): number {
    const i = this.to?.i;
    if (i === undefined || !forms.length) return 0;
    if (forms.length === 1) return this.sprout(forms[0]);
    this.ripe();
    if (!this.list[i].p.known) this.meet(i);
    this.wants = false;
    this.coming = { i, left: [...forms], t: -1.5 };
    return 2.6 + forms.length * 0.3;
  }
  private coming: { i: number; left: FormId[]; t: number } | null = null;
  private rising(dt: number) {
    const c = this.coming;
    if (!c || (c.t += dt) < 0.3) return;
    c.t = 0;
    const f = c.left.shift()!;
    this.grow(c.i, [f]);
    this.aim = 0;
    if (f === "ta") this.snap(c.i, true);
    if (!c.left.length) this.coming = null;
  }
  // It is over, or somebody has seen enough: what was still to come is there.
  still() {
    const f = this.fete;
    if (!f?.on) return;
    f.on = false;
    this.grow(f.i, f.left.splice(0), true);
    if (this.list[f.i].p.has.includes("ta") && this.print?.of !== this.list[f.i].p.id) this.snap(f.i);
    this.sky?.douse();
  }
  private fete: { t: number; i: number; left: FormId[]; on: boolean; sign: string; brief: boolean } | null = null;
  private by3 = 0;
  private sky: Hanabi | null = null;
  private feast(dt: number) {
    const f = this.fete;
    this.by3 = clamp(this.by3 + (f?.on ? dt / 1.9 : -dt / 1.5), 0, 1);
    if (!f) return;
    const was = f.t, l = this.list[f.i], hit = (at: number) => was < at && f.t >= at;
    f.t += dt;
    if (!f.on) return void (this.by3 <= 0 && (this.fete = null));
    if (!this.sky) this.group.add((this.sky = new Hanabi(this.e)).mesh);
    const shoot = (x: number, y: number, z: number, r: number, o: Parameters<Hanabi["shoot"]>[2] = {}) => {
      const rise = this.sky!.shoot([l.x + x, y, l.z + z], r, o);
      this.fx("hyu", 0.24, 0.94 + Math.random() * 0.2);
      this.fx("boomL", 0.34, o.sign ? 0.8 : 1.05 + Math.random() * 0.2, rise + 0.1);
      this.fx("crackle", 0.2, 1, rise + 0.7);
    };
    // The lanterns come off their lines and go up over the island; there they stay, for it to be seen by.
    if (hit(LOOSE)) this.lamps?.release([0, 9.8, -STAGE + 0.5]), (this.wants = false), this.fx("unfold", 0.4, 0.8);
    if (hit(0.3)) shoot(-15, 39, -46, 11, { hue: 0, rise: 0.8 });
    if (hit(0.8)) shoot(16, 44, -52, 12, { hue: 2, rise: 0.85 });
    if (hit(1.3)) shoot(0.5, 46, -50, 17, { sign: f.sign, hue: 5, rise: 0.95 });
    if (!f.brief) {
      if (hit(3.3)) shoot(-18, 46, -56, 11, { hue: 3, rise: 0.8 });
      if (hit(3.7)) shoot(17, 37, -44, 10, { hue: 1, rise: 0.75 });
      if (hit(4.1)) shoot(0, 51, -54, 19, { weep: true, rise: 0.95 });
    }
    // One after the other, while the sky is bright.
    if (f.left.length && f.t > COME && Math.floor((f.t - COME) / 0.22) > Math.floor((was - COME) / 0.22)) {
      const q = f.left.shift()!;
      this.grow(f.i, [q], false, 1.1);
      this.aim = 0;
      if (q === "ta") this.snap(f.i, true);
    }
  }
  // Back to the island for a while.
  rest() {
    this.ripe();
    this.wants = false;
  }
  // What is being played there now.
  get playing(): FormId | null | undefined {
    return this.wants ? this.butai?.playing?.form : undefined;
  }
  // Up again, over where it was or over somewhere else.
  leave(over?: { x: number; z: number }) {
    this.ripe();
    this.wants = false;
    if (this.to) (this.to.dir = -1), (this.to.out = over);
    else if (over) this.at = over;
  }
  // It will be gone to next: what is around it is made while there is time.
  ready(i: number | null) {
    this.next = i;
  }
  // The glass over this place.
  see(x: number, z: number) {
    this.at = { x, z };
  }
  // The island that is seen best, to show a hand on it.
  nearest(): [number, number, number] | null {
    const q = new THREE.Vector3(), c = this.e.cam;
    let best: [number, number, number] | null = null, d0 = 1;
    for (const [i, l] of this.list.entries()) {
      if (!l.p.known || l.up < 1 || this.to) continue;
      q.set(l.x, 1.4, l.z + 4.2).project(c);
      // Near ones first, as long as finger and bubble have room: not far out to a side, nor under the button.
      const d = Math.abs(q.x) > 0.62 || q.y < -0.5 || q.y > 0.35 ? 9 : 0.6 * (q.y + 0.5) + 0.5 * Math.abs(q.x);
      if (q.z < 1 && d < d0) (d0 = d), (best = [q.x * 0.5 + 0.5, 0.5 - q.y * 0.5, i]);
    }
    return best;
  }
  // It is not about to be forgotten any more.
  clear(i: number) {
    const l = this.list[i];
    if (!l.p.fog) return;
    l.p.fog = false;
    l.lit = 1;
    this.bloom(l);
    this.fx("unfold", 0.36, 1.2);
  }
  // Everything that is new, everywhere at once.
  all(plots: Plot[]) {
    const n = plots.map((p, i) => [p, this.list[i]] as const).filter(([p, l]) => l.made && (p.has.length > l.p.has.length || (l.p.fog && !p.fog)));
    for (const [, l] of n) (l.lit = 1), this.bits.burst([l.x, 5, l.z], 36, 11, [1, 0.8, 0.36], { kind: 1, size: 0.5, life: 1.7, k: 1.1, r: 3, v: [0, 8, 0] });
    if (n.length) this.fx("gold", 0.4, 1);
    this.keep(plots);
  }
  get arrived() {
    return !!this.to && this.to.dir > 0 && this.to.k > 0.8 && !this.via;
  }
  get landed() {
    return this.to && this.to.dir > 0 ? this.to.i : null;
  }
  // The island in front, and where on the page its name hangs: the nearest whose name is all in the picture. It stays the one in
  // front until another is clearly nearer. only: no other than this one.
  private first = -1;
  front(only?: number): { i: number; x: number; y: number } | null {
    if (this.to) return null;
    const q = new THREE.Vector3(), c = this.e.cam;
    let best: { i: number; x: number; y: number } | null = null, d0 = 1.15;
    this.list.forEach((l, i) => {
      if ((only !== undefined && i !== only) || l.up < 1 || this.live.getX(i) < 0.9) return;
      const [x, bar, z] = l.flag;
      q.set(x + WIDE / 2, bar + 0.5, z).project(c);
      const X = q.x * 0.5 + 0.5, Y = 0.5 - q.y * 0.5;
      if (q.z > 1 || X < 0.07 || X > 0.93 || Y < 0.2 || Y > 0.74) return;
      // Those low in the picture are near; the middle of it comes first among equals.
      const d = 0.9 - Y + Math.abs(X - 0.5) * 0.5 - (i === this.first ? 0.07 : 0);
      if (d < d0) (d0 = d), (best = { i, x: X, y: Y });
    });
    this.first = (best as { i: number } | null)?.i ?? -1;
    return best;
  }
  // Where a thing of the island one is at lies on the page.
  spot(f: FormId): [number, number] | null {
    const i = this.to?.i;
    if (i === undefined) return null;
    const l = this.list[i], [x, y, z] = THINGS[f].at, q = new THREE.Vector3(l.x + x * l.flip, y, l.z + z).project(this.e.cam);
    return [q.x * 0.5 + 0.5, 0.5 - q.y * 0.5];
  }

  // ---- One moment ----
  step(dt: number) {
    this.now += dt;
    for (const { dye: q } of this.list) if (q.w > 0.5 && q.z > 0 && q.z < 99) q.z = Math.min(99, q.z + dt * (11 + q.z * 0.9));
    this.stir(dt);
    this.feast(dt);
    this.rising(dt);
    const e = this.e, w = this.at;
    if (!this.held && !this.to) {
      w.x += this.v.x * dt;
      w.z += this.v.z * dt;
      const q = Math.exp(-2.4 * dt);
      this.v.x *= q;
      this.v.z *= q;
    }
    const last = this.end, X = 66;
    if (!this.held) (w.x = near(w.x, clamp(w.x, -X, X), 6, dt)), (w.z = near(w.z, clamp(w.z, last, START), 6, dt));
    // From above, and beside one of them.
    const t = this.to;
    if (t) {
      t.k = clamp(t.k + (dt / 1.5) * t.dir, 0, 1);
      t.yaw = clamp(t.yaw + t.turn * dt, -1.1, 1.1);
      const l = this.list[t.i];
      if (t.dir < 0) t.from = t.out ?? { x: l.x, z: l.z + 4 };
      if (t.k <= 0) {
        this.at = { ...t.from };
        this.to = null;
      }
    }
    const k = this.to ? ease(this.to.k) : 0, from = this.to ? this.to.from : w;
    const P = this.P.set(from.x * 0.94, this.tall, from.z + this.deep), L = this.L.set(from.x, e.cam.aspect > 1 ? 8 : 4.6, from.z);
    if (this.to) {
      const l = this.list[this.to.i], yaw = this.to.yaw + 0.13 * Math.sin(this.now * 0.21), R = this.wide * (e.cam.aspect > 1 ? 1.4 : 1 / e.cam.aspect);
      P.lerp(new THREE.Vector3(l.x + Math.sin(yaw) * R, 12.5 + 5 * Math.sin(k * Math.PI), l.z + Math.cos(yaw) * R), k);
      L.lerp(new THREE.Vector3(l.x, 6.6, l.z), k);
      this.aimed = near(this.aimed, this.aim, 2.6, dt);
      const side = this.aimed * k;
      P.x += side * Math.cos(yaw);
      P.z -= side * Math.sin(yaw);
      L.x += side * Math.cos(yaw);
      L.z -= side * Math.sin(yaw);
      this.face.value = yaw * k;
      // Before the stage: so near that it goes across the page, with the island for what is painted behind it.
      const b = this.butai;
      if (b) {
        const [w, x] = b.view, c = b.where;
        if (this.wants) (this.span = near(this.span, w, 2.4, dt)), (this.off = near(this.off, x * SIZE_ON, 2.4, dt));
        const q = ease(this.by), a = this.to.yaw * 0.55 + 0.05 * Math.sin(this.now * 0.27), D0 = this.span / 2 / (Math.tan((this.fov * Math.PI) / 360) * Math.min(1.15, e.cam.aspect * (1 - this.shift)));
        P.lerp(new THREE.Vector3(c.x + this.off + Math.sin(a) * D0, 3.5 + 0.06 * D0, c.z + Math.cos(a) * D0), q);
        // The nearer, the lower: the floor stays above the page that lies over the lower half.
        L.lerp(new THREE.Vector3(c.x + this.off, 2.65 - (9.4 - this.span) * 0.22, c.z), q);
        this.face.value *= 1 - q;
        e.lens.soft = q > 0.02 ? q : 0;
        e.u.uFocus.value.set(P.distanceTo(L), 3.4, 7, e.lens.soft);
      }
      // Close to what comes up.
      this.by2 = clamp(this.by2 + (this.near ? (this.butai && this.butai.up > 0.45 ? 0 : dt / 1.15) : -dt / 0.95), 0, 1);
      if (this.near) this.last = { p: this.near.p, r: this.near.r, eye: this.near.eye, side: this.near.f === "vol" ? this.list[this.near.i].flip : this.near.p[0] < this.list[this.near.i].x === !INSIDE.has(this.near.f) ? -1 : 1 };
      if (this.by2 > 0 && this.last) {
        const { p, r, eye } = this.last, q = ease(this.by2), a = this.to.yaw * 0.5 + (0.46 + 0.1 * Math.sin(this.now * 0.6)) * this.last.side, half = Math.min(e.cam.aspect > 1 ? 0.8 : 0.42, e.cam.aspect * (1 - this.shift)), D = r / (Math.tan((this.fov * Math.PI) / 360) * half);
        P.lerp(new THREE.Vector3(p[0] + Math.sin(a) * D, eye ?? Math.max(2.2, p[1] + D * 0.22), p[2] + Math.cos(a) * D), q);
        L.lerp(new THREE.Vector3(...p), q);
        this.face.value *= 1 - q;
        e.lens.soft = Math.max(e.lens.soft, q * 1.7);
        e.u.uFocus.value.set(P.distanceTo(L), r + 3, 16, e.lens.soft);
      }
      // Far enough back for the stage, the island behind it and what is in the sky over both.
      if (this.by3 > 0 && b) {
        const q = ease(this.by3), c = b.where, wide = e.cam.aspect > 1 ? 1 : 0, a = 0.07 * Math.sin(this.now * 0.3);
        // The stage goes, the glass rises a little, and what it stood before is seen.
        const up = ease(seg01(((this.fete?.t ?? 9) - LOOSE) / 3.6));
        P.lerp(new THREE.Vector3(c.x + 1.2 + Math.sin(a) * 34, 7.6 + 4.6 * up, c.z + (wide ? 27 - 5 * up : 35 - 3 * up)), q);
        L.lerp(new THREE.Vector3(l.x, wide ? 11 + 2 * up : 13.2 + 2.4 * up, l.z), q);
        e.lens.soft *= 1 - q;
        e.u.uFocus.value.w = e.lens.soft;
      }
    } else (this.face.value = 0), (this.by2 = 0), (this.by3 = 0), (this.last = null);
    const lamps = this.butai?.lamps;
    e.lens.night = near(e.lens.night, Math.max(this.butai?.night ?? 0, this.dark ? 1 : 0), this.dark ? 2.2 : 3.5, dt);
    e.lens.lit = near(e.lens.lit, this.dark && lamps ? lamps.share : 0.72, 3, dt);
    if (!this.to || (!this.butai && !this.by2)) (e.lens.soft = 0), (e.u.uFocus.value.w = 0);
    if (this.butai) {
      // It is put away while one is still before it, unless one goes off altogether.
      const b = this.butai, stays = this.to && this.to.dir > 0 && b.up > 0.45;
      if (!this.wants) b.clear();
      this.by = clamp(this.by + (this.wants ? (this.arrived ? dt / 1.5 : 0) : stays ? 0 : -dt / 0.8), 0, 1);
      b.up = clamp(b.up + (this.wants ? dt / 0.95 : b.bare ? -dt / 0.75 : 0), 0, 1);
      this.butai.step(dt);
    }
    if (this.via) {
      const v = this.via, q = ease((v.k = Math.min(1, v.k + dt / 1.7))), up = Math.min(15, 3 + 0.08 * v.P.distanceTo(P)) * Math.sin(Math.PI * q);
      P.lerpVectors(v.P, P, q).setY(P.y + up);
      L.lerpVectors(v.L, L, q);
      if (v.k >= 1) this.via = null;
    }
    const roll = this.glass ? this.glass(dt, P, L) : clamp(this.v.x * 0.0008, -0.05, 0.05), held = this.glass ? 1 : k;
    const M = new THREE.Matrix4().lookAt(P, L, new THREE.Vector3(roll, 1, 0).normalize());
    e.cam.matrixWorld.copy(M).setPosition(P);
    e.cam.fov = this.fov;
    e.u.uZoom.value = this.zoom;
    e.cam.updateProjectionMatrix();
    this.lifted = near(this.lifted, this.lift * held, 5, dt);
    const c = e.cam.projectionMatrix.elements;
    c[9] -= this.lifted;
    this.shifted = near(this.shifted, this.shift * held, 5, dt);
    c[8] -= this.shifted;
    e.cam.projectionMatrixInverse.copy(e.cam.projectionMatrix).invert();
    e.cam.matrixWorldInverse.copy(e.cam.matrixWorld).invert();

    // They come up out of the water as one comes near.
    let work = 2;
    const dim: THREE.Object3D[] = [];
    const far = this.reach, wide = Math.tan((this.fov * Math.PI) / 360) * e.cam.aspect;
    const order = this.list.map((l, i) => [l, i, Math.hypot(l.x - P.x, l.z - P.z)] as const).sort((a, b) => a[2] - b[2]);
    for (const [l, i, d] of order) {
      const ahead = P.z - l.z, inside = ahead > -14 && ahead < far && Math.abs(l.x - P.x - ((L.x - P.x) * ahead) / Math.max(1, P.z - L.z)) < ahead * wide * 1.15 + 22;
      if (inside && !l.made && work > 0) (this.make(l), work--);
      // What stands between the glass and the one it is at folds down.
      const T = this.to && this.to.dir > 0 && this.to.i !== i ? this.list[this.to.i] : null, before = !!T && (k > 0.25 ? ahead < Math.max(P.z - T.z - 9, 34 / Math.min(1, e.cam.aspect) - 14) : l.up < 0.5 && l.z > T.z + 7 && Math.abs(l.x - T.x) < 40);
      if (l.made && inside) l.up = before ? Math.max(FLAT, l.up - dt / 0.7) : Math.min(1, l.up + dt / (d > 170 ? 0.5 : 1.3));
      l.rise.value = -l.z - 16 + 126 * l.up;
      for (const x of l.extra) (x.t = Math.min(1, x.t + dt / 0.95)), (x.rise.value = -l.z - 16 + 126 * x.t);
      l.lit *= Math.exp(-1.6 * dt);
      l.fog = near(l.fog, l.p.fog ? 1 : 0, 1.1, dt);
      this.dropAt.setW(i, inside && l.p.fog ? clamp(l.up * 4 - 3, 0, 1) : 0);
      l.all.forEach((q) => (q.visible = inside && l.up > FLAT));
      if (inside && d > 104) dim.push(...l.all);
      const here = this.to?.i === i;
      l.haze.value = (here ? 1 : 1 + 1.3 * k) + (here ? 3.2 : 1.6) * ease(this.by);
      // Others hang low while one is at an island; those not met yet are only named from near by.
      l.hang = l.hang === undefined ? +(i <= this.shown) : near(l.hang, i <= this.shown ? 1 : 0, 5, dt);
      const hung = (here ? 1 : (1 - k) * (l.p.known ? 1 : clamp((112 - d) / 18, 0, 1))) * l.hang;
      this.live.setXYZW(i, inside ? clamp(l.up * 1.6 - 0.6, 0, 1) * hung : 0, l.lit, l.p.known ? 0 : 0.75, (l.seed % 97) / 97);
      for (let j = 0; j < 9; j++) this.fogHow.setX(i * 9 + j, inside ? l.fog * l.up * 0.3 * (this.to?.i === i ? 1 - 0.84 * k : 1) : 0);
    }
    if (this.next !== null) {
      const n = this.list[this.next], l = this.list.find((q) => !q.made && Math.hypot(q.x - n.x, q.z - n.z) < 78 && q.z < n.z + 30);
      if (!l) this.next = null;
      else if (work > 0) (this.make(l), (l.up = 1));
    }
    // So far off nobody would miss them in the water.
    e.notMirrored = dim;
    this.live.needsUpdate = this.dropAt.needsUpdate = true;
    this.sign.value = near(this.sign.value, this.signs ? 1 - k : 0, 7, dt);
    this.fogHow.needsUpdate = true;
    if (this.print) {
      const l = this.list.find((q) => q.p.id === this.print!.of)!;
      this.print.mesh.visible = !!l.all[0]?.visible && l.up >= 1 && l.p.has.includes("ta") && this.to?.i === this.list.indexOf(l);
      this.print.step(dt);
    }
    this.tick = dt;
    this.carps(order.map((q) => q[0]), P);
    this.birds(order.map((q) => q[0]), dt, P, L, k);
    this.sky?.flush();
    e.u.uFront.value = 1e9;
    // The crane is a light, and so are the lanterns once one stands back from them.
    if (this.by3 > 0.02 && this.butai) {
      const q = this.lamps?.aloft ? ease(seg01(((this.fete?.t ?? 9) - LOOSE) / 2.6)) : 0;
      e.u.uStar.value.set(this.butai.where.x, 4.6 + 7 * q, this.butai.where.z - 0.6 - (STAGE - 3.6) * q, (1.5 + 1.6 * q) * ease(this.by3) * (this.lamps?.share ?? 0));
    }
    else e.u.uStar.value.set(this.me.x, this.me.y, this.me.z, 0.5);
    e.u.uWake.value.w = 0;
  }
  // Where one of those that fly together is, and which way its beak points. They unfold on the grass, side by side, and leave one
  // after the other, in a line that slants away from the tree; from there they go round over the island, and there they stay.
  private wing(l: Isle, i: number): { p: P3; yaw: number; roll: number; size: number; beat: number } {
    const [cx, cy, cz] = THINGS.vol.at, w = -0.32 * l.flip, way = Math.sign(w), out = [0, 1, -1, 2, -2][i], a = this.now * w + l.seed + (l.turn ?? 0) - way * 0.36 * Math.abs(out), r = 6.8 + 2 * out;
    const on: P3 = [l.x + cx + Math.cos(a) * r, cy + 0.6 * Math.sin(this.now * 0.5) - 0.25 * Math.abs(out), l.z + cz + Math.sin(a) * r * 0.8], yaw = Math.atan2(Math.sin(a) * way, -Math.cos(a) * 0.8 * way), size = i ? 1.35 : 1.6;
    if (l.flown === undefined) return { p: on, yaw, roll: 0.3 * way, size, beat: 6 };
    const t = l.flown, up = t - 0.07 * i, s = clamp(up / 0.45, 0, 1), pop = s <= 0 ? 0 : 1 + 2.7 * (s - 1) ** 3 + 1.7 * (s - 1) ** 2, late = 0.17 * (2 - out);
    const dip = 0.18 * Math.sin(Math.PI * clamp((t - late - 0.45) / 0.4, 0, 1)), u = Math.max(0, t - ALOFT[0] - late) / (ALOFT[1] - ALOFT[0]), e = u < 1 ? u * u * (1.7 - 0.7 * u) : 1 + 1.3 * (u - 1), q = ease(seg01((t - ALOFT[1] + 0.3) / (ALOFT[2] - ALOFT[1] + 0.3)));
    const g: P3 = [l.x + (0.5 + 1.95 * out + 5 * e) * l.flip, 2.75 + G - dip + 7 * e, l.z + 4.4 - 0.5 * Math.abs(out) - 1.6 * e], line = Math.atan2(-l.flip, 0.32), turn = yaw - line, near = turn - Math.PI * 2 * Math.round(turn / (Math.PI * 2));
    // On the grass they look at whoever has called them.
    const wait = 1 - ease(seg01(u * 4)), first = line * (1 - wait) + l.flip * -2.3 * wait;
    return { p: [0, 1, 2].map((k) => g[k] + (on[k] - g[k]) * q) as P3, yaw: first + near * q, roll: 0.22 * way * Math.sin(Math.PI * Math.min(1, u)) + 0.3 * way * q, size: size * pop, beat: u > 0 && q < 1 ? 11 : up < 0.45 ? 0 : 6 };
  }
  // Every few seconds the carp is up out of the water and over, along the bow its own back makes.
  private carps(near0: Isle[], P: THREE.Vector3) {
    const co = (this.pond ??= new Company(this.e, { koi: (m) => carp(m, 1) }, 1)), S = 1.2, C = [0.9, -0.62], M = new THREE.Matrix4(), t = this.now;
    if (!co.group.parent) this.group.add(co.group);
    co.begin();
    near0.slice(0, 24).forEach((l) => {
      if (!l.p.has.includes("caus") || l.up < 0.9 || !l.all[0]?.visible) return;
      const q = ((t - (l.leap ?? 0)) / 5.4 + (l.leap === undefined ? (l.seed % 97) / 97 : 0)) % 1, k = (q * 5.4) / 1.7, x = l.x + (LEAP[0] - 0.4) * l.flip, z = l.z + LEAP[1];
      const close = Math.hypot(l.x - P.x, l.z - P.z) < 75, hit = (at: number) => close && k >= at && k - this.tick / 1.7 < at;
      const wet = (e: number, n: number) => {
        const w = x + e * 2.35 * l.flip;
        for (const r of [1.5, 0.9]) this.e.ripple(w, z, r);
        this.bits.burst([w, 0.25, z], n, 4.6, [0.88, 0.95, 1], { kind: 0, size: 0.15, life: 0.8, k: 0.9, r: 0.5, v: [0, 4.6, 0] });
      };
      if (hit(0.03)) wet(-1, 16);
      if (hit(0.6)) wet(1, 26);
      if (k > 1) return;
      const a = (1.75 - 4.45 * k) * l.flip, c = Math.cos(a), s = Math.sin(a), f = l.flip;
      // About the middle of that bow, and the whole of it turned round where the island lies the other way.
      M.set(c * S * f, -s * S, 0, x + s * S * C[1] - c * C[0] * S * f, s * S * f, c * S, 0, C[1] * S - s * S * f * C[0] - c * S * C[1], 0, 0, S * f, z, 0, 0, 0, 1);
      co.thing("koi", M);
    });
    co.end();
  }
  private pond: Company | null = null;
  private tick = 0;
  // The living ones: 〜よう, all of them up together; 〜ながら, two at once, each round the other.
  private birds(near0: Isle[], dt: number, P: THREE.Vector3, L: THREE.Vector3, k: number) {
    const out: Bird[] = [], t = this.now;
    for (const l of near0) {
      if (out.length > 110 || l.up < 0.8 || !l.all[0]?.visible) continue;
      if (l.p.has.includes("vol")) {
        if (l.flown !== undefined && (l.flown += dt) > ALOFT[2]) l.flown = undefined;
        for (let i = 0; i < 5; i++) {
          const { p: [x, y, z], yaw, roll, size, beat } = this.wing(l, i);
          if (size > 0.02) out.push(newBird({ x, y, z, size, yaw, roll, beat: t * beat + i * 0.5, glow: 0.12, cell: i }));
        }
      }
      if (l.p.has.includes("ren")) {
        const [cx, cy, cz] = THINGS.ren.at;
        for (const s of [0, 1]) {
// Side by side, never one behind the other: each up when the other is down.
          const a = t * 0.9 + l.seed, q = s ? 1 : -1, wave = Math.sin(t * 1.7 + s * Math.PI);
          out.push(newBird({ x: l.x + cx * l.flip + q * 1.3 + 0.5 * Math.cos(a), y: cy + 0.42 * wave, z: l.z + cz + q * 0.35 + 0.5 * Math.sin(a), size: 1.05, yaw: -0.95 * l.flip + 0.22 * Math.sin(a), pitch: 0.12 * Math.cos(t * 1.7 + s * Math.PI), roll: 0.14 * Math.sin(a + s), beat: t * 7 + s * 2, glow: 0.14, cell: s, tint: s ? [0.6, 0.8, 1] : [1, 0.85, 0.6] }));
        }
      }
    }
    this.flock.draw(out);
    // And one's own, ahead of the glass, or round the island one is at.
    const b = this.me, w = this.to ? this.list[this.to.i] : null, d = new THREE.Vector3().subVectors(L, P).normalize();
    const ax = P.x + d.x * 27 + Math.sin(t * 0.5) * 1.6 + clamp(this.v.x * 0.03, -4, 4), ay = P.y + d.y * 27 - 9.2 + Math.sin(t * 0.9) * 0.4, az = P.z + d.z * 27;
    const a = t * 0.55, gx = w ? w.x + Math.cos(a) * 9 : ax, gy = w ? 13.4 + Math.sin(t * 0.8) * 0.8 : ay, gz = w ? w.z + 1 + Math.sin(a) * 8 : az, x = ax + (gx - ax) * k, y = ay + (gy - ay) * k, z = az + (gz - az) * k;
    const vx = (x - b.x) / Math.max(dt, 1e-3), vz = (z - b.z) / Math.max(dt, 1e-3), go = Math.hypot(vx, vz), yaw = go > 2.5 ? Math.atan2(-vx, -vz) : 0, turn = Math.atan2(Math.sin(yaw - b.yaw), Math.cos(yaw - b.yaw)) * Math.min(1, dt * 5);
    b.yaw += turn;
    b.roll = near(b.roll, clamp((turn / Math.max(dt, 1e-3)) * 0.35, -0.8, 0.8), 5, dt);
    b.pitch = near(b.pitch, clamp((y - b.y) / Math.max(dt, 1e-3) / 20, -0.4, 0.4), 5, dt);
    b.beat += dt * 6.4;
    Object.assign(b, { x, y, z });
    // It keeps out of the way while something is looked at from near by.
    this.hero.draw([{ ...b, size: this.glass ? 0 : b.size * (1 - ease(Math.min(1, this.by2 * 2.5))) }]);
  }
  destroy() {
    this.butai?.destroy();
    this.pond?.destroy();
    this.print?.destroy();
    if (this.sky) this.sky.mesh.geometry.dispose(), (this.sky.mesh.material as THREE.Material).dispose();
    (this.e.lens.soft = this.e.lens.night = 0), (this.e.u.uFocus.value.w = 0);
    this.e.scene.remove(this.group);
    this.list.forEach((l) => (l.geo.forEach((g) => g.dispose()), l.mats.forEach((m) => m.dispose())));
    [this.flags, this.drops, this.fogs!, this.flock.mesh, this.hero.mesh].forEach((q) => (q.geometry.dispose(), (q.material as THREE.Material).dispose()));
    this.tex.dispose();
  }
}
