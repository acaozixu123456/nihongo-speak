// 旅. One of the paper people goes out over the sea, from island to island. At the end of every pier two ways of going on lie
// waiting, one for each of two forms; the one that is said is the one that is taken. Whoever answers before the pier is
// reached never has to stop. What has carried them stays behind on the water as the way they came.
import * as THREE from "three";
import { FAR, STANDS, hopsOf } from "../verbs-isles";
import type { FormId } from "../verbs-model";
import { Cranes, newBird, type Bird, type Bits } from "./crane";
import { DOGU, bare, dye, mark } from "./dogu";
import type { Engine } from "./engine";
import { BEATS, Garland, reach } from "./garland";
import { castOf, clamp, jump, out, pop, run, seg, Show, soft, walk, type Held } from "./geki";
import { Gunto, type Place, type Plot } from "./gunto";
import { Hanabi } from "./hanabi";
import { carp } from "./isles";
import { mix, rgb, type Mesher, type P3, type RGB } from "./kit";
import { Company, type Look, type Pose, type Shapes } from "./kami";
import * as T from "./things";
import { SLOT, Uta } from "./uta";

const near = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
const osc = (t: number, hz: number, off = 0) => Math.sin((t * hz + off) * 6.283);

// ---- How it is laid out ----
const GAP = 44; // from one island to the next
const OUT = 14; // how far beside the way they lie
const AHEAD = 10.5; // and how far beyond the middle of one its pier reaches
const SIDE = 2.2; // and the piers, the same way
const DECK = 1.2, LONG = 10, BERTH = 3.7; // a pier: how high, how long, and how far from its middle something waits
const SIZE = 1.5; // of whoever goes
const PACE = 10; // how fast on foot
const EDGE = 0.9; // so far in from its end one comes down on a pier
const REACH = GAP - LONG + EDGE; // open water, from one to the next
let LEAP = REACH; // and as much as whoever is being looked at has before them
// The way winds. Where its middle is by the pier u, and how much it goes aside there for every step ahead.
const WIND = 15, BEND = 0.88, mid = (u: number) => WIND * Math.sin(u * BEND + 0.5), veer = (u: number) => (WIND * BEND * Math.cos(u * BEND + 0.5)) / GAP;
const sideOf = (i: number) => (i % 2 ? -1 : 1);
const LIGHTS = 8; // are left on it, from one to the next

const PALE = rgb(0xe8c89a), WOOD = rgb(0xb8845a), DARK = rgb(0x6a4636), RED = rgb(0xe0452a), GOLD = rgb(0xf6bc48), WHITE = rgb(0xfffaf0), INK = rgb(0x33262a);

const BOARDS = [0xd9a86c, 0xe6bd86, 0xcf9a60, 0xdfb078, 0xc99258].map(rgb);

// ---- What there is only here ----
export const SHAPES: Shapes = {
  ...DOGU,
  // Its front edge is at 0, and it comes from behind; at the front it goes out to both sides.
  pier: (m) => {
    const R = m.rnd, wood = () => mix(rgb(0xe2b87e), rgb(0xb98450), R() * 0.8);
    for (let i = 0; i < 13; i++) m.color(wood()).box(3, 0.15, 0.55, (R() - 0.5) * 0.12, DECK - 0.15, -LONG + 0.35 + i * 0.61);
    for (let i = 0; i < 4; i++) m.color(wood()).box(BERTH * 2 + 2.6 + R() * 0.2, 0.15, 0.5, (R() - 0.5) * 0.14, DECK - 0.14, -1.95 + i * 0.56);
    m.color(DARK);
    for (const x of [-1.15, 1.15]) m.box(0.2, 0.22, LONG - 1.6, x, DECK - 0.37, -LONG / 2 - 0.7);
    m.box(BERTH * 2 + 2.3, 0.22, 0.2, 0, DECK - 0.36, -1.8).box(BERTH * 2 + 2.3, 0.22, 0.2, 0, DECK - 0.36, -0.4);
    const post = (x: number, z: number, up: number) => {
      m.color(DARK).stick([x, -2.2, z], [x, DECK + up, z], 0.17, 0.15, 7);
      if (up > 0.2) (m.color(WHITE).stick([x, DECK + up - 0.2, z], [x, DECK + up - 0.06, z], 0.165, 0.165, 7), m.color(RED).lump(x, DECK + up, z, 0.17, 0.09, 0, 1));
    };
    for (const z of [-LONG + 0.3, -6.6, -3.4]) for (const x of [-1.5, 1.5]) post(x, z, 0.62);
    for (const x of [-1, 1]) (post(x * (BERTH + 1.3), -1.9, 0.62), post(x * (BERTH + 1.3), -0.3, 0.62), post(x * 1.6, -0.25, 0.1));
  },
  // From the pier up to the grass.
  gang: (m) => {
    const R = m.rnd;
    for (let i = 0; i < 8; i++) m.color(mix(rgb(0xe2b87e), rgb(0xb98450), R() * 0.8)).box(0.62, 0.13, 1.5, 1.75 + i * 0.6, DECK - 0.1 + i * 0.21, 0);
    m.color(DARK);
    for (const z of [-0.55, 0.55]) m.stick([1.4, DECK - 0.3, z], [6.2, DECK + 1.4, z], 0.09, 0.09, 5);
    for (const z of [-0.6, 0.6]) m.stick([3.2, -2, z], [3.2, DECK + 0.5, z], 0.12, 0.12, 6);
  },
  // One board of a bridge, and as much of what runs along both its sides.
  tread: (m) => {
    dye(m).box(3.5, 0.13, 1.08, 0, -0.13, 0);
    bare(m).color(rgb(0xb02c1c)).box(3.7, 0.2, 0.24, 0, -0.34, 0);
    for (const x of [-1.78, 1.78]) {
      m.color(RED).box(0.16, 0.13, 1.36, x, 0.98, 0).box(0.1, 0.1, 1.36, x, 0.5, 0).box(0.26, 0.24, 1.36, x, -0.2, 0);
      m.box(0.09, 0.98, 0.09, x, 0, 0);
    }
  },
  // A post of it, with its golden onion.
  giboshi: (m) => {
    m.color(RED).box(0.26, 1.5, 0.26, 0, -0.2, 0);
    m.color(GOLD, 0.25).lathe([[0.17, 1.28], [0.19, 1.36], [0.12, 1.42], [0.2, 1.56], [0.17, 1.7], [0, 1.92]], 9, {});
  },
  pile: (m) => { m.color(rgb(0x9a2a1c)).stick([0, 0, 0], [0, 1, 0], 0.17, 0.15, 7); },
  // From its beam hangs a lantern on either side.
  gate: (m) => {
    T.torii(m, 5.6, 7.6, 0.3, { red: rgb(0xcc3c20) });
  },
  walkway: (m) => { dye(m).box(2.3, 0.12, 0.64, 0, -0.12, 0); bare(m).color(DARK).box(0.16, 0.16, 0.74, -0.8, -0.27, 0).box(0.16, 0.16, 0.74, 0.8, -0.27, 0); for (const x of [-0.8, 0.8]) m.stick([x, -2, 0], [x, -0.2, 0], 0.08, 0.08, 5); },
  koi: (m) => carp(m, 1),
  // Water thrown up, as a crown cut from thin paper, a drop on every tip.
  crown: (m) => {
    m.plain = true;
    const n = 9, C = rgb(0xcfe6f4), D = rgb(0xeef8ff);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283, hh = 0.62 + 0.38 * Math.sin(i * 2.7) ** 2, q = (d: number, r: number, y: number): P3 => [Math.cos(a + d) * r, y, Math.sin(a + d) * r], W = Math.PI / n;
      for (const e of [1, -1]) m.color(e > 0 ? C : D, 0.1).quad(q(0, 0.62, 0), q(e * W, 0.62, 0), q(e * W, 0.74, 0.3), q(0, 0.76, 0.34)).quad(q(0, 0.76, 0.34), q(e * W, 0.74, 0.3), q(e * W * 0.42, 0.9, 0.36 + hh * 0.34), q(0, 0.94, 0.36 + hh * 0.42)).tri(q(0, 0.94, 0.36 + hh * 0.42), q(e * W * 0.42, 0.9, 0.36 + hh * 0.34), q(0, 1.05, 0.3 + hh * 0.7));
      m.color(D, 0.3).lump(...q(0.05, 1.12, 0.42 + hh * 0.78), 0.055, 0.075, 0, 1);
    }
  },
  // A light set on the water for somebody to find the way by.
  toro: (m) => {
    m.color(WOOD).box(0.92, 0.12, 0.92, 0, 0, 0);
    m.color(rgb(0xff9a48), 0.66).box(0.62, 0.8, 0.62, 0, 0.12, 0);
    m.color(DARK);
    for (const x of [-0.33, 0.33]) for (const z of [-0.33, 0.33]) m.box(0.06, 0.92, 0.06, x, 0.1, z);
    for (const e of [-0.33, 0.33]) m.box(0.7, 0.06, 0.06, 0, 0.94, e).box(0.06, 0.06, 0.7, e, 0.94, 0);
  },
  // The same with its light turned low, as long as the song hasn't come by.
  ember: (m) => {
    m.color(rgb(0x3c3048)).box(0.92, 0.12, 0.92, 0, 0, 0);
    m.color(rgb(0x6f6690), 0.12).box(0.62, 0.8, 0.62, 0, 0.12, 0);
    m.color(rgb(0x3c3048));
    for (const x of [-0.33, 0.33]) for (const z of [-0.33, 0.33]) m.box(0.06, 0.92, 0.06, x, 0.1, z);
    for (const e of [-0.33, 0.33]) m.box(0.7, 0.06, 0.06, 0, 0.94, e).box(0.06, 0.06, 0.7, e, 0.94, 0);
  },
  // Where it ends: boards enough for a small market, on their piles.
  wharf: (m) => {
    const R = m.rnd;
    for (let i = 0; i < 17; i++) m.color(mix(rgb(0xe2b87e), rgb(0xb98450), R() * 0.8)).box(15.6 + R() * 0.3, 0.15, 0.58, (R() - 0.5) * 0.16, DECK - 0.14, 0.62 + i * 0.63);
    m.color(DARK);
    for (const x of [-6.6, 0, 6.6]) { m.box(0.24, 0.24, 10.4, x, DECK - 0.38, 5.7); for (const z of [1, 5.6, 10.4]) m.stick([x, -2.4, z], [x, DECK - 0.1, z], 0.2, 0.18, 7); }
    for (const x of [-7.5, 7.5]) for (const z of [0.9, 10.6]) m.stick([x, -2.4, z], [x, DECK + 5.4, z], 0.13, 0.1, 7);
  },
  // A stall: whoever sells stands behind it, and its front is towards -z.
  yatai: (m) => {
    m.color(rgb(0xc88a54)).box(3.5, 0.95, 1.1, 0, 0, 0).color(PALE).box(3.8, 0.1, 1.4, 0, 0.95, 0);
    m.color(DARK);
    for (const x of [-1.75, 1.75]) for (const z of [-0.6, 0.9]) m.box(0.11, 3, 0.11, x, 0, z);
    dye(m).box(3.52, 0.62, 0.03, 0, 0.2, -0.57);
    // Its roof hangs over a little in front, and is cut in tongues.
    const n = 8, W = 4.3 / n;
    for (let i = 0; i < n; i++) {
      const a = -2.15 + i * W, b = a + W, c = (a + b) / 2;
      (i % 2 ? dye(m) : bare(m).color(WHITE, 0.12)).quad([b, 2.55, -1.25], [a, 2.55, -1.25], [a, 3.35, 0.1], [b, 3.35, 0.1]).quad([b, 3.35, 0.1], [a, 3.35, 0.1], [a, 2.85, 1.25], [b, 2.85, 1.25]).quad([a, 2.22, -1.27], [b, 2.22, -1.27], [b, 2.55, -1.25], [a, 2.55, -1.25]).tri([b, 2.22, -1.27], [a, 2.22, -1.27], [c, 2.0, -1.28]);
    }
    bare(m);
    chochin(m, -2.02, 2.2, -1.2, 1.15);
    chochin(m, 2.02, 2.2, -1.2, 1.15);
    // What there is to be had: apples in sugar, on their sticks, and dumplings.
    for (let i = 0; i < 5; i++) { const x = -1.4 + i * 0.4; m.color(PALE).stick([x, 1.05, -0.35], [x, 1.35, -0.35], 0.02, 0.02, 4); m.color(rgb(0xe03a30), 0.18).lump(x, 1.46, -0.35, 0.15, 0.15, 0, 2); }
    for (let i = 0; i < 4; i++) { const x = 0.7 + i * 0.3; m.color(PALE).stick([x, 1.05, -0.3], [x, 1.68, -0.3], 0.016, 0.016, 4); [rgb(0xff9cb4), WHITE, rgb(0x9ccf7a)].forEach((c, j) => m.color(c, 0.1).lump(x, 1.2 + j * 0.17, -0.3, 0.095, 0.095, 0, 1)); }
  },
  kasa: (m) => { m.color(rgb(0xd9b36a)).lathe([[0.82, 0], [0.5, 0.2], [0.05, 0.42]], 14, { cap: true }); m.color(rgb(0xb88a44)).lathe([[0.82, 0], [0.84, 0.03]], 14, {}); },
  // A boat as children fold it: open in the middle, with the sheet's own peak standing up in it.
  hull: (m) => {
    const W = rgb(0xfff6e6), S = rgb(0xf0dcc0), P = (x: number, y: number, z: number): P3 => [x, y, z];
    for (const e of [1, -1]) {
      m.color(W, 0.06).quad(P(e * 0.95, 0, 1.1), P(e * 0.95, 0, -1.1), P(e * 1.5, 1.25, -1.5), P(e * 1.5, 1.25, 1.5));
      for (const q of [1, -1]) m.color(q > 0 ? W : S, 0.06).tri(P(e * 0.95, 0, q * 1.1), P(e * 1.5, 1.25, q * 1.5), P(0, 1.75, q * 3.6)).tri(P(e * 0.95, 0, q * 1.1), P(0, 1.75, q * 3.6), P(0, 0, q * 1.9));
      m.color(S).quad(P(e * 1.42, 1.2, 1.45), P(e * 1.42, 1.2, -1.45), P(e * 0.85, 0.42, -1.1), P(e * 0.85, 0.42, 1.1));
      m.color(RED).quad(P(e * 1.51, 1.05, 1.44), P(e * 1.51, 1.05, -1.44), P(e * 1.56, 1.25, -1.5), P(e * 1.56, 1.25, 1.5));
    }
    m.color(S).quad(P(-0.9, 0.42, 1.2), P(0.9, 0.42, 1.2), P(0.9, 0.42, -1.2), P(-0.9, 0.42, -1.2));
    for (const q of [1, -1]) m.color(S).tri(P(-0.9, 0.42, q * 1.2), P(0.9, 0.42, q * 1.2), P(0, 1.6, q * 3.2));
    m.color(W).tri(P(-0.95, 0, 1.1), P(0.95, 0, 1.1), P(0, 0, 1.9)).tri(P(-0.95, 0, -1.1), P(0.95, 0, -1.1), P(0, 0, -1.9)).quad(P(-0.95, 0, 1.1), P(0.95, 0, 1.1), P(0.95, 0, -1.1), P(-0.95, 0, -1.1));
    // At the bow, where it stands before nobody.
    m.color(DARK).stick([0, 1.6, 3.3], [0, 3.5, 3.7], 0.05, 0.04, 6);
    m.color(RED, 0.05).tri([0, 3.45, 3.69], [0, 2.7, 3.53], [0.1, 3.0, 2.3]);
  },
  // A roofed boat, with lamps all along under its eaves.
  yakata: (m) => {
    const L = 4.4, W = 1.45, hullAt = (z: number, k: number): P3 => { const q = z / L, w = W * (1 - 0.72 * Math.abs(q) ** 3.2) * (0.72 + 0.28 * k), y = -0.35 + 1.05 * k + 0.85 * Math.abs(q) ** 3; return [w, y, z]; };
    const N = 12;
    for (let i = 0; i < N; i++) for (const e of [1, -1]) {
      const a = -L + (i * 2 * L) / N, b = a + (2 * L) / N, f = (z: number, k: number): P3 => { const p = hullAt(z, k); return [p[0] * e, p[1], p[2]]; };
      m.color(rgb(0x8a5638)).quad(f(a, 0), f(b, 0), f(b, 0.72), f(a, 0.72));
      m.color(RED).quad(f(a, 0.72), f(b, 0.72), f(b, 1), f(a, 1));
      m.color(PALE).quad([0, 0.42, a], [0, 0.42, b], [hullAt(b, 0.75)[0] * e, 0.42, b], [hullAt(a, 0.75)[0] * e, 0.42, a]);
    }
    for (const z of [-2.1, -0.7, 0.7, 2.1]) for (const e of [1, -1]) m.color(DARK).box(0.12, 2.66, 0.12, e * 1.18, 0.42, z);
    // Paper windows, lit from within.
    for (const e of [1, -1]) for (const z of [-1.4, 1.4]) (m.color(rgb(0xffe6ae), 0.55).box(0.03, 0.75, 1.24, e * 1.18, 2.08, z), m.color(DARK).box(0.06, 0.06, 1.3, e * 1.18, 2.02, z).box(0.06, 0.06, 1.3, e * 1.18, 2.84, z).box(0.05, 0.8, 0.04, e * 1.19, 2.06, z));
    // Its roof, bent up a little at both ends.
    const R = 8, y = (z: number) => 3.08 + 0.32 * (z / 2.9) ** 4;
    for (let i = 0; i < R; i++) {
      const a = -2.9 + (i * 5.8) / R, b = a + 5.8 / R;
      for (const e of [1, -1]) {
        m.color(rgb(0x3f4a66)).quad([e * 1.75, y(a) - 0.12, a], [e * 1.75, y(b) - 0.12, b], [0, y(b) + 0.72, b], [0, y(a) + 0.72, a], i % 2 ? [0.92, 0.92, 0.92, 0.92] : [1, 1, 1, 1]);
        m.color(rgb(0x8a3a28)).quad([e * 1.7, y(a) - 0.2, a], [e * 1.7, y(b) - 0.2, b], [0, y(b) + 0.6, b], [0, y(a) + 0.6, a]);
      }
      m.color(rgb(0x2c3450)).stick([0, y(a) + 0.76, a], [0, y(b) + 0.76, b], 0.13, 0.13, 6);
    }
    for (const q of [1, -1]) m.color(rgb(0xf4e2c0)).tri([-1.6, y(2.8) - 0.12, q * 2.8], [1.6, y(2.8) - 0.12, q * 2.8], [0, y(2.8) + 0.62, q * 2.8]);
    for (const e of [1, -1]) for (let i = 0; i < 7; i++) chochin(m, e * 1.62, y(-2.6 + i * 0.87) - 0.16, -2.6 + i * 0.87, 0.74);
  },
  lampion: (m) => chochin(m, 0, 0, 0, 1),
  // Lights round a question: one that burns, and one that has gone out.
  pip: (m) => { for (const [r, z, c, glow] of [[0.1, 0, rgb(0x5a1c10), 0.1], [0.074, 0.03, rgb(0xf0560c), 0.8], [0.074, -0.03, rgb(0xf0560c), 0.8]] as const) disc(m.color(c, glow), r, z); },
  dead: (m) => { for (const z of [0.02, -0.02]) disc(m.color(rgb(0x8d86a8), 0.12), 0.062, z); },
  // And one that nobody has lit.
  unlit: (m) => chochin(m, 0, 0, 0, 1, rgb(0xb9bfd8), 0.1),
  // One that is let go: a bag of thin paper with a flame at its mouth, brightest there.
  tento: (m) => { m.plain = true; m.color(rgb(0xfff0b8), 1.5).lathe([[0.17, -0.62], [0.215, -0.42]], 10, {}); m.color(rgb(0xffcf70), 1.2).lathe([[0.215, -0.42], [0.25, -0.18]], 10, {}); m.color(rgb(0xffa040), 0.95).lathe([[0.25, -0.18], [0.23, 0], [0.12, 0.1], [0, 0.12]], 10, {}); },
  // What a picture is taken on: sky, sea and a hill far off.
  // One picture's length of film, dark as long as nothing is on it.
  film: (m) => {
    m.color(rgb(0x2a2024)).box(3.7, 0.07, FRAME + 0.02, 0, -0.07, 0);
    m.color(rgb(0x5c4648), 0.08).box(2.72, 0.02, 2.86, 0, 0, 0);
    m.color(rgb(0xfff0d0), 0.35);
    for (const e of [-1, 1]) for (let i = 0; i < 6; i++) m.box(0.22, 0.02, 0.26, e * 1.61, 0, (i - 2.5) * (FRAME / 6));
  },
  // And what is on it once it is past, all in the brown of old photographs.
  still0: (m) => still(m, (hill) => (hill(0.45, 1.25, 1.35, 0xb07a4c, 0.012), hill(0.45, 0.42, 0.46, 0xfff0d2, 0.02, 0.89), hill(-0.75, 0.9, 0.62, 0xc79762, 0.016)), [-0.72, 0.72]),
  still1: (m) => still(m, (hill) => { for (const [x, h] of [[-0.95, 1.1], [-0.35, 0.8], [1, 1.25]]) (hill(x, 0.42, h * 0.62, 0x8a5a38, 0.012, 0), hill(x, 0.34, h * 0.55, 0x9c6a42, 0.016, h * 0.42)); }, [0.45, 0.9]),
  // Rolled up: a hand high, whatever is left of it.
  roll: (m) => {
    m.color(rgb(0x2a2024)).stick([-1.85, 0, 0], [1.85, 0, 0], 1, 1, 22);
    const ring = (x: number, a: number, b: number, c: number, g: number) => { m.color(rgb(c), g); for (let i = 0; i < 22; i++) { const f = (k: number, q: number): P3 => [x, Math.cos((k / 22) * 6.283) * q, Math.sin((k / 22) * 6.283) * q]; if (x > 0) m.quad(f(i, a), f(i + 1, a), f(i + 1, b), f(i, b)); else m.quad(f(i, b), f(i + 1, b), f(i + 1, a), f(i, a)); } };
    for (const e of [-1, 1]) for (let i = 0; i < 6; i++) ring(e * (1.852 + 0.002 * (i % 2)), 0.12 + i * 0.147, 0.12 + (i + 1) * 0.147, i % 2 ? 0xe8c890 : 0x3a2c30, i % 2 ? 0.15 : 0);
    for (let i = 0; i < 12; i++) { m.push().turn(0, 0, 0, 0, (i / 12) * 6.283); m.color(rgb(0xfff0d0), 0.35); for (const e of [-1, 1]) m.box(0.22, 0.03, 0.24, e * 1.61, 0.985, 0); if (i % 3 === 0) m.color(rgb(0x5c4648), 0.08).box(2.72, 0.03, 1.2, 0, 0.985, 0); m.pop(); }
  },
  // A leaf of the lotus, and its flower.
  pad: (m) => {
    m.plain = true;
    const n = 18;
    for (let i = 0; i < n; i++) {
      const q = (k: number, r: number, y: number): P3 => { const a = 0.35 + (k / n) * 5.7; return [Math.sin(a) * r, y + 0.05 * (k % 2), -Math.cos(a) * r]; };
      m.color(mix(rgb(0x3f8f5e), rgb(0x86c078), (i % 2) * 0.55), 0.05).tri([0, 0, 0], q(i, 1.5, 0.02), q(i + 1, 1.5, 0.02)).quad(q(i, 1.5, 0.02), q(i + 1, 1.5, 0.02), q(i + 1, 1.62, 0.17), q(i, 1.62, 0.17));
    }
    m.color(rgb(0x4a8a58)).stick([0, -2.5, 0], [0, -0.02, 0], 0.09, 0.12, 5);
  },
  lotus: (m) => {
    for (const [n, r, h, w, c] of [[9, 0.62, 0.24, 0.24, rgb(0xff9cbc)], [8, 0.5, 0.52, 0.21, rgb(0xffb9cf)], [6, 0.28, 0.7, 0.16, rgb(0xffe4ec)]] as const) for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + n, x = Math.cos(a), z = Math.sin(a), at = (d: number, u: number, y: number): P3 => [x * d - z * u, y, z * d + x * u];
      m.color(c, 0.22).quad(at(0.04, 0, 0.05), at(r * 0.6, w, h * 0.55), at(r, 0, h), at(r * 0.6, -w, h * 0.55));
    }
    m.color(GOLD, 0.45).lump(0, 0.28, 0, 0.13, 0.11, 0, 1);
  },
  // One length of bamboo, with the ring at its end.
  culm: (m) => {
    m.color(rgb(0x6cbf56), 0.05).lathe([[0.27, 0], [0.235, 0.12], [0.235, 0.9], [0.27, 1]], 10, {});
    m.color(rgb(0xd8efb0), 0.1).lathe([[0.282, 0.955], [0.282, 1.0]], 10, {});
  },
  sasa: (m) => { m.color(rgb(0x4f9f4a)).stick([0, 0, 0], [0.7, 0.32, 0], 0.035, 0.02, 4); for (const [x, y, a, l] of [[0.35, 0.18, 0.5, 0.75], [0.55, 0.26, -0.55, 0.8], [0.7, 0.32, 0.05, 0.95], [0.6, 0.3, 1.0, 0.65]] as const) { const c = Math.cos(a), q = Math.sin(a); m.color(mix(rgb(0x5cb04e), rgb(0x98d468), Math.abs(a))).quad([x, y, 0], [x + (c * 0.4 + q * 0.1) * l, y + (q * 0.4 - c * 0.1) * l, 0.05], [x + c * l, y + q * l, 0], [x + (c * 0.4 - q * 0.1) * l, y + (q * 0.4 + c * 0.1) * l, -0.05]); } },
  // A wish, on its thread: 〜たい is all it says, on both sides.
  wish: (m) => {
    m.color(WHITE).stick([0, 0, 0], [0, -0.3, 0], 0.012, 0.012, 3);
    dye(m);
    m.plain = true;
    m.quad([-0.23, -1.36, 0], [0.23, -1.36, 0], [0.23, -0.3, 0], [-0.23, -0.3, 0]);
    bare(m).color(INK);
    m.plain = true;
    const w = 0.021;
    for (const e of [1, -1]) for (const [y, sign] of [[-0.58, TAI[0]], [-1.02, TAI[1]]] as const) for (const line of sign) for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]].map(([x, v]) => [x * 0.4 * e, y + v * 0.4]), l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = ((b[0] - a[0]) / l) * w, v = ((b[1] - a[1]) / l) * w;
      m.quad([a[0] - u + v, a[1] - v - u, 0.008 * e], [b[0] + u + v, b[1] + v - u, 0.008 * e], [b[0] + u - v, b[1] + v + u, 0.008 * e], [a[0] - u - v, a[1] - v + u, 0.008 * e]);
    }
  },
  swing: (m) => { m.color(RED).box(3.1, 0.14, 0.8, 0, -0.14, 0); m.color(GOLD, 0.2).box(3.16, 0.05, 0.86, 0, -0.1, 0); },
  // A ball sewn all over with thread.
  temari: (m) => {
    m.plain = true;
    dye(m).lump(0, 0, 0, 1, 1, 0, 3);
    const band = (a: P3, b: P3, w: number, c: RGB, r = 1.012) => {
      bare(m).color(c, 0.12);
      m.plain = true;
      const n: P3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      for (let i = 0; i < 40; i++) {
        const p = (j: number, u: number): P3 => { const q = (j / 40) * 6.283, c0 = Math.cos(q), s0 = Math.sin(q), v = [0, 1, 2].map((k) => a[k] * c0 + b[k] * s0 + n[k] * u), l = r / Math.hypot(v[0], v[1], v[2]); return [v[0] * l, v[1] * l, v[2] * l]; };
        m.quad(p(i, -w), p(i + 1, -w), p(i + 1, w), p(i, w));
      }
    };
    const X: P3 = [1, 0, 0], Y: P3 = [0, 1, 0], Z: P3 = [0, 0, 1], h = Math.SQRT1_2;
    for (const [a, b] of [[X, Y], [Y, Z], [X, Z]] as const) (band(a, b, 0.13, GOLD), band(a, b, 0.045, WHITE, 1.02));
    for (const [a, b] of [[X, [0, h, h]], [X, [0, h, -h]], [Y, [h, 0, h]], [Y, [h, 0, -h]], [Z, [h, h, 0]], [Z, [h, -h, 0]]] as [P3, P3][]) band(a, b, 0.03, rgb(0x2f6fc0), 1.008);
  },
  // The flower stitched where the threads meet.
  nimbus: (m) => {
    // Gold below, light above; small ones all round its edge, and it thins out behind.
    m.color(rgb(0xeda93a), 0.12);
    for (const [x, z, q] of [[0, 0.1, 0.82], [0.62, 0.1, 0.62], [-0.62, 0.05, 0.62], [0, -0.9, 0.56]] as const) m.lump(x, -0.12, z, q, q * 0.5, 0.03, 2);
    m.color(rgb(0xffdf94), 0.2);
    for (const [x, y, z, q] of [[0.98, 0.02, 0.3, 0.36], [-0.98, 0.04, 0.24, 0.38], [0.86, 0, -0.36, 0.34], [-0.84, 0, -0.42, 0.32], [0.4, 0.04, 0.72, 0.38], [-0.38, 0.04, 0.74, 0.36], [0.42, 0, -1, 0.34], [-0.34, 0, -1.12, 0.3], [0.1, -0.02, -1.55, 0.27], [-0.1, -0.05, -2.02, 0.17]] as const) m.lump(x, y, z, q, q * 0.72, 0.03, 2);
    m.color(rgb(0xfff3cf), 0.28);
    for (const [x, z, q] of [[0, 0.12, 0.6], [0.55, 0.05, 0.4], [-0.55, 0.02, 0.42], [0.05, -0.62, 0.42]] as const) m.lump(x, 0.16, z, q, q * 0.46, 0.03, 2);
  },
  // A tub as they gather water chestnuts in, hooped with bamboo.
  tub: (m) => {
    const n = 18, at = (r: number, y: number, i: number): P3 => [Math.cos((i / n) * 6.283) * r, y, Math.sin((i / n) * 6.283) * r];
    for (let i = 0; i < n; i++) {
      m.color(mix(rgb(0xe2b070), rgb(0xb87f48), (i * 7 % 5) / 5));
      m.quad(at(1.12, -0.4, i + 1), at(1.12, -0.4, i), at(1.42, 0.62, i), at(1.42, 0.62, i + 1)).quad(at(1.42, 0.62, i + 1), at(1.42, 0.62, i), at(1.28, 0.62, i), at(1.28, 0.62, i + 1));
      m.color(rgb(0x9a6638)).quad(at(1.28, 0.62, i + 1), at(1.28, 0.62, i), at(1.06, 0, i), at(1.06, 0, i + 1)).tri(at(1.06, 0, i + 1), at(1.06, 0, i), [0, 0, 0]);
      for (const [y, r] of [[-0.12, 1.215], [0.34, 1.35]] as const) m.color(RED).quad(at(r, y, i + 1), at(r, y, i), at(r + 0.035, y + 0.13, i), at(r + 0.035, y + 0.13, i + 1));
    }
    // What the rope is tied to.
    m.color(DARK).stick([0, 0.3, 1.2], [0, 0.95, 1.5], 0.09, 0.09, 6);
  },
  // A shout, seen: a ring that grows.
  blast: (m) => { m.plain = true; m.color(rgb(0xfff0c4), 0.9).lathe([[0.94, 0], [1.04, 0.05], [1.0, 0.12], [0.94, 0]], 30, {}); },
  // What the horn stands on.
  stand: (m) => { m.color(DARK); for (const [x, z] of [[0.75, 0.5], [-0.75, 0.5], [0, -0.85]]) m.stick([x, 0, z], [0, 1.25, 0], 0.09, 0.07, 6); m.color(GOLD, 0.2).lump(0, 1.28, 0, 0.17, 0.17, 0, 1); },
  thread: (m) => { m.color(RED, 0.05).stick([0, 0, 0], [0, 1, 0], 0.07, 0.07, 5); },
};
// た and い, stroke by stroke, in a square of one.
const TAI: [number, number][][][] = [
  [[[-0.44, 0.24], [0.14, 0.31]], [[-0.1, 0.5], [-0.19, 0.12], [-0.42, -0.46]], [[0.08, 0], [0.24, 0.04], [0.42, 0.02]], [[0.05, -0.2], [0.08, -0.36], [0.24, -0.42], [0.47, -0.38]]],
  [[[-0.38, 0.32], [-0.38, -0.08], [-0.27, -0.32], [-0.14, -0.14]], [[0.22, 0.22], [0.36, 0.04], [0.42, -0.14]]],
];
// A picture that lies on the way: sky above, further from us, and water below.
function still(m: Mesher, what: (hill: (x: number, w: number, h: number, c: number, y: number, up?: number) => void) => void, sun: [number, number]) {
  m.plain = true;
  const q = (a: number, b: number, c: number) => m.color(rgb(c), 0.22).quad([1.36, 0.03, a], [1.36, 0.03, b], [-1.36, 0.03, b], [-1.36, 0.03, a]);
  q(-1.43, -0.62, 0xb98a5a);
  q(-0.62, 0.35, 0xe8bf82);
  q(0.35, 1.43, 0xf0d6a4);
  m.color(rgb(0xfff8e4), 0.8);
  for (let i = 0; i < 14; i++) { const f = (k: number): P3 => [sun[0] + 0.3 * Math.cos((k / 14) * 6.283), 0.036, sun[1] + 0.3 * Math.sin((k / 14) * 6.283)]; m.tri([sun[0], 0.036, sun[1]], f(i + 1), f(i)); }
  what((x, w, h, c, y, up = 0) => m.color(rgb(c), 0.2).tri([x + w, 0.03 + y, -0.62 + up], [x, 0.03 + y, -0.62 + up + h], [x - w, 0.03 + y, -0.62 + up]));
}
// A paper lantern hanging from there.
const disc = (m: Mesher, r: number, z: number) => { for (let i = 0; i < 12; i++) m.tri([0, 0, z], [r * Math.cos(i * 0.5236), r * Math.sin(i * 0.5236), z], [r * Math.cos((i + 1) * 0.5236), r * Math.sin((i + 1) * 0.5236), z]); };
function chochin(m: Mesher, x: number, y: number, z: number, k: number, c = rgb(0xff8038), glow = 0.62) {
  m.color(INK).lathe([[0.1 * k, 0], [0.1 * k, 0.07 * k]], 7, { x, y: y - 0.07 * k, z });
  m.color(c, glow).lathe([[0.1 * k, -0.62 * k], [0.21 * k, -0.52 * k], [0.24 * k, -0.34 * k], [0.21 * k, -0.17 * k], [0.1 * k, -0.07 * k]], 9, { x, y, z });
  m.color(INK).lathe([[0.1 * k, -0.68 * k], [0.1 * k, -0.62 * k]], 7, { x, y, z });
}

// ---- One way of going on ----
type Ctx = {
  s: Show;
  k: number; // how much of the way is done; 1 for good once it is
  was: number; // and a moment ago
  t: number; // since it was begun
  after: number; // since it was done
  now: number;
  fin: number; // since all of it is over, or 0
  off: boolean; // nobody is on it any more, and it goes on by itself
  out: number; // and is out of the way by so much
  sd: 1 | -1; // from which end of the pier: 1 is on the left as one goes
  dx: number; // how far to the left the next pier lies
  away: 1 | -1; // on that side of it there is no island
  lead: number; // for so long it had been opening before anybody came aboard
  lane: (z: number) => [number, number]; // where its middle is after z, and how it is turned there
  bird: (b: Partial<Bird>) => void;
  wet: (x: number, z: number, k?: number, n?: number) => void; // rings on the water, and drops
  glow: (p: P3, n: number, speed: number, c: RGB, o?: Parameters<Bits["burst"]>[4]) => void;
  flash: (k: number) => void; // the whole picture is light for a blink
  fx: Sounds["fx"];
  twang: Sounds["twang"];
};
type Eye = { back: number; up: number; yaw?: number; high?: number; ahead?: number; track?: number }; // track: 1 where it goes the very same way
type Ride = {
  secs: number;
  who: (c: Ctx) => Partial<Pose>;
  draw: (c: Ctx) => void;
  held?: (c: Ctx, h: Held) => void;
  wait: (c: Ctx) => void; // as it lies there
  eye?: (k: number) => Eye;
  still?: { at: number; to: number; turn?: number; eye: (q: number) => Eye }; // where the time stands nearly still while the word of the second island is asked for, from where that is seen, a little way round it, and how far she turns to us for it
  sees?: (c: Ctx) => P3; // what the glass follows, where that isn't whoever goes
  wide?: number; // how far from the middle its lights lie
  back?: [number, number, number?, ((k: number) => number)?]; // how far one looks round on the way: all of one, and the head besides; from when on; or how much of it at every moment
  dyes?: number; // when the island beside it takes on its colours, as a share of the way
  hear: (c: Ctx) => void;
};
const NEAR: Eye = { back: 13, up: 5.4, high: 1.6, ahead: 7, track: 0 };
const hit = (c: Ctx, k: number) => c.was < k && c.k >= k;
// Which of n parts of the way has just begun, if one has.
const part = (c: Ctx, n: number) => { const a = Math.floor(c.was * n), b = Math.floor(c.k * n); return c.was === 0 && c.k > 0 ? 0 : b > a && c.k < 1 ? b : -1; };
const TUNE = [62, 64, 67, 69, 71, 74, 76, 79, 81, 83, 86];

// What floats lies before the one pier when it is boarded, and before the other when it is left; so there is a hop at either end.
const from = (a: number, b: number, e: number) => a + (LEAP - a - b) * e;
const hop = (c: Ctx, p: P3, a = 0.07, b = 0.93): { x: number; y: number; z: number } => {
  const q = 1 - soft(seg(c.k, 0, a)), w = soft(seg(c.k, b, 1)), up = 1.1 * (Math.sin(Math.PI * q) + Math.sin(Math.PI * w)), to: P3 = q > 0 ? [c.sd * BERTH, DECK, -0.7] : [c.dx, DECK, LEAP], e = q > 0 ? q : w;
  return { x: p[0] + (to[0] - p[0]) * e, y: p[1] + (to[1] - p[1]) * e + up, z: p[2] + (to[2] - p[2]) * e };
};

// Over a bridge that is laid board by board before one's feet.
const N_TE = 31, arch = (z: number) => DECK + 3.1 * Math.sin((Math.PI * z) / LEAP);
const te: Ride = {
  secs: 2.9,
  hear: (c) => { const i = part(c, 12); if (i >= 0) c.fx("wood", i % 2 ? 0.13 : 0.2, 0.95 + 0.05 * i); },
  who: (c) => {
    const z = c.k * LEAP, [x, ry] = c.lane(z);
    // At the top of it there is a leap, once round.
    const q = seg(c.k, 0.4, 0.62), up = Math.sin(Math.PI * q);
    return { ...run(c.t * 2.1), x, y: arch(z) + 0.09 * Math.abs(osc(c.t, 2.1, 0.25)) + 1.1 * up, z, ry: ry + 6.283 * soft(q), ...(up > 0.05 ? { L: [0.6, 0.8 + 0.3 * up, 0.1] as P3, R: [-0.6, 0.8 + 0.3 * up, 0.1] as P3 } : {}), eye: "happy", mouth: "open" };
  },
  draw: ({ s, k, t, lane, lead }) => {
    const front = k * LEAP + 13 * out(seg(t + lead, 0, 0.7));
    for (let i = 0; i < N_TE; i++) {
      const z = ((i + 0.5) * LEAP) / N_TE, q = seg(front - z, -3, 3);
      if (q <= 0) continue;
      const [x, ry] = lane(z), rise = Math.atan((3.1 * Math.PI * Math.cos((Math.PI * z) / LEAP)) / LEAP), e = pop(q);
      s.put("tread", x, arch(z) - 3.4 * (1 - soft(q)), z, { ry, rx: -rise + 2.4 * (1 - soft(q)), s: Math.max(0.05, e), sz: 1, c: BOARDS[(i * 7) % BOARDS.length] });
      if (i % 5 === 2 && q >= 0.99) for (const e of [-1, 1]) {
        const X = x + Math.cos(ry) * 1.78 * e, Z = z - Math.sin(ry) * 1.78 * e, up = pop(seg(front - z, 3, 6));
        s.put("giboshi", X, arch(z), Z, { ry, s: up });
        s.put("pile", X, -1.4, Z, { sy: (arch(z) + 1.2) * soft(seg(front - z, 3, 6)) });
      }
    }
  },
  wait: ({ s, now }) => {
    for (let i = 0; i < 3; i++) s.put("tread", 0, DECK + 0.32 * (i + 0.5) + 0.05 * osc(now, 0.4, i * 0.1), (i + 0.5) * 1.1, { rx: -0.28, c: BOARDS[i] });
    for (const e of [-1, 1]) s.put("giboshi", 1.78 * e, DECK + 0.3, 1, {}).put("pile", 1.78 * e, -1.4, 1, { sy: 2.8 });
  },
  eye: (k) => ({ back: 12.5, up: 4.8, yaw: 0.52 * Math.sin(Math.PI * k ** 0.75), high: 1.4, ahead: 6.5, track: 0.7 }),
};

// Through gates that come up out of the sea.
const N_NAI = 7, low = (z: number) => DECK - 0.45 * soft(seg(z, 0, 3)) + 0.45 * soft(seg(z, LEAP - 3, LEAP));
const nai: Ride = {
  secs: 3.1,
  hear: (c) => { const i = part(c, 11); if (i >= 0) c.fx("boom", 0.22, 0.75 + 0.05 * i); },
  who: (c) => {
    const z = c.k * LEAP, [x, ry] = c.lane(z);
    return { ...run(c.t * 2.1), x, y: low(z) + 0.09 * Math.abs(osc(c.t, 2.1, 0.25)), z, ry, eye: "wide", mouth: "o" };
  },
  draw: (c) => {
    const { s, k, t, lane } = c, front = k * LEAP + 12 * out(seg(t + c.lead, 0, 0.6));
    for (let z = 0.35; z < LEAP; z += 0.72) {
      const q = soft(seg(front - z, -2, 1)), [x, ry] = lane(z);
      if (q > 0) s.put("walkway", x, low(z) - 1.6 * (1 - q), z, { ry, c: BOARDS[Math.round(z * 9) % BOARDS.length] });
    }
    for (let i = 0; i < N_NAI; i++) {
      const z = 1.7 + i * 1.3, q = seg(front - z, -1, 6), [x, ry] = lane(z);
      if (q <= 0) continue;
      // The glass goes through them too. Whoever is thrown out of them finds nothing overhead: they fly open, as wide and as high as that takes, and are gone.
      const wide = out(seg(c.out, 0, 0.012)), sunk = soft(seg(c.out, 0.12, 0.6));
      if (sunk >= 1) continue;
      const y = -7.4 * (1 - pop(q)) - 0.2 - 24 * sunk, lit = c.fin ? 1 : (1 - soft(seg(k * LEAP - z, 0.5, 4))) * (1 - wide);
      s.put("gate", x, y, z, { ry, sx: 1 + 2.4 * wide, sy: 1 + 2 * wide });
      // They go out as one has passed, or they would hang before the glass.
      if (lit > 0.3) for (const e of [1, -1]) s.put("lampion", x + 1.95 * e * Math.cos(ry), y + 5.36, z - 1.95 * e * Math.sin(ry), { ry, s: 1.45 * lit });
      if (q < 0.3 && c.k !== c.was) c.wet(x + 2.7 * (i % 2 ? 1 : -1), z, 1, 5);
    }
  },
  wait: ({ s, now }) => {
    for (let i = 0; i < 2; i++) { s.put("gate", 0, -0.2, 1.7 + i * 2.8, { s: 0.86 }); for (const e of [1, -1]) s.put("lampion", 1.68 * e, 4.4, 1.7 + i * 2.8, { s: 1.25 }); }
    for (let i = 0; i < 4; i++) s.put("walkway", 0, DECK - 0.1 * i, 0.35 + i * 0.72, { c: BOARDS[i] });
    void now;
  },
  // Out of the last gate, and there lies the island.
  eye: (k) => { const q = soft(seg(k, 0.55, 0.7)); return { back: 9.5 + 3.5 * q, up: 2.7 + 1.7 * q, yaw: 0.95 * q * (1 - 0.6 * soft(seg(k, 0.84, 1))), high: 2.3 - 0.6 * q, ahead: 9 - 3 * q, track: 1 - q }; },
  dyes: 0.45,
  wide: 1.95,
};

// On the back of a crane that unfolds from a sheet of gold.
const high = (k: number) => DECK + 0.6 + 21 * Math.sin(Math.PI * k) ** 1.15 * (1 - 0.2 * k);
const pot: Ride = {
  secs: 3.8,
  back: [0.85, 1.1],
  hear: (c) => { const i = part(c, 6); if (i === 0) c.fx("unfold", 0.5, 1.1); if (i >= 0) (c.fx("gust", 0.16, 1.2), c.twang(TUNE[4 + i], 0.4)); },
  who: (c) => {
    const z = from(2, 3.4, c.k), [x, ry] = c.lane(z);
    return { ...hop(c, [x + 3 * Math.sin(c.k * 6.283), high(c.k) + 0.55, z], 0.07, 0.92), ry, rx: -0.1, l: [0.24, 0.16, 0.3], r: [-0.24, 0.16, 0.3], hip: 0.3, L: [0.5, 1.0 + 0.1 * osc(c.t, 1.1), 0.1], R: [-0.5, 1.0 + 0.1 * osc(c.t, 1.1, 0.4), 0.1], eye: "happy", mouth: "open" };
  },
  draw: (c) => {
    // Afterwards it stays up there and turns its rounds.
    if (c.after > 2.6) { const a = c.after * 0.55; return c.bird({ x: c.lane(LEAP / 2)[0] + 6 * Math.sin(a), y: 11 + Math.sin(a * 1.7) + 11 * soft(seg(c.fin, 0, 3)), z: LEAP / 2 + 6 * Math.cos(a), size: 3.4 * soft(seg(c.after, 2.6, 4)), fold: 1, yaw: a + 1.5708, roll: -0.35, beat: c.now * 3, glow: 0.35 }); }
    const k = c.k + c.after * 0.3, z = from(2, 3.4, k), [x] = c.lane(from(2, 3.4, c.k)), up = (high(Math.min(1, k + 0.02)) - high(Math.min(1, k))) / 0.02 / LEAP;
    c.bird({ x: x + 3 * Math.sin(c.k * 6.283) + c.away * (9 * c.out + 6 * soft(seg(c.k, 0.86, 1)) + 9 * c.after), y: Math.max(3, high(c.k) - 5 * c.out) + 9 * c.after, z, size: (2.8 + 0.6 * soft(seg(c.t, 0, 0.6))) * (1 - soft(seg(c.after, 1.4, 2.6))), fold: 1, pitch: clamp(up, -0.12, 0.6) + 0.7 * Math.sin(Math.PI * Math.min(1, c.out * 1.4)), roll: 0.5 * Math.cos(c.k * 6.283) * Math.sin(Math.PI * c.k), beat: c.t * 9, glow: 0.35 });
    if (c.k !== c.was && !c.off) c.glow([x + 3 * Math.sin(c.k * 6.283), high(c.k), z - 1], 2, 1.2, [1, 0.8, 0.36], { kind: 1, size: 0.16, life: 1.5, k: 1.4, r: 1.5 });
  },
  wait: (c) => c.bird({ x: 0, y: DECK + 0.5 + 0.2 * osc(c.now, 0.4), z: 2, size: 2.8, fold: 1, beat: 0.6 + 0.3 * osc(c.now, 0.5), glow: 0.35 }),
  eye: (k) => ({ back: 14, up: 3 + 4 * Math.sin(Math.PI * k) + 2.6 * soft(seg(k, 0.5, 0.8)), yaw: 0.6 * Math.sin(Math.PI * k ** 0.8), high: 1 - 3.4 * Math.sin(Math.PI * k), ahead: 9 }),
};

// Carried off by the wind, and it doesn't ask: over the next island too.
const gale = (c: Ctx, k: number): P3 => {
  const w = Math.sin(Math.PI * k), [x] = c.lane(k * LEAP);
  return [x + 3.4 * w * Math.sin(k * 11), DECK + 12 * w ** 0.6 + 1.7 * w * Math.sin(k * 17), k * LEAP];
};
const pass: Ride = {
  secs: 4.6,
  back: [1.15, 1.2, 0, (k) => clamp(2.4 * Math.sin(2 * Math.PI * k), -1, 1) * (1 - soft(seg(k, 0.84, 0.95)))], // to that side on which one sees it, and that changes
  hear: (c) => { const i = part(c, 5); if (i >= 0) c.fx("gust", 0.42 - 0.05 * i, 0.9 + 0.12 * (i % 3)); },
  who: (c) => {
    const [x, y, z] = gale(c, c.k), w = Math.sin(Math.PI * c.k) ** 0.5, on = seg(c.k, 0, 0.05) * (1 - seg(c.k, 0.96, 1));
    // It pulls ahead and up; the legs come after as they may.
    return { x, y, z, ry: 0.35 * w * osc(c.t, 0.45), rz: 0.22 * w * osc(c.t, 0.7), rx: 0.62 * w * on, hx: -0.45 * w, L: [0.2, 0.62 + 0.42 * on, 0.34 * on + 0.1], R: [-0.12, 0.62 + 0.56 * on, 0.4 * on + 0.1], l: [0.15, 0.06 + 0.16 * osc(c.t, 1.9), -0.34 * w + 0.16 * osc(c.t, 1.6)], r: [-0.15, 0.06 + 0.16 * osc(c.t, 1.9, 0.5), -0.34 * w + 0.16 * osc(c.t, 1.6, 0.5)], eye: "tight", mouth: "shout" };
  },
  held: (c, h) => { const a = c.s.where(h, "both"), w = Math.sin(Math.PI * c.k) ** 0.5; c.s.put("brolly", a[0], a[1] - 0.28, a[2], { s: 1.7, c: RED, rx: 0.5 * w + 0.12 * osc(c.t, 0.9), rz: 0.2 * w * osc(c.t, 0.7), ry: 0.6 * osc(c.t, 0.3) }); },
  draw: (c) => {
    const { s, k, t, lane } = c;
    // It goes on without him, and stays about, over the water between.
    if (c.after > 0 || c.off) {
      const [x, y, z] = gale(c, c.k), q = soft(seg(c.after, 0, 5)), a = c.now * 0.5;
      s.put("brolly", x - 9 * c.away * c.out * (1 - q) + (c.lane(LEAP * 0.7)[0] + 2 * Math.sin(a) - x) * q, y + 2.3 + 5 * c.out + 4 * Math.min(1, c.after) * (1 - q) + 10 * q + 0.8 * Math.sin(a * 2.3), z + (LEAP * 0.7 + 2 * Math.cos(a) - z) * q, { s: 1.7 + 1.5 * q, c: RED, ry: c.after * 2 + a, rz: 0.4 * Math.sin(c.after + a), rx: 0.3 });
      return;
    }
    // While she is still on her way through the air to it, it comes up from the planks to meet her hands.
    if (t < 0.01 && c.lead > 0) { const q = soft(c.lead / EARLY), [x, y, z] = gale(c, ON), x0 = c.sd * BERTH; s.put("brolly", x0 + (x - x0) * q, DECK + 0.02 + (y + 1.62 - DECK) * q, -0.35 + (z + 0.6 + 0.35) * q, { s: 1.7, c: RED, rx: -0.697 + 0.9 * q, ry: 0.35 * (1 - q) }); }
    for (let i = 0; i < 11; i++) {
      const q = (t * 1.6 + i * 0.31) % 1, z = k * LEAP - 9 + 22 * q, [x] = lane(clamp(z, 0, LEAP));
      s.put("dash", x + 4.4 * osc(i * 0.37, 1), gale(c, k)[1] + 1.4 + 3.6 * osc(i * 0.61, 1), z, { ry: -1.5708, sx: 4 * Math.sin(Math.PI * q), s: 1.2 });
    }
  },
  // Open, on the planks, and the wind pulls at it already.
  wait: ({ s, now }) => void s.push(0, DECK + 0.02, -0.35, 1, 0.35 + 0.12 * osc(now, 0.23)).put("brolly", 0, 0, 0, { s: 1.7, c: RED, rx: -0.697 + 0.1 * Math.max(0, osc(now, 0.7)) }).pop(),
  // Two islands it comes by, one on each side: first the one is behind it, then the other.
  eye: (k) => ({ back: 14, up: 3.4, yaw: 0.85 * Math.sin(2 * Math.PI * k), high: 0.8, ahead: 4 }),
  still: { at: 0.56, to: 0.68, eye: (q) => ({ back: 13.4, up: 2.8, yaw: -0.5 - 0.35 * q, high: 0.6, ahead: 4 }) },
};

// In a boat folded from a sheet of paper.
const bob = (c: Ctx) => 0.1 * osc(c.now, 0.55), SIDEWAYS = 0.85;
// It lies with its side to the pier, and turns as it leaves.
const afloat = (c: Ctx): [number, number, number] => { const z = from(2.4, 5, soft(c.k)), [x, ry] = c.lane(z); return [x, z, ry + SIDEWAYS * (1 - soft(seg(c.k, 0.02, 0.2)))]; };
const dic: Ride = {
  secs: 3.6,
  back: [1, 1.1],
  hear: (c) => { if (part(c, 3) >= 0) c.fx("splash", 0.12, 0.8); },
  who: (c) => {
    const [x, z, ry] = afloat(c);
    return { ...hop(c, [x, 0.28 + bob(c), z]), ry, hip: 0.3, l: [0.16, -0.02, 0.5], r: [-0.16, -0.02, 0.5], L: [0.52, 0.42, 0.1], R: [-0.52, 0.42, 0.1], eye: "happy", mouth: "smile", hz: 0.08 * osc(c.t, 0.5) };
  },
  draw: (c) => {
    const [x, z, ry] = afloat(c);
    // It stays by the pier it has come to, a little off.
    const by = soft(seg(c.after, 0.05, 1.1));
    c.s.put("hull", x + 3.4 * by * c.away, -0.3 + bob(c), z - 1.2 * by, { ry: ry + 0.35 * by, rz: 0.05 * osc(c.now, 0.4), rx: 0.035 * osc(c.now, 0.55, 0.3) - 0.05 * Math.sin(Math.PI * c.k), s: 1.12 });
    if (c.k !== c.was && Math.floor(c.t * 9) !== Math.floor((c.t - (c.k - c.was) * 3.6) * 9)) c.wet(x, z - 2.6, 0.9, 0);
  },
  wait: (c) => void c.s.put("hull", -0.3 * c.sd, -0.3 + bob(c), 2.4, { ry: SIDEWAYS, rz: 0.05 * osc(c.now, 0.4), s: 1.12 }),
  eye: (k) => ({ back: 12, up: 3.4, yaw: 0.55 * Math.sin(Math.PI * k), high: 1.4, ahead: 6 }),
};

// Aboard a boat with a roof, and a boatman who bows before he pushes off.
const masu: Ride = {
  secs: 4,
  hear: (c) => { const i = part(c, 4); if (i === 0) c.fx("clang", 0.2, 1.3); if (i >= 0) c.fx("splash", 0.13, 0.7); },
  who: (c) => {
    const z = from(5.2, 5.4, soft(c.k)), [x, ry] = c.lane(z), cs = Math.cos(ry), sn = Math.sin(ry);
    // By the open window, looking out. There over the stern, and away over the bow: the roof is low.
    const sd = c.away, on = soft(seg(c.k, 0.055, 0.15)) * (1 - soft(seg(c.k, 0.86, 0.91))), wave = seg(c.k, 0.3, 0.4) * (1 - seg(c.k, 0.7, 0.8)), sit = seg(c.k, 0.03, 0.06) * (1 - seg(c.k, 0.92, 0.94));
    const along = c.k < 0.5 ? -3.8 + 4.05 * on : 3.1 - 2.85 * on, side = c.k < 0.5 ? 0.25 * sd * on : (0.95 - 0.7 * on) * sd;
    return { ...hop(c, [x + side * cs + along * sn, 0.5 + 0.6 * bob(c) + (c.k < 0.5 ? 0.35 * (1 - on) : 0.45 * (1 - on)), z - side * sn + along * cs], 0.05, 0.94), ry: ry + 1.5708 * sd * on, hip: 0.34 * sit, l: [0.13, -0.02, 0.42 * on], r: [-0.13, -0.02, 0.42 * on], L: [0.2 + 0.34 * wave, 0.18 + 0.86 * wave, 0.36 - 0.2 * wave], R: [-0.2, 0.2, 0.42], hz: 0.12 * wave * osc(c.t, 1.2), hy: 0.25 * osc(c.t, 0.3), eye: "happy", mouth: wave > 0.5 ? "open" : "smile" };
  },
  draw: (c) => {
    const z = from(5.2, 5.4, soft(c.k)), [x, ry] = c.lane(z), by = soft(seg(c.after, 0, 1.1)); // off, before he is looked at from there
    ferry(c, x + 9 * Math.max(by, c.out) * c.away, z - 6 * by, ry * (1 - by), c.after ? 0 : 1);
    if (c.k !== c.was && Math.floor(c.t * 7) !== Math.floor((c.t - (c.k - c.was) * 4) * 7)) c.wet(x, z - 4.6, 1, 0);
  },
  wait: (c) => ferry(c, 0, 5.2, 0, 0),
  // Both of them; and from above when she goes ashore, over the roof.
  sees: (c) => { const w = masu.who(c), q = 1.3 * soft(seg(c.k, 0.1, 0.3)) * (1 - soft(seg(c.k, 0.76, 0.9))); return [w.x!, w.y!, w.z! + q]; },
  eye: (k) => ({ back: 14 - 2 * soft(seg(k, 0.76, 0.96)), up: 2.7 + 1.6 * soft(seg(k, 0.76, 0.96)), yaw: 1.15 * soft(seg(k, 0, 0.3)) * (1 - 0.4 * soft(seg(k, 0.8, 1))), high: 1.5, ahead: 2.5 }),
};
function ferry(c: Ctx, x: number, z: number, ry: number, on: 0 | 1) {
  const { s } = c, y = -0.02 + 0.6 * bob(c), t = c.t, bow = on ? Math.sin(Math.PI * seg(t, 0.05, 0.9)) : c.after ? Math.sin(Math.PI * seg(c.after, 0.3, 1.5)) : 0.5 + 0.5 * osc(c.now, 0.25);
  s.push(x, y, z, 1, ry).put("yakata", 0, 0, 0, { rz: 0.02 * osc(c.now, 0.4) });
  const me = s.cast, push = on ? osc(t, 0.55, 0.3) : 0;
  s.cast = [BOATMAN];
  // At the bow, turned to whoever comes aboard; then he takes his pole, and at the end he bows to whoever has gone ashore.
  const W = c.away, pole = on ? soft(seg(t, 0.6, 1.1)) : c.after ? 1 - soft(seg(c.after, 0, 0.4)) : 0, mix = (a: P3, b: P3): P3 => [a[0] + (b[0] - a[0]) * pole, a[1] + (b[1] - a[1]) * pole, a[2] + (b[2] - a[2]) * pole];
  const h = s.one({ x: 0, y: 0.78, z: 3.66, l: [0.1, 0, 0.05], r: [-0.1, 0, -0.05], ry: 1.05 * W * pole + (c.after ? 0 : 3.0 * W * (1 - pole)), lean: 0.75 * bow * (1 - pole) + (0.18 + 0.12 * push) * pole, s: 1.36, L: mix([0.18, 0.02, 0.32], [0.3, 0.86 + 0.12 * push, 0.2 + 0.06 * push]), R: mix([-0.18, 0.02, 0.32], [-0.02, 0.36 + 0.12 * push, 0.5 + 0.06 * push]), eye: "happy", mouth: "smile" });
  s.on(h, "head", "kasa", 0, 0.72, 0, {});
  const a = s.where(h, "L"), b = s.where(h, "R"), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, along = (q: number): P3 => [a[0] + (d[0] / l) * q, a[1] + (d[1] / l) * q, a[2] + (d[2] / l) * q];
  s.rod(mix([-0.75 * W, 4.6, 3.0], along(-1.7)), mix([-0.7 * W, 0.4, 3.2], along(4.6)), 0.05, rgb(0xc8a060));
  s.cast = me;
  s.pop();
}
const BOATMAN: Look = { ...castOf("飲む")[0], a: rgb(0x2f5a88), b: rgb(0xf4ead4), cut: 1, cloth: 5 };

// Over a film that is rolled out before one: of every picture one has run through something stays, brown and still.
const FRAMES = 10, FRAME = LEAP / FRAMES;
const reel = (now: number, z: number) => 0.12 + (DECK - 0.09) * Math.max(0, 1 - z / FRAME, 1 - (LEAP - z) / FRAME) + 0.05 * osc(now, 0.35, z * 0.06) * Math.min(1, z / FRAME, (LEAP - z) / FRAME);
const SNAPS: Partial<Pose>[] = [
  { y: 0.5, L: [0.62, 1.05, 0.1], R: [-0.62, 1.05, 0.1], l: [0.3, 0.1, 0], r: [-0.3, 0.1, 0], eye: "happy", mouth: "open" },
  { ry: 0.5, L: [0.3, 1.0, 0.3], R: [-0.36, 0.2, 0.1], hz: 0.2, eye: "happy", mouth: "grin" },
  { ...run(0.12), ry: 0.9, eye: "dot", mouth: "open" },
  { hip: 0.32, l: [0.17, 0, 0.5], r: [-0.17, 0, 0.5], L: [0.3, 0.3, 0.3], R: [-0.3, 0.3, 0.3], eye: "shut", mouth: "smile", hz: -0.2 },
  { ry: -0.4, tilt: 0.15, L: [0.7, 0.95, 0.1], R: [-0.3, 0.1, 0.25], r: [-0.4, 0.2, 0], eye: "star", mouth: "open" },
  { L: [0.5, 1.15, 0.1], R: [-0.5, 1.15, 0.1], eye: "happy", mouth: "shout" },
];
const ta: Ride = {
  secs: 3.1,
  hear: (c) => { const i = part(c, FRAMES); if (!i) c.fx("unfold", 0.45, 1.3); if (i > 0) (c.fx("wood", 0.26, 1.9), c.fx("wood", 0.2, 1.5, 0.07)); },
  who: (c) => {
    const z = c.k * LEAP, [x, ry] = c.lane(z);
    return { ...run(c.t * 2.2), x, y: reel(c.now, z) + 0.12 * Math.abs(osc(c.t, 2.2, 0.25)), z, ry, eye: "happy", mouth: "open" };
  },
  draw: (c) => {
    const { s, lane, now } = c, to = LEAP * out(seg(c.t + c.lead, 0, 1.15)), z0 = c.k * LEAP, was = c.was * LEAP;
    for (let i = 0; i < FRAMES; i++) {
      const g = clamp(to / FRAME - i, 0, 1);
      if (g <= 0) break;
      const mid = (i + 0.5) * FRAME, z = (i + 0.5 * g) * FRAME, [x, ry] = lane(z), rx = -Math.atan((reel(now, z + 0.2) - reel(now, z - 0.2)) / 0.4), past = c.k >= 1 || z0 > mid + 0.4;
      s.put("film", x, reel(now, z), z, { ry, rx, sz: g });
      if (!past) continue;
      s.put(i % 2 ? "still1" : "still0", x, reel(now, z), z, { ry, rx });
      if (was <= mid + 0.4) (c.glow([x, 1.2, mid], 22, 6, [1, 0.94, 0.8], { kind: 1, size: 0.2, life: 0.6, k: 2, r: 1.2 }), c.flash(0.16));
      // Beside the way, on the side of the island, so that one still sees her who runs.
      if (i && i < FRAMES - 1) {
        const e = -c.away, p = SNAPS[(i * 5) % SNAPS.length], up = pop(seg(z0 + 9 * c.after - mid, 0.4, 2)) * (1 - soft(seg(c.fin, 0.8, FLY)));
        if (up <= 0.05) continue;
        const me = s.cast;
        s.cast = [{ ...me[0], a: rgb(0xa8794c), b: rgb(0xf3dcae), hair: rgb(0x7d5236) }];
        s.one({ ...p, x: x + 1.15 * e * Math.cos(ry), y: reel(now, mid) + 0.05 + (p.y ?? 0), z: mid - 1.15 * e * Math.sin(ry), ry: Math.PI + ry + 0.25 * e + (p.ry ?? 0), s: SIZE * 0.84 * up, pale: 0.16 });
        s.cast = me;
      }
    }
    const rest = 1.15 - 0.85 * (to / LEAP), [x, ry] = lane(Math.min(to, LEAP));
    s.put("roll", x, (to < LEAP ? reel(now, to) : DECK) + rest * (1 - soft(seg(c.after, 0.3, 0.9)) * 0.98), Math.min(to, LEAP) + 0.2, { ry, rx: to / 0.8, sy: rest * (1 - 0.98 * soft(seg(c.after, 0.3, 0.9))), sz: rest * (1 - 0.98 * soft(seg(c.after, 0.3, 0.9))) });
  },
  // Its end hangs over the edge already.
  wait: ({ s, now }) => {
    s.put("roll", 0, DECK + 1.13, -0.9, { rx: 0.1 * osc(now, 0.3), sy: 1.13, sz: 1.13 });
    s.put("film", 0, DECK + 0.08, -0.42, { sz: 0.3 }).put("film", 0, DECK - 0.42, 0.24, { rx: 1.35, sz: 0.3 });
  },
  eye: (k) => ({ back: 13.5, up: 6.2, yaw: 0.5 * Math.sin(Math.PI * k ** 0.75), high: 0.9, ahead: 6, track: 0.7 }),
  wide: 2.75,
};

// From leaf to leaf: as soon as one is stepped on it flowers.
const HOPS = 8, leafAt = (c: Ctx, i: number): [number, number] => { const z = ((i + 0.5) * LEAP) / HOPS, [x] = c.lane(z); return [x + (i % 2 ? 1 : -1) * 1.1 * c.sd, z]; };
const ba: Ride = {
  secs: 3.4,
  hear: (c) => { const i = part(c, HOPS + 1); if (i > 0) (c.twang(TUNE[i], 0.55), c.fx("splash", 0.12, 1.4)); else if (!i) c.fx("splash", 0.1, 1.4); },
  who: (c) => {
    const q = c.k * (HOPS + 1), i = Math.floor(q), u = q - i, a = i ? leafAt(c, i - 1) : [c.sd * BERTH, -0.7], b = i < HOPS ? leafAt(c, i) : [c.dx, LEAP], A = i ? 0.2 : DECK, B = i < HOPS ? 0.2 : DECK, up = Math.sin(Math.PI * u);
    return { x: a[0] + (b[0] - a[0]) * u, y: A + (B - A) * u + 2.5 * up, z: a[1] + (b[1] - a[1]) * u, ry: Math.atan2(b[0] - a[0], b[1] - a[1]) * 0.6, sq: 1 + 0.16 * up - 0.2 * Math.max(0, 1 - Math.min(u, 1 - u) * 9), l: [0.14, 0.18 * up, 0.42 * up * (i % 2 ? 1 : -1)], r: [-0.14, 0.18 * up, -0.42 * up * (i % 2 ? 1 : -1)], L: [0.55, 0.5 + 0.5 * up, 0.1], R: [-0.55, 0.5 + 0.5 * up, 0.1], eye: "happy", mouth: "open" };
  },
  draw: (c) => {
    const { s } = c, q = c.k * (HOPS + 1), was = c.was * (HOPS + 1);
    for (let i = 0; i < HOPS; i++) {
      const up = pop(seg(q, i - 1.6, i - 0.7)), [x, z] = leafAt(c, i), on = q - i - 1, dip = on > 0 && on < 1.2 ? -0.28 * Math.exp(-on * 5) * Math.cos(on * 14) : 0;
      if (up > 0) s.put("pad", x, 0.16 - 1.6 * (1 - up) + dip, z, { ry: i * 1.9, s: Math.max(0.1, up), rz: 0.04 * osc(c.now, 0.3, i * 0.17) });
      const open = pop(seg(on, 0.02, 0.8));
      if (open > 0) for (const [a, r, k] of [[0.4, 1.35, 1.5], [2.5, 1.5, 1.15], [4.4, 1.3, 0.95]] as const) s.put("lotus", x + Math.cos(a + i) * r, 0.2 + dip, z + Math.sin(a + i) * r, { s: k * open, ry: a + i + 0.6 * (1 - open) });
      if (was < i + 1 && q >= i + 1) (c.wet(x, z, 1.8, 10), c.glow([x, 0.8, z], 18, 5, [1, 0.62, 0.76], { kind: 0, size: 0.24, life: 1.3, k: 1.1, r: 1, v: [0, 4, 0] }));
    }
  },
  wait: ({ s, now }) => {
    for (const [x, z, k] of [[0, 1.8, 1], [1.1, 4.9, 0.85]] as const) s.put("pad", x, 0.16 + 0.03 * osc(now, 0.4, z), z, { s: k, ry: z });
    s.put("lotus", -0.9, 0.2, 2.3, { s: 1.3 + 0.06 * osc(now, 0.5) });
  },
  eye: (k) => ({ back: 13, up: 4.6, yaw: 0.52 * Math.sin(Math.PI * k ** 0.75), high: 0.8, ahead: 5.5 }),
  wide: 4.1,
};

// At the top of a bamboo that will not stop growing, and bends over with him to the other side.
const N_TAI = 30, bow = (u: number): P3 => [0, DECK - 0.4 + 17 * Math.sin(Math.PI * Math.min(1, u * 0.985 + 0.015)) ** 0.9, 1.1 + u * (LEAP - 1.1)];
// It reaches as far past the feet as the arms do.
const tipOf = (u: number) => { const a = bow(u), b = bow(Math.min(1, u + 0.02)); return Math.min(1, u + (0.02 * 2.1) / Math.max(0.3, Math.hypot(b[1] - a[1], b[2] - a[2]))); };
const tai: Ride = {
  secs: 3.7,
  back: [0.85, 1.1],
  hear: (c) => { const i = part(c, 10); if (i >= 0) c.twang(TUNE[i < 6 ? i : 11 - i], 0.42); if (!i) c.fx("unfold", 0.4, 0.8); },
  who: (c) => {
    const u = soft(c.k) * 0.6 + c.k * 0.4, p = bow(u), n = bow(Math.min(1, u + 0.03)), [x, ry] = c.lane(p[2]), rise = Math.atan2(n[1] - p[1], Math.max(0.01, n[2] - p[2]));
    const on = seg(c.k, 0, 0.06) * (1 - seg(c.k, 0.94, 1)), up = Math.sin(rise), to = Math.cos(rise);
    // Up it like a bear, along it as on a horse, and down it as on a slide.
    const rx = (rise > 0.8 ? 1.571 - rise : 0.2 + (rise > 0 ? 0.71 : 0.5) * rise) * on, cs = Math.cos(rx), sn = Math.sin(rx), off = 0.42 * (1 - 0.75 * soft(seg(c.k, 0.52, 0.7))) * on, oy = p[1] + off * to - 0.3 * cs * on, oz = p[2] - off * up - 0.3 * sn * on;
    // On the way down on that side of it on which one sees her.
    const by = 0.8 * c.away * soft(seg(c.k, 0.52, 0.7)) * on;
    // So far along it from the hips, and so far off it, as the body counts.
    const at = (a: number, b: number, side: number): P3 => { const y = p[1] + a * up + b * to - oy, z = p[2] + a * to - b * up - oz; return [side - by / SIZE, (y * cs + z * sn) / SIZE, (z * cs - y * sn) / SIZE]; };
    return { x: x + by, y: oy, z: oz, ry, rx, hip: 0.24 * on, l: at(0.3, -0.2, 0.25), r: at(0.05, -0.2, -0.25), L: at(0.95, 0.12, 0.13), R: at(1.25, 0.12, -0.13), hx: -0.3 * rx, eye: c.k < 0.5 ? "star" : "happy", mouth: "open" };
  },
  draw: (c) => {
    const { s } = c, u = soft(c.k) * 0.6 + c.k * 0.4, end = tipOf(u), up = c.off ? c.out : c.after ? 1 - Math.exp(-3.4 * c.after) * Math.cos(6 * c.after) : 0;
    // As soon as he is off it, it springs up again where it grew.
    const at = (v: number): P3 => { const p = bow(v), y = p[1] + (DECK - 0.4 + 17 * v - p[1]) * up, z = p[2] + (1.5 + 7 * v * v - p[2]) * up, [x] = c.lane(z); return [x, y, z]; };
    const root = at(0);
    s.beam("culm", [root[0], -1.5, root[2] + 0.12], [root[0], root[1] + 0.1, root[2]], 1);
    for (let i = 0; i < N_TAI; i++) {
      const a = i / N_TAI, b = Math.min(end, (i + 1) / N_TAI);
      if (b <= a + 1e-3) break;
      const A = at(a), B = at(b), thin = 1 - 0.35 * a;
      s.beam("culm", A, B, thin);
      const age = (end - b) * N_TAI, leaf = pop(seg(age, 0.4, 2.2));
      if (leaf > 0 && i > 1) for (const e of [1, -1]) s.put("sasa", B[0], B[1], B[2], { ry: (e > 0 ? 0 : Math.PI) + 0.5 * Math.sin(i * 2.4), rz: 0.1 * osc(c.now, 0.4, i * 0.13), s: 1.5 * leaf * thin });
      const w = pop(seg(age, 1.5, 3));
      if (w > 0 && i % 4 === 3 && i < N_TAI - 2) for (const e of [-c.away]) s.put("wish", B[0] + e * 0.95 * thin, B[1] + 0.35, B[2], { ry: 0.4 * osc(c.now, 0.23, i * 0.31) + Math.PI * (i % 3 === 0 ? 1 : 0), rz: 0.16 * osc(c.now, 0.42, i * 0.17), s: 1.75 * w, c: WISHES[(i >> 2) % WISHES.length] });
    }
  },
  wait: ({ s, now }) => {
    const y = 1.6 + 0.15 * osc(now, 0.4);
    for (let i = 0; i < 4; i++) s.beam("culm", [0, -0.6 + i * 1.2 * (y / 1.6) - (i ? 0 : 0.8), 1.5 + 0.06 * i * i], [0, -0.6 + (i + 1) * 1.2 * (y / 1.6), 1.5 + 0.06 * (i + 1) ** 2], 1);
    for (const e of [1, -1]) (s.put("sasa", 0, 3, 1.9, { ry: e > 0 ? 0.3 : Math.PI - 0.3, s: 1.3 }), s.put("wish", e * 0.95, 3.4, 1.9, { rz: 0.16 * osc(now, 0.42, e), s: 1.2, c: WISHES[e > 0 ? 0 : 2] }));
  },
  eye: (k) => ({ back: 15, up: 3.4 + 3 * k, yaw: 0.85 * Math.sin(Math.PI * k), high: 0.4, ahead: 4 }),
};
const WISHES = [rgb(0xf25c74), rgb(0xffd25c), rgb(0x5aa7e0), rgb(0xfff2de), rgb(0xa37ad0), rgb(0xff9a4a)];

// All together: five cranes, one swing, and somebody else is on it too.
const lift = (k: number) => 0.5 + 8.5 * Math.sin(Math.PI * k) ** 0.75;
const vol: Ride = {
  secs: 3.7,
  hear: (c) => { const i = part(c, 5); if (i >= 0) (c.twang(TUNE[[2, 5, 7, 5, 8][i]], 0.45), c.fx("gust", 0.14, 1.3)); },
  who: (c) => {
    const z = from(1.4, 2.6, soft(c.k)), [x, ry] = c.lane(z), on = seg(c.k, 0.03, 0.08) * (1 - seg(c.k, 0.92, 0.96));
    return { ...hop(c, [x + 0.72 * Math.cos(ry), DECK + lift(c.k) + 0.13 * on, z - 0.72 * Math.sin(ry)], 0.07, 0.93), ry: ry - 0.55 * on, hy: -0.75 * on, hip: 0.4 * on, l: [0.13, -0.12, 0.42 + 0.12 * osc(c.t, 0.9)], r: [-0.13, -0.12, 0.42 + 0.12 * osc(c.t, 0.9, 0.5)], L: [0.52, 0.85, 0], R: [-0.4, 0.5, 0.1], eye: "happy", mouth: "open" };
  },
  draw: (c) => {
    if (c.after > 2) { const q = soft(seg(c.after, 2, 4)), a = c.now * 0.3; return flock(c, c.lane(LEAP / 2)[0] + 4 * Math.sin(a), 9 + 14 * (1 - q), LEAP / 2 + 3 * Math.cos(a), a + 1.5708, 2, q); }
    const k = c.k, z = from(1.4, 2.6, soft(k)), [x, ry] = c.lane(z), y = DECK + lift(k) + 7 * c.after ** 1.5;
    flock(c, x + c.away * (9 * c.out + 3.4 * soft(seg(c.k, 0.92, 1))), y - 4 * c.out * Math.sin(Math.PI * k), z + 5 * c.after - 5 * soft(seg(c.out, 0, 0.12)), ry, 1);
  },
  wait: (c) => flock(c, 0, DECK + 0.4 + 0.1 * osc(c.now, 0.4), 1.4, 0, 0),
  eye: (k) => ({ back: 15, up: 2.6, yaw: 0.75 * Math.sin(Math.PI * k), high: 2.4, ahead: 4 }),
};
// on: 0 it waits, 1 with both of them, 2 with nobody any more.
function flock(c: Ctx, x: number, y: number, z: number, ry: number, on: 0 | 1 | 2, big = 1) {
  const { s } = c, rock = 0.07 * osc(c.now, 0.45);
  if (big < 0.02) return;
  s.push(x, y, z, big, ry).put("swing", 0, 0, 0, { rz: rock });
  const me = s.cast;
  s.cast = [FRIEND];
  if (on < 2) s.one({ x: -0.75, y: 0.03, z: 0, s: 1.4, hip: 0.4, l: [0.13, -0.12, 0.42 + 0.12 * osc(c.now, 0.9, 0.3)], r: [-0.13, -0.12, 0.42 + 0.12 * osc(c.now, 0.9, 0.8)], ry: on ? 0.55 : 2.7, hy: on ? 0.75 : 0, L: on ? [0.4, 0.5, 0.1] : [0.5, 1.12 + 0.1 * osc(c.now, 1.6), 0.1], R: [-0.52, 0.85, 0], eye: "happy", mouth: "open" });
  s.cast = me;
  for (let i = 0; i < 5; i++) {
    const a = i - 2, p: P3 = [a * 1.75 + 0.2 * osc(c.now, 0.33, i * 0.2), 5.4 - 0.55 * Math.abs(a) + 0.25 * osc(c.now, 0.6, i * 0.23), 1.4 - 0.9 * Math.abs(a)];
    s.rod([a < 0 ? -1.45 : a > 0 ? 1.45 : 0, 0, 0], [p[0], p[1] - 0.1, p[2]], 0.022, WHITE);
    const cs = Math.cos(ry), sn = Math.sin(ry);
    c.bird({ x: x + (p[0] * cs + p[2] * sn) * big, y: y + p[1] * big, z: z + (-p[0] * sn + p[2] * cs) * big, size: 1.5 * big, yaw: ry, beat: c.now * (on ? 8 : 5) + i * 0.7, pitch: 0.12, cell: i, glow: 0.2 });
  }
  s.pop();
}
const FRIEND: Look = castOf("遊ぶ")[1];

// Two things at once: on a ball that rolls over the water, and making music on it.
const BIG = 1.75, ballAt = (k: number) => from(2.2, 2.9, 0.4 * soft(k) + 0.6 * k);
const ren: Ride = {
  secs: 3.6,
  back: [0.95, 0.95],
  hear: (c) => { const i = part(c, 12); if (i >= 0) c.twang(TUNE[[5, 4, 3, 4, 5, 6, 5, 8, 7, 5, 6, 8][i]], 0.5); },
  who: (c) => {
    const z = ballAt(c.k), [x, ry] = c.lane(z), w = walk(-c.t * 2.2);
    return { ...w, ...hop(c, [x, 2 * BIG - 0.38, z]), ry: ry + 0.12 * osc(c.t, 0.7), tilt: 0.1 * osc(c.t, 0.7), L: [0.34, 0.92, 0.36], R: [0.02, 0.9, 0.42], hz: 0.1 * osc(c.t, 1.4), eye: "shut", mouth: "o" };
  },
  held: ({ s }, h) => { const a = s.where(h, "L"), b = s.where(h, "R"), d = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], l = Math.hypot(...d) || 1; s.rod([b[0] - (d[0] / l) * 0.25, b[1] - (d[1] / l) * 0.25, b[2] - (d[2] / l) * 0.25], [b[0] + (d[0] / l) * 1.5, b[1] + (d[1] / l) * 1.5, b[2] + (d[2] / l) * 1.5], 0.05, rgb(0x9a5a34)); },
  draw: (c) => {
    const { s } = c, z = ballAt(c.k), [x, ry] = c.lane(z), by = soft(seg(c.after, 0.05, 0.8)), n = 26;
    s.put("temari", x + 4.4 * by * c.away, BIG - 0.3 + 0.06 * osc(c.now, 0.5) + (c.off ? -1.1 * Math.sin(Math.min(c.out * 2, 1) * 6.283) * (1 - c.out) : 0), z - 1.4 * by, { ry, rx: z / BIG, s: BIG, c: RED });
    // Its thread is tied to the post where it lay, and runs out behind it all the way.
    const wave = (q: number): P3 => [c.lane(q)[0] + 0.5 * Math.sin(q * 0.9), 0.09, q], ball: P3 = [x + 4.4 * by * c.away, 0.25, z - 1.4 * by];
    let last: P3 = [c.sd * (BERTH + 1.3), DECK + 0.4, -0.3];
    const on = (p: P3) => (s.beam("thread", last, p, c.fin ? 0.9 : 1.4), (last = p));
    for (let i = 0; i <= n && (i / n) * LEAP < z - 0.4; i++) on(wave((i / n) * LEAP));
    on(ball);
    if (!c.after) for (let i = 0; i < 5; i++) { const q = (c.t * 0.5 + i / 5) % 1; s.put("note", x + (1 + 2.4 * q + 0.4 * osc(q, 1.3)) * c.away, 2 * BIG + 1.6 + 3.2 * q, z - 1.6 * q, { ry: Math.PI, s: 2.2 * Math.sin(Math.PI * q) }); }
    if (c.k !== c.was && Math.floor(c.t * 6) !== Math.floor((c.t - (c.k - c.was) * 3.6) * 6)) c.wet(x, z, 1.1, 4);
  },
  wait: ({ s, now }) => void s.put("temari", 0, BIG - 0.3 + 0.08 * osc(now, 0.5), 2.2, { rx: 0.2 * osc(now, 0.2), ry: 0.5, rz: 0.3, s: BIG, c: RED }),
  eye: (k) => ({ back: 14, up: 4.4, yaw: 0.6 * Math.sin(Math.PI * k), high: 1.4, ahead: 5 }),
};

// At one word, and the word is as big as a house: the cloud is gone with whoever has just got hold of it.
const SHOUT = 0.45; // when it comes
// Where the cloud is: before the horn, then away in one long curl.
const bolt = (c: Ctx, k: number): P3 => {
  const g = seg(k, 0.27, 1), z = 3.4 + (LEAP - 3.4) * (0.55 * out(g) + 0.45 * g), w = Math.sin(Math.PI * g), [x] = c.lane(z);
  return [x + c.away * (1.4 * w + 2.2 * w * Math.sin(g * 8.5)), DECK + 1.5 + 6.8 * w + 1.8 * w * Math.cos(g * 8.5) - 1.2 * g, z];
};
// It stands on the outer side, turned to where the cloud is.
const horn = (c: Ctx, x: number, big: number) => {
  const X = x + 1.35 * c.sd, a = -0.36 * c.sd;
  c.s.put("stand", X, DECK, -1.1, { ry: a }).put("mega", X - 1.25 * Math.sin(a), DECK + 1.43 + 0.2, -1.1 - 1.25 * Math.cos(a), { s: 4.4, sx: big, sy: big, sz: 2 - big, c: RED, rx: -0.16, ry: a });
};
const imp: Ride = {
  secs: 2.7,
  hear: (c) => { if (hit(c, 0.18)) (c.fx("boomL", 0.7, 1.25), c.fx("crackle", 0.3, 0.9)); if (hit(c, 0.29)) c.fx("hyu", 0.4, 1.4); },
  who: (c) => {
    // Told to go, she jumps out of her skin, is carried off backwards with her arms out to where she was, and only then turns round and flies.
    const [x, y, z] = bolt(c, c.k), n = bolt(c, Math.min(1, c.k + 0.03)), done = 1 - seg(c.k, 0.9, 1), g = soft(seg(c.k, 0.6, 0.72)) * done, on = seg(c.k, 0, 0.1), flap = 0.16 * osc(c.t, 5);
    const oh = seg(c.k, 0.16, 0.185) * (1 - seg(c.k, 0.24, 0.29)), sit = soft(seg(c.k, 0.23, 0.29)) * (1 - soft(seg(c.k, 0.57, 0.64))), back = Math.PI * soft(seg(c.k, 0.01, 0.09)) * (1 - soft(seg(c.k, 0.55, 0.69)));
    const arm = (e: number): P3 => [e * (0.3 + 0.35 * oh + 0.12 * sit), 0.7 + 0.35 * Math.max(g, oh) + 0.1 * sit + 0.5 * flap * sit * e, 0.42 - 0.2 * g - 0.3 * oh + 0.16 * sit];
    return {
      x, y: DECK + (y - DECK + 0.3 - 0.06 * g) * on * (1 - seg(c.k, 0.93, 1)) + 1.0 * Math.sin(Math.PI * seg(c.k, 0.165, 0.25)), z: z - 0.2 * (1 - g) + 0.35 * sit,
      ry: Math.atan2(n[0] - x, Math.max(0.4, n[2] - z)) * 0.8 * g + back + 0.75 * g * c.away, hy: -0.6 * g * c.away, lean: 0.34 * g, rx: 0.1 * g - 0.26 * sit, hx: -0.12 * g - 0.25 * oh + 0.16 * sit, hip: 0.36 * sit + 0.1 * g, rz: 0.12 * g * osc(c.t, 0.8), L: arm(1), R: arm(-1),
      l: [0.12 + 0.06 * sit, 0.02 + 0.2 * sit + flap * sit, 0.34 * g + 0.5 * sit], r: [-0.12 - 0.06 * sit, 0.02 + 0.2 * sit - flap * sit, -0.34 * g + 0.5 * sit],
      eye: c.k < 0.06 ? "dot" : c.k < 0.62 ? "wide" : "tight", mouth: c.k < 0.06 ? "flat" : c.k < 0.23 ? "o" : "shout",
    };
  },
  draw: (c) => {
    const { s } = c, p = bolt(c, c.k), x0 = c.sd * BERTH, t = c.t, on = seg(c.k, 0.27, 0.36), n = bolt(c, Math.min(1, c.k + 0.03));
    // The horn takes a breath, and then it has said it.
    const huff = t < SHOUT ? 1 - 0.24 * soft(seg(t, 0, SHOUT * 0.9)) : 1 + 0.3 * Math.exp(-(t - SHOUT) * 5) * Math.cos((t - SHOUT) * 22);
    horn(c, x0, huff);
    if (hit(c, 0.18)) (c.flash(0.36), c.glow([x0, DECK + 2, 2.4], 70, 14, [1, 0.8, 0.36], { kind: 1, size: 0.24, life: 0.8, k: 2.2, r: 0.7, v: [0, 2, -9] }));
    const said = t - SHOUT;
    if (said > 0 && said < 1.6) {
      { const q = seg(said, 0, 0.26); if (q > 0 && q < 1) s.put("blast", x0, DECK + 1.9 + 0.3 * q, 1.6 + 5 * q, { rx: 1.45, s: 0.6 + 0.9 * out(q), sy: 2.4 * (1 - q) }); }
      // Beside her head, as high as that, for as long as she gapes.
      s.put("bang", p[0] + 1.75 * c.sd, p[1] + 2.0 + 0.5 * out(seg(said, 0, 0.3)), p[2], { ry: Math.PI, s: 1.5 * pop(seg(said, 0, 0.14)) * (1 - soft(seg(said, 0.62, 0.78))), rz: -0.18 * c.sd + 0.12 * osc(said, 4) * (1 - seg(said, 0, 0.5)) });
    }
    // It has done what it was told, and goes up in gold.
    if (c.after > 0 && c.after < 0.05) c.glow([p[0], p[1], p[2]], 40, 6, [1, 0.8, 0.36], { kind: 1, size: 0.24, life: 0.8, k: 2, r: 0.9, v: [0, 3, 0] });
    const fade = 1 - soft(seg(c.out, 0, 0.3));
    if (c.after < 0.3 && fade > 0) s.put("nimbus", p[0], Math.max(p[1], c.k > 0.85 ? DECK + 0.62 : 0), p[2], { s: 1.15 * fade * (1 - soft(seg(c.after, 0, 0.24))) + 0.001, sz: 1 + 0.5 * on * (1 - seg(c.k, 0.7, 1)), ry: Math.atan2(n[0] - p[0], Math.max(0.4, n[2] - p[2])) * on });
    // Little ones of it hang where it has been.
    if (fade > 0) for (let i = 0; i < 9; i++) { const k = 0.34 + i * 0.06, q = seg(c.k + c.after * 0.4, k + 0.02, k + 0.12) * (1 - seg(c.k + c.after * 0.4, k + 0.22, k + 0.32)); if (q > 0) { const a = bolt(c, k); s.put("nimbus", a[0] + 0.5 * Math.sin(i * 2.6), a[1] - 0.3 + 0.12 * osc(c.now, 0.3, i * 0.2), a[2], { s: (0.2 + 0.09 * ((i * 5) % 3)) * pop(q) * fade, ry: i * 1.7 }); } }
    if (on > 0 && !c.after && !c.off) for (let i = 0; i < 8; i++) { const q = (c.t * 3.2 + i * 0.29) % 1; s.put("dash", p[0] + (i % 2 ? 1 : -1) * (2 + 1.7 * Math.abs(osc(i * 0.41, 1))), p[1] + 1.2 + 2.6 * osc(i * 0.67, 1), p[2] + 5 - 14 * q, { ry: 1.5708, sx: 5, s: 1.4 }); }
  },
  wait: (c) => {
    const n = Math.floor(c.now * 9), b = 1 - 0.07 * Math.max(0, osc(c.now, 0.8));
    horn(c, 0, b);
    c.s.put("nimbus", 0, DECK + 1.4 + 0.18 * osc(c.now, 0.5), 3.4, { s: 1.15, ry: 0.15 * osc(c.now, 0.3) });
    // It can hardly wait.
    if (n % 13 < 4) c.s.put("dash", 0.9 * (n % 2 ? 1 : -1), DECK + 2.5, 1.8, { ry: 1.5708, s: 1.3 });
  },
  eye: (k) => ({ back: 12 + 1.5 * Math.sin(Math.PI * k), up: 2.2 + 1.2 * k, yaw: 0.5 * Math.sin(Math.PI * Math.min(1, k * 1.2)), high: 1.0, ahead: 5 }),
};

// She has herself drawn by somebody who would sooner not: a carp, that has to leap when the fan says so, over a whole island.
const LEAPS = [0, 0.17, 0.33, 0.71, 0.84, 0.945, 1], CALM = LEAPS.length - 2; // where each begins, as a share of the way; the last bit before the landing is swum
// Which leap that is, and how far into it.
const leapAt = (u: number): [number, number] => { const q = clamp(u, 0, 1 - 1e-6), i = LEAPS.findLastIndex((a) => q >= a); return [i, (q - LEAPS[i]) / (LEAPS[i + 1] - LEAPS[i])]; };
// Where on the way, how high there, and how steeply up; the third leap is the great one.
const vault = (z: number) => { const [i, q] = leapAt(z / LEAP), H = i === CALM ? 0 : i === 2 ? 11.5 : 4.4; return { y: H * Math.sin(Math.PI * q), up: Math.atan((Math.PI * H * Math.cos(Math.PI * q)) / ((LEAPS[i + 1] - LEAPS[i]) * LEAP)) }; };
const TOW = 6.4;
// It never swims right before the tub, but to the side of it that one sees, and changes over in the great leap.
const beside = (k: number) => -3 * soft(seg(k, 0.02, 0.16)) + 6 * soft(seg(k, 0.48, 0.66));
const fishAt = (c: Ctx, k: number) => {
  const z = tubAt(k) + TOW, v = vault(Math.min(z, LEAP)), [x, ry] = c.lane(Math.min(z, LEAP)), by = soft(seg(z, LEAP - 9, LEAP + TOW)); // before the pier it turns aside
  // At the top of the great one it looks round at her: must I?
  const [i, e] = leapAt(Math.min(z, LEAP) / LEAP), ask = i === 2 ? soft(seg(e, 0.14, 0.4)) * (1 - soft(seg(e, 0.6, 0.84))) : 0;
  const off = beside(k), lean = Math.atan((beside(k + 0.02) - off) / (0.02 * LEAP));
  return { x: x + (off + 8 * by) * c.away, y: v.y - 1.15, z: z - 5 * by, ry: ry + (1.3 * by + lean * (1 - by)) * c.away + 2.6 * ask * -c.away, up: v.up * (1 - by) * (1 - ask) };
};
// From one landing to just before the next: it is she who jumps over, not the tub.
const tubAt = (k: number) => 3.3 + (LEAP - 6.7) * (0.3 * soft(k) + 0.7 * k);
const rope = (c: Ctx, a: P3, b: P3, sag: number) => { const n = 7, p = (q: number): P3 => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q - sag * 4 * q * (1 - q), a[2] + (b[2] - a[2]) * q]; for (let i = 0; i < n; i++) c.s.beam("thread", p(i / n), p((i + 1) / n), 0.85); };
// The tub, the fish and what ties them. What the fish thinks of it hangs over its head.
const turned = (p: P3, ry: number, rx: number, a: P3): P3 => { const y = a[1] * Math.cos(rx) - a[2] * Math.sin(rx), z = a[1] * Math.sin(rx) + a[2] * Math.cos(rx); return [p[0] + a[0] * Math.cos(ry) + z * Math.sin(ry), p[1] + y, p[2] - a[0] * Math.sin(ry) + z * Math.cos(ry)]; };
const team = (c: Ctx, tub: [P3, number, number], f: { x: number; y: number; z: number; ry: number; up: number }, sulk: number, cry = 0) => {
  const { s } = c, [p, ry, rx] = tub, cs = Math.cos(f.ry), sn = Math.sin(f.ry), wag = 0.13 * osc(c.now, 1.5);
  s.put("tub", ...p, { ry, rx, s: 1.12, rz: 0.04 * osc(c.now, 0.5) }).put("koi", f.x, f.y, f.z, { ry: f.ry - 1.5708 + wag, rz: f.up, s: 1.75 });
  const tie: P3 = [f.x - 0.4 * sn, f.y + 1.9, f.z - 0.4 * cs], bow: P3 = turned(p, ry, rx, [0, 1.0, 1.66]);
  rope(c, bow, tie, 0.5 * sulk + 0.1);
  if (cry) for (let i = 0; i < 3; i++) { const q = (c.now * 1.1 + i / 3) % 1; s.put("drop", f.x + (i - 1) * 1.1 * (0.5 + q) + 2 * sn, f.y + 3 + 1.5 * q - 1.4 * q * q, f.z + 2 * cs, { ry: Math.PI, s: 5 * Math.sin(Math.PI * q) * cry, rz: (i - 1) * 0.5 }); }
};
const tubOf = (c: Ctx, k: number): [P3, number, number] => {
  const z = tubAt(k), v = vault(z), [x, ry] = c.lane(z), fly = seg(v.y, 0.7, 1.6);
  return [[x, Math.max(0.12 + bob(c), v.y - 0.5), z], ry + 0.7 * Math.atan(beside(k) / TOW) * c.away, -v.up * 0.6 * fly];
};
const caus: Ride = {
  secs: 5.2,
  back: [0.4, 1.0],
  hear: (c) => { const q = (k: number) => { const [i, e] = leapAt(tubAt(k) / LEAP); return i * 2 + (i < CALM && e > 0.12 ? 1 : 0) + (i < CALM && e > 0.88 ? 1 : 0); }; if (c.k !== c.was && q(c.k) > q(c.was)) c.fx("splash", 0.34, 0.85 + 0.1 * (q(c.k) % 2)); if (hit(c, 0.02)) c.fx("clang", 0.25, 1.6); },
  who: (c) => {
    const [p, ry, rx] = tubOf(c, c.k), on = seg(c.k, 0, 0.05) * (1 - seg(c.k, 0.95, 1)), v = vault(tubAt(c.k)), air = seg(v.y, 1.5, 4), end = seg(c.k, 0.95, 1), whip = Math.max(0, osc(c.t, 1.05));
    // At the top of it there is nothing under the feet for a moment.
    return { x: p[0] + (c.dx - p[0]) * end, y: DECK * (1 - on) + (p[1] + 0.06 + 0.55 * air * (v.up < 0.3 ? 1 : 0.4)) * on + 1.2 * Math.sin(Math.PI * end), z: p[2] + (LEAP - p[2]) * end, ry, rx: rx * on, hip: 0.12 * (1 - air) * on, l: [0.3, 0, 0.16], r: [-0.3, 0, -0.14], lean: 0.12 * on, L: [0.36, 0.42, -0.12], R: [-0.66, 0.86 + 0.2 * whip, 0.2 + 0.36 * (1 - whip)], eye: "star", mouth: "shout" };
  },
  held: ({ s }, h) => void s.on(h, "R", "fan", 0, 0, 0, { s: 1.7, c: GOLD }),
  draw: (c) => {
    if (c.off && !c.after) return team(c, tubOf(c, c.k), fishAt(c, c.k), 0.4);
    if (c.after > 0) {
      // Let off at last, it leaps for itself, round about where it had to.
      const q = soft(seg(c.after, 0.6, 2.6)), a = c.now * 0.7, up = Math.max(0, Math.sin(a * 2)), f = fishAt(c, c.k), X = c.lane(LEAP * 0.6)[0] - 4 * c.away + 5 * Math.sin(a), Z = LEAP * 0.6 + 6 * Math.cos(a);
      const tub = tubOf(c, c.k), by = soft(seg(c.after, 0.2, 2));
      c.s.put("tub", tub[0][0] + 3.6 * by * c.away, tub[0][1], tub[0][2] - 1.5 * by, { ry: tub[1] + by, rx: tub[2], s: 1.12 });
      if (q < 1) c.s.put("koi", f.x, f.y - 3 * q, f.z + 5 * q, { ry: f.ry - 1.5708, rz: f.up, s: 1.75 });
      else c.s.put("koi", X, -2.6 + 6 * up, Z, { ry: a, rz: 0.9 * Math.cos(a * 2), s: 1.75 + 0.9 * seg(c.after, 4, 8) });
      return;
    }
    const f = fishAt(c, c.k), w = fishAt(c, c.was), b = tubOf(c, c.k), a = tubOf(c, c.was);
    team(c, b, f, 1);
    if (f.y > -0.35 !== w.y > -0.35) (c.wet(f.x, f.z + 1.2, 2.4, 30), c.wet(f.x, f.z - 0.6, 1.6, 14));
    if (b[0][1] > 0.6 !== a[0][1] > 0.6) c.wet(b[0][0], b[0][2], 2, 22);
    if (b[0][1] < 0.6 && Math.floor(c.t * 8) !== Math.floor((c.t - (c.k - c.was) * 5.2) * 8)) c.wet(b[0][0], b[0][2] - 1.2, 1, 5);
    // Where it went in and out there are rings of drops that hang on the way.
    for (let i = 0; i < CALM; i++) for (const e of [0, 1]) {
      const z = (LEAPS[i] + (LEAPS[i + 1] - LEAPS[i]) * (0.08 + 0.84 * e)) * LEAP, q = (f.z - z) / 5;
      if (q > 0 && q < 1 && (z < REACH - 1 || z > GAP + 2)) s_crown(c, z, q, i + e);
    }
  },
  wait: (c) => team(c, [[0, 0.12 + bob(c), 3.3], 0, 0], { x: 0.5, y: -1.0 + 0.12 * osc(c.now, 0.5), z: 3.3 + TOW - 0.6, ry: 0.5 + 0.16 * osc(c.now, 0.35), up: 0.05 * osc(c.now, 0.5, 0.2) }, 1, 1),
  // Between the two of them.
  sees: (c) => { const [p] = tubOf(c, c.k), f = fishAt(c, c.k), q = 0.42 * soft(seg(c.k, 0.02, 0.14)) * (1 - soft(seg(c.k, 0.8, 0.96))); return [p[0] + (f.x - p[0]) * q, p[1] + (f.y - p[1]) * q, p[2] + (f.z - p[2]) * q]; },
  eye: (k) => ({ back: 19, up: 3.2, yaw: 0.85 * Math.sin(2 * Math.PI * k), high: 1.8, ahead: 4 }),
  // The fish well ahead of her and the rope tight.
  still: { at: 0.395, to: 0.435, turn: 2.5, eye: (q) => ({ back: 16, up: 2.4, yaw: -0.3 + 0.26 * q, high: 1.4, ahead: 4 }) },
};
const s_crown = (c: Ctx, z: number, q: number, i: number) => void c.s.put("crown", c.lane(z)[0], -0.1, z, { s: 0.8 + 1.5 * out(q), sy: (2.1 * Math.sin(Math.PI * q ** 0.8)) / (0.8 + 1.5 * out(q)), ry: i });

// Who waits at the end of it: the boatman, the friend from the swing, two who sell and two who live there.
const CROWD: [number, number, Look, boolean][] = [[-2.9, 3.6, BOATMAN, true], [2.7, 3.3, FRIEND, false], [-4.9, 9.1, castOf("売る")[1] ?? castOf("作る")[0], true], [0, 9.5, castOf("作る")[1], false], [-1.4, 5.2, castOf("待つ")[1], false], [4.7, 5, castOf("笑う")[1], true]];

export const RIDES: Record<FormId, Ride> = { dic, masu, te, ta, nai, tai, pot, vol, imp, ba, ren, pass, caus };

// ---- The whole way ----
export type Sounds = { fx: (name: string, k: number, rate?: number, wait?: number) => void; twang: (midi: number, k: number) => void; light: (to: "shima" | "yoi" | "hanabi", T: number) => void };
const EARLY = 0.45, UNDER = new Set<FormId>(["te", "nai", "ta", "masu", "vol", "pass"]); // under a beam, a roof, wings: one has to come in low and from behind
const ON = 0.06; // so much of the way is behind one as soon as one sits
const WAIT = 10; // so many secs one has for the word of the second island
const FLY = 1.1; // so long he is glad to be there, before the glass goes up
const HOME = 3.2; // and so long the way back over everything takes, till all of it is in one picture
const SONG = FLY + HOME - 0.2; // then the song begins that has been said on the way
const LONGEST = 0.9; // so long a firework climbs
// On which beat it opens, how far to the right of the market, how high, how far along the way (of 1), how big, which colour. All go
// up before the dark side of the mountain. The first of all, on the last chord, is the word that was said last.
const SHOW: [number, number, number, number, number, number][] = [[18, 44, 26, 1.12, 11, 2], [19, -30, 34, 1.14, 11, 5], [20, 46, 30, 1.12, 12, 4], [22, 34, 44, 1.12, 15, 3], [23, 3, 50, 1.14, 16, 6], [24, 38, 56, 1.12, 16, 5], [25, 18, 58, 1.14, 18, 2], [26, 4, 44, 1.12, 14, 6]];
const RING = 12.9; // the lanterns round an island at the end: how far from its middle
const THROWN: Record<FormId, "roll" | "glide" | "twirl" | "stride"> = { ren: "roll", tai: "roll", caus: "roll", pot: "glide", pass: "glide", imp: "glide", masu: "twirl", dic: "twirl", vol: "twirl", te: "stride", ta: "stride", nai: "stride", ba: "stride" };
type Leg = { two: FormId[] | null; both: boolean; went: FormId | null; sd: 1 | -1; k: number; was: number; t: number; after: number; open: number; since: number; left: boolean; gone: number; dyed: number; lead: number }; // both: of the two islands it passes the word of the second has been said as well; lead: for so long it had been opening before anybody came aboard; dyed: how many of the islands it passes have their colours; left: it goes on by itself, and has for so long
export class Tabi {
  readonly gunto: Gunto;
  private co: Company;
  private s: Show;
  private birds: Cranes;
  private flying: Bird[] = [];
  private legs: Leg[];
  private pier: { x: number; z: number }[]; // the middle of its front edge
  private look: Look;
  private now = 0;
  // Whoever goes: at which pier, and where, as it is counted from there.
  private i = 0;
  private x = 0;
  private z = -5;
  private ry = 0;
  private v = 0;
  private steps = 0;
  private riding = false;
  private P = new THREE.Vector3();
  private L = new THREE.Vector3();
  private set = false;
  private garland: Garland;
  private white = 0;
  private shrink = 1;
  private sight = 190;
  loud = 1; // less while somebody is listened to
  onLand: ((i: number) => void) | null = null; // he has come to that pier
  onGo: ((i: number, f: FormId) => void) | null = null; // and leaves it, that way
  private eye: Required<Eye> = { back: 13, up: 5.4, yaw: 0, high: 1.6, ahead: 7, track: 0 };
  constructor(private e: Engine, private bits: Bits, plots: Plot[], paper: THREE.Texture, private snd: Sounds, readonly uta: Uta) {
    const lane: Place[] = plots.map((_, i) => ({ x: mid(i) + sideOf(i) * OUT, z: -i * GAP, flip: -sideOf(i) }));
    this.gunto = new Gunto(e, plots, paper, bits, (name, k, rate, wait) => snd.fx(name, k * this.loud, rate, wait), lane);
    this.gunto.reach = 150;
    // Nothing has been said yet; only the one that one sets out from has its colours, and shows them by night like the rest.
    for (let i = 0; i < plots.length; i++) this.gunto.blank(i);
    this.gunto.list[0].dye.z = 99;
    this.gunto.glass = (dt, P, L) => this.glass(dt, P, L);
    this.pier = lane.map((p, i) => ({ x: mid(i) + sideOf(i) * SIDE, z: p.z - AHEAD }));
    this.legs = plots.slice(1).map(() => ({ two: null, both: false, went: null, sd: 1, k: 0, was: 0, t: 0, after: 0, open: 0, since: 0, left: false, gone: 0, dyed: 0, lead: 0 }));
    this.co = new Company(e, SHAPES, 22);
    this.s = new Show(this.co);
    this.look = castOf("行く")[0];
    const n = plots.length - 1, last = this.pier[n];
    this.garland = new Garland(e, bits, this.gunto.list.slice(1), [last.x, DECK + 4, last.z - 3]);
    this.birds = new Cranes(e, 12, paper, 1);
    this.gunto.group.add(this.co.group, this.birds.mesh, this.garland.group);
  }
  // ---- What is asked and what is said ----
  offer(i: number, two: FormId[]) {
    this.legs[i].two = two;
  }
  // On the way over two islands the word of the second one has been said, too.
  also(i: number) {
    this.legs[i].both = true;
  }
  pace: "go" | "wait" | "hold" = "go"; // up there while it is asked for: the time nearly stands still, and does so quite while somebody is speaking
  onLate: (() => void) | null = null; // and has gone by without a word
  asked = 99; // the island whose word is asked for: those after it don't show their flags yet, or one would read the wrong one
  readonly rides = RIDES;
  private lag = 0; // how much of the standing still one has got into
  take(i: number, f: FormId) {
    const l = this.legs[i];
    if (!l || l.went || !l.two) return;
    l.went = f;
    l.sd = l.two[1] === f ? -1 : 1;
  }
  // That isn't one of them, or isn't a word at all.
  shake() {
    this.no = 0.9;
  }
  private no = 0;
  private hurry = 1;
  get at() {
    return { i: this.i, riding: this.riding, z: this.z };
  }
  private base(i: number) {
    const p = this.pier[i];
    return new THREE.Matrix4().makeRotationY(Math.PI).setPosition(p.x, 0, p.z);
  }
  private world(i: number, p: P3): P3 {
    const a = this.pier[i];
    return [a.x - p[0], p[1], a.z - p[2]];
  }
  // Which pier the way from this one leads to.
  private next(i: number) {
    const f = this.legs[i]?.went;
    return Math.min(i + (f ? hopsOf(f) : 1), this.pier.length - 1);
  }
  private ctx(i: number, at: P3 = [0, 0, 0]): Ctx {
    const l = this.legs[i], dx = -(this.pier[this.next(i)].x - this.pier[i].x), sd = l.sd;
    LEAP = REACH + GAP * (this.next(i) - i - 1);
    const go = (p: P3): P3 => this.world(i, [p[0] + at[0], p[1] + at[1], p[2] + at[2]]);
    // Away from the side it lay at, and over to the next pier; where that is the one after, past the one between.
    const far = this.next(i) - i > 1, half = LEAP / 2, via = far ? -(this.pier[i + 1].x - this.pier[i].x) : 0;
    const bend = (q: number, a: number, b: number, u: number, v: number) => (2 * q ** 3 - 3 * q * q + 1) * a + (q ** 3 - 2 * q * q + q) * u + (3 * q * q - 2 * q ** 3) * b + (q ** 3 - q * q) * v;
    const aside = (z: number) => sd * BERTH * (1 - soft(seg(z, 0.5, REACH * 0.62))) + (far ? (z < half ? bend(seg(z, 0, half), 0, via, 0, dx / 2) : bend(seg(z, half, LEAP - 1), via, dx, dx / 2, 0)) : dx * soft(seg(z, LEAP * 0.2, LEAP - 1)));
    return {
      s: this.s, k: l.k, was: l.was, t: l.t, after: l.after, now: this.now, fin: this.fin?.t ?? 0, off: l.left, out: soft(seg(l.gone, 0, 0.8)), away: sideOf(this.next(i)), sd, dx, lead: l.lead,
      lane: (z) => [aside(z), Math.atan((aside(z + 0.3) - aside(z - 0.3)) / 0.6)],
      bird: (b) => {
        const [x, y, z] = go([b.x ?? 0, b.y ?? 0, b.z ?? 0]);
        this.flying.push(newBird({ ...b, x, y, z, size: (b.size ?? 1) * this.shrink }));
      },
      wet: (x, z, k = 1, n = 0) => {
        const p = go([x, 0.2, z]);
        this.e.ripple(p[0], p[2], k);
        if (n) this.bits.burst(p, n, 3.4, [0.88, 0.95, 1], { kind: 0, size: 0.14, life: 0.8, k: 0.9, r: 0.5, v: [0, 3.4, 0] });
      },
      glow: (p, n, speed, c, o) => this.bits.burst(go(p), n, speed, c, o),
      flash: (k) => l.left || (this.white = Math.max(this.white, k)),
      fx: (name, k, rate, wait) => this.snd.fx(name, k * this.loud, rate, wait),
      twang: (midi, k) => this.snd.twang(midi, k * (0.4 + 0.6 * this.loud)),
    };
  }
  // ---- The end of it ----
  // Everything one has come by is seen from above; and then the song that has been said on the way goes along it once more, from
  // island to island, each of which lights up at its word.
  private fin: { t: number; P: THREE.Vector3; L: THREE.Vector3; sung: boolean } | null = null;
  private sky: Hanabi | null = null;
  private when = -99; // on which beat of the song it is; long before 0 as long as there is none
  last = { word: "", ends: 0 }; // what the first fireworks write, and how many kana of it are the ending
  onWord: ((slot: number) => void) | null = null;
  onSung: (() => void) | null = null; // and all of it
  finish() {
    if (this.fin) return;
    this.fin = { t: 0, P: this.P.clone(), L: this.L.clone(), sung: false };
    this.sight = this.gunto.reach = 620;
    this.gunto.group.add((this.sky = new Hanabi(this.e)).mesh);
  }
  // Once more, from just before the first word.
  encore() {
    if (!this.fin) return;
    this.uta.stop();
    this.fin.t = SONG - 1.2;
    this.fin.sung = false;
    this.when = -99;
  }
  // Whoever has seen enough of it sees only how it ends.
  cut() {
    const f = this.fin;
    if (!f || this.when > BEATS) return;
    this.uta.stop();
    if (!f.sung) this.garland.hang(this.uta.line(), this.uta.own, 0);
    f.sung = true;
    f.t = SONG + (BEATS - 1.8) * this.uta.spb;
    this.when = -99;
    this.garland.skip(BEATS - 1.8);
  }
  // To the island whose word is asked for again; and back.
  visit(slot: number | null) {
    this.guest = slot;
    this.white = 1;
  }
  private guest: number | null = null;
  private since = 0; // how far it had got when the time began to stand still
  // A word that was missing has been said after all: its island gets its colours, and it belongs to the song.
  mend(slot: number, f: FormId) {
    this.gunto.dye(slot + 1);
    if (STANDS.has(f)) this.gunto.grow(slot + 1, [f], true);
  }
  get singing() {
    return this.when > -1 && this.when < BEATS + 3;
  }
  // Where the word of that island is to be read.
  over(slot: number): P3 {
    const l = this.gunto.list[slot + 1];
    return [l.x, 13.5, l.z];
  }
  private feast(dt: number) {
    const f = this.fin;
    if (!f) return;
    f.t += dt;
    const { uta } = this, was = this.when, n = this.pier.length - 1, len = n * GAP;
    if (!f.sung && f.t > FLY && (!uta.ready() || f.t > SONG - 1.6)) {
      f.sung = true;
      this.garland.hang(uta.line(), uta.own, 0);
      uta.play(SONG - f.t);
    }
    // What is seen goes by what is heard.
    const heard = f.sung ? uta.beat : null;
    if (heard !== null) {
      const off = SONG + heard * uta.spb - f.t;
      f.t += Math.abs(off) > 0.8 ? off : off * Math.min(1, 5 * dt);
    }
    const now = (this.when = f.sung ? (f.t - SONG) / uta.spb : -99), hit = (beat: number) => was < beat && now >= beat;
    uta.swell(now);
    for (let i = 0; i < n; i++) if (hit(i * SLOT)) this.onWord?.(i);
    if (hit(BEATS + 7)) this.onSung?.();
    const side = (x: number) => this.pier[n].x + x * (this.e.cam.aspect > 1 ? 1.8 : 1);
    const shoot = (x: number, y: number, z: number, r: number, o: Parameters<Hanabi["shoot"]>[2] = {}) => {
      const rise = this.sky!.shoot([x, y, z], r, o);
      this.snd.fx("hyu", 0.2, 0.94 + Math.random() * 0.2);
      this.snd.fx("boomL", 0.3, o.sign ? 0.8 : 1.05 + Math.random() * 0.2, rise + 0.1);
      this.snd.fx("crackle", 0.18, 1, rise + 0.7);
    };
    const early = LONGEST / uta.spb;
    if (hit(BEATS - early)) {
      // All of it high up beside the moon: the kanji in gold, a little later the rest below, and what the form has made of it in pink.
      const { word, ends } = this.last, wide = this.e.cam.aspect > 1, m = /^[一-龯々]*/.exec(word)![0].length || 1, head = [...word.slice(0, m)], rest = [...word.slice(m)];
      const X = this.pier[n].x + (wide ? 34 : 6), Z = -len * 1.13, [high, low, big, small] = wide ? [51, 37.5, 9, 5.5] : [64, 48.5, 12.5, 7], r = big / Math.max(1, 0.75 * m), q = Math.min(small, 40 / rest.length);
      head.forEach((sign, i) => shoot(X + (i - (m - 1) / 2) * 2 * r, high, Z, r, { sign, bare: m > 1, hue: 5, rise: LONGEST }));
      rest.forEach((sign, i) => this.sky!.shoot([X + (i - (rest.length - 1) / 2) * 1.8 * q, low, Z], q, { sign, bare: true, hue: i >= rest.length - ends ? 2 : 5, rise: LONGEST + 0.4 + 0.07 * i }));
    }
    SHOW.forEach(([beat, x, y, z, r, hue], i) => hit(beat - early) && shoot(side(x), y, -len * z, r, { hue, rise: LONGEST, weep: i % 4 === 3 }));
    if (now > BEATS + 9 && Math.floor(now / 3) !== Math.floor(was / 3)) {
      shoot(side(40 * Math.random()), 38 + Math.random() * 22, -len * (1.1 + 0.05 * Math.random()), 12 + Math.random() * 6, { hue: 2 + Math.floor(Math.random() * 5), rise: LONGEST });
    }
    this.sky!.flush();
  }
  // ---- One moment ----
  step(dt: number) {
    this.now += dt;
    this.feast(dt);
    this.uta.step(this.loud < 1);
    this.no = Math.max(0, this.no - dt);
    this.going(dt);
    this.draw();
    if (this.white > 0) {
      this.white = this.white < 0.02 ? 0 : this.white * Math.exp(-9 * dt);
      this.e.lens.fade = Math.max(this.white * 0.75, 0);
      this.e.lens.fadeC.setRGB(1, 0.98, 0.94);
    }
    // While colours spread all else is a little darker for a moment.
    if (this.held > 0) {
      this.held = Math.max(0, this.held - dt / 0.85);
      this.e.lens.exp = 1 - 0.3 * Math.sin(Math.PI * clamp(this.held, 0, 1) ** 1.6);
    }
    this.gunto.shown = this.fin ? 99 : this.asked;
    this.gunto.step(dt);
  }
  private held = 0;
  private going(dt: number) {
    for (const [i, l] of this.legs.entries()) {
      const far = l.went ? hopsOf(l.went) : 0;
      if (l.dyed < (l.went === "dic" ? 0 : l.both ? far : Math.min(far, 1)) && (l.left || (this.riding && i === this.i && l.k * far > (RIDES[l.went!].dyes ?? 0.2) + 0.75 * l.dyed))) {
        // The word has been said: its island takes on its colours as one comes by, and what was said stands there too. One that nobody said stays white.
        this.gunto.dye(i + ++l.dyed);
        this.held = 1;
        if (STANDS.has(l.went!)) this.gunto.grow(i + l.dyed, [l.went!], true);
      }
      l.was = l.k;
      if (l.left) l.gone += dt;
      if (l.left && l.k < 1) (l.t += dt), (l.k = Math.min(1, l.k + dt / RIDES[l.went!].secs));
      if (l.k >= 1) l.after += dt;
      if (l.two) l.open += dt;
      if (l.went) l.since += dt;
    }
    // Whoever has said more already is quicker on the way.
    let ahead = 0;
    for (let j = this.next(this.i); this.legs[j]?.went; j = this.next(j)) ahead++;
    const last = this.next(this.i) === this.pier.length - 1 ? 1.35 : 1; // nobody is asked anything any more
    this.hurry = near(this.hurry, Math.max(last, 1 + 0.4 * Math.min(ahead, 2)), 3, dt);
    dt *= this.hurry;
    const l = this.legs[this.i];
    if (this.fly) return this.flight(dt);
    if (this.riding) {
      const r = RIDES[l.went!], n = this.next(this.i);
      // While it is asked for the word of the second island, the time nearly stands still before it.
      const S = r.still, ask = S && this.pace !== "go";
      this.lag = near(this.lag, ask && l.k > S.at - 0.05 ? 1 : 0, ask ? 6 : 9, dt);
      if (this.lag < 0.9) this.since = l.k;
      if (S) dt *= 1 + (((S.to - Math.min(this.since, S.at)) * r.secs) / WAIT / (this.pace === "hold" ? 8 : 1) - 1) * this.lag;
      if (ask && l.k >= S.to && this.pace === "wait") (this.pace = "go"), this.onLate?.();
      // Whoever has said the next one already doesn't wait to be there: off this, and through the air onto that.
      if (this.legs[n]?.went && l.t > (ahead > 1 ? 0.55 : 0.95) && l.k > (FAR.has(l.went!) ? 0.56 : 0) && l.k < 0.9) return this.jump(n);
      l.t += dt;
      l.k = Math.min(1, l.k + dt / r.secs);
      r.hear(this.ctx(this.i));
      if (l.k >= 1) {
        this.riding = false;
        this.i = n;
        this.onLand?.(this.i);
        this.x = 0;
        this.z = -LONG + EDGE;
        this.v = PACE;
        this.ry = 0;
      }
      return;
    }
    // On the pier: to its end, and off it on the side that was asked for.
    const go = l?.went, to = go ? (this.z < -3.4 ? { x: 0, z: -2.6 } : { x: l.sd * BERTH, z: -0.7 }) : { x: 0, z: l ? -2 : 1.4 };
    const dx = to.x - this.x, dz = to.z - this.z, d = Math.hypot(dx, dz);
    if (go && this.z >= -3.4 && d < 0.7) return this.board();
    this.v = near(this.v, go ? PACE : clamp(d * 4, 0, PACE), 7, dt);
    const s = Math.min(d, this.v * dt);
    if (d > 1e-3) (this.x += (dx / d) * s), (this.z += (dz / d) * s);
    const face = go || d > 0.4 ? Math.atan2(dx, dz) : Math.PI;
    this.ry = near(this.ry, face, 10, dt);
    this.steps += s * 0.21;
  }
  private board() {
    this.riding = true;
    this.onGo?.(this.i, this.legs[this.i].went!);
    // The evening comes while one is on the way, and then the night.
    const q = this.i / this.legs.length;
    if (this.dusk < 1 && q > 0.1) (this.dusk = 1), this.snd.light("yoi", 6);
    if (this.dusk < 2 && q > 0.45) (this.dusk = 2), this.snd.light("hanabi", 7);
  }
  private dusk = 0;
  // ---- From one thing onto the next, over whatever lies between ----
  private fly: { t: number; T: number; from: P3; off: FormId } | null = null;
  // How one sits on that, as soon as one is on it.
  private aboard(i: number) {
    const l = this.legs[i], { k, was, t } = l, r = RIDES[l.went!];
    (l.k = l.was = ON), (l.t = ON * r.secs);
    const p = r.who(this.ctx(i));
    (l.k = k), (l.was = was), (l.t = t);
    return p;
  }
  private jump(n: number) {
    const l = this.legs[this.i], p = RIDES[l.went!].who(this.ctx(this.i)), a = this.world(this.i, [p.x!, p.y!, p.z!]);
    l.left = true;
    this.riding = false;
    this.i = n;
    const b = this.pier[n], from: P3 = [b.x - a[0], a[1], b.z - a[2]], far = Math.hypot(from[0], from[2]);
    this.fly = { t: 0, T: clamp(far / 40, 0.62, 1.05), from, off: l.went! };
    (this.x = from[0]), (this.z = from[2]);
    this.snd.fx("hyu", 0.3 * this.loud, 1.5);
    this.snd.fx("gust", 0.3 * this.loud, 1.4);
    this.bits.burst([a[0], a[1] + 0.4, a[2]], 26, 5, [1, 0.86, 0.5], { kind: 1, size: 0.2, life: 0.7, k: 1.8, r: 0.5 });
    this.onLand?.(n);
  }
  private flight(dt: number) {
    const f = this.fly!, l = this.legs[this.i];
    f.t += dt;
    // Where something has to open first, it does so in time.
    if (f.T - f.t < EARLY) (l.lead = EARLY - Math.max(0, f.T - f.t)), (l.t = 1e-4);
    const q = this.aloft();
    this.x = q.x!;
    this.z = q.z!;
    const w = this.world(this.i, [q.x!, q.y! + 0.8, q.z!]);
    this.bits.burst(w, 3, 0.8, [1, 0.84, 0.44], { kind: 1, size: 0.2, life: 0.9, k: 1.9, r: 0.35 });
    if (f.t < f.T) return;
    this.fly = null;
    l.k = l.was = ON;
    l.t = ON * RIDES[l.went!].secs;
    this.bits.burst(w, 30, 6, [1, 0.8, 0.4], { kind: 1, size: 0.22, life: 0.6, k: 2, r: 0.8 });
    this.snd.fx("wood", 0.4 * this.loud, 0.9);
    this.board();
    RIDES[l.went!].hear({ ...this.ctx(this.i), was: 0 });
  }
  // Each throws one off in its own way: over and over, flat on the air like a bird, round like a top, or in one long stride.
  private aloft(): Partial<Pose> {
    const f = this.fly!, q = clamp(f.t / f.T, 0, 1), to = this.aboard(this.i), b: P3 = [to.x!, to.y!, to.z!], a = f.from, e = 0.5 * q + 0.5 * soft(q), how = THROWN[f.off];
    const v = UNDER.has(this.legs[this.i].went!) ? Math.min(1, q / 0.8) : q;
    const x = a[0] + (b[0] - a[0]) * e, z = a[2] + (b[2] - a[2]) * e;
    const y0 = a[1] + (b[1] - a[1]) * (0.5 * v + 0.5 * soft(v)) + ((how === "roll" ? 4.4 : how === "stride" ? 2.4 : 3.4) + 0.12 * Math.hypot(a[0] - b[0], a[2] - b[2])) * 4 * v * (1 - v);
    // Over the planks, not through them.
    const over = soft(seg(z, -LONG - 2.5, -LONG)) * (1 - soft(seg(z, 0.2, 1.6))), y = Math.max(y0, y0 + (DECK + 0.3 - y0) * over);
    const way = Math.atan2(b[0] - a[0], b[2] - a[2]), up = Math.sin(Math.PI * q), face = Math.atan2(this.pier[this.i].x - this.P.x - x, this.pier[this.i].z - this.P.z - z), d = Math.atan2(Math.sin(face - way), Math.cos(face - way)), us = clamp(d, -2.6, 2.6) * soft(seg(q, 0.02, 0.22)) * (1 - soft(seg(q, 0.72, 0.98))); // us: how far round it is to who looks on
    if (how === "glide") {
      // Head first, arms wide, and upright again just before.
      const flat = soft(seg(q, 0.04, 0.26)) * (1 - soft(seg(q, 0.62, 0.92))), c = 0.72 * SIZE, rx = 1.25 * flat;
      return { x: x - c * Math.sin(rx) * Math.sin(way), y: y + c * (1 - Math.cos(rx)), z: z - c * Math.sin(rx) * Math.cos(way), ry: way + 0.34 * us, hy: 0.42 * us, rx, hx: -0.6 * flat, rz: 0.25 * Math.sin(q * 9) * flat, l: [0.12, 0, -0.1 * flat], r: [-0.12, 0, -0.1 * flat], L: [0.72, 0.86, 0.05], R: [-0.72, 0.86, 0.05], eye: "happy", mouth: "open" };
    }
    if (how === "twirl") return { x, y, z, ry: way + 6.283 * soft(seg(q, 0.05, 0.85)), l: [0.14 + 0.26 * up, 0.12 * up, 0], r: [-0.14 - 0.26 * up, 0.12 * up, 0], L: [0.5, 0.95 + 0.1 * up, 0.05], R: [-0.5, 0.95 + 0.1 * up, 0.05], eye: "happy", mouth: "open" };
    if (how === "stride") return { x, y, z, ry: way + 0.45 * us, hy: 0.43 * us, lean: 0.16 * up, l: [0.12, 0.2 * up, 0.62 * up], r: [-0.12, 0.26 * up, -0.6 * up], L: [0.36, 0.72, -0.46 * up], R: [-0.36, 0.82, 0.5 * up], eye: "wide", mouth: "open" };
    // A wheel with arms and legs wide, her face to us all the way round; it is the middle of the body that it turns about, not the feet.
    const turn = 6.283 * soft(seg(q, 0.12, 0.8)) * -sideOf(this.i + 1), wide = Math.sin(Math.PI * seg(q, 0.04, 0.9)) ** 0.6, c = 0.72 * SIZE, ry = way + us;
    return { x: x + c * Math.sin(turn) * Math.cos(ry), y: y + c * (1 - Math.cos(turn)), z: z - c * Math.sin(turn) * Math.sin(ry), ry, rz: turn, l: [0.12 + 0.24 * wide, 0.05 * wide, 0], r: [-0.12 - 0.24 * wide, 0.05 * wide, 0], L: [0.3 + 0.44 * wide, 0.62 + 0.26 * wide, 0.06], R: [-0.3 - 0.44 * wide, 0.62 + 0.26 * wide, 0.06], eye: "happy", mouth: "open" };
  }
  // They have known for some time that somebody is coming.
  private market() {
    const n = this.pier.length - 1, { s, now } = this;
    if ((!this.fin && this.pier[n].z < this.P.z - 130) || this.pier[n].z > this.P.z + 24) return;
    s.start(this.base(n));
    s.put("wharf", 0, 0, 0);
    const there = this.i === n, t = now, W = sideOf(n);
    for (const [i, x] of [-4.9, 0, 4.9].entries()) s.put("yatai", x, DECK + 0.01, 8.2 - 0.5 * Math.abs(x) / 4.9, { ry: -0.12 * Math.sign(x), c: [rgb(0x3f7fc4), RED, rgb(0xf0a030)][i] });
    // Lanterns on two cords, from post to post.
    for (const [a, b, m] of [[[-7.5, 0.9], [7.5, 10.6], 13], [[7.5, 0.9], [-7.5, 10.6], 13]] as const) {
      const at = (q: number): P3 => [a[0] + (b[0] - a[0]) * q, DECK + 5.3 - 1.5 * 4 * q * (1 - q), a[1] + (b[1] - a[1]) * q];
      for (let i = 0; i < m; i++) (s.rod(at(i / m), at((i + 1) / m), 0.02, DARK), i && s.put("lampion", ...at(i / m), { s: 1.2, rz: 0.08 * osc(t, 0.4, i * 0.17), ry: i }));
    }
    // Once the glass is off, they let lanterns go, one after another: from far away it is those that show where the market is.
    if (this.fin) for (let i = 0; i < 26; i++) {
      const q = this.fin.t - SONG - (BEATS + 3) * this.uta.spb - i * 0.3, u = 1 - Math.exp(-q * 0.16);
      if (q > 0) s.put("tento", 5.5 * Math.sin(i * 2.4) + 26 * u * osc(i * 0.381, 1) + 1.5 * osc(t, 0.07, i * 0.3), DECK + 3 + 78 * u * (0.7 + 0.3 * Math.abs(osc(i * 0.617, 1))), 7 + 3 * Math.cos(i * 1.7) + 14 * u, { s: (1.2 + 6.4 * soft(seg(q, 0.6, 6))) * pop(seg(q, 0, 0.5)), ry: i, rz: 0.1 * osc(t, 0.2, i * 0.4) });
    }
    const me = s.cast;
    for (const [i, [x, z, look, shy]] of CROWD.entries()) {
      s.cast = [look];
      const q = (t * (1.15 + 0.07 * (i % 3)) + i * 0.37) % 1, up = there && z < 6 ? 1 : 0, wave = 0.12 * osc(t, 1.7, i * 0.3);
      const h = s.one({ ...(up ? jump(q, 0.5) : {}), x: x * -W, z, y: DECK + (up ? 1.7 * q * (1 - q) : 0), ry: Math.PI + 0.12 * x * -W, s: 1.38, hz: 0.1 * osc(t, 0.5, i * 0.3), ...(shy ? { L: [0.42, 0.98 + wave, 0.12] as P3, R: [-0.3, 0.32, 0.34] as P3 } : { L: [0.46, 1.06 + wave, 0.1] as P3, R: [-0.46, 1.06 - wave, 0.1] as P3 }), eye: "happy", mouth: "open" });
      if (look === BOATMAN) s.on(h, "head", "kasa", 0, 0.72, 0, {});
    }
    s.cast = me;
  }
  private draw() {
    const { s, co } = this;
    this.flying.length = 0;
    co.begin();
    s.cast = [this.look];
    s.t = this.now;
    this.pier.forEach((p, i) => {
      if (p.z - REACH - GAP * (this.next(i) - i - 1) > this.P.z + 14 || p.z < this.P.z - this.sight) return;
      s.start(this.base(i));
      const up = this.gunto.list[i].up;
      if (up > 0.25) s.put("pier", 0, -2.6 * (1 - pop(seg(up, 0.25, 0.7))), 0).put("gang", 0, -3 * (1 - pop(seg(up, 0.5, 0.9))), -8.4, { sx: i % 2 ? 1 : -1 });
      const l = this.legs[i], q = this.gunto.list[i].dye;
      // In the end a ring of lanterns goes on round each that has its colours, one after another.
      const word = (this.when - (i - 1) * SLOT) * this.uta.spb; // since it has been sung
      if (this.fin && q.z > 0) {
        const t = (i ? word : this.when * this.uta.spb) + 0.12, W = sideOf(i), n = 13;
        // Dark till then.
        q.w = 1 - 0.72 * soft(seg(this.fin.t, FLY, FLY + 1.5)) * (1 - seg(t, 0, 0.12)) + soft(seg(t, 0, 0.5)) + 0.9 * Math.exp(-2.4 * Math.max(0, t)) * seg(t, 0, 0.12);
        for (let j = 0; j < n; j++) {
          const a = ((j + 0.5) / n) * 6.283, up = pop(seg(t, 0.05 * j, 0.05 * j + 0.5)), x = RING * Math.cos(a);
          // Not where the pier is.
          if (up > 0 && x < 7.8) s.put("toro", (x - OUT + SIDE) * W, -0.02 + 0.04 * osc(this.now, 0.4, j * 0.3), RING * 0.9 * Math.sin(a) - AHEAD, { s: 1.9 * up, ry: 0.5 * j, rz: 0.05 * osc(this.now, 0.33, j * 0.7) });
        }
      } else if (this.fin) q.w = 1 - 0.42 * soft(seg(this.fin.t, FLY, FLY + 1.5)) * (1 - seg(word, -0.1, 0.2)) + 0.5 * soft(seg(word, 0.1, 0.8));
      if (!l) return;
      if (l.t > 0 && l.went) {
        const c = this.ctx(i);
        RIDES[l.went].draw(c);
        const hops = this.next(i) - i, n = LIGHTS * hops;
        for (let j = 0; j < n; j++) {
          const z = ((j + 0.5) * LEAP) / n, up = pop(seg(l.k * LEAP + 6 * l.after - z, 3, 6));
          // Where one goes over a pier there is no water.
          if (up <= 0 || (hops > 1 && z > REACH - 2 && z < GAP + 2)) continue;
          const tub = l.went === "caus" && l.after > 0 && z > LEAP - 7 && (j % 2 ? 1 : -1) === Math.sign(c.away);
          if (tub) continue;
          // In the end they go out as the glass flies back over them, and burn again as soon as the song has got to them. Seen from high above
          // each is a small thing, so there they are bigger.
          const f = this.fin, x = f ? i + 0.25 + (hops * (j + 0.5)) / n - reach(this.when) : 0, on = !f || x < 0 || (this.when < -4 && f.t < SONG && this.world(i, [0, 0, z])[2] < this.P.z - 60);
          const by = f ? Math.exp(-14 * x * x) : 0, big = f ? 1 + 0.9 * soft(seg(f.t, FLY + HOME * 0.6, FLY + HOME)) * (1 - 0.6 * soft(seg(this.when, 0, 4))) + by : 1;
          s.put(on ? "toro" : "ember", c.lane(z)[0] + (RIDES[l.went].wide ?? 2.8) * (j % 2 ? 1 : -1), -0.02 + 0.04 * osc(this.now, 0.4, j * 0.3) + 1.2 * by, z, { s: 1.15 * up * big, ry: 0.4 * j + 0.1 * osc(this.now, 0.1, j), rz: 0.05 * osc(this.now, 0.33, j * 0.7) });
        }
      }
      if (l.two && !(l.t > 0.5))
        (l.went && !l.two.includes(l.went) ? [...l.two, l.went] : l.two).forEach((f, j) => {
          const mine = l.went === f, sd = mine ? l.sd : j % 2 ? -1 : 1;
          if (mine && l.t > 0) return;
          // What wasn't asked for is not there any more; what nobody asked for comes only when nothing else is left.
          const k = !l.two!.includes(f) ? pop(seg(l.since, 0.35, 0.9)) : pop(seg(l.open, 0.1 + 0.18 * j, 0.75 + 0.18 * j)) * (l.went && !mine ? 1 - soft(seg(l.since, 0.05, 0.45)) : 1);
          if (k < 0.02) return;
          this.shrink = k;
          s.push(sd * BERTH, 0.4 * (1 - k), 0.6 * (1 - k), k);
          RIDES[f].wait({ ...this.ctx(i, [sd * BERTH, 0, 0]), sd });
          s.pop();
          this.shrink = 1;
        });
    });
    this.market();
    if (this.fin) {
      s.start(new THREE.Matrix4());
      this.garland.step(this.when, this.now, s, this.P, (own, p) => {
        this.bits.burst(p, own ? 26 : 8, own ? 6.5 : 3, own ? [1, 0.82, 0.45] : [0.75, 0.82, 1], { kind: 1, size: 0.34, life: 0.9, k: own ? 2 : 1, r: 0.6 });
        this.e.ripple(p[0], p[2], own ? 1.6 : 0.6);
      });
    }
    // And whoever goes.
    s.start(this.base(this.i));
    if (this.fly) s.one({ ...this.aloft(), s: SIZE });
    else if (this.riding) {
      const c = this.ctx(this.i), r = RIDES[this.legs[this.i].went!], p = r.who(c), g = r.back ? (r.back[3]?.(c.k) ?? soft(seg(c.k, r.back[2] ?? 0.1, (r.back[2] ?? 0.1) + 0.1)) * (1 - soft(seg(c.k, 0.6, 0.76)))) * sideOf(this.i + 1) : 0;
      // On the way one looks round, to where one is seen from.
      // And while she waits for the word she turns to who has to say it, as she does on a pier.
      const ask = soft(this.lag), turn = (r.still?.turn ?? 0) * ask * sideOf(this.i + 1), b = r.still?.turn ? g * (1 - ask) : g;
      const asks = ask > 0.05 && this.pace !== "go";
      const h = s.one({ ...p, s: SIZE, ry: (p.ry ?? 0) + b * (r.back?.[0] ?? 0) + turn, hy: (p.hy ?? 0) + b * (r.back?.[1] ?? 0), ...(asks ? { eye: "wide", mouth: "o" } : {}) });
      if (asks) {
        // Round the mark there is a ring of ten lights, and one after another goes out: so long there is time.
        const q = pop(ask), X = r.still?.turn ? -1.6 : -1.0, Y = r.still?.turn ? 1.2 : 0.86, left = 10 * (1 - seg(c.k, Math.min(this.since, r.still!.at), r.still!.to));
        s.over(h, "quest", X, Y, 0, { s: 0.72 * q, rz: r.still?.turn ? 0.14 : -0.14 });
        for (let j = 0; j < 10; j++) {
          const a = (j / 10) * 6.283, on = clamp((left - j) * 3, 0, 1);
          s.over(h, on > 0 ? "pip" : "dead", X - 0.56 * Math.sin(a), Y + 0.08 + 0.56 * Math.cos(a), 0, { s: q * (on > 0 ? on * (left < 3.2 ? 1.35 + 0.35 * Math.max(0, osc(this.now, 3)) : 1) : 1) });
        }
      }
      r.held?.(c, h);
    } else {
      const cheer = this.fin ? (this.fin.t * 1.5) % 1 : -1;
      const slow = this.v < 1.2, w = this.legs[this.i], t = this.now;
      const which = osc(t, 0.35) > 0 ? 1 : -1;
      const p: Partial<Pose> = (this.no > 0 && slow ? { hy: 0.5 * Math.sin(this.no * 21), L: [0.78, 0.6, 0.12], R: [-0.78, 0.6, 0.12], eye: "tight", mouth: "wave" } : slow ? (cheer >= 0 ? { ...jump(cheer, 0.5), y: 2 * cheer * (1 - cheer) * 1.4, L: [0.5, 1.1, 0.1], R: [-0.5, 1.1, 0.1], eye: "happy", mouth: "open" } : w && !w.went ? { hz: 0.16 * which, hy: 0.35 * which, L: which < 0 ? [0.75, 0.62, 0.2] : [0.3, 0.3, 0.3], R: which > 0 ? [-0.75, 0.62, 0.2] : [-0.3, 0.3, 0.3], eye: "dot", mouth: "o" } : {}) : this.v > 5 ? run(this.steps) : walk(this.steps));
      const h = s.one({ ry: this.ry, ...p, x: this.x, y: DECK + (p.y ?? 0), z: this.z, s: SIZE });
      if (slow && w && !w.went) s.over(h, "quest", 0.62, 0.86, 0, { s: 0.62, rz: -0.18 });
    }
    co.end();
    this.birds.draw(this.flying);
  }
  // Where that is on the page: 0 to 1 from the left and from the top.
  spot(p: P3): [number, number, number] {
    const v = new THREE.Vector3(...p).applyMatrix4(new THREE.Matrix4().copy(this.e.cam.matrixWorld).invert()).applyMatrix4(this.e.cam.projectionMatrix);
    return [v.x / 2 + 0.5, 0.5 - v.y / 2, v.z];
  }
  private glass(dt: number, P: THREE.Vector3, L: THREE.Vector3) {
    if (this.fin) {
      const f = this.fin, t = f.t, n = this.pier.length - 1, end = this.world(n, [this.x, DECK, this.z]), wide = this.e.cam.aspect > 1, len = n * GAP;
      const W = sideOf(n), near0 = new THREE.Vector3(end[0] - 2.4 * W, end[1] + 3.3, end[2] + 11), look0 = new THREE.Vector3(end[0] + 0.5 * W, end[1] + 2.3, end[2] - 2), k = 1 - Math.exp(-3.2 * dt);
      f.P.lerp(near0, k);
      f.L.lerp(look0, k);
      // First back over all of it, so low that one knows it again; then up, till it is all in one picture.
      const g = seg(t, FLY, FLY + HOME), run = 0.45 * soft(g) + 0.55 * g * g * (1.6 - 0.6 * g), top = soft(seg(t, FLY + HOME * 0.55, FLY + HOME)), away = soft(seg(t, FLY, FLY + 1));
      const back = wide ? 78 : 112, z = f.P.z + (back - f.P.z) * run, u = (-z - AHEAD + 24) / GAP, over = mid(clamp(u, 0, n)), low = 21;
      P.set(f.P.x + (over - f.P.x) * away, f.P.y + (low - f.P.y) * away, z).lerp(new THREE.Vector3(0, wide ? 44 : 56, back), top);
      L.lerpVectors(f.L, new THREE.Vector3(mid(clamp(u + 0.7, 0, n)), 0, z - 40), away).lerp(new THREE.Vector3(0, wide ? 12 : 8, -len * 0.62), top);
      // Then down to the first of them and along with the song: what is sung is always as far before the glass.
      // It lingers at each and hurries on between them, always turned a little to the side on which that one lies.
      const b = this.when, on = soft(seg(b, -1.8, 1)), r = reach(Math.min(b, BEATS)) - 0.05, at = r - 0.13 * Math.sin(6.283 * r), q = at - 0.22, W8 = Math.cos(Math.PI * at), m = (mid(q - 0.5) + mid(q) + mid(q + 0.5)) / 3, dist = wide ? 46 : 58;
      if (on > 0) {
        P.lerp(new THREE.Vector3(m * 0.85 + 2 * W8, wide ? 21 : 25, -q * GAP + dist), on);
        L.lerp(new THREE.Vector3(m + (wide ? 3 : 7.5) * W8, wide ? 7 : 7, -q * GAP - 12), on);
      }
      // And up at the market, to the mountain and the fireworks.
      const far = soft(seg(b, BEATS - 1.4, BEATS + 1.6)), goal = this.pier[n].x, drift = 3 * Math.sin((b - BEATS) * 0.05);
      if (far > 0) {
        // When all of them have gone up it comes down again to those who look on.
        const low = soft(seg(b, BEATS + 3, BEATS + 7));
        P.lerp(new THREE.Vector3(goal * 0.7 + drift, (wide ? 13 : 15) - 3 * low, -len + (wide ? 58 : 66) - 14 * low), far);
        L.lerp(new THREE.Vector3(goal * 0.8 + 5 - 4 * low, (wide ? 22 : 27) - (wide ? 5 : 13) * low, -len - 30), far);
      }
      if (this.guest !== null) {
        const l = this.gunto.list[this.guest + 1], a = 0.12 * Math.sin(this.now * 0.3);
        P.set(l.x + 5 * sideOf(this.guest + 1) + 38 * Math.sin(a), wide ? 12 : 14, l.z + 38 * Math.cos(a));
        L.set(l.x * 0.95, 4.5, l.z);
      }
      this.gunto.zoom = 1 - 0.16 * top * (1 - on);
      this.P.copy(P);
      return 0;
    }
    // Where whoever goes is.
    let p: P3 = [this.x, DECK, this.z], want: Eye = NEAR;
    if (this.riding) {
      const c = this.ctx(this.i), r = RIDES[this.legs[this.i].went!], w = r.who(c);
      p = r.sees?.(c) ?? [w.x!, w.y!, w.z!];
      want = { ...NEAR, ...r.eye?.(c.k) };
      if (r.still && this.lag > 0.01) {
        const s = { ...NEAR, ...r.still.eye(seg(c.k, r.still.at, r.still.to)) }, q = soft(this.lag);
        for (const k of ["back", "up", "yaw", "high", "ahead", "track"] as const) want[k] = (want[k] ?? 0) + ((s[k] ?? 0) - (want[k] ?? 0)) * q;
      }
      // Always with the next island behind it.
      want.yaw = (want.yaw ?? 0) * -sideOf(this.i + 1);
    } else if (this.fly) {
      // On its way already to where it will have to be when that one is reached.
      const next = { ...NEAR, ...RIDES[this.legs[this.i].went!].eye?.(0) }, q = soft(seg(this.fly.t / this.fly.T, 0.35, 1));
      p = [this.x, this.aloft().y!, this.z];
      // From the side while one turns over: from behind that is only a ball of hair. From the open side, with the island that has just been reached behind it.
      const f = this.fly.t / this.fly.T, side = -sideOf(this.i + 1);
      want = { back: 12.5 + 2 * Math.sin(Math.PI * f), up: 1.6 + (next.up - 1.6) * q, high: 0.9 + (next.high! - 0.9) * q, ahead: 7, yaw: (next.yaw ?? 0) * q * side - 0.8 * Math.sin(Math.PI * clamp(f * 1.15, 0, 1)) * side };
    } else if (this.v < 2) want = { back: 16, up: 6.2, high: 1.5, ahead: 5 };
    const e = this.eye;
    for (const k of ["back", "up", "yaw", "high", "ahead", "track"] as const) e[k] = near(e[k], want[k] ?? 0, this.fly ? 7 : 3, dt);
    // It looks along the way as it winds.
    const w = this.world(this.i, p), bent = Math.atan(veer((-w[2] - AHEAD) / GAP)) * 0.8, yaw = e.yaw - bent, sn = Math.sin(yaw), cs = Math.cos(yaw);
    // Between what stands on both sides of a narrow way it has to keep to it too.
    const l = this.legs[this.i], u = (z: number) => (-z - AHEAD) / GAP, m = mid(u(w[2])), rear = p[2] - e.back * cs, on = l?.went ? this.world(this.i, [this.ctx(this.i).lane(Math.max(0, rear))[0], 0, 0])[0] : w[0], body = m + (w[0] - m) * (this.riding || this.fly ? 1 : 0.8), side = body + (on - body) * e.track;
    const at = new THREE.Vector3(side + (sn + e.track * Math.sin(bent)) * e.back, w[1] + e.up, w[2] + cs * e.back), to = new THREE.Vector3(body - sn * e.ahead, w[1] + e.high, w[2] - cs * e.ahead);
    // In the air one wants to see as well where one will come down.
    if (this.fly) { const b = this.aboard(this.i), g = this.world(this.i, [b.x!, b.y!, b.z!]); const d = Math.sin(Math.PI * clamp(this.fly.t / this.fly.T, 0, 1)); to.lerp(new THREE.Vector3(g[0], to.y, g[2]), 0.3 * d); to.y += 0.16 * (g[1] - w[1]) * d; }
    if (!this.set) (this.P.copy(at), this.L.copy(to), (this.set = true));
    const q = 1 - Math.exp(-(this.fly || (this.riding && (FAR.has(l.went!) || l.went === "imp")) ? 10 : 6.5) * dt);
    this.P.lerp(at, q);
    this.L.lerp(to, q);
    P.copy(this.P);
    L.copy(this.L);
    // Never into an island: it goes round the foot of it.
    for (const [i, l] of this.gunto.list.entries()) {
      const q = (P.z - l.z) / 18;
      if (Math.abs(q) >= 1) continue;
      const e = sideOf(i), by = (1 - q * q) ** 1.5, lim = l.x - e * (10.4 * by - 6 * (1 - by)); // round it with an easy turn, not hugging it
      if (P.x * e <= lim * e || P.y > 14) continue;
      // And goes on looking at whom it follows.
      const f = this.eye.back / (this.eye.back + this.eye.ahead), hx = P.x + (L.x - P.x) * f;
      // High above it there is no need to; and on the way down it does so bit by bit.
      P.x += (lim - P.x) * (1 - soft(seg(P.y, 8.5, 14)));
      L.x = P.x + (hx - P.x) / f;
    }
    return 0;
  }
  destroy() {
    this.e.lens.exp = 1;
    this.uta.stop();
    this.co.destroy();
    this.garland.destroy();
    if (this.sky) (this.sky.mesh.geometry.dispose(), (this.sky.mesh.material as THREE.Material).dispose());
    this.birds.mesh.geometry.dispose();
    (this.birds.mesh.material as THREE.Material).dispose();
    this.gunto.destroy();
  }
}
