// The one great thing close by. Hiroshige's views of Edo put it there, cut off by the edge of the sheet, and the place itself
// far beyond it: one looks out from under a bridge, past a lantern, over a cat's shoulder. So does every question here, each
// from somewhere else. What stands in the river is there from the start and is flown through; what belongs to the place one
// looks from comes in from its own side of the page once the glass has arrived.
import * as THREE from "three";
import type { Engine } from "./engine";
import { toGeo } from "./geo";
import { COMMON, HAZE } from "./glsl";
import { GROW, Mesher, STILL, mix, rgb, rng, type Fold, type P3, type RGB, type Rnd } from "./kit";
import { lived, type Country, type Lived } from "./land";
import { chochin } from "./things";
import type { StageId } from "./tower";

export type NearId = "torii" | "bridge" | "gate" | "boat" | "ridge" | "carp" | "reeds" | "clouds";
export type Hole = { x: number; y: number; w: number; h: number }; // a window on the page: its middle, half its width and height
// How the page is looked at: from s0 along the way and x0 across it, on a line that leans by slope to each metre back; k: how many pixels a metre
// is at one metre; eye: how high the glass hangs, and where on the page that is; from where the page is free of the sheet; the
// middle of the picture; the page.
export type View = { s0: number; x0: number; slope: number; k: number; eye: number; hor: number; top: number; mid: number; W: number; H: number; holes: Hole[] };

type Dress = { red: RGB; wood: RGB; dark: RGB; tile: RGB; gold: RGB; snow: number; sign: string; cat: [RGB, RGB, RGB] };
const WHITE: RGB = [1, 1, 1], BLACK: RGB = [0, 0, 0], SNOW = rgb(0xeef4ff), STRAW = rgb(0xd8b878), LACQUER = rgb(0x1c1418);
const DRESS: Record<Lived, Dress> = {
  haru: { red: rgb(0xd8452c), wood: rgb(0x5a3428), dark: rgb(0x2e1a1e), tile: rgb(0x3c4470), gold: rgb(0xf0b850), snow: 0, sign: "春", cat: [rgb(0xf6efe6), rgb(0xd8803c), rgb(0x2e2626)] },
  natsu: { red: rgb(0xe04a30), wood: rgb(0x4a3a2a), dark: rgb(0x1e211e), tile: rgb(0x2c5250), gold: rgb(0xe8a84a), snow: 0, sign: "夏", cat: [rgb(0x2a282c), rgb(0x343238), rgb(0x232126)] },
  aki: { red: rgb(0xc83c26), wood: rgb(0x5a3626), dark: rgb(0x281a1a), tile: rgb(0x40384e), gold: rgb(0xf0b04a), snow: 0, sign: "秋", cat: [rgb(0xd88a44), rgb(0xb8662c), rgb(0xf0c890)] },
  fuyu: { red: rgb(0xc8402e), wood: rgb(0x4c3a3c), dark: rgb(0x272430), tile: rgb(0x3c4a66), gold: rgb(0xf0c060), snow: 0.1, sign: "冬", cat: [rgb(0xf4f4f6), rgb(0x8a8c98), rgb(0x5a5c6a)] },
  ten: { red: rgb(0xb6baf0), wood: rgb(0x4a4c88), dark: rgb(0x1e2050), tile: rgb(0x2c3268), gold: rgb(0xf4cc7a), snow: 0, sign: "天", cat: [rgb(0xe8eaff), rgb(0xb8bcf0), rgb(0x8488d0)] },
  asa: { red: rgb(0xe07050), wood: rgb(0x9a6a56), dark: rgb(0x6a4450), tile: rgb(0x6a5a92), gold: rgb(0xffd27a), snow: 0, sign: "朝", cat: [rgb(0xf6efe6), rgb(0xd8803c), rgb(0x2e2626)] },
  mizu: { red: rgb(0xc84038), wood: rgb(0x4c3038), dark: rgb(0x22182a), tile: rgb(0x343c70), gold: rgb(0xf0b850), snow: 0, sign: "水", cat: [rgb(0xf6efe6), rgb(0xd8803c), rgb(0x2e2626)] },
};
const darker = (c: RGB, k: number) => mix(c, BLACK, k), lighter = (c: RGB, k: number) => mix(c, WHITE, k);
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

// side: 1 where the lower tower stands at the left, -1 at the right; all is built for the first, and laid out as in a mirror for
// the other. free: whether something so big there covers no window. row: how high that is at z what lies so far down the page.
type Sign = { t: string; x: number; y: number; z: number; r: number; h: number };
type Build = { m: Mesher; R: Rnd; D: Dress; c: Country; side: 1 | -1; free: (x: number, y: number, z: number, r: number) => boolean; at: (x: number, y: number, z: number, ry?: number) => Mesher; sign: (s: Sign) => void; wide: boolean; row: (k: number, z: number) => number };
// half: how far to each side it has to be seen, which says how far off it stands, though no nearer and no further than `off`.
// pin: this height of it lies `by` (of the page's height) under the sheet, or over the foot of the page; measured where it is
// so far towards us.
type Kind = { half: number; edge?: number; off: [number, number]; pin: ["top" | "foot", number, number, number?]; come?: true; wave?: number; build: (b: Build) => void };

// ---- Shapes ----
// A turned shape of many colours.
function turned(m: Mesher, pr: At2[], sides: number, col: (j: number, i: number) => RGB, o: { x?: number; y?: number; z?: number; flat?: number; glow?: number } = {}) {
  const { x = 0, y = 0, z = 0, flat = 1 } = o, p = (j: number, i: number): P3 => [x + Math.sin((i / sides) * 6.2832) * pr[j][0], y + pr[j][1], z + Math.cos((i / sides) * 6.2832) * pr[j][0] * flat];
  for (let j = 0; j + 1 < pr.length; j++)
    for (let i = 0; i < sides; i++) {
      m.color(col(j, i), o.glow ?? 0);
      if (pr[j + 1][0] < 1e-3) m.tri(p(j, i), p(j, i + 1), p(j + 1, i));
      else if (pr[j][0] < 1e-3) m.tri(p(j, i), p(j + 1, i + 1), p(j + 1, i));
      else m.quad(p(j, i), p(j, i + 1), p(j + 1, i + 1), p(j + 1, i));
    }
}
type At2 = [number, number];
// Something bent, of sticks.
function rod(m: Mesher, ps: P3[], r: (t: number) => number, sides = 6, tone?: (i: number) => RGB) {
  for (let i = 0; i + 1 < ps.length; i++) {
    if (tone) m.color(tone(i));
    m.stick(ps[i], ps[i + 1], r(i / (ps.length - 1)), r((i + 1) / (ps.length - 1)), sides);
  }
}
// A beam that follows a line: from lo to hi over it, from z0 to z1.
function beam(m: Mesher, line: (u: number) => At2, n: number, lo: number, hi: number, z0: number, z1: number, o: { u0?: number; u1?: number; tone?: (i: number) => number } = {}) {
  const { u0 = -1, u1 = 1 } = o;
  for (let i = 0; i < n; i++) {
    const [xa, ya] = line(u0 + ((u1 - u0) * i) / n), [xb, yb] = line(u0 + ((u1 - u0) * (i + 1)) / n), t = o.tone?.(i) ?? 1;
    m.quad([xa, ya + lo, z1], [xb, yb + lo, z1], [xb, yb + hi, z1], [xa, ya + hi, z1], [t, t, t, t]);
    m.quad([xb, yb + lo, z0], [xa, ya + lo, z0], [xa, ya + hi, z0], [xb, yb + hi, z0], [t, t, t, t]);
    m.quad([xa, ya + hi, z1], [xb, yb + hi, z1], [xb, yb + hi, z0], [xa, ya + hi, z0], [t * 1.06, t * 1.06, t * 1.06, t * 1.06]);
    m.quad([xa, ya + lo, z0], [xb, yb + lo, z0], [xb, yb + lo, z1], [xa, ya + lo, z1], [t * 0.72, t * 0.72, t * 0.72, t * 0.72]);
    if (!i) m.quad([xa, ya + lo, z0], [xa, ya + lo, z1], [xa, ya + hi, z1], [xa, ya + hi, z0]);
    if (i === n - 1) m.quad([xb, yb + lo, z1], [xb, yb + lo, z0], [xb, yb + hi, z0], [xb, yb + hi, z1]);
  }
}
// What hangs under a snowy edge.
function icicles(m: Mesher, R: Rnd, n: number, at: (u: number) => P3, long: number) {
  for (let i = 0; i < n; i++) {
    const p = at((i + 0.2 + R() * 0.6) / n), l = long * (0.3 + R() * R() * 0.9), r = 0.018 + l * 0.05;
    m.color(rgb(0xcfe2ff), 0.12).lathe([[0, p[1] - l], [r * 0.55, p[1] - l * 0.55], [r, p[1] + 0.02]], 5, { x: p[0], z: p[2] });
  }
}

// ---- The things ----
// A cat that sits with its back to us and watches what goes on out there. Its tail hangs down and never quite rests.
function cat(m: Mesher, D: Dress, look: number, tail: 1 | -1) {
  const [a, b, c] = D.cat;
  const coat = (j: number, i: number): RGB => (j > 1 && j < 5 && i > 6 && i < 10 ? b : j < 3 && (i === 2 || i === 3) ? c : j > 3 && (i === 1 || i === 0) ? c : a);
  m.jitter = 0.04;
  turned(m, [[0.15, 0], [0.2, 0.05], [0.205, 0.13], [0.185, 0.23], [0.15, 0.32], [0.112, 0.4], [0.088, 0.47]], 12, coat, { flat: 0.92 });
  for (const q of [1, -1]) m.color(q > 0 ? a : b).lump(q * 0.135, 0.09, 0.055, 0.1, 0.095, 0.03, 2);
  // The ribbon it wears, with its knot at the back.
  m.color(rgb(0xd83a30), 0.1).lathe([[0.094, 0.43], [0.1, 0.445], [0.094, 0.465]], 12);
  for (const q of [1, -1]) m.tri([0, 0.448, 0.094], [q * 0.07, 0.485, 0.11], [q * 0.062, 0.42, 0.112]);
  m.push().turn(0, 0.57, -0.02, look, 0.06, 0);
  turned(m, [[0, -0.115], [0.075, -0.1], [0.122, -0.045], [0.13, 0.015], [0.11, 0.07], [0.06, 0.105], [0, 0.112]], 12, (j, i) => (i > 7 && j > 2 ? b : i < 4 && j > 3 ? c : a), { flat: 0.92 });
  for (const q of [1, -1]) {
    const e = q > 0 ? c : b, x = q * 0.072;
    m.color(e).tri([x - 0.045, 0.065, 0.03], [x + 0.045, 0.055, 0.02], [x + q * 0.022, 0.185, 0]).tri([x + 0.045, 0.055, 0.02], [x, 0.06, -0.04], [x + q * 0.022, 0.185, 0]).tri([x, 0.06, -0.04], [x - 0.045, 0.065, 0.03], [x + q * 0.022, 0.185, 0]);
  }
  // Whiskers, to both sides of the face.
  m.color(lighter(a, 0.4), 0.1);
  for (const q of [1, -1]) for (let i = 0; i < 3; i++) m.stick([q * 0.08, -0.03, -0.09], [q * 0.24, -0.05 + i * 0.03, -0.11], 0.0035, 0.0015, 3);
  m.pop();
  const T: P3[] = Array.from({ length: 10 }, (_, i) => {
    const t = i / 9;
    return [tail * (0.05 + 0.3 * Math.sin(t * 2.2)), 0.05 - Math.max(0, t - 0.25) ** 1.4 * 0.62, 0.17 + t * 0.2 + 0.05 * Math.sin(t * 5)] as P3;
  });
  m.flow = (p) => clamp(-p[1] * 0.42, 0, 1);
  rod(m, T, (t) => 0.042 - t * 0.012, 7, (i) => (i > 7 ? c : i % 3 === 2 ? b : a));
  m.flow = null;
}
// A lantern as big as a man, ribbed, black at both ends; r to the side, h high, hanging from y.
function lantern(m: Mesher, D: Dress, x: number, y: number, z: number, r: number, h: number, c: RGB, glow: number) {
  const N = 11, sides = 18, pr: At2[] = [];
  for (let j = 0; j <= N * 2; j++) {
    const t = j / (N * 2), b = Math.sin(Math.PI * (0.13 + 0.74 * t)) ** 0.62;
    pr.push([r * b * (j % 2 ? 1 : 0.955), y - h + t * h]);
  }
  // The light stands low in the middle of it: brightest there, deep red towards the ends and the edges.
  for (let j = 0; j + 1 < pr.length; j++) {
    const t = j / (pr.length - 2), k = Math.exp(-(((t - 0.42) / 0.34) ** 2));
    turned(m, [pr[j], pr[j + 1]], sides, () => mix(darker(c, j % 2 ? 0.3 : 0.42), mix(c, rgb(0xffb060), 0.42), k * (j % 2 ? 1 : 0.86)), { x, z, glow: glow * (0.55 + 0.5 * k) });
  }
  for (const [y0, up] of [[y - h, -1], [y, 1]] as const) {
    const q = r * 0.72, t = h * 0.075;
    m.color(LACQUER).lathe(up > 0 ? [[q, y0 - 0.01], [q, y0 + t], [q * 0.8, y0 + t * 1.3]] : [[q * 0.8, y0 - t * 1.3], [q, y0 - t], [q, y0 + 0.01]], sides, { x, z, cap: true });
    m.color(D.gold, 0.06).lathe([[q + 0.012, y0 + up * t * 0.72 - 0.02], [q + 0.012, y0 + up * t * 0.72 + 0.02]], sides, { x, z });
  }
  // Under it a knot and what hangs from it.
  m.color(D.gold, 0.1).lathe([[0, y - h * 1.23], [r * 0.09, y - h * 1.17], [r * 0.06, y - h * 1.09]], 8, { x, z });
}

const KINDS: Record<NearId, Kind> = {
  // A great gate in the water, its rope and its folded papers.
  torii: {
    half: 3.72, edge: 0.93, off: [5, 15], pin: ["top", 9, 0.075],
    build: ({ m, D, free, at }) => {
      const y = 9, green = mix(rgb(0x3f6a4a), D.red, 0.35);
      for (const s of [1, -1]) {
        at(s * 3.55, 0, 0).turn(0, 0, 0, 0, 0, s * 0.02);
        m.foot = 0;
        m.jitter = 0.03;
        turned(m, [[0.42, -9], [0.41, -4], [0.4, 0], [0.385, 3], [0.37, 6], [0.35, 8.9], [0.33, 10.6]], 16, (j, i) => (j < 1 ? green : j < 5 ? D.red : lighter(D.red, i % 2 ? 0.03 : 0)));
        // Wedges where the tie beam goes through, and iron round the post.
        m.color(darker(D.red, 0.4)).box(1.05, 0.13, 0.2, 0, y + 0.43, 0);
        m.color(LACQUER).lathe([[0.4, 7.3], [0.4, 7.62]], 16);
        m.color(D.gold, 0.05).lathe([[0.41, 7.4], [0.41, 7.52]], 16);
      }
      at(0, 0.02, 0);
      m.foot = 0;
      m.jitter = 0.03;
      m.color(D.red).box(9, 0.42, 0.34, 0, y, 0);
      for (const s of [1, -1]) m.color(D.gold, 0.05).box(0.1, 0.46, 0.38, s * 4.45, y - 0.02, 0);
      m.color(D.red).box(0.34, 0.75, 0.3, 0, y + 0.42, 0);
      const bend = (u: number): At2 => [u * 5.3, y + 1.12 + Math.abs(u) ** 3.2 * 0.62];
      m.color(D.red);
      beam(m, bend, 18, 0, 0.34, -0.26, 0.26);
      m.color(LACQUER);
      beam(m, bend, 18, 0.34, 0.58, -0.42, 0.42);
      if (D.snow) (m.color(SNOW), beam(m, bend, 18, 0.58, 0.86, -0.4, 0.4), beam(m, (u) => [u * 4.45, y + 0.42], 6, 0, 0.14, -0.17, 0.17));
      m.color(LACQUER).box(0.86, 1.05, 0.14, 0, y - 0.1, 0.24);
      m.color(D.gold, 0.12).box(0.66, 0.84, 0.05, 0, y, 0.32);
      // The rope, twisted, thickest in the middle.
      const rope = (u: number): P3 => [u * 3.2, y - 0.04 - 0.34 * (1 - u * u), 0.3];
      const N = 30;
      for (let i = 0; i < N; i++) {
        const a = rope(-1 + (2 * i) / N), b = rope(-1 + (2 * (i + 1)) / N), u = Math.abs(-1 + (2 * i + 1) / N), r = 0.13 - 0.05 * u;
        for (let q = 0; q < 2; q++) {
          const w = (i * 0.9 + q * Math.PI) % 6.283, o = (p: P3, d: number): P3 => [p[0], p[1] + Math.cos(w + d) * r * 0.45, p[2] + Math.sin(w + d) * r * 0.45];
          m.color(i % 2 ? STRAW : darker(STRAW, 0.16)).stick(o(a, 0), o(b, 0.9), r * 0.78, r * 0.78, 6);
        }
      }
      for (const u of [-0.78, -0.4, 0.4, 0.78]) {
        const p = rope(u);
        for (const k of [1.15, 0.85, 0.6]) {
          if (!free(p[0], p[1] - 0.45 * k, p[2], 0.42 * k)) continue;
          // Paper folded in a zigzag, step by step to the side.
          m.flow = (q) => clamp((p[1] - 0.1 - q[1]) * 0.12, 0, 0.3);
          for (let i = 0; i < 4; i++) {
            const x = p[0] - 0.13 * k + i * 0.075 * k, t = p[1] - 0.1 - i * 0.2 * k;
            m.color(rgb(0xfbf6ec), 0.05).quad([x, t - 0.26 * k, p[2] + 0.1 + i * 0.012], [x + 0.19 * k, t - 0.2 * k, p[2] + 0.1 + i * 0.012], [x + 0.19 * k, t + 0.06 * k, p[2] + 0.1 + i * 0.012], [x, t, p[2] + 0.1 + i * 0.012]);
          }
          m.flow = null;
          break;
        }
      }
      for (const s of [1, -1]) m.lamp([s * 2.4, 7.4, 2.4], 1.3, 6, [1, 0.62, 0.28], 0).lamp([s * 2.2, 2.6, 2], 0.9, 5, [1, 0.62, 0.28], 0);
    },
  },
  // Under a bridge that leaps over the river in one bound.
  bridge: {
    half: 3.75, edge: 0.98, off: [5, 13.5], pin: ["top", 8, 0.012, -1.9],
    build: ({ m, R, D, free, at }) => {
      const T = 8, arch = (u: number): At2 => [u * 4.3, T - 3.5 * (1 - Math.sqrt(Math.max(0, 1 - u * u * 0.985)))], N = 26, Z = 1.9;
      at(0, 0, 0);
      m.foot = 0;
      m.jitter = 0.05;
      // Five ribs of many layers, and the boards they carry.
      [-Z, -Z / 2, 0, Z / 2, Z].forEach((z, i) => {
        const out = i === 0 || i === 4;
        m.color(out ? D.red : darker(D.red, 0.22));
        beam(m, arch, N, 0, 0.36, z - 0.15, z + 0.15, { tone: (q) => (q % 2 ? 0.94 : 1.03) });
        if (out) for (let q = 1; q < 12; q++) {
          const u = -1 + q / 6, [x, y] = arch(u), [x2, y2] = arch(u + 0.02), a = Math.atan2(y2 - y, x2 - x);
          m.push().turn(x, y + 0.18, z, 0, 0, a);
          m.color(D.gold, 0.05).box(0.12, 0.42, 0.36, 0, -0.21, 0);
          m.pop();
        }
      });
      for (let i = 0; i < 52; i++) {
        const [xa, ya] = arch(-1 + i / 26), [xb, yb] = arch(-1 + (i + 1) / 26), t = 0.86 + R() * 0.2;
        m.color(D.wood).quad([xa, ya + 0.37, -Z - 0.25], [xb, yb + 0.37, -Z - 0.25], [xb, yb + 0.37, Z + 0.25], [xa, ya + 0.37, Z + 0.25], [t, t, t, t]);
      }
      m.color(lighter(D.red, 0.05));
      for (const z of [-Z - 0.25, Z + 0.25]) beam(m, arch, N, 0.36, 0.56, z - 0.06, z + 0.06);
      if (D.snow) (m.color(SNOW), beam(m, arch, N, 0.56, 0.74, Z + 0.12, Z + 0.4, { tone: (i) => 0.94 + (i % 3) * 0.03 }), icicles(m, R, 22, (u) => { const [x, y] = arch(-0.99 + u * 1.98); return [x, y + 0.36, Z + 0.32]; }, 0.32));
      // The rail over it, its posts with their onion of gold.
      for (const z of [-Z - 0.2, Z + 0.2]) {
        m.color(D.red);
        beam(m, arch, N, 1.38, 1.54, z - 0.07, z + 0.07);
        beam(m, arch, N, 0.98, 1.06, z - 0.05, z + 0.05);
        if (D.snow) (m.color(SNOW), beam(m, arch, N, 1.54, 1.66, z - 0.08, z + 0.08));
        for (let q = 0; q <= 12; q++) {
          const [x, y] = arch(-1 + q / 6);
          m.color(D.red).box(0.17, 1.24, 0.17, x, y + 0.5, z);
          if (q % 2 === 0) m.color(D.gold, 0.08).lathe([[0.12, y + 1.72], [0.15, y + 1.84], [0.07, y + 1.98], [0, y + 2.16]], 8, { x, z });
        }
      }
      // What it stands on: posts in the water, tied to each other.
      for (const s of [1, -1]) {
        for (const z of [-Z, 0, Z]) m.color(darker(D.wood, 0.12)).lathe([[0.27, -9], [0.25, 0], [0.22, 5.3]], 12, { x: s * 4.06, z });
        for (const y of [1.2, 4.3]) m.color(D.wood).box(0.2, 0.3, Z * 2 + 0.9, s * 4.06, y, 0);
        m.color(D.wood).box(0.62, 0.3, Z * 2 + 0.7, s * 4.06, 5.05, 0);
      }
      // Two lanterns hang from it where they hide nothing.
      for (const s of [1, -1])
        for (const u of [0.66, 0.74, 0.82]) {
          const [x, y] = arch(s * u);
          if (!free(x, y - 0.5, Z, 0.36)) continue;
          m.color(LACQUER).stick([x, y, Z], [x, y - 0.2, Z], 0.015, 0.015, 4);
          chochin(m, [x, y - 0.18, Z], 0.23, rgb(0xff9a50), { light: 1.2, reach: 4.6, glow: 0.8 });
          break;
        }
      m.lamp([0, 5.6, -3.2], 1.25, 7.5, [1, 0.62, 0.28], 0);
    },
  },
  // A temple gate's great red lantern hangs into the picture, and its pillar stands at the edge of it.
  gate: {
    half: 3.6, edge: 1, off: [4.5, 13], pin: ["top", 8, 0.004],
    build: ({ m, R, D, free, at, sign, side }) => {
      const T = 8;
      at(-3.42, 0, 0);
      m.foot = 0;
      m.jitter = 0.03;
      turned(m, [[0.42, -9], [0.42, 0], [0.4, 5], [0.39, T]], 18, () => D.red);
      m.color(LACQUER).lathe([[0.43, 5.7], [0.43, 6.5]], 18);
      m.color(D.gold, 0.06).lathe([[0.44, 5.78], [0.44, 5.86]], 18).lathe([[0.44, 6.34], [0.44, 6.42]], 18);
      for (let i = 0; i < 6; i++) m.color(D.gold, 0.06).lump(Math.sin(i * 1.05) * 0.43, 6.1, Math.cos(i * 1.05) * 0.43, 0.06, 0.06, 0, 1);
      at(0, 0.02, 0);
      m.foot = 0;
      m.jitter = 0.04;
      m.color(D.red).box(12, 0.8, 0.7, 0, T, 0);
      m.color(D.gold, 0.05).box(12, 0.07, 0.74, 0, T + 0.07, 0);
      for (let i = 0; i < 9; i++) m.color(darker(D.red, 0.25)).box(0.3, 0.26, 1.7, -4.8 + i * 1.2, T + 0.16, 0);
      // Brackets from the pillar to the beam.
      m.color(D.red).box(1.5, 0.3, 0.5, -3.1, T - 0.3, 0);
      m.color(D.gold, 0.05).box(0.08, 0.34, 0.54, -2.34, T - 0.32, 0);
      if (D.snow) icicles(m, R, 26, (u) => [-3 + u * 7, T, 0.34], 0.34);
      const x = -1.5;
      let r = 1.02;
      while (r > 0.6 && !(free(x, T - r * 2, 0, r * 0.62) && free(x, T - r * 1.2, 0, r))) r -= 0.06;
      const h = r * 1.95, y = T - 0.26;
      for (const q of [-0.35, 0.35]) m.color(LACQUER).stick([x + q * r, T + 0.02, 0], [x + q * r, y + h * 0.08, 0], 0.03, 0.03, 5);
      at(x, 0.04, 0);
      m.foot = 0;
      m.jitter = 0.03;
      lantern(m, D, 0, y, 0, r, h, mix(rgb(0xe8301c), D.red, 0.25), 0.66);
      m.lamp([0, y - h / 2, 1.5], 1, 5.5, [1, 0.5, 0.28], 0);
      sign({ t: D.sign, x: side * x, y: y - h / 2, z: 0, r, h: h * 0.74 });
    },
  },
  // In a pleasure boat: its lanterns, its blind, the rail, and what stands on it.
  boat: {
    half: 1.25, edge: 0.93, off: [2.3, 4.6], pin: ["top", 3, 0.004, -0.62], come: true,
    build: ({ m, R, D, c, free, at, wide, row }) => {
      const T = 3, X = 1.16, F = row(wide ? 0.97 : 0.945, 0);
      // The posts, each with half a sliding screen behind it.
      for (const s of [1, -1]) {
        at(s * X, 1, 0);
        m.foot = 0;
        m.jitter = 0.03;
        m.color(lighter(D.wood, 0.1)).box(0.09, 4.4, 0.13, 0, -2, 0);
        m.color(D.gold, 0.05).box(0.125, 0.05, 0.145, 0, T - 1.42, 0).box(0.125, 0.05, 0.145, 0, T - 1.52, 0);
        // Paper with the lamp behind it, and its lattice.
        const w = 0.5, x0 = s * 0.045, x1 = s * (0.045 + w), a = Math.min(x0, x1), b = Math.max(x0, x1);
        for (let q = 0; q < 10; q++) {
          const y0 = -2 + q * 0.44;
          m.color(rgb(0xf2c48a), 0.34).quad([a, y0, -0.05], [b, y0, -0.05], [b, y0 + 0.44, -0.05], [a, y0 + 0.44, -0.05]);
          m.color(D.wood).quad([a, y0 - 0.008, -0.045], [b, y0 - 0.008, -0.045], [b, y0 + 0.008, -0.045], [a, y0 + 0.008, -0.045]);
        }
        for (let q = 1; q < 4; q++) m.color(D.wood).quad([x0 + s * q * 0.13 - 0.006, -2, -0.044], [x0 + s * q * 0.13 + 0.006, -2, -0.044], [x0 + s * q * 0.13 + 0.006, 2.4, -0.044], [x0 + s * q * 0.13 - 0.006, 2.4, -0.044]);
      }
      at(0, T, 0);
      m.foot = 0;
      m.jitter = 0.03;
      m.color(D.wood).box(3.4, 0.09, 0.16, 0, 0, 0);
      m.color(lighter(D.wood, 0.12), 0.05).box(3.4, 0.09, 0.12, 0, 0.09, 0);
      // Over it a grille, and the ceiling.
      for (let i = 0; i < 46; i++) m.color(D.wood, 0.03).box(0.022, 0.42, 0.04, -1.69 + i * 0.075, 0.18, 0, { no: "tb" });
      m.color(lighter(D.wood, 0.12), 0.05).box(3.4, 0.09, 0.14, 0, 0.6, 0);
      m.color(D.wood, 0.05).quad([-1.7, 0.68, 0], [1.7, 0.68, 0], [1.7, 0.72, 2.2], [-1.7, 0.72, 2.2]);
      // The eave outside, and the lanterns under it.
      m.color(D.tile).quad([-2, 0.02, -0.62], [2, 0.02, -0.62], [2, 0.32, 0], [-2, 0.32, 0]);
      m.color(darker(D.wood, 0.1)).box(4, 0.05, 0.05, 0, -0.01, -0.62);
      if (D.snow) (m.color(SNOW).box(4, 0.09, 0.2, 0, 0.03, -0.66), icicles(m, R, 24, (u) => [-1.7 + u * 3.4, 0, -0.64], 0.17));
      for (let i = 0; i < 8; i++) {
        const x = (i - 3.5) * 0.345;
        let r = 0.082;
        while (r > 0.05 && !free(x, T - 0.05 - r * 1.6, -0.62, r * 1.9)) r -= 0.01;
        m.color(LACQUER).stick([x, 0, -0.62], [x, -0.04, -0.62], 0.006, 0.006, 3);
        chochin(m, [x, -0.035, -0.62], r, i % 2 ? rgb(0xffe0b0) : rgb(0xf04a30), { light: 0.7, reach: 1.1, glow: 0.5 });
      }
      // The rail, and the board under it.
      at(0, F, 0);
      m.foot = 0;
      m.jitter = 0.03;
      m.color(D.red).box(3.4, 0.055, 0.1, 0, 0, 0);
      m.color(darker(D.wood, 0.1)).box(3.4, 0.05, 0.34, 0, -0.2, 0.02);
      for (let i = 0; i <= 20; i++) m.color(D.red).box(0.022, 0.16, 0.03, -1.7 + i * 0.17, -0.155, 0);
      m.color(darker(D.wood, 0.3)).box(3.4, 0.8, 0.06, 0, -1, -0.1);
      if (D.snow) (m.color(SNOW), beam(m, (u) => [u * 1.7, 0.055], 20, 0, 0.03, -0.055, 0.05, { tone: (i) => 0.95 + (i % 3) * 0.03 }));
      m.push().turn(wide ? 0.72 : 0.74, 0.055, 0.01, 0, 0, 0, 1.4);
      treat(m, c, D, 0, 0);
      m.pop();
      m.lamp([0, 0.7, 0.9], 1.3, 2.6, [1, 0.68, 0.36], 0);
      at(-0.69, T, -0.46);
      m.foot = 0;
      if (c === "natsu" || c === "haru" || c === "asa") chime(m, free, T);
      at(0, T, 0);
      m.lamp([0, -0.7, 0.9], 1.2, 2.6, [1, 0.68, 0.36], 0);
    },
  },
  // On the ridge of a roof, behind the cat that was there first.
  ridge: {
    half: 1.55, off: [3, 6], pin: ["foot", 0, 0.118], come: true,
    build: ({ m, R, D, c, at }) => {
      at(0, 0, 0);
      m.foot = 0;
      m.jitter = 0.05;
      const E = 1.16, L = 3.4, x0 = E - L, tile = D.tile;
      // Flat tiles one on the other, a white line of plaster, and the round ones on top.
      for (let q = 0; q < 4; q++) m.color(q % 2 ? darker(tile, 0.35) : tile).box(L, 0.055, 0.34 - q * 0.02, (x0 + E) / 2, -0.36 + q * 0.062, 0);
      m.color(rgb(0xd8d0c4)).box(L, 0.05, 0.25, (x0 + E) / 2, -0.115, 0);
      const n = 11;
      for (let i = 0; i < n; i++) {
        const a = x0 + (L * i) / n, l = L / n;
        for (let k = 0; k < 8; k++) {
          const p = (t: number, x: number): P3 => [x, -0.075 + Math.cos(t) * 0.1, Math.sin(t) * 0.13], t0 = -1.75 + (k / 8) * 3.5, t1 = -1.75 + ((k + 1) / 8) * 3.5;
          m.color(lighter(tile, 0.08)).quad(p(t0, a), p(t1, a), p(t1, a + l), p(t0, a + l));
          const o = (t: number, x: number): P3 => [x, -0.075 + Math.cos(t) * 0.116, Math.sin(t) * 0.146];
          m.color(lighter(tile, 0.16)).quad(o(t0, a), o(t1, a), o(t1, a + 0.05), o(t0, a + 0.05));
        }
      }
      // The slope towards us, row by row of round tiles over hollow ones.
      for (let i = 0; i < 15; i++) {
        const x = E - 0.14 - i * 0.232;
        m.color(darker(tile, 0.22)).quad([x - 0.232, -0.9, 1.35], [x, -0.9, 1.35], [x, -0.3, 0.14], [x - 0.232, -0.3, 0.14]);
        for (let k = 0; k < 5; k++) {
          const h = (t: number): At2 => [Math.sin(t) * 0.058, Math.cos(t) * 0.052], [xa, ya] = h(-1.6 + k * 0.64), [xb, yb] = h(-1.6 + (k + 1) * 0.64);
          for (let j = 0; j < 4; j++) {
            const at2 = (u: number, X: number, Y: number): P3 => [x + X, -0.3 - 0.6 * u + Y, 0.14 + 1.21 * u], u0 = j / 4, u1 = (j + 1) / 4, g = j % 2 ? 0.95 : 1.05;
            m.color(tile).quad(at2(u1, xa, ya), at2(u1, xb, yb), at2(u0, xb, yb), at2(u0, xa, ya), [g, g, g, g]);
          }
        }
        if (D.snow) m.color(SNOW).quad([x - 0.232, -0.83 + R() * 0.02, 1.36], [x, -0.83, 1.36], [x, -0.24, 0.13], [x - 0.232, -0.24, 0.13]);
      }
      if (D.snow) {
        m.color(SNOW);
        for (let i = 0; i < 16; i++) {
          const a = x0 + (L * i) / 16, b = a + L / 16, r = (x: number) => 0.045 + 0.02 * Math.sin(x * 5) + 0.012 * Math.sin(x * 13);
          for (let k = 0; k < 6; k++) {
            const p = (t: number, x: number): P3 => [x, -0.09 + Math.cos(t) * (0.13 + r(x)), Math.sin(t) * 0.18], t0 = -1.5 + k * 0.5, t1 = t0 + 0.5;
            m.quad(p(t0, a), p(t1, a), p(t1, b), p(t0, b));
          }
        }
      }
      // The demon's face at its end, seen from the side.
      m.push().turn(E + 0.02, -0.4, 0);
      m.color(darker(tile, 0.12)).box(0.12, 0.62, 0.44, 0.04, 0, 0);
      m.color(tile);
      rod(m, [[0.06, 0.6, 0], [0.12, 0.74, 0], [0.24, 0.84, 0], [0.38, 0.86, 0]], (t) => 0.075 * (1 - t * 0.85), 7);
      rod(m, [[0.1, 0.4, 0.12], [0.24, 0.42, 0.14], [0.32, 0.34, 0.14]], (t) => 0.06 * (1 - t * 0.6), 6);
      m.color(D.gold, 0.08).lump(0.13, 0.3, 0.19, 0.045, 0.045, 0, 1);
      if (D.snow) m.color(SNOW).lump(0.04, 0.66, 0, 0.16, 0.06, 0.1, 1);
      m.pop();
      // Something of the season has come down on it.
      const bits: Partial<Record<Country, RGB[]>> = { haru: [rgb(0xffc4d4), rgb(0xffdce6)], aki: [rgb(0xe04a2a), rgb(0xf09a3a), rgb(0xb82c2c)] };
      if (bits[c]) for (let i = 0; i < 46; i++) {
        const u = R(), x = x0 + 0.8 + R() * (L - 1), s = c === "aki" ? 0.045 : 0.024, a = R() * 6.28, y = -0.24 - 0.6 * u, z = 0.16 + 1.21 * u, q = (t: number, l: number): P3 => [x + Math.cos(a + t) * s * l, y + 0.02 - Math.sin(a + t) * s * l * 0.4, z + Math.sin(a + t) * s * l];
        m.color(bits[c]![i % bits[c]!.length]).quad(q(0, 1), q(1.57, 0.6), q(3.14, 1), q(4.71, 0.6));
      }
      at(-0.78, 0.03 + D.snow * 0.5, 0);
      m.foot = 0;
      cat(m, D, -0.42, 1);
      at(0, 0, 0);
      m.lamp([0.5, 1.2, -1.4], 1.3, 3.6, [1, 0.62, 0.28], 0).lamp([-0.2, 0.9, 1.7], 1.1, 2.9, [1, 0.62, 0.28], 0);
    },
  },
  // A pole at the edge of the page, and three carp that swim in the wind.
  carp: {
    half: 3.8, edge: 0.95, off: [5, 13], pin: ["top", 8, 0.03], come: true, wave: 0.42,
    build: ({ m, D, free, at }) => {
      const T = 8;
      at(-3.72, 0, 0);
      m.foot = 0;
      for (let i = 0; i < 9; i++) (m.color(i % 2 ? rgb(0x8a9a5a) : rgb(0x7a8a4c)).lathe([[0.1, -9 + i * 2], [0.092, -7.06 + i * 2]], 10), m.color(rgb(0x5a6a3c)).lathe([[0.112, -7.08 + i * 2], [0.112, -7 + i * 2]], 10));
      const swim = (y: number, l: number, r: number, back: RGB, belly: RGB, edge: RGB) => {
        while (l > 1 && ![0.2, 0.4, 0.6, 0.8, 1, 1.2].every((t) => free(-3.5 + l * t, y - 0.12 * t * t * l, 0, r * (1.1 - 0.3 * t) + 0.36 * t))) l *= 0.92;
        at(-3.62, y, 0);
        m.foot = 0;
        m.jitter = 0.05;
        const N = 15, M = 12, rad = (t: number) => r * (0.8 + 0.34 * Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.62)) * (1 - 0.62 * t ** 1.5), sag = (t: number) => -0.12 * l * t * t;
        m.flow = (p) => clamp((Math.abs(p[0]) / l) * 0.8, 0, 0.9);
        m.color(LACQUER).stick([-0.06, 0.12, 0], [0.12, r * 0.6, 0], 0.012, 0.012, 3).stick([-0.06, 0.12, 0], [0.12, -r * 0.6, 0], 0.012, 0.012, 3);
        const at3 = (t: number, a: number): P3 => [0.12 + t * l, sag(t) + Math.cos(a) * rad(t), Math.sin(a) * rad(t) * 0.8];
        for (let j = 0; j < N; j++)
          for (let i = 0; i < M; i++) {
            const t0 = j / N, t1 = (j + 1) / N, a0 = (i / M) * 6.2832, a1 = ((i + 1) / M) * 6.2832, up = Math.cos((a0 + a1) / 2);
            // A white mouth, the gill's line, then scales, each with its lighter edge.
            const col = j === 0 ? rgb(0xfff6ea) : j === 3 ? edge : up < -0.55 ? belly : j < 3 ? back : (i + j) % 2 ? back : lighter(back, 0.17);
            m.color(col, 0.05);
            const A = at3(t0, a0), B = at3(t0, a1), C = at3(t1, a1), E = at3(t1, a0);
            if (j > 3 && j < N - 1 && up >= -0.55) {
              const M0: P3 = [0, 1, 2].map((q) => (A[q] + B[q] + C[q] + E[q]) / 4) as P3;
              m.tri(A, B, M0).tri(E, A, M0).tri(B, C, M0);
              m.color(mix(col, edge, 0.5), 0.05).tri(C, E, M0);
            } else m.quad(A, B, C, E);
          }
        for (const z of [1, -1]) {
          const e = at3(0.13, 1.2);
          for (const [q, c2, o] of [[0.34, rgb(0xfff8ee), 0.012], [0.24, D.gold, 0.02], [0.15, LACQUER, 0.028]] as const) {
            const R0 = r * q, P = Array.from({ length: 10 }, (_, i): P3 => [e[0] + Math.cos(i * 0.628) * R0, e[1] + Math.sin(i * 0.628) * R0, z * (Math.abs(e[2]) + 0.03 + o)]);
            m.color(c2, 0.08);
            for (let i = 1; i < 9; i++) m.tri(P[0], P[i], P[i + 1]);
          }
          const f = at3(0.34, 2);
          m.color(edge, 0.05).quad([f[0], f[1], z * Math.abs(f[2])], [f[0] + l * 0.13, f[1] - r * 0.9, z * (Math.abs(f[2]) + 0.12)], [f[0] + l * 0.2, f[1] - r * 0.7, z * (Math.abs(f[2]) + 0.1)], [f[0] + l * 0.12, f[1], z * Math.abs(f[2]) * 0.96]);
        }
        const q = at3(1, 0), y1 = sag(1), k = rad(1);
        for (const s of [1, -1]) m.color(s > 0 ? back : edge, 0.05).quad([q[0], y1 + s * k, 0], [q[0], y1, 0], [q[0] + l * 0.12, y1 + s * k * 0.7, 0.02], [q[0] + l * 0.2, y1 + s * k * 2.2, 0.02]);
        const d = at3(0.42, 0), d1 = at3(0.68, 0);
        m.color(edge, 0.05).tri(d, d1, [(d[0] + d1[0]) / 2 + l * 0.05, d[1] + r * 0.5, 0]);
        m.flow = null;
      };
      swim(T - 0.62, 3.3, 0.44, rgb(0x2c3244), rgb(0xf4ece0), D.gold);
      swim(T - 1.62, 2.7, 0.36, rgb(0xd83c30), rgb(0xfdf0e4), rgb(0xffb85a));
      swim(T - 2.46, 2.1, 0.28, rgb(0x2f6ab8), rgb(0xf0f4fa), rgb(0x9fd0f0));
      at(0, 0.02, 0);
      m.lamp([-1.6, T - 1.4, 2.4], 1.3, 5.5, [1, 0.72, 0.42], 0);
    },
  },
  // Low down among what grows in the shallows: plumes of silver grass in autumn, the lotus in summer.
  reeds: {
    half: 3.4, off: [5, 9.5], pin: ["foot", 0, 0], come: true,
    build: ({ m, R, c, free, at }) => {
      const lotus = c !== "aki" && c !== "fuyu";
      if (lotus) {
        // Leaves like dishes on their stalks, and flowers between them.
        const spots: [number, number, number, number, boolean][] = [[-2.75, 1.9, 0.5, 1.05, false], [-3.35, 2.75, -0.5, 1, false], [2.95, 1.55, 0.4, 1.1, false], [-1.55, 0.72, 1, 0.8, false], [1.9, 0.62, 1.1, 0.8, false], [3.3, 2.7, -0.8, 0.9, false], [-2.05, 2.55, -0.2, 0.62, true], [2.35, 2.05, -0.3, 0.6, true], [0.3, 0.28, 1.4, 0.75, false], [-3.1, 3.7, -1, 0.5, true]];
        for (const [x, y0, z, r, bloom] of spots) {
          let y = y0;
          while (y > 0.3 && !free(x, y + (bloom ? 0.3 : 0), z, r)) y -= 0.25;
          at(x, -0.1, z);
          m.foot = 0.5;
          m.footH = 1.4;
          m.jitter = 0.04;
          const lean = (R() - 0.5) * 0.4, top: P3 = [lean, y, 0];
          m.flow = (p) => clamp(p[1] * 0.045, 0, 0.3);
          rod(m, [[0, -2, 0], [lean * 0.1, y * 0.35, 0], [lean * 0.5, y * 0.75, 0], top], () => 0.035, 6, () => rgb(0x3f7a50));
          if (bloom) {
            for (const [n, l, open, col] of [[8, r, 0.95, rgb(0xff9ac0)], [8, r * 0.92, 0.6, rgb(0xffb8d2)], [6, r * 0.8, 0.28, rgb(0xffdbe6)]] as const)
              for (let i = 0; i < n; i++) {
                const a = ((i + (open < 0.7 ? 0.5 : 0)) / n) * 6.283, p = (t: number, w: number): P3 => {
                  const o = Math.sin(t * 1.5) * open * l * 0.75, q = a + w * (0.42 - 0.1 * t);
                  return [top[0] + Math.cos(q) * (o + 0.05), top[1] + t ** 1.2 * l * (1.1 - open * 0.5), Math.sin(q) * (o + 0.05)];
                };
                m.color(col, 0.16).quad(p(0, 0), p(0.55, -1), p(1, 0), p(0.55, 1), [0.9, 0.96, 1.14, 0.96]);
              }
            m.color(rgb(0xf4c84a), 0.3).lump(top[0], top[1] + 0.12, 0, 0.13, 0.1, 0.1, 1);
          } else {
            const M = 18, tip = 0.32 + R() * 0.2, turn = R() * 6;
            const p = (i: number, t: number): P3 => {
              const a = (i / M) * 6.283, q = r * t * (1 + 0.05 * Math.sin(i * 2.6)), h = t * t * 0.2 * r + (t > 0.9 ? 0.07 * Math.sin(i * 1.9 + turn) : 0);
              return [top[0] + Math.cos(a) * q, top[1] + h - Math.sin(a) * q * tip, Math.sin(a) * q * 0.94];
            };
            for (let i = 0; i < M; i++) {
              const g = i % 2 ? 0.9 : 1.08, col = mix(rgb(0x2f7a56), rgb(0x5aa86a), (i % 3) / 3);
              m.color(col).tri(p(0, 0), p(i + 1, 0.5), p(i, 0.5), [1.25, g, g]);
              m.quad(p(i, 0.5), p(i + 1, 0.5), p(i + 1, 1), p(i, 1), [g, g, g * 0.86, g * 0.86]);
            }
            // Drops that stand on it.
            for (let i = 0; i < 3; i++) (m.color(rgb(0xe4fbff), 0.5), m.lump(...(p(R() * M, 0.2 + R() * 0.4) as P3), 0.035 + R() * 0.02, 0.024, 0, 1));
          }
          m.flow = null;
        }
        return;
      }
      // Silver grass. Each stem bows to the same side, as far as it can without hiding a window.
      const N = 34;
      for (let i = 0; i < N; i++) {
        const left = i % 2 === 0, u = R(), x = left ? -4.1 + u * 2.5 : 4.1 - u * 2.1, z = 1.6 - R() * 3.4;
        let h = (left ? 4.4 : 3.6) * (1 - u * 0.62) * (0.75 + R() * 0.45);
        const bow = 0.35 + R() * 0.55;
        while (h > 0.9 && !([0.75, 1].every((t) => free(x + bow * t * t * h * 0.42, h * t - 0.1, z, 0.26)))) h *= 0.86;
        at(x, -0.3, z);
        m.foot = 0.55;
        m.footH = 1.6;
        m.jitter = 0.05;
        const on = (t: number): P3 => [bow * t * t * h * 0.42, h * (t - 0.09 * t ** 3), 0], stem = rgb(0xa8885a);
        m.flow = (p) => clamp((p[1] / 5) ** 1.5 * 0.5, 0, 0.5);
        rod(m, Array.from({ length: 7 }, (_, j) => on(j / 6 - 0.12 * (1 - j / 6))), (t) => 0.022 - t * 0.012, 4, () => stem);
        // The plume: fine hairs to both sides that all hang to leeward.
        const long = Math.min(1.35, h * 0.36);
        for (let j = 0; j < 30; j++) {
          const t = j / 29, p = on(1 - (long / h) * (1 - t) * 0.9), l = (0.5 - 0.3 * t) * (0.8 + R() * 0.4), s = j % 2 ? 1 : -1, a = 0.5 + s * (0.42 - t * 0.2) + (R() - 0.5) * 0.24, w = 0.03;
          const q: P3 = [p[0] + Math.sin(a) * l, p[1] + Math.cos(a) * l * 0.62, p[2] + (R() - 0.5) * 0.22], e: P3 = [(p[0] + q[0]) / 2 + 0.03, (p[1] + q[1]) / 2 + 0.05, (p[2] + q[2]) / 2];
          m.color(mix(rgb(0xf4e2c0), rgb(0xd8b08a), R()), 0.12).quad(p, [e[0] + w, e[1] - w, e[2]], q, [e[0] - w, e[1] + w, e[2]]);
        }
        // Blades at its foot.
        for (let j = 0; j < 3; j++) {
          const d = R() < 0.5 ? 1 : -1, l = h * (0.3 + R() * 0.3), b = 0.5 + R() * 0.7, f = (t: number): P3 => [d * b * t * t * l * 0.7, l * (t - 0.4 * t * t), (j - 1) * 0.1 * t], w = 0.045;
          for (let q = 0; q < 4; q++) {
            const [a0, a1] = [f(q / 4), f((q + 1) / 4)], w0 = w * (1 - (q / 4) ** 2), w1 = w * (1 - ((q + 1) / 4) ** 2) + 0.002;
            m.color(mix(rgb(0x9a8a4a), rgb(0xc89a4a), R())).quad([a0[0] - w0, a0[1], a0[2]], [a0[0] + w0, a0[1], a0[2]], [a1[0] + w1, a1[1], a1[2]], [a1[0] - w1, a1[1], a1[2]]);
          }
        }
        m.flow = null;
      }
      m.lamp([0, 2, -2.5], 1, 7, [1, 0.62, 0.28], 0);
    },
  },
  // The bands of golden cloud between which the old screens show their towns.
  clouds: {
    half: 3.8, off: [5, 12], pin: ["top", 8, 0], come: true, wave: 0.05,
    build: ({ m, D, c, free, at, row, wide }) => {
      // Mist as the old painters drew it: long level bars with round ends, cut out of paper and laid one on the other, strewn with
      // scraps of leaf that grow fewer towards the ends.
      const T = 8, F = row(1, 0), r = rng(77), dawn = c === "asa", gold = rgb(dawn ? 0xf4dfb4 : 0xf6cf86), pale = rgb(0xfbeedd), far = lighter(D.red, dawn ? 0.68 : 0.3);
      // From t0 to t1 in from the side of the page (from outside it, if t0 is left out), R to each side of y.
      const bar = (s: 1 | -1, y: number, R: number, t1: number, z: number, tone: RGB, leaf: number, t0?: number) => {
        const from = t0 ?? (wide && s < 0 ? -7 : -1.6), room = (t: number) => free(s * (4 - t), y, z, R + 0.05);
        // As long as the windows leave it.
        for (let t = Math.max(from, 0); t < t1; t += 0.1) if (!room(t)) t1 = Math.max(from, t - 0.15);
        if (t1 - from < R * 2.4 || (t0 === undefined && t1 < 0.5)) return;
        at(s * 4, y, z);
        m.foot = 0;
        m.sway = 0.1;
        m.jitter = 0;
        const N = 9, a = from + (t0 === undefined ? 0 : R), b = t1 - R;
        const shape = (q: number, dz: number, lo: number, hi: number) => {
          const at = (x: number, h: number): P3 => [-s * x, h, dz], tone = (h: number) => lo + ((hi - lo) * (h / q + 1)) / 2, n = Math.max(1, Math.round((b - a) / 0.6));
          for (let i = 0; i < n; i++) for (const [h0, h1] of [[-q, 0], [0, q]]) m.quad(at(a + ((b - a) * i) / n, h0), at(a + ((b - a) * (i + 1)) / n, h0), at(a + ((b - a) * (i + 1)) / n, h1), at(a + ((b - a) * i) / n, h1), [tone(h0), tone(h0), tone(h1), tone(h1)], [0, 0, 1]);
          for (const [x, d] of t0 === undefined ? [[b, 1]] : [[b, 1], [a, -1]])
            for (let i = 0; i < N; i++) {
              const [u, v] = [(i / N - 0.5) * Math.PI, ((i + 1) / N - 0.5) * Math.PI], P = at(x + d * Math.cos(u) * q, Math.sin(u) * q), Q = at(x + d * Math.cos(v) * q, Math.sin(v) * q);
              m.quad(at(x, 0), P, Q, at(x, 0), [tone(0), tone(P[1]), tone(Q[1]), tone(0)], [0, 0, 1]);
            }
        };
        m.color(lighter(tone, 0.55), 0.2);
        shape(R + 0.022, -0.015, 0.9, 1.08);
        m.color(tone, tone === gold && !dawn ? 0.34 : 0.13);
        shape(R, 0, 0.74, 1.03);
        // The leaf.
        for (let i = 0, n = leaf * (b - Math.max(a, 0)) * R * 60; i < n; i++) {
          const t = 1 - Math.sqrt(r()), x = Math.max(a, 0) + (b - Math.max(a, 0)) * t, h = (r() * 2 - 1) * R * 0.86, q = 0.012 + r() * r() * 0.05, w = r() * 3.14, [e, f] = [Math.cos(w) * q, Math.sin(w) * q], v = 0.8 + r() * 0.4;
          m.color([v, 0.76 * v, 0.36 * v], 0.2 + r() * 0.35);
          m.quad([-s * x - e, h - f, 0.012], [-s * x + f, h - e, 0.012], [-s * x + e, h + f, 0.012], [-s * x - f, h + e, 0.012], undefined, [0, 0, 1]);
        }
      };
      // Above the lower tower, and over the shoulder of the higher one.
      bar(-1, T + 0.98, 0.34, 2.2, -0.6, pale, 0.4);
      bar(-1, T + 0.42, 0.34, 3.3, -0.5, far, 0.3);
      bar(-1, T - 0.95, 0.24, 2.7, -0.45, far, 0.4);
      bar(-1, T - 0.12, 0.3, 3.9, -0.3, pale, 0.7);
      bar(-1, T - 0.58, 0.27, 2.5, -0.15, gold, 0.5);
      bar(-1, T - 1.42, 0.13, 2.2, -0.35, pale, 0.6, 0.9);
      bar(1, T + 0.92, 0.34, 1.1, -0.6, pale, 0.4);
      bar(1, T + 0.36, 0.34, 1.9, -0.5, far, 0.3);
      bar(1, T - 0.1, 0.28, 1.35, -0.3, pale, 0.7);
      bar(1, T - 0.52, 0.22, 0.85, -0.15, gold, 0.5);
      // At the foot, with the water left free between them.
      bar(1, F + 0.98, 0.2, 1.3, -0.4, far, 0.4);
      bar(1, F + 0.62, 0.26, 2.3, -0.25, pale, 0.7);
      bar(1, F + 0.16, 0.32, 3.1, -0.1, gold, 0.5);
      bar(-1, F + 0.9, 0.18, 1.5, -0.4, far, 0.4);
      bar(-1, F + 0.56, 0.25, 1.9, -0.25, pale, 0.7);
      bar(-1, F + 0.12, 0.3, 2.7, -0.1, gold, 0.5);
      m.lamp([0, T - 4, 1.5], 0.9, 8, [1, 0.72, 0.42], 0);
    },
  },
};
// What one has with one's tea on the water, by the season.
function treat(m: Mesher, c: Country, D: Dress, x: number, y: number) {
  // The dish, on a foot.
  m.color(LACQUER).lathe([[0.05, y], [0.045, y + 0.02], [0.13, y + 0.035], [0.14, y + 0.045]], 14, { x, z: 0.02, cap: true });
  m.color(D.gold, 0.08).lathe([[0.142, y + 0.04], [0.142, y + 0.047]], 14, { x, z: 0.02 });
  const Y = y + 0.05;
  if (c === "aki" || c === "ten" || c === "mizu") {
    // Dumplings for the moon, one on the others.
    for (const [a, b, h] of [[-0.062, 0.05, 0], [0.062, 0.05, 0], [0, -0.05, 0], [0, 0.02, 0.075]]) m.color(rgb(0xfff6e4), 0.08).lump(x + a, Y + 0.042 + h, 0.02 + b, 0.05, 0.046, 0.01, 2);
  } else if (c === "natsu") {
    for (const [a, r] of [[-0.05, 0.3], [0.06, -0.25]]) {
      m.push().turn(x + a, Y, 0.02 + a * 0.5, r);
      const P = Array.from({ length: 9 }, (_, i): At2 => [Math.cos(Math.PI + (i / 8) * Math.PI) * 0.1, 0.1 + Math.sin(Math.PI + (i / 8) * Math.PI) * 0.1]);
      for (const z of [0.02, -0.02]) {
        for (let i = 0; i < 8; i++) {
          m.color(rgb(0xe8423a), 0.08).tri([0, 0.17, z], [P[i][0] * 0.86, 0.1 + (P[i][1] - 0.1) * 0.86, z], [P[i + 1][0] * 0.86, 0.1 + (P[i + 1][1] - 0.1) * 0.86, z]);
          m.color(rgb(0x3f8a4a)).quad([P[i][0], P[i][1], z], [P[i + 1][0], P[i + 1][1], z], [P[i + 1][0] * 0.86, 0.1 + (P[i + 1][1] - 0.1) * 0.86, z], [P[i][0] * 0.86, 0.1 + (P[i][1] - 0.1) * 0.86, z]);
        }
        m.color(LACQUER);
        for (const [q, h] of [[-0.03, 0.08], [0.03, 0.08], [0, 0.05], [0, 0.115]]) m.quad([q - 0.005, h, z * 1.1], [q, h - 0.009, z * 1.1], [q + 0.005, h, z * 1.1], [q, h + 0.009, z * 1.1]);
      }
      for (let i = 0; i < 8; i++) m.color(rgb(0x2c6a3a)).quad([P[i][0], P[i][1], -0.02], [P[i + 1][0], P[i + 1][1], -0.02], [P[i + 1][0], P[i + 1][1], 0.02], [P[i][0], P[i][1], 0.02]);
      m.pop();
    }
  } else if (c === "fuyu") {
    for (const [a, b, h] of [[-0.055, 0.03, 0], [0.055, 0.035, 0], [0, -0.05, 0], [0, 0.01, 0.07]]) (m.color(rgb(0xf49a2c), 0.06).lump(x + a, Y + 0.04 + h, 0.02 + b, 0.054, 0.042, 0.02, 2), m.color(rgb(0x4a8a4a)).lump(x + a, Y + 0.083 + h, 0.02 + b, 0.012, 0.008, 0, 1));
  } else {
    // Three dumplings to a stick, pink and white and green.
    for (const [a, r] of [[-0.05, -0.34], [0.05, 0.22]]) {
      m.push().turn(x + a, Y + 0.02, 0.05, 0, 0, r);
      m.color(rgb(0xd8b888)).stick([0, -0.02, 0], [0, 0.25, 0], 0.007, 0.005, 5);
      [rgb(0x9ac878), rgb(0xfff8ee), rgb(0xff9ab4)].forEach((q, i) => m.color(q, 0.08).lump(0, 0.055 + i * 0.066, 0, 0.037, 0.035, 0.01, 2));
      m.pop();
    }
  }
  // A cup beside it.
  m.color(rgb(0x3a5a78)).lathe([[0.028, y], [0.032, y + 0.02], [0.05, y + 0.035], [0.055, y + 0.085]], 12, { x: x - 0.27, z: 0.02 });
  m.color(rgb(0x9ab46a), 0.05).lathe([[0, y + 0.072], [0.052, y + 0.073]], 12, { x: x - 0.27, z: 0.02 });
}
// A glass bell in the wind, with its strip of paper. It hangs from the top of its own place.
function chime(m: Mesher, free: Build["free"], T: number) {
  if (!free(-0.69, T - 0.4, -0.46, 0.18)) return;
  m.color(LACQUER).stick([0, 0, 0], [0, -0.1, 0], 0.004, 0.004, 3);
  m.color(rgb(0xbfe4f0), 0.22).lathe([[0.062, -0.21], [0.085, -0.17], [0.072, -0.12], [0.02, -0.095]], 14);
  m.color(rgb(0xe8524a), 0.2);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.2566;
    m.lump(Math.sin(a) * 0.083, -0.165, Math.cos(a) * 0.083, 0.016, 0.012, 0, 1);
  }
  m.flow = (p) => clamp((-p[1] - 0.2) * 0.22, 0, 0.12);
  m.color(LACQUER).stick([0, -0.1, 0], [0, -0.3, 0], 0.003, 0.003, 3);
  m.color(rgb(0xfdf4e0), 0.12).quad([-0.03, -0.56, 0], [0.03, -0.56, 0], [0.03, -0.3, 0], [-0.03, -0.3, 0]);
  m.color(rgb(0xe8524a), 0.12).quad([-0.03, -0.56, 0.002], [0.03, -0.56, 0.002], [0.03, -0.52, 0.002], [-0.03, -0.52, 0.002]);
  m.flow = null;
}

// Where the glass waits before the towers of each country, and what is close by there. Never the same twice running.
export const VIEWS: Record<Lived, { stage: StageId; near: NearId | "trees" }[]> = {
  haru: [{ stage: "front", near: "trees" }, { stage: "under", near: "bridge" }, { stage: "above", near: "ridge" }, { stage: "corner", near: "gate" }, { stage: "aboard", near: "boat" }],
  natsu: [{ stage: "front", near: "trees" }, { stage: "shallows", near: "reeds" }, { stage: "aboard", near: "boat" }, { stage: "through", near: "torii" }, { stage: "corner", near: "carp" }],
  aki: [{ stage: "front", near: "trees" }, { stage: "shallows", near: "reeds" }, { stage: "above", near: "ridge" }, { stage: "through", near: "torii" }, { stage: "corner", near: "gate" }],
  fuyu: [{ stage: "front", near: "trees" }, { stage: "under", near: "bridge" }, { stage: "corner", near: "gate" }, { stage: "aboard", near: "boat" }, { stage: "above", near: "ridge" }],
  ten: [{ stage: "front", near: "clouds" }, { stage: "through", near: "torii" }, { stage: "aboard", near: "boat" }, { stage: "corner", near: "gate" }],
  asa: [{ stage: "front", near: "clouds" }, { stage: "through", near: "torii" }],
  mizu: [{ stage: "front", near: "reeds" }],
};

const SIGN_VERT = /* glsl */ `out vec2 vQ; out vec3 vW; void main(){ vQ=uv; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
const SIGN_FRAG = /* glsl */ `in vec2 vQ; in vec3 vW; out vec4 o; uniform sampler2D uSign; uniform float uUp, uClip; void main(){ if(uClip>.5) discard; float a=texture(uSign,vQ).r*uUp*(1.-gone(-vW.z)); int i=-vW.z>uDoor?15:0; o=vec4(hazeOf(i,normalize(vW-uCam))*.03*a+vec3(.012,.004,.006)*a,a*.94); }`;

type Kept = { geo: THREE.BufferGeometry; signs: Sign[]; clear: boolean };
const KEPT = new Map<string, Kept>();
// How far off it stands for a page like this, and how far it is raised.
function put(k: Kind, v: View, nearer: number, down: number): { d: number; up: number } {
  const half = Math.min(v.mid, v.W - v.mid) * (k.edge ?? 1), d = clamp((k.half * v.k) / half, ...k.off) * nearer, [where, y, by, z = 0] = k.pin;
  const row = where === "top" ? v.top + (by + down) * v.H : v.H - by * v.H;
  return { d, up: v.eye + ((v.hor - row) * (d - z)) / v.k - y };
}
const LOWER = [0.045, 0.025, 0.012]; // of the page's height
// Whether any of it stands before a window on the page.
function covers(geo: THREE.BufferGeometry, v: View, d: number, up: number) {
  const P = geo.getAttribute("position").array, V = geo.getAttribute("piv").array, I = geo.index!.array, n = P.length / 3, X = new Float32Array(n), Y = new Float32Array(n), gap = 2;
  const L = Math.min(...v.holes.map((h) => h.x - h.w)) - gap, R = Math.max(...v.holes.map((h) => h.x + h.w)) + gap;
  for (let i = 0, j = 0; i < n; i++, j += 3) {
    const D = d - P[j + 2] - V[j + 2], per = v.k / Math.max(0.2, D);
    X[i] = v.mid + (P[j] + V[j]) * per;
    Y[i] = v.hor - (P[j + 1] + V[j + 1] + up - v.eye) * per;
  }
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2], x0 = Math.min(X[a], X[b], X[c]), x1 = Math.max(X[a], X[b], X[c]);
    if (x1 < L || x0 > R) continue;
    const y0 = Math.min(Y[a], Y[b], Y[c]), y1 = Math.max(Y[a], Y[b], Y[c]);
    for (const h of v.holes) {
      const l = h.x - h.w - gap, r = h.x + h.w + gap, o = h.y - h.h - gap, u = h.y + h.h + gap;
      if (x1 < l || x0 > r || y1 < o || y0 > u) continue;
      // Beside it for all that, if one of the three sides keeps them apart.
      const apart = ([[a, b, c], [b, c, a], [c, a, b]] as const).some(([p, q, w]) => {
        const nx = Y[q] - Y[p], ny = X[p] - X[q], at = nx * X[p] + ny * Y[p], in3 = nx * X[w] + ny * Y[w] - at, s = in3 < 0 ? -1 : 1;
        return Math.min(...[l, r].flatMap((x) => [o, u].map((y) => -s * (nx * x + ny * y - at)))) > 0;
      });
      if (!apart) return true;
    }
  }
  return false;
}
export class Near {
  readonly group = new THREE.Group();
  s = -1e9;
  // Whether it stands in the water, and so is seen in it too.
  stands = false;
  private off = { value: 0 };
  private aside = { value: new THREE.Vector4(0, 1, 0, 0) };
  private come = { value: new THREE.Vector4(0, 0, 0, 0) };
  private front = { value: -1e9 };
  private mesh: THREE.Mesh;
  private sign: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private cv = document.createElement("canvas");
  private tex: THREE.CanvasTexture;
  private kind: Kind | null = null;
  private up = 0;
  private is: { id: NearId; c: Country; side: 1 | -1; across: (s: number) => number } | null = null;
  private to = { s: 0, x: 0, slope: 0, up: 0 };
  private now = { s: 0, x: 0, slope: 0, up: 0 };
  private hung: Sign | null = null;
  private letter = "";
  private away = false;
  private off3 = { d: 0, up: 0 };
  // It comes along with the glass until that has arrived, and stays there.
  rides = false;
  // How far the glass has still to go. What slides in does so when it is all but there: further off the windows are elsewhere on the page.
  left = 0;
  private wait = 0;
  constructor(private e: Engine) {
    // It is what the way is cleared for, so it takes no part in the clearing.
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), e.paper({ uOff: this.off, uFree: this.aside, uCome: this.come, uFront: this.front, uRip: { value: 1 }, uClear: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uSight: { value: [0, 1].map(() => new THREE.Vector4(-1e9, 0, 0, 1)) }, uOpen: { value: 0 } }));
    this.cv.width = this.cv.height = 256;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.sign = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 10, 12), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: COMMON + SIGN_VERT, fragmentShader: COMMON + HAZE + SIGN_FRAG, uniforms: { ...e.u, uSign: { value: this.tex }, uUp: { value: 0 } } }));
    this.mesh.frustumCulled = this.sign.frustumCulled = false;
    this.sign.renderOrder = 40;
    this.group.add(this.mesh, this.sign);
    this.group.visible = false;
  }
  set(id: NearId, c: Country, v: View, flip: boolean, across: (s: number) => number) {
    this.kind = KINDS[id];
    this.is = { id, c, side: flip ? -1 : 1, across };
    this.stands = !this.kind.come;
    this.up = 0;
    this.wait = this.kind.come ? 0.25 : 0.05;
    this.rides = !!this.kind.come;
    this.front.value = -1e9;
    this.come.value.x = this.kind.come ? 7 : 0; // what was here before may have been left on its way in
    this.group.visible = true;
    this.mesh.visible = this.sign.visible = false;
    this.fit(v);
    this.now = { ...this.to };
    this.place();
  }
  // The page has another shape than it had when this was put up: a sheet with more lines on it, or a phone turned over.
  fit(v: View) {
    const k = this.kind, own = this.is;
    if (!k || !own) return;
    const { id, c, side } = own, wide = v.W > v.H;
    let g: Kept | undefined, d = 0, up = 0;
    // As far down from under the sheet as the windows leave room for, that it may be seen. The closer it is, the further out its
    // sides are; further off all of it is smaller. Where there is no room for it at all it stays away.
    const low = k.pin[0] === "top" ? LOWER.map((q) => [1, q]) : [];
    for (const [by, down] of [...low, [1, 0], [0.88, 0], [1.16, 0], [0.77, 0], [1.35, 0], [0.68, 0], [1.55, 0]]) {
      if (g?.clear) break;
      ({ d, up } = put(k, v, by, down));
      const key = [id, c, side, d.toFixed(2), up.toFixed(1), Math.round(v.hor / 8), v.H, ...v.holes.map((h) => `${Math.round(h.x / 8)},${Math.round(h.y / 8)}`)].join("/");
      g = KEPT.get(key);
      if (g) KEPT.delete(key);
      else {
        const m = new Mesher(rng(31)), signs: Sign[] = [], fold: Fold = k.come ? STILL : GROW;
        // On the page, with a finger's breadth round it.
        const free: Build["free"] = (x, y, z, r) => {
          const per = v.k / Math.max(0.5, d - z), X = v.mid + x * per, Y = v.hor - (y + up - v.eye) * per, q = r * per + 5;
          return !v.holes.some((h) => Math.abs(X - h.x) < h.w + q && Math.abs(Y - h.y) < h.h + q);
        };
        const at: Build["at"] = (x, y, z, ry = 0) => m.obj(side * x, y, z, 0, fold).turn(0, 0, 0, ry, 0, 0, side, 1, 1);
        k.build({ m, R: m.rnd, D: DRESS[lived(c)], c, side, at, wide, sign: (s) => signs.push(s), free: (x, y, z, r) => free(side * x, y, z, r), row: (q, z) => v.eye - ((q * v.H - v.hor) * (d - z)) / v.k - up });
        const geo = toGeo(m.raw());
        g = { geo, signs, clear: !covers(geo, v, d, up) };
      }
      KEPT.set(key, g);
    }
    if (!g) return;
    while (KEPT.size > 24) {
      const [old, was] = KEPT.entries().next().value!;
      was.geo.dispose();
      KEPT.delete(old);
    }
    this.away = !g.clear;
    this.mesh.geometry = g.geo;
    this.to = { s: v.s0 + d, x: v.x0 - v.slope * d, slope: v.slope, up };
    this.off3 = { d, up: up - v.eye };
    const S = g.signs[0] ?? null;
    if (S && this.letter !== S.t) {
      const q = this.cv.getContext("2d")!;
      q.fillStyle = "#000";
      q.fillRect(0, 0, 256, 256);
      q.fillStyle = "#fff";
      q.textAlign = "center";
      q.textBaseline = "middle";
      q.font = `900 236px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Noto Serif CJK JP",serif`;
      q.fillText(S.t, 128, 138);
      this.tex.needsUpdate = true;
      this.letter = S.t;
    }
    this.hung = S;
  }
  private place() {
    const k = this.kind!, { s, x, slope, up } = this.now, S = this.hung;
    this.s = s;
    this.off.value = -s;
    this.aside.value.set(x - this.is!.across(s), 1, slope, 0);
    this.come.value.y = up;
    this.come.value.z = k.pin[0] === "top" ? k.pin[1] - 0.1 : 1e6;
    this.come.value.w = k.wave ?? 0;
    if (!S) return;
    // Laid round the front of the lantern.
    const p = this.sign.geometry.getAttribute("position") as THREE.BufferAttribute, uv = this.sign.geometry.getAttribute("uv"), l = 1 / Math.hypot(1, slope);
    for (let i = 0; i < p.count; i++) {
      const a = (uv.getX(i) - 0.5) * 2 * Math.asin(Math.min(0.96, S.h / 2 / S.r)), t = uv.getY(i) - 0.5, bulge = Math.sin(Math.PI * (0.13 + 0.74 * (0.5 + t * 0.74))) ** 0.62, X = S.x + Math.sin(a) * S.r * bulge * 1.02, Z = S.z + Math.cos(a) * S.r * bulge * 1.035;
      p.setXYZ(i, x + (X + Z * slope) * l, S.y + t * S.h + up, -s + (-X * slope + Z) * l);
    }
    p.needsUpdate = true;
  }
  step(at: number, dt: number) {
    if (!this.group.visible) return;
    if (!this.rides && (this.s < at - 3 || this.s > at + 400)) return void (this.group.visible = false);
    const n = this.now, t = this.to;
    if (!this.rides && (n.s !== t.s || n.x !== t.x || n.up !== t.up)) {
      const f = this.up > 0 && Math.abs(n.s - t.s) + Math.abs(n.up - t.up) > 0.004 ? 1 - Math.exp(-4 * dt) : 1;
      for (const k of ["s", "x", "slope", "up"] as const) n[k] += (t[k] - n[k]) * f;
      this.place();
    }
    if ((this.wait -= dt) > 0 || (this.kind?.come && !this.up && this.left > 2.4 && this.wait > -2.5)) return;
    if (this.kind?.come) {
      this.up = Math.min(1, this.up + dt / 0.8);
      this.mesh.visible = this.up > 0;
      this.come.value.x = 7 * (1 - this.up) ** 3;
      this.front.value = 1e9;
    } else {
      this.mesh.visible = true;
      this.up = Math.min(1, this.up + dt / 0.95);
      this.front.value = this.s + this.up * this.e.u.uSpan.value * 2.05;
    }
    if (this.away) this.mesh.visible = false;
    this.sign.visible = !!this.hung && this.mesh.visible;
    this.sign.material.uniforms.uUp.value = clamp((this.up - 0.8) * 5, 0, 1);
  }
  // Where the glass is, how high, and which way it looks.
  ride(x: number, y: number, s: number, slope: number) {
    if (!this.rides || !this.group.visible) return;
    const { d, up } = this.off3;
    this.now = { s: s + d, x: x - slope * d, slope, up: y + up };
    this.place();
  }
  // It has arrived, or has been answered before that: then it stays where it is.
  alight(stay: boolean) {
    if (this.rides && stay) this.to = { ...this.now };
    this.rides = false;
  }
  hide() {
    this.group.visible = false;
  }
}
