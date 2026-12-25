// The towers a verb is answered with. 五段 means five steps, and so its five rows live in a tower of five storeys, か at the
// top and こ at the bottom, as the kana stand in a column of the table; the sound changes っ ん い live in a tower of
// three, on a stone foot; and verbs that only drop their る go through the gate in that foot. Whoever is right flies in at
// that storey's paper window, down the hall behind it and out at the back.
import * as THREE from "three";
import { OTHERS, type Key, type Pane } from "@/lib/verbs-model";
import { DEEP, COMMON, HAZE, TOWER_VERT, WINDOW_FRAG, WINDOW_VERT, wayD, wayX } from "./glsl";
import type { Engine } from "./engine";
import { toGeo } from "./geo";
import { GROW, Mesher, mix, rgb, rng, type P3, type RGB } from "./kit";
import type { Country } from "./land";
import { chochin } from "./things";

// A window: where its middle is, how far in front of the middle of the rack, how wide and high; and its storey.
export type Seat = { x: number; y: number; z: number; w: number; h: number; y0: number; back: number }; // back: where its hall ends
type Storey = { key: Pane; cx: number; y0: number; w: number; h: number };
const WALL = 3.72, SILL = 0.42, PANE = 3.02; // of a storey: the wall, the window's foot, its height
const pile = (cx: number, y: number, rows: [Key, number, number][]): Storey[] => rows.map(([key, w, h]) => ((y += h), { key, cx, y0: y - h, w, h }));
const FIVE = pile(4.1, 1.5, [["o", 9.2, 5.3], ["e", 8.6, 5], ["u", 8, 4.9], ["i", 7.4, 4.8], ["a", 6.8, 4.8]]);
const FOOT = 5.5; // of the tower of three
const THREE_ = pile(-7.1, FOOT, [["ii", 6.6, 4.9], ["n", 6.1, 4.7], ["tsu", 5.6, 4.7]]);
const GATE: Storey = { key: "ped", cx: -7.1, y0: 0.5, w: 6.8, h: 5 };
// A second tower of five, for a verb that has to be found from its meaning: the row in it belongs to another one.
const SECOND: Storey[] = FIVE.map((s, i) => ({ ...s, key: OTHERS[4 - i] }));
const ALL = [...FIVE, ...THREE_, GATE, ...SECOND];
const ORDER: Pane[] = ALL.map((s) => s.key);
const paneW = (s: Storey) => (s.key === "ped" ? 4.4 : s.w * 0.74);
export const STOREY: Record<Key, number> = { o: 0, e: 1, u: 2, i: 3, a: 4, ii: 1, n: 2, tsu: 3, ped: 0 }; // counted from the ground
// How they stand this time: the middle of the high one, of the gate by itself, of the tower of three and of the second
// high one, to the side and towards the glass; how high the glass hangs before them; how far they are turned; how large they are in the picture, 1
// being all of them between the sheet and the ground, and how far up the page the ground is moved for them.
type Spot2 = readonly [x: number, z: number];
type Stage = { high: Spot2; low: Spot2; small: Spot2; twin: Spot2; eye: number; turn: number; size: number; up: number };
export const STAGES = {
  front: { high: [4.3, 1], low: [-7.1, 0], small: [-10.1, -11], twin: [-9.6, -16], eye: 7, turn: 0, size: 1, up: 0 },
  // From just over the water, the low one near and before the other: their roofs go up behind the sheet.
  water: { high: [4.4, -2], low: [-6.3, 5], small: [-10.6, -13], twin: [-10, -18], eye: 2.6, turn: 0, size: 1.2, up: 0 },
  // From up in the air, the low one behind: the river lies below, and they stand in it.
  air: { high: [4.1, 1], low: [-7.6, -7], small: [-11.6, -12], twin: [-10.4, -17], eye: 16, turn: -0.1, size: 0.9, up: 0.06 },
  // Round a bend: one sees their sides.
  bend: { high: [4.6, -4], low: [-6.6, 2], small: [-7.4, -15], twin: [-6.6, -20], eye: 6, turn: 0.3, size: 0.95, up: 0.01 },
  // Low, from under a bridge.
  under: { high: [4.2, -3], low: [-6.5, 4], small: [-10.2, -13], twin: [-9.8, -18], eye: 2.5, turn: 0, size: 0.98, up: 0 },
  // Through a gate that stands a little askew.
  through: { high: [4.2, 0], low: [-7, 1], small: [-10.2, -12], twin: [-9.6, -17], eye: 5.4, turn: -0.16, size: 0.9, up: 0.01 },
  // Sitting in a boat.
  aboard: { high: [4.4, -2], low: [-6.8, 3], small: [-9.4, -14], twin: [-8.6, -19], eye: 4.4, turn: 0.16, size: 0.93, up: 0.03 },
  // Over a roof.
  above: { high: [4.2, 2], low: [-7.4, -8], small: [-11.4, -12], twin: [-10.4, -17], eye: 11.5, turn: -0.12, size: 0.86, up: 0.12 },
  // Round a corner, the lantern of a gate overhead.
  corner: { high: [4.8, -2], low: [-6.4, 0], small: [-7.6, -15], twin: [-6.8, -20], eye: 6.2, turn: 0.34, size: 0.93, up: 0.01 },
  // Among what grows in the water.
  shallows: { high: [4.3, -2], low: [-6.6, 5], small: [-10.4, -13], twin: [-9.8, -18], eye: 1.7, turn: -0.06, size: 1.08, up: 0.02 },
  // On the top of a mountain, seen from a little higher: the land lies far below. Not for the river.
  peak: { high: [3.4, 0], low: [-6.6, -4], small: [-8.8, -5], twin: [-8.6, -4], eye: 13, turn: -0.08, size: 0.94, up: 0.1 },
} satisfies Record<string, Stage>;
export type StageId = keyof typeof STAGES;
const HOLD = 41; // about how far off the glass waits
const BLACK: Key[] = ["tsu", "n", "ii"];
export type Labels = Partial<Record<Pane, string>>;
const KEYS: Pane[] = [...FIVE, ...THREE_, GATE].map((s) => s.key);
export type PaneState = 0 | 1 | 2 | 3 | 4; // calm, right, wrong, this one, look here

type Mural = "gold" | "moon" | "maple" | "snow" | "stars" | "dawn" | "waves";
type Hall = { mural: Mural; frame: RGB; trim: RGB; wall: RGB; glow: number; mat: RGB; way: RGB; ceil: RGB; lamp: RGB; open?: boolean }; // open: no walls, the air on both sides
const HALL: Record<Country, Hall> = {
  haru: { mural: "gold", frame: rgb(0x8a3a34), trim: rgb(0xd8ae66), wall: rgb(0xcf9a54), glow: 0.16, mat: rgb(0x8c7a56), way: rgb(0x2a1c2c), ceil: rgb(0x2e1a20), lamp: rgb(0xffd696) },
  natsu: { mural: "moon", frame: rgb(0x2c2a26), trim: rgb(0x8a7a4c), wall: rgb(0xa9cdb4), glow: 0.3, mat: rgb(0x4c5a40), way: rgb(0x14241f), ceil: rgb(0x161c1a), lamp: rgb(0xffe2a0) },
  aki: { mural: "maple", frame: rgb(0x241a1c), trim: rgb(0xb08a4a), wall: rgb(0x4a1c22), glow: 0.1, mat: rgb(0x1c1216), way: rgb(0x140c12), ceil: rgb(0x1a1214), lamp: rgb(0xffcf8a) },
  fuyu: { mural: "snow", frame: rgb(0x343f66), trim: rgb(0xc4cede), wall: rgb(0x9fb4d2), glow: 0.24, mat: rgb(0x7e90ae), way: rgb(0x1a2440), ceil: rgb(0x1e2844), lamp: rgb(0xffd08c) },
  ten: { mural: "stars", frame: rgb(0x4c4f94), trim: rgb(0xb8bcec), wall: rgb(0x1c1f52), glow: 0.12, mat: rgb(0x24285e), way: rgb(0x0c0e2c), ceil: rgb(0x10123a), lamp: rgb(0xe6e2ff) },
  asa: { mural: "dawn", frame: rgb(0xb98a66), trim: rgb(0xe8c88c), wall: rgb(0xe2bfa6), glow: 0.2, mat: rgb(0xb8a07a), way: rgb(0x8a6470), ceil: rgb(0x8a6a5e), lamp: rgb(0xffe6bc) },
  mizu: { mural: "waves", frame: rgb(0x54344a), trim: rgb(0xd8ae66), wall: rgb(0xd9c08a), glow: 0.18, mat: rgb(0x5a6478), way: rgb(0x182238), ceil: rgb(0x221a2c), lamp: rgb(0xffd696) },
};
type Style = { body: RGB; post: RGB; tile: RGB; rail: RGB; gold: RGB; stone: RGB[]; screen: RGB; art: { wood: RGB; leaf: RGB[] }; snow?: number; hall: Hall };
const STYLE: Record<Country, Style> = {
  haru: { body: rgb(0x4a2c34), post: rgb(0xb23a28), tile: rgb(0x3a4274), rail: rgb(0xc8432c), gold: rgb(0xf0b850), stone: [rgb(0x6a6078), rgb(0x7a7086), rgb(0x5a526c)], screen: rgb(0xe8b04a), art: { wood: rgb(0x3a2020), leaf: [rgb(0xff9ab8), rgb(0xffc4d2), rgb(0xf0789c)] }, hall: HALL.haru },
  natsu: { body: rgb(0x33302c), post: rgb(0xb8371f), tile: rgb(0x27504e), rail: rgb(0xb8371f), gold: rgb(0xe39a42), stone: [rgb(0x46545a), rgb(0x55656a), rgb(0x3a484c)], screen: rgb(0xd07c3a), art: { wood: rgb(0x33241a), leaf: [rgb(0x2f8a5c), rgb(0x4aa468), rgb(0x1f6a54)] }, hall: HALL.natsu },
  aki: { body: rgb(0x4a2e22), post: rgb(0x7a4426), tile: rgb(0x40384e), rail: rgb(0x8a3a22), gold: rgb(0xf0b04a), stone: [rgb(0x6a5a5a), rgb(0x7c6a62), rgb(0x584c54)], screen: rgb(0xeaa83e), art: { wood: rgb(0x33201c), leaf: [rgb(0xd8402a), rgb(0xf0702c), rgb(0xb82c2c)] }, hall: HALL.aki },
  fuyu: { body: rgb(0x3a3440), post: rgb(0xa83a2c), tile: rgb(0x3c4a66), rail: rgb(0xa83a2c), gold: rgb(0xf0c060), stone: [rgb(0x74849e), rgb(0x8494ae), rgb(0x64748e)], screen: rgb(0xe8b04a), art: { wood: rgb(0x33241f), leaf: [rgb(0x2a6a5c), rgb(0xf4f8ff), rgb(0x1f5450)] }, snow: 0.24, hall: HALL.fuyu },
  ten: { body: rgb(0x34386e), post: rgb(0x6a70b8), tile: rgb(0x262c62), rail: rgb(0x8c92d8), gold: rgb(0xf4cc7a), stone: [rgb(0x5a62a8), rgb(0x6a72b8), rgb(0x4c5498)], screen: rgb(0xd8b868), art: { wood: rgb(0x2a2450), leaf: [rgb(0x9aa4ff), rgb(0xd8dcff), rgb(0x6a78e0)] }, hall: HALL.ten },
  asa: { body: rgb(0x8a5a5e), post: rgb(0xd86a4a), tile: rgb(0x6a5a92), rail: rgb(0xe07a56), gold: rgb(0xffd27a), stone: [rgb(0xb098b0), rgb(0xc0a8bc), rgb(0xa088a4)], screen: rgb(0xf0c060), art: { wood: rgb(0x5a3430), leaf: [rgb(0x3f9a6c), rgb(0x66b878), rgb(0x2a7a5e)] }, hall: HALL.asa },
  mizu: { body: rgb(0x3c2c40), post: rgb(0xa83a34), tile: rgb(0x343c70), rail: rgb(0xb8433a), gold: rgb(0xf0b850), stone: [rgb(0x5a5876), rgb(0x6a6886), rgb(0x4c4a68)], screen: rgb(0xe8b04a), art: { wood: rgb(0x2a1c24), leaf: [rgb(0x2f7a8a), rgb(0x58a8b4), rgb(0x24566e)] }, hall: HALL.mizu },
};

// 登天: on the mountain they are open to the drop on both sides, and above the clouds they are the stars' own.
export type High = 0 | 1 | 2;
const styleOf = (c: Country, high: High): Style => (high ? { ...STYLE[high === 2 ? "ten" : c], hall: { ...HALL[high === 2 ? "ten" : c], open: true } } : STYLE[c]);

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
// The halls one flies down, one kind to each country: frames one after another, painted screens between them, mats and a
// polished way in the middle, lamps on the floor. Open at both ends.
type At = [number, number];
type Brush = {
  R: () => number; S: Style; W: number; H: number;
  Z: (t: number) => number; Y: (t: number) => number; // along the wall and up it, 0 to 1
  face: (ps: At[], c: RGB, g?: number) => void;
  pad: (a: number, b: number, rx: number, ry: number, c: RGB, g?: number, n?: number) => void;
  limb: (a: At, b: At, w0: number, w1: number, c: RGB, g?: number) => void;
};
const WHITE: RGB = [1, 1, 1], INK: RGB = [0.05, 0.025, 0.03];
// A branch that comes in at the foot of one end and climbs to the other; where its bends are.
function bough({ Z, Y, H, W, limb }: Brush, c: RGB): At[] {
  const path: At[] = [[Z(0.06), Y(0)], [Z(0.14), Y(0.24)], [Z(0.24), Y(0.36)], [Z(0.4), Y(0.42)], [Z(0.55), Y(0.58)], [Z(0.72), Y(0.55)], [Z(0.9), Y(0.66)]], on = Math.sign(Z(1) - Z(0));
  for (let i = 0; i + 1 < path.length; i++) limb(path[i], path[i + 1], 0.19 - i * 0.025, 0.165 - i * 0.025, c, 0.1);
  for (const [i, a, b] of [[2, 0.1, 0.32], [3, 0.08, -0.2], [4, 0.06, 0.24], [5, 0.12, -0.18]] as const) limb(path[i], [path[i][0] + on * a * W * 2, path[i][1] + b * H], 0.07, 0.03, c, 0.1);
  return path;
}
const MURALS: Record<Mural, (b: Brush) => void> = {
  // Cherry in flower over bands of cloud, gold on gold, with a silver moon.
  gold: (b) => {
    const { R, S, W, H, Z, Y, pad } = b;
    for (let i = 0; i < 4; i++) pad(Z(0.12 + i * 0.27), Y(0.86 + R() * 0.08), 0.9 + R() * 0.5, 0.2, mix(rgb(0xd8ae66), WHITE, 0.25), 0.26, 10);
    pad(Z(0.8), Y(0.72), 0.42, 0.42, rgb(0xf4f0e2), 0.4, 14);
    const path = bough(b, S.art.wood);
    for (let i = 0; i < 15; i++) {
      const p = path[1 + Math.floor(R() * 6)], x = p[0] + (R() - 0.5) * W * 0.5, h = Math.min(Y(0.93), Math.max(Y(0.12), p[1] + (R() - 0.32) * H * 0.5)), s = 0.34 + R() * 0.34, c = S.art.leaf[Math.floor(R() * 3)];
      if (Math.abs(x) > W - 0.75) continue;
      pad(x, h, s, s * 0.5, mix(c, INK, 0.25), 0.24);
      pad(x + 0.03, h + 0.05, s * 0.8, s * 0.36, c, 0.34);
    }
  },
  // Paper with the moon behind it, and the shadow of bamboo.
  moon: ({ R, W, Z, Y, pad, limb, face }) => {
    pad(Z(0.66), Y(0.56), 1.02, 1.02, rgb(0xe9f6d2), 0.62, 22);
    pad(Z(0.66), Y(0.56), 0.9, 0.9, rgb(0xfbffe6), 0.8, 22);
    const dark = rgb(0x173a30), mid = rgb(0x3f7560);
    for (let i = 0; i < 8; i++) {
      const x = Z((i + 0.3 + R() * 0.5) / 8), lean = (R() - 0.5) * 0.5, near = i % 3 !== 1, c = near ? dark : mid, w = near ? 0.085 : 0.05;
      if (Math.abs(x) > W - 0.4) continue;
      for (let j = 0; j < 5; j++) limb([x + (lean * j) / 5, Y(j * 0.2 + 0.006)], [x + (lean * (j + 1)) / 5, Y((j + 1) * 0.2 - 0.006)], w, w * 0.94, c, 0.06);
      for (let j = 0; j < 7; j++) {
        const y = Y(0.42 + R() * 0.52), a = -0.5 - R() * 0.7, d = R() < 0.5 ? 1 : -1, l = 0.34 + R() * 0.3, o: At = [x + lean * 0.6 + d * R() * 0.5, y], t: At = [o[0] + Math.cos(a) * l * d, o[1] + Math.sin(a) * l], n: At = [-Math.sin(a) * d * 0.05, Math.cos(a) * 0.05];
        if (Math.abs(t[0]) < W - 0.3 && Math.abs(o[0]) < W - 0.3 && t[1] > Y(0.02)) face([o, [(o[0] + t[0]) / 2 + n[0], (o[1] + t[1]) / 2 + n[1]], t, [(o[0] + t[0]) / 2 - n[0], (o[1] + t[1]) / 2 - n[1]]], c, 0.06);
      }
    }
  },
  // No wall at all: the garden, red to the ground. What it gives back in the floor is laid there by the hall.
  maple: (b) => {
    const { R, W, Z, Y, pad } = b, deep = [rgb(0x7a1c1e), rgb(0x9a2a1c), rgb(0x6a1826)], lit = [rgb(0xd8402a), rgb(0xee7030), rgb(0xf4a83c), rgb(0xc02c2c), rgb(0xe8562a)];
    for (let i = 0; i < 30; i++) {
      const s = 0.42 + R() * 0.4, x = Z(0.06 + R() * 0.88);
      if (Math.abs(x) < W - 0.5) pad(x, Y(0.24 + R() * 0.68), s, s * 0.62, deep[i % 3], 0.16, 7);
    }
    bough(b, rgb(0x1c1012));
    for (let i = 0; i < 74; i++) {
      const s = 0.1 + R() * 0.17, x = Z(0.05 + R() * 0.9), y = 0.2 + R() ** 0.8 * 0.74;
      if (Math.abs(x) < W - 0.4) pad(x, Y(y), s, s * (0.6 + R() * 0.3), lit[Math.floor(R() * 5)], 0.34 + y * 0.2, 5);
    }
    for (let i = 0; i < 9; i++) pad(Z(0.07 + i * 0.107), Y(0.05), 0.42, 0.14 + R() * 0.12, lit[i % 5], 0.22, 7);
  },
  // Silver leaf, a pine under snow, and more of it coming down.
  snow: (b) => {
    const { R, W, H, Z, Y, pad, limb } = b, white = rgb(0xf6f9ff);
    pad(Z(0.78), Y(0.78), 0.46, 0.46, rgb(0xfffbe8), 0.6, 16);
    const path = bough(b, rgb(0x2c2a38));
    for (let i = 0; i < 12; i++) {
      const p = path[1 + (i % 6)], x = p[0] + (R() - 0.5) * W * 0.42, y = Math.min(Y(0.9), Math.max(Y(0.22), p[1] + (R() - 0.25) * H * 0.4)), s = 0.46 + R() * 0.3;
      if (Math.abs(x) > W - 0.85) continue;
      pad(x, y, s, s * 0.3, rgb(0x1d4a4c), 0.1, 9);
      pad(x, y + s * 0.17, s * 0.92, s * 0.2, white, 0.4, 9);
    }
    for (let i = 0; i < 6; i++) pad(Z(0.1 + i * 0.16), Y(0.01), 0.9, 0.34 + R() * 0.2, i % 2 ? white : rgb(0xdbe6f6), 0.36, 10);
    for (let i = 0; i < 40; i++) pad(Z(0.04 + R() * 0.92), Y(0.12 + R() * 0.84), 0.03 + R() * 0.035, 0.03 + R() * 0.035, white, 0.7, 5);
    limb([Z(0.02), Y(0.985)], [Z(0.98), Y(0.985)], 0.03, 0.03, white, 0.4);
  },
  // Lacquer black as the night, stars laid into it in shell.
  stars: ({ R, W, Z, Y, pad, limb, face }) => {
    for (let i = 0; i < 20; i++) {
      const k = (i + 0.5) / 20;
      pad(Z(0.05 + k * 0.9), Y(0.2 + k * 0.6 + (R() - 0.5) * 0.13), 0.5 + R() * 0.3, 0.2 + R() * 0.16, mix(rgb(0x3a3c8c), rgb(0x8a6cb0), R()), 0.16, 9);
    }
    const star = (x: number, y: number, r: number, c: RGB) => {
      if (Math.abs(x) > W - 0.25) return;
      face([[x, y + r], [x - r * 0.2, y], [x, y - r], [x + r * 0.2, y]], c, 0.95);
      face([[x + r, y], [x, y + r * 0.2], [x - r, y], [x, y - r * 0.2]], c, 0.95);
    };
    for (let i = 0; i < 52; i++) star(Z(0.03 + R() * 0.94), Y(0.05 + R() * 0.9), 0.05 + R() ** 3 * 0.15, i % 5 ? rgb(0xdfe4ff) : rgb(0xffe2b4));
    // The ladle of the north.
    const L: At[] = [[0.18, 0.44], [0.3, 0.56], [0.41, 0.6], [0.53, 0.63], [0.58, 0.48], [0.76, 0.46], [0.8, 0.64]].map(([a, c]): At => [Z(a), Y(c)]);
    L.forEach((p, i) => (i && limb(L[i - 1], p, 0.012, 0.012, rgb(0xaab4f0), 0.7), star(p[0], p[1], 0.24, rgb(0xfff4d8))));
    limb(L[3], L[6], 0.012, 0.012, rgb(0xaab4f0), 0.7);
  },
  // White paper before the first sun: mist in long bands, and cranes going up through it.
  dawn: ({ R, W, Z, Y, pad, face }) => {
    const bands = [rgb(0xf6b890), rgb(0xf0c878), rgb(0xf2a898)], on = Math.sign(Z(1) - Z(0));
    for (let i = 0; i < 9; i++) {
      const y = Y(0.1 + i * 0.1), l = 1 + R() * 1.4, x = Math.max(-W + l + 0.2, Math.min(W - l - 0.2, Z(R())));
      pad(x, y, l, 0.13 + R() * 0.06, bands[i % 3], 0.36, 12);
    }
    for (let i = 0; i < 7; i++) {
      const x = Z(0.12 + i * 0.12), y = Y(0.24 + i * 0.1 + (R() - 0.5) * 0.06), s = 0.34 + R() * 0.12, up = i % 2 ? 1 : 0.35, p = (a: number, b: number): At => [x + a * s * on, y + b * s];
      if (Math.abs(x) > W - 0.9) continue;
      face([p(-0.9, -0.12), p(0.1, 0.12), p(0.5, 0.05), p(0.1, -0.12)], rgb(0xffffff), 0.6);
      face([p(0.2, 0.08), p(-0.5, 1.15 * up), p(-0.95, 1.2 * up), p(-0.25, 0)], rgb(0xffffff), 0.6);
      face([p(-0.5, 1.15 * up), p(-0.95, 1.2 * up), p(-0.86, 0.96 * up)], rgb(0x4a3a50), 0.2);
      face([p(0.4, 0.09), p(1.25, 0.34), p(0.5, 0)], rgb(0xffffff), 0.6);
      face([p(1.1, 0.33), p(1.22, 0.42), p(1.24, 0.31)], rgb(0xd8503a), 0.4);
    }
  },
  // Waves, one behind the other, each with its edge of foam.
  waves: ({ R, W, Z, Y, pad }) => {
    pad(Z(0.74), Y(0.78), 0.44, 0.44, rgb(0xfff6dc), 0.5, 16);
    const blue = [rgb(0x7fa6b8), rgb(0x4f86a4), rgb(0x2f658c), rgb(0x234c78)];
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 6; i++) {
        const r = 0.74 + R() * 0.16, x = Z((i + (j % 2 ? 0.5 : 0) + 0.3) / 6), y = Y(0.44 - j * 0.14 + (R() - 0.5) * 0.05);
        if (Math.abs(x) > W - 0.75) continue;
        pad(x, y, r, r * 0.8, rgb(0xf2f6f4), 0.36, 14);
        pad(x, y - 0.07, r * 0.94, r * 0.76, blue[j], 0.16, 14);
        pad(x, y - 0.18, r * 0.66, r * 0.52, mix(blue[j], WHITE, 0.35), 0.2, 12);
        pad(x, y - 0.23, r * 0.58, r * 0.46, blue[j], 0.16, 12);
      }
  },
};
// What is painted in each field of the ceiling, all of one kind. draw: a flat shape, across and along, as a number of fields.
const FIELD: Record<Mural, (draw: (ps: At[], c: RGB, g?: number) => void, n: number) => void> = {
  gold: (draw, n) => {
    const c = [rgb(0xf6a8bc), rgb(0xfbe3e4), rgb(0xe88aa6)][n % 3];
    for (let i = 0; i < 5; i++) draw(rose([[0, 0.1], [-0.42, 0.6], [-0.2, 0.92], [0, 0.8], [0.2, 0.92], [0.42, 0.6]], i / 5 + n * 0.1), c, 0.3);
    draw(ringOf(0.17, 7), rgb(0xe8b04a), 0.5);
  },
  moon: (draw, n) => {
    draw(ringOf(0.86, 18), rgb(0xcfe4c4), 0.32);
    for (const a of [-0.13, 0, 0.13]) draw(rose([[0, -0.5], [-0.15, 0.1], [0, 0.78], [0.15, 0.1]], a + n * 0.25), rgb(0x1c4a3a), 0.08);
  },
  maple: (draw, n) => {
    const c = [rgb(0xe04a2a), rgb(0xf08a34), rgb(0xf4b244), rgb(0xc2302c)][n % 4];
    for (let i = -2; i <= 2; i++) draw(rose([[0, 0], [-0.17, 0.46], [0, 1 - Math.abs(i) * 0.13], [0.17, 0.46]], i * 0.135 + n * 0.17), c, 0.32);
    draw(rose([[-0.03, 0.1], [0.03, 0.1], [0.03, -0.62], [-0.03, -0.62]], n * 0.17), c, 0.2);
  },
  snow: (draw, n) => {
    for (let i = 0; i < 6; i++) {
      const a = i / 6 + n * 0.04;
      draw(rose([[-0.045, 0], [0.045, 0], [0.045, 0.86], [-0.045, 0.86]], a), rgb(0xf2f7ff), 0.5);
      draw(rose([[0, 0.5], [-0.26, 0.76], [-0.2, 0.82], [0, 0.62], [0.2, 0.82], [0.26, 0.76]], a), rgb(0xf2f7ff), 0.5);
    }
  },
  stars: (draw, n) => {
    for (const a of [0, 0.25, 0.5, 0.75]) draw(rose([[0, 0], [-0.1, 0.14], [0, 0.95], [0.1, 0.14]], a), n % 3 ? rgb(0xdfe4ff) : rgb(0xffe2b4), 0.8);
    for (const a of [0.125, 0.375, 0.625, 0.875]) draw(rose([[0, 0], [-0.07, 0.1], [0, 0.46], [0.07, 0.1]], a), rgb(0x9aa2f0), 0.6);
  },
  dawn: (draw, n) => {
    for (let i = 0; i < 12; i++) draw(rose([[0, 0.16], [-0.13, 0.66], [0, 0.9], [0.13, 0.66]], i / 12), n % 2 ? rgb(0xfff4e4) : rgb(0xf0b890), 0.3);
    draw(ringOf(0.2, 8), rgb(0xe8b45a), 0.4);
  },
  waves: (draw) => [0.9, 0.7, 0.5, 0.3].forEach((r, i) => draw(ringOf(r, 16), i % 2 ? rgb(0x2f658c) : rgb(0xe6eef0), 0.24)),
};
const ringOf = (r: number, n: number): At[] => Array.from({ length: n }, (_, i): At => [Math.cos((i / n) * 6.283) * r, Math.sin((i / n) * 6.283) * r]);
const rose = (ps: At[], turn: number): At[] => ps.map(([x, y]): At => [x * Math.cos(turn * 6.283) - y * Math.sin(turn * 6.283), x * Math.sin(turn * 6.283) + y * Math.cos(turn * 6.283)]);
function hall(m: Mesher, S: Style, W: number, pw: number, y: number, top: number, seed: number) {
  const I = S.hall, R = rng(seed * 7 + 5), nb = 4, bay = (W * 2 - 0.2) / nb, z = (k: number) => W - 0.1 - k * bay, H = top - y, mid = Math.min(1.15, pw * 0.42), hem = mix(I.trim, INK, 0.62);
  m.jitter = 0.03;
  // Floor and ceiling, bay by bay.
  for (let k = 0; k < nb; k++) {
    const [a, b] = [z(k), z(k + 1)];
    for (const q of [1, -1]) {
      const put = (x0: number, x1: number, c: RGB, g: number) => m.color(c, g).quad([Math.min(x0, x1), y, a], [Math.max(x0, x1), y, a], [Math.max(x0, x1), y, b], [Math.min(x0, x1), y, b]);
      put(q * pw, q * (mid + 0.14), I.mat, 0.05);
      put(q * (mid + 0.14), q * mid, hem, 0);
      // Polished: towards the far end it gives back the light from outside.
      put(q * mid, 0, mix(I.way, mix(I.wall, WHITE, 0.2), ((k + 0.5) / nb) ** 2 * 0.5), 0.1);
      for (let c = 0; c < 2; c++) {
        const x0 = (q * pw * c) / 2, x1 = (q * pw * (c + 1)) / 2;
        m.color(I.ceil, 0.1).quad([Math.min(x0, x1), top + 0.16, b], [Math.max(x0, x1), top + 0.16, b], [Math.max(x0, x1), top + 0.16, a], [Math.min(x0, x1), top + 0.16, a]);
        m.color(I.trim, 0.1).box(0.06, 0.08, bay, x1, top + 0.08, (a + b) / 2, { no: "fkt" });
        // Seen from below: turned so that it faces down.
        const r = Math.min(Math.abs(x1 - x0), bay) * 0.42, cx = (x0 + x1) / 2, cz = (a + b) / 2 + (k ? 0 : -0.1);
        let h = 0.15;
        FIELD[I.mural]((ps, col, g = 0.2) => {
          h -= 0.003;
          const P = ps.map(([u, v]): P3 => [cx + u * r, top + h, cz + v * r]);
          if (ps.reduce((n, p, i) => n + p[0] * ps[(i + 1) % ps.length][1] - ps[(i + 1) % ps.length][0] * p[1], 0) < 0) P.reverse();
          m.color(mix(col, I.ceil, 0.2), g * 0.36);
          for (let i = 1; i + 1 < P.length; i++) m.tri(P[0], P[i], P[i + 1]);
        }, k * 2 + c + (q > 0 ? 3 : 0) + seed);
      }
      m.color(I.trim, 0.1).box(pw, 0.07, 0.06, (q * pw) / 2, top + 0.09, (a + b) / 2, { no: "lrt" });
    }
  }
  // A floor like black water: the red of the garden lies in it, or the stars.
  if (I.mural === "maple" || I.mural === "stars")
    for (let i = 0; i < (I.mural === "maple" ? 48 : 34); i++) {
      const far = R(), x = (R() < 0.5 ? -1 : 1) * pw * (I.mural === "maple" ? 1 - R() ** 1.5 * 0.85 : R()) * 0.93, v = W - 0.5 - far * (W * 2 - 1), r = I.mural === "maple" ? 0.12 + R() * 0.1 : 0.03 + R() * 0.04, l = r * 1.6, h = y + 0.012 + i * 0.0006;
      if (I.mural === "maple") {
        const c = mix([rgb(0xd8402a), rgb(0xee7030), rgb(0xc02c2c), rgb(0xf4a83c)][i % 4], INK, 0.25), a = R();
        for (let k = -2; k <= 2; k++) {
          const P = rose([[0, 0], [0.2, 0.46], [0, 1 - Math.abs(k) * 0.14], [-0.2, 0.46]], a + k * 0.14).map(([u, w]): P3 => [x + u * r, h + (k + 2) * 0.0001, v + w * r]);
          m.color(c, 0.2).quad(P[0], P[1], P[2], P[3]);
        }
        continue;
      }
      m.color(rgb(0xc8d0ff), 0.8).quad([x - r, h, v], [x, h, v + l], [x + r, h, v], [x, h, v - l]);
    }
  // The screens. What is painted on them runs on from one to the next. Without them there is a rail, and then nothing.
  if (I.open)
    for (const q of [1, -1]) {
      const x = q * (W - 0.1);
      for (const [h, t] of [[1.02, 0.11], [0.66, 0.06], [0.36, 0.06]]) m.color(I.frame).box(t, t, W * 2 - 0.3, x, y + h, 0, { no: "kt" });
      for (let k = 0; k <= nb * 2; k++) m.color(k % 2 ? I.frame : I.trim).box(0.09, 1.02, 0.09, x, y, W - 0.15 - (k * (W * 2 - 0.3)) / (nb * 2), { no: "b" });
      m.color(I.mat, 0.05).quad([Math.min(q * pw, x), y - 0.004, W - 0.1], [Math.max(q * pw, x), y - 0.004, W - 0.1], [Math.max(q * pw, x), y - 0.004, 0.1 - W], [Math.min(q * pw, x), y - 0.004, 0.1 - W]);
      m.color(I.ceil, 0.1).quad([Math.min(q * pw, x), top + 0.17, 0.1 - W], [Math.max(q * pw, x), top + 0.17, 0.1 - W], [Math.max(q * pw, x), top + 0.17, W - 0.1], [Math.min(q * pw, x), top + 0.17, W - 0.1]);
    }
  else for (const q of [1, -1]) {
    // Sheet by sheet, none quite like the next, bright where the lamps reach and deep under the ceiling.
    const across = 3, up = 5, y0 = y + 0.34, dy = (top + 0.16 - y0) / up, paper = I.mural === "moon" || I.mural === "dawn", tint = (v: number) => (paper ? 1.04 - 0.4 * v : 1.02 - 0.72 * v ** 1.25), vary = paper ? 0.05 : 0.24;
    for (let k = 0; k < nb; k++) {
      const f: [P3, P3, P3, P3] = [[q * pw, y, z(k)], [q * pw, y, z(k + 1)], [q * pw, y0, z(k + 1)], [q * pw, y0, z(k)]];
      if (q > 0) f.reverse();
      m.color(mix(I.frame, INK, 0.4)).quad(...f);
      for (let a = 0; a < across; a++)
        for (let b = 0; b < up; b++) {
          const w = 1 - vary * 0.6 + R() * vary, z0 = z(k) - (a / across) * bay, z1 = z0 - bay / across, lo = tint(b / up) * w, hi = tint((b + 1) / up) * w, x = q * pw;
          const g: [P3, P3, P3, P3] = [[x, y0 + b * dy, z0], [x, y0 + b * dy, z1], [x, y0 + (b + 1) * dy, z1], [x, y0 + (b + 1) * dy, z0]];
          if (q > 0) g.reverse();
          m.color(I.wall, I.glow).quad(...g, q > 0 ? [hi, hi, lo, lo] : [lo, lo, hi, hi]);
        }
    }
    // Flat shapes a finger's breadth before the wall: d how far, so that none lies in another.
    let d = 0.012;
    const back = q > 0 === (seed % 2 === 0), Z = (t: number) => (back ? -1 : 1) * (W - 0.4) * (1 - 2 * t), Y = (t: number) => y + 0.36 + (H - 0.4) * t;
    const face: Brush["face"] = (ps, c, g = 0.26) => {
      d += 0.0012;
      const x = q * (pw - d), P = ps.map(([a, b]): P3 => [x, b, a]);
      const turn = ps.reduce((n, p, i) => n + p[0] * ps[(i + 1) % ps.length][1] - ps[(i + 1) % ps.length][0] * p[1], 0) > 0;
      if (turn === q > 0) P.reverse();
      m.color(c, g);
      for (let i = 1; i + 1 < P.length; i++) m.tri(P[0], P[i], P[i + 1]);
    };
    // Nothing is painted under the skirting or over the ceiling.
    const lie = (h: number) => Math.max(y + 0.35, Math.min(top + 0.14, h));
    MURALS[I.mural]({
      R, S, W, H, Z, Y, face,
      pad: (a, b, rx, ry, c, g, n = 9) => face(Array.from({ length: n }, (_, i): At => [a + Math.cos((i / n) * 6.283) * rx, lie(b + Math.sin((i / n) * 6.283) * ry)]), c, g),
      limb: (a, b, w0, w1, c, g) => {
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
        face([[a[0] + nx * w0, a[1] + ny * w0], [a[0] - nx * w0, a[1] - ny * w0], [b[0] - nx * w1, b[1] - ny * w1], [b[0] + nx * w1, b[1] + ny * w1]], c, g);
      },
    });
  }
  // The frames, and the lamps at their feet.
  for (let k = 1; k < nb; k++) {
    m.color(I.frame).box(pw * 2, 0.24, 0.24, 0, top - 0.14, z(k), { no: "t" });
    // What hides the nail: a flower of metal on the middle of the beam.
    for (let i = 0; i < 4; i++) {
      const P = rose([[0, 0], [-0.045, 0.06], [0, 0.13], [0.045, 0.06]], i / 4).map(([a, b]): P3 => [a, top - 0.02 + b, z(k) + 0.124]);
      m.color(I.trim).quad(P[3], P[2], P[1], P[0]);
    }
    for (const q of [1, -1]) {
      if (I.open && k !== 2) continue;
      m.color(I.frame).box(0.22, H, 0.24, q * (pw - 0.06), y, z(k), { no: "tb" });
      m.color(I.trim).box(0.26, 0.13, 0.28, q * (pw - 0.06), y, z(k), { no: "b" }).box(0.26, 0.1, 0.28, q * (pw - 0.06), top - 0.3, z(k), { no: "tb" });
      if (k % 2 === 0) continue;
      const x = q * (pw - 0.42);
      m.color(I.lamp, 0.95).box(0.3, 0.52, 0.3, x, y + 0.1, z(k), { no: "b" });
      m.color(INK).box(0.36, 0.06, 0.36, x, y + 0.62, z(k)).box(0.36, 0.1, 0.36, x, y, z(k), { no: "b" });
      m.lamp([x - q * 0.25, y + 0.7, z(k)], 0.7, 3.4, [1, 0.72, 0.42], 0.5);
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
// Lanterns under the edge of the stones: bare wall is all there is below a window when we come to it low down.
function row(m: Mesher, n: number, step: number, y: number, z: number) {
  for (let k = 0; k < n; k++) chochin(m, [(k - (n - 1) / 2) * step, y, z], 0.3, rgb(k % 2 ? 0xff8a44 : 0xffc46c), { light: 0.7, reach: 4.5, halo: 1.1 });
}
type Part = "five" | "three" | "gate" | "plain" | "cap" | "second";
type Made = Exclude<Part, "second">;
const PARTS: Record<Made, (m: Mesher, S: Style) => void> = {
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

type Built = { geo: Record<Made, THREE.BufferGeometry>; halo: Record<Made, THREE.InstancedBufferGeometry> };
const SHOWN: [Part, Made, 0 | 1 | 2][] = [["five", "five", 0], ["three", "three", 1], ["gate", "gate", 1], ["plain", "plain", 1], ["cap", "cap", 1], ["second", "five", 2]];
const KEPT = new Map<string, Built>();
export class Rack {
  readonly group = new THREE.Group();
  readonly at = new THREE.Vector3();
  s = 0; // how far along the river its middle is
  keys: Pane[] = [...ORDER];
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
  // Of the high tower, the low one, and the second high one.
  private mats: THREE.ShaderMaterial[];
  private glows: THREE.ShaderMaterial[];
  private spots = [0, 0, ORDER.indexOf("xo")].map((first) => ({ value: new THREE.Vector4(0, 0, first, 0) }));
  private iAt: THREE.InstancedBufferAttribute;
  private iSize: THREE.InstancedBufferAttribute;
  private seats = {} as Record<Pane, Seat>;
  eye = 7;
  size = 1;
  lift = 0;
  base = 0; // how high the ground is that they stand on
  veiled = false; // there, but not to be seen yet
  span = { left: -12.4, right: 11, top: 26.6, win: 22 }; // how much of the picture they need, in metres where the rack stands; win: up to the top of the highest window
  private parts = {} as Record<Part, THREE.Group>;
  private of = "";
  private fall = 0;
  private sunk = 0; // the second high one, on its way down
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
    this.mats = this.spots.map((uAt) => {
      const m = e.paper({ ...own, uAt });
      m.vertexShader = COMMON + TOWER_VERT;
      return m;
    });
    this.glows = this.spots.map((uAt) => e.glow(TOWER_HALO, HALO_IN, { ...own, uAt }));
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const mk = (n: string, f: (s: Storey, i: number) => number[]) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(ALL.flatMap(f)), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, a);
      return a;
    };
    this.iAt = mk("iAt", (s) => [s.cx, s.y0, SILL + PANE / 2, s.w / 2 + (s.key === "ped" ? 0.3 : 0.02)]);
    this.iSize = mk("iSize", (s, i) => [paneW(s) / 2, PANE / 2, i, 0]);
    this.how = mk("iHow", () => [0, 0, 0, 0]);
    const panes = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: COMMON + WINDOW_VERT, fragmentShader: COMMON + HAZE + WINDOW_FRAG, uniforms: { ...e.u, ...own, uSigns: { value: this.tex }, uDim: this.dim } }));
    panes.frustumCulled = false;
    for (const [p] of SHOWN) this.group.add((this.parts[p] = new THREE.Group()));
    this.place("front", false);
    this.group.add(panes);
    this.group.visible = false;
  }
  // Built the first time it is wanted; both towers' halves share it.
  dress(c: Country, high: High = 0) {
    if (this.of === c + high) return;
    this.of = c + high;
    const b = this.build(c, high);
    for (const [p, made, n] of SHOWN) {
      const a = new THREE.Mesh(b.geo[made], this.mats[n]), h = new THREE.Mesh(b.halo[made], this.glows[n]);
      h.renderOrder = 60;
      a.frustumCulled = h.frustumCulled = false;
      this.parts[p].clear();
      this.parts[p].add(a, h);
    }
  }
  build(c: Country, high: High): Built {
    let b = KEPT.get(c + high);
    if (!b) {
      b = { geo: {}, halo: {} } as Built;
      for (const p of Object.keys(PARTS) as Made[]) {
        const m = new Mesher(rng(17));
        PARTS[p](m, styleOf(c, high));
        const raw = m.raw();
        b.geo[p] = toGeo(raw);
        const lit = raw.lamps.filter((l) => l.s > 0), h = this.e.halos(lit, { value: 0 });
        (h.material as THREE.Material).dispose();
        b.halo[p] = h.geometry as THREE.InstancedBufferGeometry;
      }
      KEPT.set(c + high, b);
    }
    return b;
  }
  // Which of them stand where, for the windows there are this time. flip: as in a mirror. swap: the two high ones change
  // places. Before set, since how far off the glass waits hangs on it.
  place(id: StageId, flip: boolean, keys: Pane[] = KEYS, swap = false) {
    const g: Stage = STAGES[id], f = flip ? -1 : 1, mid = -1.5, at = ([x, z]: Spot2): [number, number] => [flip ? 2 * mid - x : x, z];
    const five = keys.includes("a"), other = keys.includes("xa"), two = five && other;
    // Two real towers never stand shoulder to shoulder: the smaller of them far behind, with sky between.
    const high = at(g.high), twin = at(g.twin), low = (five || other) && BLACK.some((k) => keys.includes(k)) ? at(g.small) : at(g.low);
    const spots = [two && swap ? twin : high, low, two ? (swap ? high : twin) : high], base = [FIVE[0].cx, GATE.cx, FIVE[0].cx];
    spots.forEach(([x, z], i) => this.spots[i].value.set(x - base[i], z, this.spots[i].value.z, 0));
    this.phi = g.turn * f;
    this.eye = g.eye;
    this.size = g.size;
    this.lift = g.up;
    const far = HOLD / g.size, c = Math.cos(this.phi), n = Math.sin(this.phi), span = { left: 1e9, right: -1e9, top: 0, win: 0 };
    ALL.forEach((s, i) => {
      const [x, z] = spots[i < 5 ? 0 : i < 9 ? 1 : 2], q = z + s.w / 2;
      this.iAt.setX(i, x);
      this.iSize.setW(i, z);
      this.seats[s.key] = { x: x * c + z * n, y: s.y0 + SILL + PANE / 2, z: q * c - x * n, w: paneW(s), h: PANE, y0: s.y0, back: (z - s.w / 2) * c - x * n };
      if (!keys.includes(s.key)) return;
      const near = z * c - x * n, k = far / (far - near), half = (s.w / 2 + 2) * k, m = (x * c + z * n) * k;
      span.left = Math.min(span.left, m - half);
      span.right = Math.max(span.right, m + half);
      span.top = Math.max(span.top, g.eye + (s.y0 + WALL + 1.6 - g.eye) * k);
      span.win = Math.max(span.win, g.eye + ((s.y0 + SILL + PANE + 0.4 - g.eye) * far) / (far - near - s.w / 2));
    });
    // Alone, it leaves room beside it for the land.
    if (!keys.some((k) => (five || other ? k === "ped" || BLACK.includes(k as Key) || two : false))) flip ? (span.right = 9.4) : (span.left = -12.4);
    this.span = span;
    this.iAt.needsUpdate = this.iSize.needsUpdate = true;
  }
  private phi = 0;
  // The windows that can be asked for here.
  get all(): Seat[] {
    return ORDER.filter((k) => (k[0] === "x" ? this.keys.includes(k) : true)).map((k) => this.seats[k]);
  }
  seat(k: Pane): Seat {
    return this.seats[k];
  }
  // labels: what each is, for this verb. keys: the windows there are this time.
  set(s: number, labels: Labels, keys: Pane[] = KEYS, blank = false, o: { c?: Country; quick?: boolean; high?: High } = {}) {
    this.dress(o.c ?? "haru", o.high);
    this.s = s;
    this.live = true;
    this.hang(keys);
    this.rise.value = 0;
    this.quick = o.quick ? 2.3 : 1;
    this.fall = this.sunk = 0;
    const z = -s, a = Math.atan(wayD(z)) + this.phi;
    this.at.set(wayX(z), 0, z);
    this.base = 0;
    this.veiled = false;
    this.pos.value.set(this.at.x, 0, z, 0);
    this.turn.value.set(Math.cos(a), Math.sin(a));
    this.broken.fill(0);
    this.state.fill(0);
    this.hot.fill(0);
    this.only = false;
    this.floors.value.forEach((f) => f.set(1, 0, 0, 0));
    this.label(labels, blank);
    this.group.visible = true;
  }
  hang(keys: Pane[]) {
    this.keys = keys;
    this.parts.five.visible = keys.includes("a");
    this.parts.second.visible = keys.includes("xa");
    const b = BLACK.some((k) => keys.includes(k)), p = keys.includes("ped");
    this.parts.three.visible = b;
    this.parts.gate.visible = p;
    this.parts.plain.visible = b && !p;
    this.parts.cap.visible = p && !b;
  }
  // The second high one was built for another verb: it goes down where it stands.
  sink(): P3 | null {
    if (!this.keys.includes("xa") || this.sunk) return null;
    const p = this.where("xo");
    this.keys = this.keys.filter((k) => k[0] !== "x");
    this.sunk = 0.001;
    return p;
  }
  label(labels: Labels, blank = false) {
    const g = this.cv.getContext("2d")!, S = 256;
    g.fillStyle = "#000";
    g.fillRect(0, 0, 1024, 1024);
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    ORDER.forEach((k, i) => {
      if (blank) return;
      const t = labels[k] ?? "", x = (i % 4) * S + S / 2, y = Math.floor(i / 4) * S + S / 2;
      g.save();
      g.beginPath();
      g.rect(x - S / 2, y - S / 2, S, S);
      g.clip();
      g.translate(x, y);
      // What goes is written pale, and struck through in red, which is the second colour of the picture.
      const cut = t[0] === "−", w1 = cut ? t.slice(1) : t, two = w1.length > 1, fs = two ? 176 : 226;
      g.scale(two ? 0.71 : 1, -1); // the picture is laid in bottom up; two kana stand narrow side by side
      g.font = `700 ${fs}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Noto Serif CJK JP",serif`;
      g.fillStyle = cut ? "#e40000" : "#f00";
      g.fillText(w1, 0, fs * 0.04);
      if (cut) {
        const w = fs * 0.46;
        g.globalCompositeOperation = "lighter";
        g.lineCap = "round";
        g.lineWidth = 21;
        g.strokeStyle = "#0f0";
        g.beginPath();
        g.moveTo(-w, w * 0.92);
        g.lineTo(w, -w * 0.92);
        g.stroke();
      }
      g.restore();
    });
    this.tex.needsUpdate = true;
  }
  mark(k: Pane, s: PaneState) {
    const i = ORDER.indexOf(k);
    // Red from the first picture on, and not lit up before.
    if (s === 2) (this.floors.value[i].y = this.floors.value[i].w = 1), (this.hot[i] = 0);
    this.state[i] = s;
  }
  red(k: Pane) {
    return this.state[ORDER.indexOf(k)] === 2;
  }
  clear() {
    this.state.fill(0);
    this.only = false;
  }
  // Under the finger, at once: the paper is pressed in and flares up. alone: the rest of the tower goes dark for it.
  touch(k: Pane, alone = false) {
    this.hot[ORDER.indexOf(k)] = 1;
    this.only = alone;
    if (alone) ORDER.forEach((o, i) => o !== k && (this.floors.value[i].x *= 0.6));
  }
  dimmed(k: number) {
    this.dim.value = k;
  }
  tear(k: Pane) {
    this.broken[ORDER.indexOf(k)] = 0.001;
  }
  // A new sheet in it, still lit.
  mend(k: Pane) {
    this.broken[ORDER.indexOf(k)] = 0;
    this.only = false;
  }
  // The middle of a window in the world.
  where(k: Pane): P3 {
    const i = ORDER.indexOf(k), x = this.iAt.getX(i), z = this.iSize.getW(i) + ALL[i].w / 2, t = this.turn.value;
    return [this.at.x + x * t.x + z * t.y, this.base + this.seats[k].y, this.at.z - x * t.y + z * t.x];
  }
  // The ground under them is so high now. veiled: out of sight until said otherwise; then all of them stands at once.
  raise(base: number, veiled = false) {
    if (this.veiled && !veiled) this.rise.value = 1;
    this.base = this.pos.value.y = base;
    this.veiled = veiled;
    this.group.visible = !veiled;
  }
  // It folds itself away.
  drop() {
    this.live = false;
    this.fall = Math.max(this.fall, 0.001);
  }
  hide() {
    this.group.visible = this.veiled = false;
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
    if (this.sunk > 0 && this.sunk < 1) {
      this.sunk = Math.min(1, this.sunk + dt / 1.5);
      this.spots[2].value.w = this.sunk ** 2.2 * DEEP;
      if (this.sunk >= 1) this.parts.second.visible = false;
    }
    ORDER.forEach((k, i) => {
      if (this.broken[i] > 0) this.broken[i] = Math.min(1, this.broken[i] + dt * 4.5);
      const st = this.state[i], f = this.floors.value[i], to = (v: number, w: number, q = 7) => w + (v - w) * Math.exp(-q * dt);
      f.x = to(f.x, st === 1 ? 2 : st === 2 ? 0.3 : st === 3 ? 1.5 : st === 4 ? 2.1 : this.only ? 0.32 : 1 - this.dim.value * 0.6);
      this.hot[i] = Math.max(0, this.hot[i] - dt * 3.4);
      f.y = to(f.y, st === 2 ? 1 : 0);
      f.z = to(f.z, st === 3 ? 1 : 0);
      const down = k[0] === "x" && this.sunk > 0 && this.sunk < 1;
      f.w = down ? 0.55 : to(f.w, 0, 5);
      if (down) f.x *= 1 - dt * 3;
      this.how.setXYZW(i, i, down ? 1 + this.sunk ** 2.2 : this.keys.includes(k) ? 1 : 0, this.hot[i], this.broken[i]);
    });
    this.how.needsUpdate = true;
  }
}
const TOWER_HALO = /* glsl */ `
in vec4 at; in vec4 tint; uniform vec3 uCam; uniform vec4 uRack, uAt; uniform vec2 uTurn; uniform float uRise; out vec2 vQ; out vec3 vC; out vec3 vW;
void main(){ vec3 l=at.xyz; l.xz+=uAt.xy; l.xz=mat2(uTurn.x,-uTurn.y,uTurn.y,uTurn.x)*l.xz; vec3 q=l+uRack.xyz; q.y-=uAt.w; float on=smoothstep(.75,1.,uRise*1.9-at.y*.034); vQ=position.xy; vW=q;
  vC=tint.rgb*on*(.92+.08*sin(uT*6.+at.x*4.+at.y)); vec4 v=viewMatrix*vec4(q,1.); float d=-v.z; v.xy+=position.xy*at.w*(1.+d*.006)*step(.01,on); v.z+=.4; gl_Position=projectionMatrix*v; vC*=smoothstep(1.5,7.,d); }`;
const HALO_IN = /* glsl */ `
in vec2 vQ; in vec3 vC; in vec3 vW; out vec4 o; uniform float uClip;
void main(){ if(uClip>.5&&vW.y<0.) discard; float r=length(vQ); if(r>1.) discard; float a=pow(max(1.-r,0.),2.6)*.5+pow(max(1.-r*3.2,0.),2.)*.7; int i=-vW.z>uDoor?15:0; float d=distance(vW,uCam); a*=1.-airOf(i,vW,d)*.75; o=vec4(vC*a*AIR(i).z,0.); }`;
