// The halls behind the towers' windows, one kind to each country, and the colours each country builds in.
import { Mesher, mix, rgb, rng, type P3, type RGB } from "./kit";
import { lived, type Country, type Lived } from "./land";

export const WALL = 3.72, SILL = 0.42, PANE = 3.02; // of a storey: the wall, the window's foot, its height
type Mural = "gold" | "moon" | "maple" | "snow" | "stars" | "dawn" | "waves";
type Hall = { mural: Mural; frame: RGB; trim: RGB; wall: RGB; glow: number; mat: RGB; way: RGB; ceil: RGB; lamp: RGB; open?: boolean }; // open: no walls, the air on both sides
const HALL: Record<Lived, Hall> = {
  haru: { mural: "gold", frame: rgb(0x8a3a34), trim: rgb(0xd8ae66), wall: rgb(0xcf9a54), glow: 0.16, mat: rgb(0x8c7a56), way: rgb(0x2a1c2c), ceil: rgb(0x2e1a20), lamp: rgb(0xffd696) },
  natsu: { mural: "moon", frame: rgb(0x2c2a26), trim: rgb(0x8a7a4c), wall: rgb(0xa9cdb4), glow: 0.3, mat: rgb(0x4c5a40), way: rgb(0x14241f), ceil: rgb(0x161c1a), lamp: rgb(0xffe2a0) },
  aki: { mural: "maple", frame: rgb(0x241a1c), trim: rgb(0xb08a4a), wall: rgb(0x4a1c22), glow: 0.1, mat: rgb(0x1c1216), way: rgb(0x140c12), ceil: rgb(0x1a1214), lamp: rgb(0xffcf8a) },
  fuyu: { mural: "snow", frame: rgb(0x343f66), trim: rgb(0xc4cede), wall: rgb(0x90a6c8), glow: 0.14, mat: rgb(0x7e90ae), way: rgb(0x1a2440), ceil: rgb(0x1e2844), lamp: rgb(0xffd08c) },
  ten: { mural: "stars", frame: rgb(0x4c4f94), trim: rgb(0xb8bcec), wall: rgb(0x1c1f52), glow: 0.12, mat: rgb(0x24285e), way: rgb(0x0c0e2c), ceil: rgb(0x10123a), lamp: rgb(0xe6e2ff) },
  asa: { mural: "dawn", frame: rgb(0xb98a66), trim: rgb(0xe8c88c), wall: rgb(0xe2bfa6), glow: 0.2, mat: rgb(0xb8a07a), way: rgb(0x8a6470), ceil: rgb(0x8a6a5e), lamp: rgb(0xffe6bc) },
  mizu: { mural: "waves", frame: rgb(0x54344a), trim: rgb(0xd8ae66), wall: rgb(0xd9c08a), glow: 0.18, mat: rgb(0x5a6478), way: rgb(0x182238), ceil: rgb(0x221a2c), lamp: rgb(0xffd696) },
};
export type Style = { body: RGB; post: RGB; tile: RGB; rail: RGB; gold: RGB; stone: RGB[]; screen: RGB; art: { wood: RGB; leaf: RGB[] }; snow?: number; hall: Hall };
const STYLE: Record<Lived, Style> = {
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
export const styleOf = (c: Country, high: High): Style => (high ? { ...STYLE[high === 2 ? "ten" : lived(c)], hall: { ...HALL[high === 2 ? "ten" : lived(c)], open: true } } : STYLE[lived(c)]);

// ---- The halls ----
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
export const WHITE: RGB = [1, 1, 1], INK: RGB = [0.05, 0.025, 0.03];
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
    const { R, W, H, Z, Y, pad, limb } = b, white = rgb(0xccd9f0);
    pad(Z(0.78), Y(0.78), 0.46, 0.46, rgb(0xfffbe8), 0.6, 16);
    const path = bough(b, rgb(0x2c2a38));
    for (let i = 0; i < 12; i++) {
      const p = path[1 + (i % 6)], x = p[0] + (R() - 0.5) * W * 0.42, y = Math.min(Y(0.9), Math.max(Y(0.22), p[1] + (R() - 0.25) * H * 0.4)), s = 0.46 + R() * 0.3;
      if (Math.abs(x) > W - 0.85) continue;
      pad(x, y, s, s * 0.3, rgb(0x1d4a4c), 0.1, 9);
      pad(x, y + s * 0.17, s * 0.92, s * 0.2, white, 0.12, 9);
    }
    for (let i = 0; i < 6; i++) pad(Z(0.1 + i * 0.16), Y(0.01), 0.9, 0.34 + R() * 0.2, i % 2 ? white : rgb(0xb4c6e4), 0.1, 10);
    for (let i = 0; i < 40; i++) pad(Z(0.04 + R() * 0.92), Y(0.12 + R() * 0.84), 0.03 + R() * 0.035, 0.03 + R() * 0.035, white, 0.42, 5);
    limb([Z(0.02), Y(0.985)], [Z(0.98), Y(0.985)], 0.03, 0.03, white, 0.12);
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
      draw(rose([[-0.045, 0], [0.045, 0], [0.045, 0.86], [-0.045, 0.86]], a), rgb(0xd4e0f6), 0.26);
      draw(rose([[0, 0.5], [-0.26, 0.76], [-0.2, 0.82], [0, 0.62], [0.2, 0.82], [0.26, 0.76]], a), rgb(0xd4e0f6), 0.26);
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
export function hall(m: Mesher, S: Style, W: number, pw: number, y: number, top: number, seed: number) {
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
