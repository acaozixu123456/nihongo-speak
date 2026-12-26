// 印. The one great thing in the middle of an island, by which it is known from afar: what its verb is about, as large as a
// house. They are the things of the stage, see dogu, put together on a low round stand and folded up out of it.
import { AH, DOGU, fill, ribbon, round, type Pt } from "./dogu";
import { crane } from "./isles";
import { rgb, type Mesher, type P3, type RGB } from "./kit";
import type { Shapes } from "./kami";

const WHITE = rgb(0xfffaf0), INK = rgb(0x33262a), RED = rgb(0xe2523a), GOLD = rgb(0xf2b440), WOOD = rgb(0x9a6a48), GREEN = rgb(0x4fa86a), BLUE = rgb(0x4a86d8), SKY = rgb(0x9fd0f0), PINK = rgb(0xf28aa8), VIOLET = rgb(0x8a78d0), CREAM = rgb(0xffeccc), CLOTH = rgb(0xc8402c), GREY = rgb(0xb8c0cc);

// ---- What the stage has no need of ----
const oh = (m: Mesher, x: number, y: number, z: number, k: number, c = INK, w = 0.07) => AH.forEach((l) => ribbon(m, l.map(([a, b]): Pt => [x + (a - 0.5) * k, y + (b - 0.5) * k]), w * k, z, c, 0.1));
const arc = (r: number, a: number, b: number, x = 0, y = 0, n = 12, ry = r): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const q = a + ((b - a) * i) / n; return [x + Math.cos(q) * r, y + Math.sin(q) * ry]; });
const tube = (m: Mesher, p: P3[], r: number, sides = 5) => p.slice(1).forEach((q, i) => m.stick(p[i], q, r, r, sides));
// A face as large as a door, cut out of thick card, on a foot of wood.
const face = (skin: RGB, more: (m: Mesher, z: number) => void) => (m: Mesher) => {
  const R = 0.86, y = 1.02, d = 0.13;
  m.color(WOOD).box(0.9, 0.1, 0.5).box(0.16, 0.36, 0.14, -0.26, 0.08, 0).box(0.16, 0.36, 0.14, 0.26, 0.08, 0);
  const rim = round(R, 26, R * 0.94, 0, y);
  rim.forEach(([a, b], i) => { const [p, q] = rim[(i + 1) % rim.length]; m.color(WHITE).quad([a, b, d], [a, b, -d], [p, q, -d], [p, q, d]); });
  for (const s of [1, -1]) fill(m, rim, d * s, WHITE, 0.08), fill(m, round(R * 0.93, 26, R * 0.87, 0, y), (d + 0.012) * s, skin, 0.1);
  more(m, d + 0.03);
};
const ring = (m: Mesher, x: number, y: number, r: number, w: number, n = 18) => tube(m, Array.from({ length: n + 1 }, (_, i): P3 => [x + Math.cos((i / n) * 6.283) * r, y + Math.sin((i / n) * 6.283) * r, 0]), w, 5);
const OWN: Shapes = {
  // A hand held up as large as a door: no, thank you.
  palm: (m) => {
    const S = rgb(0xffd8b4), D = rgb(0xf2b48c);
    m.color(BLUE).lathe([[0.36, 0], [0.42, 0.06], [0.36, 0.42], [0, 0.42]], 14);
    m.color(WHITE, 0.1).lathe([[0.385, 0.36], [0.385, 0.46], [0, 0.46]], 14);
    m.color(S, 0.08).stick([0, 0.4, 0], [0, 0.72, 0], 0.2, 0.24, 9);
    // Its middle, a little thicker below the thumb.
    m.color(S, 0.08).box(0.78, 0.66, 0.24, 0, 0.66, 0).stick([-0.2, 0.7, 0.05], [-0.26, 1.0, 0.06], 0.17, 0.14, 8);
    [[-0.3, 0.52], [-0.1, 0.66], [0.1, 0.62], [0.3, 0.44]].forEach(([x, l]) => {
      m.color(S, 0.08).stick([x, 1.24, 0], [x * 1.22, 1.3 + l, 0], 0.105, 0.09, 8).stick([x * 1.22, 1.3 + l, 0], [x * 1.23, 1.37 + l, 0], 0.09, 0.03, 8);
      m.color(D).box(0.15, 0.02, 0.02, x * 1.08, 1.3 + l * 0.45, 0.095);
    });
    m.color(S, 0.08).stick([-0.34, 0.84, 0.02], [-0.72, 1.2, 0.05], 0.13, 0.095, 8).stick([-0.72, 1.2, 0.05], [-0.77, 1.26, 0.05], 0.095, 0.03, 8);
    m.color(D).box(0.5, 0.022, 0.02, 0.04, 1.06, 0.125).box(0.4, 0.022, 0.02, -0.02, 0.94, 0.125);
  },
  laugh: face(rgb(0xffe6b8), (m, z) => {
    for (const s of [-1, 1]) ribbon(m, arc(0.17, 0.25, 2.9, s * 0.32, 1.12), 0.045, z, INK), fill(m, round(0.13, 14, 0.1, s * 0.52, 0.92), z, rgb(0xff9a88));
    fill(m, [...arc(0.36, Math.PI, 6.283, 0, 0.92, 14, 0.42)], z, rgb(0xc8382c));
    fill(m, round(0.19, 14, 0.12, 0, 0.64), z + 0.012, rgb(0xff9a90));
  }),
  weep: face(rgb(0xcfe4f8), (m, z) => {
    for (const s of [-1, 1]) {
      ribbon(m, arc(0.16, 3.4, 6.0, s * 0.33, 1.16), 0.045, z, INK);
      ribbon(m, [[s * 0.18, 1.38], [s * 0.48, 1.28]], 0.03, z, INK);
      ribbon(m, [[s * 0.33, 0.98], [s * 0.36, 0.7], [s * 0.37, 0.42], [s * 0.36, 0.2]], 0.085, z + 0.012, rgb(0x5aa8f0), 0.25);
    }
    ribbon(m, arc(0.2, 0.3, 2.84, 0, 0.56), 0.045, z, INK);
    m.color(rgb(0x6ab4f4), 0.12).lathe([[1.15, 0.0], [1.08, 0.05], [0, 0.05]], 16, { z: 0.4 });
  }),
  // As the masks of those with horns.
  rage: face(rgb(0xe8503a), (m, z) => {
    for (const s of [-1, 1]) {
      m.color(GOLD, 0.12).stick([s * 0.36, 1.72, 0], [s * 0.5, 2.24, 0.02], 0.15, 0.01, 7);
      ribbon(m, [[s * 0.14, 1.2], [s * 0.5, 1.42]], 0.07, z, INK);
      fill(m, round(0.13, 14, 0.13, s * 0.32, 1.08), z, WHITE), fill(m, round(0.06, 10, 0.06, s * 0.29, 1.07), z + 0.012, INK);
      m.color(WHITE, 0.2).tri([s * 0.3, 0.68, z + 0.03], [s * 0.16, 0.68, z + 0.03], [s * 0.23, 0.9, z + 0.03]);
    }
    fill(m, [[-0.42, 0.72], [-0.36, 0.52], [0.36, 0.52], [0.42, 0.72]], z, rgb(0x5a1a20));
    for (let i = 0; i < 4; i++) m.color(WHITE, 0.2).box(0.12, 0.1, 0.02, -0.21 + i * 0.14, 0.6, z + 0.01);
  }),
  fret: face(rgb(0xe6dcf6), (m, z) => {
    for (const s of [-1, 1]) ribbon(m, [[s * 0.14, 1.42], [s * 0.46, 1.26]], 0.045, z, INK), fill(m, round(0.075, 12, 0.1, s * 0.3, 1.06), z, INK);
    ribbon(m, [[-0.32, 0.66], [-0.2, 0.74], [-0.06, 0.62], [0.08, 0.74], [0.2, 0.62], [0.32, 0.7]], 0.042, z, INK);
    ribbon(m, [[0.64, 1.34], [0.66, 1.16]], 0.07, z, rgb(0x5aa8f0), 0.25);
  }),
  bike: (m) => {
    for (const x of [-0.72, 0.72]) { m.color(INK); ring(m, x, 0.5, 0.48, 0.055); m.color(GREY); for (let i = 0; i < 6; i++) m.stick([x, 0.5, 0], [x + Math.cos(i * 1.047) * 0.46, 0.5 + Math.sin(i * 1.047) * 0.46, 0], 0.012, 0.012, 3); m.color(GOLD).lump(x, 0.5, 0, 0.07, 0.07, 0, 1); }
    m.color(rgb(0xe2523a)).stick([-0.72, 0.5, 0], [-0.2, 1.15, 0], 0.05, 0.05, 6).stick([-0.2, 1.15, 0], [0.5, 1.2, 0], 0.05, 0.05, 6).stick([-0.05, 0.5, 0], [0.5, 1.2, 0], 0.05, 0.05, 6).stick([-0.05, 0.5, 0], [-0.24, 1.3, 0], 0.05, 0.05, 6).stick([-0.72, 0.5, 0], [-0.05, 0.5, 0], 0.04, 0.04, 6).stick([0.72, 0.5, 0], [0.46, 1.42, 0], 0.05, 0.05, 6);
    m.color(INK).box(0.42, 0.09, 0.22, -0.26, 1.3, 0).stick([0.44, 1.42, -0.32], [0.44, 1.42, 0.32], 0.045, 0.045, 6);
    m.color(WOOD).box(0.42, 0.3, 0.42, 0.78, 1.12, 0);
    m.color(DARKER).stick([-0.05, 0.5, 0.05], [0.16, 0, 0.3], 0.03, 0.03, 4);
  },
  days: (m) => {
    m.color(WHITE, 0.08).box(1.72, 1.5, 0.12, 0, 0.1, 0);
    m.color(RED, 0.05).box(1.74, 0.34, 0.14, 0, 1.52, 0);
    for (const x of [-0.55, 0, 0.55]) m.color(GREY).stick([x, 1.72, 0.1], [x, 2.0, 0.02], 0.035, 0.035, 5);
    for (let i = 0; i < 12; i++) {
      const x = -0.6 + (i % 4) * 0.4, y = 1.2 - Math.floor(i / 4) * 0.42;
      ribbon(m, [[x - 0.11, y + 0.02], [x - 0.03, y - 0.08], [x + 0.13, y + 0.13]], 0.034, 0.08, i < 11 ? GREEN : rgb(0xd8d0c4), 0.15);
    }
    m.color(WOOD).stick([-0.7, 0.9, -0.1], [-0.8, 0, -0.55], 0.05, 0.05, 5).stick([0.7, 0.9, -0.1], [0.8, 0, -0.55], 0.05, 0.05, 5).box(1.9, 0.1, 0.4);
  },
  pane2: (m) => {
    m.color(rgb(0x4a4654)).box(1.12, 1.96, 0.16, 0, 0.04, 0);
    m.color(rgb(0xbfe4ff), 0.3).quad([-0.48, 0.2, 0.09], [0.48, 0.2, 0.09], [0.48, 1.84, 0.09], [-0.48, 1.84, 0.09]);
    for (let i = 0; i < 6; i++) m.color([RED, GOLD, GREEN, BLUE, PINK, VIOLET][i], 0.3).box(0.24, 0.24, 0.02, -0.28 + (i % 3) * 0.28, 1.4 - Math.floor(i / 3) * 0.36, 0.1);
  },
  // A hand in a white glove, one finger out: its tip is where it is put.
  point: (m) => {
    m.plain = true;
    m.color(WHITE, 0.14).stick([0, 0, 0.06], [0.2, -0.36, 0.2], 0.085, 0.11, 8).lump(0, 0, 0.06, 0.085, 0.085, 0, 1).lump(0.32, -0.55, 0.26, 0.24, 0.23, 0.02, 1);
    for (const [x, y] of [[0.36, -0.36], [0.5, -0.44]]) m.lump(x, y, 0.26, 0.1, 0.13, 0, 1);
    m.stick([0.18, -0.6, 0.28], [0.06, -0.44, 0.24], 0.075, 0.07, 7);
    m.color(RED).stick([0.42, -0.72, 0.3], [0.52, -0.9, 0.34], 0.2, 0.21, 10);
    m.color(rgb(0x3f56b0)).stick([0.52, -0.9, 0.34], [0.74, -1.24, 0.42], 0.17, 0.2, 9);
  },
  line: (m) => {
    const X = [-1.05, -0.35, 0.35, 1.05];
    X.forEach((x) => { m.color(GOLD, 0.1).lathe([[0.2, 0], [0.18, 0.08], [0.045, 0.13], [0.045, 1.02]], 9, { x }).lump(x, 1.1, 0, 0.11, 0.11, 0, 1); });
    X.slice(1).forEach((x, i) => { m.color(CLOTH); tube(m, Array.from({ length: 9 }, (_, k): P3 => [X[i] + ((x - X[i]) * k) / 8, 0.92 - 0.3 * (1 - (k / 4 - 1) ** 2), 0]), 0.05); });
  },
  cards: (m) => {
    for (const [x, a, k] of [[-0.62, 0.24, 0], [0.62, -0.24, 0], [0, 0, 1]] as const) {
      const c = Math.cos(a), s = Math.sin(a), z = k * 0.12, at = ([u, v]: Pt): Pt => [x + c * u - s * v, 0.95 + s * u + c * v], q = (w: number, h: number) => ([[-w, -h], [w, -h], [w, h], [-w, h]] as Pt[]).map(at);
      fill(m, q(0.5, 0.72), z - 0.02, WHITE, 0.1);
      const e = q(0.5, 0.72);
      e.forEach((p, i) => { const n = e[(i + 1) % 4]; m.color(GREY).quad([p[0], p[1], z], [n[0], n[1], z], [n[0], n[1], z - 0.06], [p[0], p[1], z - 0.06]); });
      fill(m, q(0.5, 0.72), z, k ? WHITE : [CREAM, SKY][x < 0 ? 0 : 1], 0.12);
      if (k) oh(m, 0, 0.98, z + 0.02, 0.86);
      else fill(m, round(0.2, 14, 0.2, ...at([0, 0.1])), z + 0.02, x < 0 ? RED : GOLD, 0.2);
    }
  },
  swap: (m) => {
    for (const [s, c] of [[1, RED], [-1, BLUE]] as const) {
      const p = arc(0.72, 0.45, 2.75).map(([x, y]): Pt => [x * s, 1 + y * s]);
      ribbon(m, p, 0.2, 0, WHITE, 0.2);
      for (const z of [0.05, -0.05]) {
        ribbon(m, p, 0.14, z, c, 0.2);
        const [x, y] = p[p.length - 1];
        fill(m, [[x - 0.32 * s, y + 0.1 * s], [x + 0.3 * s, y + 0.16 * s], [x - 0.06 * s, y - 0.42 * s]], z, c, 0.2);
      }
    }
  },
  rack: (m) => {
    m.color(WOOD).box(2.1, 0.12, 0.7).box(2.1, 0.07, 0.07, 0, 0.42, 0.3).box(2.1, 0.07, 0.07, 0, 0.42, -0.36);
    for (const x of [-1, 1]) m.box(0.08, 0.5, 0.7, x, 0, 0);
  },
  // A cup for tea as they are made in Arita, on a wooden saucer.
  yunomi: (m) => {
    m.color(WOOD).lathe([[0.62, 0], [0.98, 0.1], [1, 0.17]], 18).lathe([[1, 0.17], [0, 0.13]], 18);
    m.color(WHITE, 0.05).lathe([[0.42, 0.14], [0.44, 0.24], [0.66, 0.4], [0.8, 0.72], [0.84, 1.34]], 18).lathe([[0.84, 1.34], [0.78, 1.34], [0.75, 1.1]], 18);
    m.color(rgb(0x3f62b8)).lathe([[0.815, 0.5], [0.862, 0.76], [0.868, 0.9]].map(([a, b]) => [a - (b < 0.6 ? 0.075 : 0), b]), 18).lathe([[0.855, 1.2], [0.86, 1.27]], 18);
    m.color(rgb(0xa4c040), 0.16).lathe([[0.77, 1.16], [0, 1.16]], 18);
  },
  zuru: (m) => void crane(m, 1.5, rgb(0xf2789c), { up: 0.95, wing: rgb(0xffc4d4) }),
  ah: (m) => oh(m, 0, 0, 0, 1),
  white: (m) => oh(m, 0, 0, 0, 1, WHITE),
};
const DARKER = rgb(0x5a4040);
const ALL: Shapes = { ...DOGU, ...OWN };

// name, x, y, z, size, turned, dyed, and then tipped back and sideways
type Piece = [string, number, number, number, number?, number?, (RGB | 0)?, number?, number?];
// These are signs, not things: each is held up by a rod.
const SIGNS = new Set(["arrow", "bang", "cross", "heart", "star", "quest", "note", "zed", "arcs", "drop", "tick", "spark", "scribble", "bolt", "bubble", "shield", "ring", "letter", "medal"]);
const MARKS: Record<string, Piece[]> = {
  飲む: [["yunomi", 0, 0, 0, 1.15], ["steam", -0.25, 1.4, 0, 1.7], ["steam", 0.3, 1.45, 0, 1.4]],
  食べる: [["bowl", 0, 0, 0, 4.1], ["rice", 0, 0.98, 0, 4.2], ["chop", -0.95, 1.62, 0.3, 4.4, 1.25, 0, 0.1]],
  行く: [["post", -0.15, 0, -0.3, 1.1], ["suitcase", -0.78, 0.86, 0.35, 2.2, 0.2, rgb(0xd8743c)]],
  見る: [["screen", 0, 0, -0.1, 1.2], ["cushion", 0, 0, 0.75, 0.9, 0, CLOTH]],
  する: [["board", 0, 0, 0, 1.5], ["tick", 0.1, 1.12, 0.16, 1.7, 0, GREEN]],
  来る: [["you", 0, 0.02, 0, 1.35], ["arrow", 0, 1.15, 0, 1.45, 0, RED, 0, -1.571]],
  買う: [["stall", 0, 0, 0, 1.08]],
  書く: [["easel", -0.2, 0, 0, 1.2], ["ah", -0.2, 1.32, 0.12, 1], ["pencil", 1.0, 0, 0.35, 1.45, 0, RED, 0, -0.12]],
  待つ: [["stop", -0.75, 0, 0, 1.05], ["clock", 0.45, 0, -0.1, 1.05], ["hand", 0.45, 1.63, 0.2, 0.36, 0, INK], ["hand", 0.45, 1.63, 0.2, 0.26, 0, INK, 0, -1.9]],
  帰る: [["house", 0, 0, 0, 1.42]],
  話す: [["bubble", 0, 0.32, 0, 1.35], ["ah", 0, 1.18, 0.12, 0.95]],
  読む: [["tome", -0.95, 0.42, -0.1, 1.5, 0.3, BLUE], ["book", 0.2, 0, 0, 2.9, 0, RED, -0.12]],
  遊ぶ: [["ball", 0.25, 0.86, 0, 2.9, 0.4, RED], ["ball", -0.95, 0.36, 0.3, 1.2, 0.1, BLUE], ["star", -0.85, 1.55, 0, 1.2]],
  泳ぐ: [["basin", 0, 0, 0, 1.2], ["wave", 0, 0.52, 0.3, 1], ["brolly", 0.55, 0.45, -0.5, 1.05, 0, RED, 0, -0.18], ["ball", -0.4, 0.72, 0.1, 0.95, 0, GOLD]],
  断る: [["palm", 0.15, 0, 0, 1.75], ["gift", -1.15, 0, 0.35, 1.2, 0.25, PINK]],
  間に合う: [["clock", -0.4, 0, 0, 1.25], ["hand", -0.4, 1.94, 0.24, 0.42, 0, INK], ["hand", -0.4, 1.94, 0.24, 0.3, 0, INK, 0, 0.62], ["tick", 0.75, 1.1, 0, 2.3, 0, GREEN]],
  手伝う: [["crate", -0.05, 0, 0, 1.5], ["crate", -0.15, 0.93, 0, 1], ["heart", 0.95, 1.2, 0.2, 1.5]],
  間違える: [["easel", 0, 0, 0, 1.2], ["ah", -0.08, 1.4, 0.12, 0.85], ["cross", 0.62, 0.95, 0.28, 1.15]],
  片付ける: [["open", 0, 0, 0, 1.6], ["ball", -0.42, 0.98, 0, 1.25, 0, BLUE], ["tome", 0.1, 1.0, -0.1, 1.7, 0, GREEN, 0, 0.2], ["pencil", 0.6, 0.3, 0, 1.1, 0, RED, 0, -0.25]],
  急ぐ: [["boot", 0.15, 0.1, 0, 3.2, -1.2, RED, 0.25], ["puff", -0.95, 0.3, 0, 1.5], ["puff", -1.35, 0.62, 0, 1], ["bang", 0.95, 1.35, 0, 1.4]],
  届く: [["crate", 0, 0, 0, 2], ["letter", 0.0, 1.62, 0, 1.6], ["tick", 0.95, 1.5, 0.2, 1.2, 0, GREEN]],
  捨てる: [["bin", 0, 0, 0, 1.9], ["wad", 0, 1.42, 0, 2.6], ["wad", 1.05, 0.2, 0.3, 1.8]],
  忘れる: [["bin", -0.75, 0, -0.1, 0.9], ["shut", -0.75, 0.15, 0, 1.25, 0, BLUE, 0, -0.12], ["quest", 0.45, 1.1, 0, 1.9]],
  伝える: [["mega", -0.55, 1.0, 0, 3.1, 1.2, RED], ["pillar", -0.55, 0, -0.1, 0.6], ["arcs", 0.1, 1.05, 0.1, 1.6]],
  頼む: [["bubble", 0, 0.34, 0, 1.35], ["heart", 0, 1.2, 0.16, 1.6]],
  選ぶ: [["stand", -0.7, 0, 0, 1.25], ["stand", 0.7, 0, 0, 1.25], ["gift", -0.7, 0.8, 0, 1.45, 0.2, RED], ["gift", 0.7, 0.8, 0, 1.45, -0.2, BLUE]],
  運ぶ: [["crate", 0, 0, 0, 1.55, 0.1], ["crate", 0.12, 0.96, 0, 1.25, -0.2], ["crate", -0.08, 1.73, 0, 0.95, 0.3]],
  並ぶ: [["line", 0, 0, 0.1, 1.15]],
  遅れる: [["clock", -0.35, 0, 0, 1.25], ["hand", -0.35, 1.94, 0.24, 0.42, 0, INK, 0, -0.5], ["hand", -0.35, 1.94, 0.24, 0.3, 0, INK, 0, 2.3], ["bang", 0.8, 1.2, 0, 1.9]],
  謝る: [["pudding", 0, 0, 0, 1.05], ["heart", 0, 1.55, 0, 1.2]],
  調べる: [["lens", 0.25, 0.75, 0.2, 2.1, 0, 0, 0, -0.35], ["tome", -0.85, 0.48, -0.1, 1.7, 0.2, BLUE]],
  直す: [["wrench", 0.05, 1.05, 0.12, 2, 0, GREY, 0, 0.7], ["hammer", 0.05, 0.6, -0.12, 1.9, 0, 0, 0, -0.6], ["stand", 0, 0, 0, 0.9]],
  確かめる: [["board", -0.2, 0, 0, 1.5], ["lens", 0.7, 0.55, 0.4, 1.4, 0, 0, 0, -0.3]],
  決める: [["stamp", -0.35, 0, 0, 2.7], ["seal", 0.85, 0.72, 0.2, 1.7, -0.2, 0, -0.2]],
  続ける: [["days", 0, 0, 0, 1.1]],
  慣れる: [["bike", 0, 0, 0, 1.2, 0.25]],
  借りる: [["brolly", 0, 0, 0, 1.45, 0, BLUE]],
  貸す: [["bill", -0.35, 0.85, 0, 2.9, 0.15, 0, 0, 0.12], ["bill", 0, 0.7, 0.1, 2.9, -0.1, 0, 0, -0.06], ["arrow", 0.2, 1.65, 0.1, 1.1, 0, GREEN]],
  返す: [["tome", 0.45, 0.72, 0, 2.5, -0.25, GREEN], ["arrow", -0.75, 1.5, 0.1, 1.15, 0, RED, 0, 3.142]],
  払う: [["coin", -0.55, 0.72, -0.05, 5.6], ["coin", 0.6, 0.55, 0.15, 4.2], ["coin", 0.15, 1.5, -0.2, 3.6]],
  誘う: [["tix", -0.3, 1.1, 0, 2.7, 0.1, RED, 0, 0.32], ["tix", 0.35, 0.95, 0.12, 2.7, -0.1, BLUE, 0, -0.2]],
  迎える: [["genkan", -0.25, 0, 0, 0.78]],
  送る: [["postbox", -0.35, 0, 0, 1.45], ["letter", 0.85, 1.1, 0.3, 2.1, -0.2]],
  探す: [["bush", -0.45, 0, 0.1, 1.8], ["lens", 0.7, 0.72, 0.4, 1.9, 0, 0, 0, -0.3], ["quest", -0.5, 1.75, 0, 1.1]],
  見つける: [["bush", 0, 0, -0.3, 2], ["key", 0, 1.35, 0.25, 2.5, 0, GOLD], ["spark", 0.85, 1.75, 0.1, 1.3], ["spark", -0.8, 1.55, 0.1, 0.9]],
  落とす: [["wallet", -0.1, 0.5, 0, 3.7, 0.1, WOOD, 0, -0.2], ["coin", 0.95, 0.34, 0.3, 2.6], ["coin", -1.0, 0.26, 0.35, 2], ["bang", 0.85, 1.55, 0, 1.4]],
  使う: [["laptop", 0, 0, 0, 3.4]],
  作る: [["desk", 0, 0, 0, 1.15], ["zuru", 0, 0.98, 0.05, 0.62, 1.85]],
  触る: [["pane2", -0.25, 0, 0, 1], ["ring", -0.05, 1.06, 0.14, 0.8], ["point", -0.05, 1.05, 0.12, 1.05]],
  消す: [["lampOff", 0, 0, 0, 1.3]],
  壊す: [["laptop", -0.15, 0, 0, 2.7, 0.15, 0, 0, 0.16], ["bolt", 0.65, 1.35, 0.3, 0.8], ["shard", 1.05, 0.15, 0.4, 2], ["shard", -1.1, 0.15, 0.4, 1.7]],
  切る: [["plank", 0, 0, 0.1, 1.65], ["carrot", -0.3, 0.42, 0.15, 1.35], ["slice", -0.62, 0.36, 0.2, 2], ["slice", -0.86, 0.34, 0.2, 2, 0.3], ["leafy", 1.02, 0.42, 0.15, 1.2], ["knife", -0.42, 1.0, 0, 2.3]],
  入る: [["tub", 0, 0, 0, 1.3], ["water", 0, 0.76, 0, 0.92], ["steam", -0.35, 0.8, 0, 1.5], ["steam", 0.4, 0.8, 0, 1.8]],
  走る: [["boot", -0.45, 0.4, 0, 2.4, 1.2, BLUE, 0.4], ["puff", -1.0, 0.25, 0, 1.4], ["boot", 0.45, 0, 0.25, 2.4, 1.2, BLUE], ["flag", 0.85, 0.2, -0.3, 1.6, 0, RED]],
  座る: [["chair", 0, 0, 0, 2]],
  降りる: [["bus", -0.15, 0, 0, 0.98, 0, BLUE], ["arrow", 0.65, 0.9, 0.75, 0.75, 0, RED, 0, -0.9]],
  乗る: [["bus", 0, 0, 0, 1.12, 0, RED]],
  起きる: [["alarm", 0, 0, 0, 2.9, 0, RED]],
  寝る: [["futon", 0, 0, 0, 1.1, 0.35], ["quilt", 0, 0, 0, 1.1, 0.35, BLUE], ["zed", 0.25, 1.3, 0, 1.3], ["zed", 0.95, 1.85, 0, 0.9]],
  働く: [["desk", 0, 0, 0, 1.35], ["laptop", 0.25, 1.0, 0.05, 1.6, -0.15], ["tome", -0.75, 1.28, 0, 1.0, 0.2, GREEN], ["chair", 0.2, 0, 0.95, 1, 3.1]],
  休む: [["hammock", 0, 0, 0, 0.78]],
  申し込む: [["slot", 0, 0, 0, 1.95], ["sheet", 0, 1.85, 0.05, 1.5, 0, 0, 0, 0.1]],
  辞める: [["letter", -0.1, 1.05, 0, 3.4, 0, 0, 0, 0.06], ["suitcase", 1.05, 0.62, 0.4, 1.55, 0, rgb(0x5a6488)]],
  変える: [["swap", 0, -0.12, 0, 1.25]],
  増やす: [["sprout", -0.95, 0, 0, 1.2], ["sprout", -0.2, 0, 0, 1.9], ["sprout", 0.75, 0, 0, 2.7]],
  比べる: [["pillar", 0, 0, 0, 1.35], ["beam", 0, 1.86, 0, 1.15, 0, 0, 0, -0.14], ["pan", -1.03, 2.0, 0, 1.15], ["pan", 1.03, 1.72, 0, 1.15], ["fruit", -1.03, 1.33, 0, 1.0, 0, GOLD], ["fruit", 1.03, 1.05, 0, 1.4, 0, RED]],
  考える: [["bulb", 0, 0.35, 0, 3.4], ["stand", 0, 0, 0, 0.6]],
  覚える: [["cards", 0, 0, 0, 1.15]],
  教える: [["black", 0, 0, 0, 1.15], ["white", 0, 1.3, 0.12, 1.1]],
  聞く: [["phones", 0, 0.4, 0, 1.9, 0, RED], ["pillar", 0, 0, -0.05, 1.05], ["note", 0.95, 1.75, 0.1, 1.2], ["note", -0.95, 1.6, 0.1, 0.9]],
  呼ぶ: [["car", 0, 0, 0, 1.4, -0.12, GOLD]],
  脱ぐ: [["boot", -0.55, 0, 0, 3.1, 0.35, WOOD], ["boot", 0.6, 0.35, 0.1, 3.1, 0.5, WOOD, 0, -1.35]],
  着る: [["coat", 0, 0.72, 0, 2.1, 0, rgb(0x4a5a9a)], ["pillar", 0, 0, 0, 0.9]],
  洗う: [["rack", 0, 0, 0, 1.15], ["plate", -0.72, 0.88, 0, 2.4, 1.1], ["plate", -0.05, 0.88, 0, 2.4, 1.1], ["plate", 0.62, 0.88, 0, 2.4, 1.1], ["foam", -0.5, 1.6, 0.2, 2.4], ["foam", 0.9, 1.5, 0.2, 1.9], ["foam", 0.2, 1.85, 0.1, 1.5]],
  驚く: [["jack", 0, 0, 0, 1.6], ["spring", 0, 0.6, 0, 0.9], ["clown", 0, 1.3, 0, 1.45, 0, 0, 0, -0.12]],
  笑う: [["laugh", 0, 0, 0, 1.15]],
  泣く: [["weep", 0, 0, 0, 1.15]],
  怒る: [["rage", 0, 0, 0, 1.05]],
  諦める: [["pillar", -0.45, 0, 0, 0.6], ["flag", -0.45, 0.6, 0, 2.2, 0, WHITE]],
  頑張る: [["slope", 0, 0, 0, 0.72], ["boulder", 0.25, 0.5, 0, 0.95]],
  迷う: [["fork", 0, 0, 0, 1.15]],
  逃げる: [["ghost", 0, 0.2, 0, 1.55]],
  褒める: [["medal", 0, 1.48, 0, 3.6]],
  悩む: [["fret", 0, 0, 0, 0.95], ["scribble", 0, 2.05, 0, 1.2]],
  喜ぶ: [["gift", 0, 0, 0, 2.3, 0.2, PINK], ["heart", -1.0, 1.5, 0, 1], ["heart", 1.05, 1.75, 0, 1.2]],
  防ぐ: [["shield", 0, 1.18, 0, 1.9, 0, BLUE]],
};
export const marked = (verb: string) => verb in MARKS;
const SIZE = 2.05;
// m: begun where the middle of its stand is to be, level with the top of that; white: a model of it in bare paper, as long as
// nobody has said its name.
export function mark(m: Mesher, verb: string, white = false, r = 2.45) {
  m.white = white;
  // The stand: wood below, a rim of gold paper, and white on top.
  m.foot = 0.3;
  m.color(rgb(0xd8b48c)).lathe([[r + 0.16, -1.5], [r + 0.1, -0.12]], 22);
  m.color(GOLD, 0.1).lathe([[r + 0.1, -0.12], [r + 0.1, 0]], 22);
  m.color(rgb(0xfff4e0), 0.14).lathe([[r + 0.1, 0], [0, 0.005]], 22);
  m.foot = 0;
  for (const [name, x, y, z, s = 1, ry = 0, dye, rx = 0, rz = 0] of MARKS[verb] ?? [["star", 0, 1.1, 0, 3]]) {
    m.push().turn(x * SIZE, y * SIZE, z * SIZE, ry, rx, rz, s * SIZE);
    m.use(ALL[name], dye || undefined);
    m.pop();
    // Where a thing is not on the ground by itself.
    if (SIGNS.has(name) && y > 0.5) m.color(rgb(0xc8b496)).stick([x * SIZE, 0, (z - 0.08) * SIZE], [x * SIZE, (y + (name === "bubble" ? 0.3 : 0)) * SIZE, (z - 0.08) * SIZE], 0.06, 0.05, 5);
  }
  m.white = false;
  if (!white) m.lamp([0, 2.6, 2.2], 0.8, 6, [1, 0.8, 0.5], 0);
}
