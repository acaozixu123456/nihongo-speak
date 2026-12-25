// Autumn's: one crag, and five halls hung on the face of it, as at Mitoku and Kiyomizu: old timber without paint under bark
// roofs, a stage out on struts before each, maples in the clefts, and on the peak a shrine no bigger than a hat.
import { FIVE, FOOT, GATE, gate, paneW, THREE_, type Made, type Storey } from "./forms";
import { hall, PANE, SILL, WALL, type Style } from "./hall";
import { crs, GROW, Mesher, mix, norm, rgb, rng, sub, type P3, type RGB } from "./kit";
import { gable } from "./roofs";

const N3 = 10; // the storeys of the tower of three are numbered from here
const JUT = [0.55, -0.45, 0.5, -0.45, 0.4, 0];
const TOP = SILL + PANE, WOOD = rgb(0x6a4430), DARK = rgb(0x2c1b18), PALE = rgb(0x9a6e4c), GOLD = rgb(0xe0a044), RED = rgb(0xc8432a), LIT = rgb(0xffc981);
const BARK = [rgb(0x5a4034), rgb(0x644839), rgb(0x503830), rgb(0x6c4e3a)], CUT = rgb(0x93694a), ROCK: RGB[] = [rgb(0xcab4ac), rgb(0xdcc4b0), rgb(0xb0a0a8), rgb(0xe8ceb2)], MOSS = rgb(0xb09a50);
const LEAF = [rgb(0xe04a26), rgb(0xf0782c), rgb(0xc23228), rgb(0xf4a43a)], FALLEN = [rgb(0xe0582c), rgb(0xf08c34), rgb(0xc8402c)];

// ---- The rock ----
// Its outline, going round from the front left: how far to the side and to the front, as signs and shares of its width; at 2 and
// 4 stand the jambs of a way in.
const P = 16;
type Line = { W: number; G: number; y: number; id: number; more?: number; jamb?: boolean; set?: number; lean?: number };
// One line round it. id: the same number is the same line, so that what is built apart fits together. set: how far its face
// lies behind the windows. lean: how much further out it is to the right than to the left.
function ringOf(l: Line): P3[] {
  const { W, G, id, more = 0, set = 1.15, lean = 0 } = l, X = W + 1.05 + more, F = W - set + Math.min(0, more), r = rng(id * 131 + 7), n = () => r() * 2 - 1, out = Math.max(0, more) * 0.5;
  const face = (s: 1 | -1): [number, number][] => [[-X, F - 1.1 + out], [-(G + X) / 2, F + 0.1 + out], [-G, F], [0, F], [G, F], [(G + X) / 2, F + 0.1 + out], [X, F - 1.1 + out]].map(([x, z]) => [x * s, z * s]);
  const pts = [...face(1), [X + 0.45, W * 0.12] as [number, number], ...face(-1), [-X - 0.45, -W * 0.12] as [number, number]];
  return pts.map(([x, z], i) => {
    const k = i % 8, jamb = k === 2 || k === 4, a = n(), b = n(), c = n(), wild = k === 3 ? 0.3 : k === 7 ? 0.75 : 0.6;
    if (jamb && l.jamb) return [x, l.y, z];
    return [x + (Math.abs(x) > G + 0.5 ? lean : 0) + (Math.abs(x) > G ? Math.sign(x) * a * wild * 0.8 : 0), l.y + (jamb ? 0 : c * 0.24), z + (k < 7 ? Math.sign(z) * Math.abs(b) * wild * 0.7 : b * 0.5)];
  });
}
// The face between two lines, in flat pieces; what lies flat enough has moss and leaves on it. way: left open where one goes in.
function face(m: Mesher, a: P3[], b: P3[], way: boolean, seed: number) {
  const r = rng(seed * 57 + 3);
  m.jitter = 0.05;
  for (let i = 0; i < P; i++) {
    if (way && [2, 3, 10, 11].includes(i)) continue;
    const j = (i + 1) % P, c = mix(ROCK[Math.floor(r() * 4)], ROCK[Math.floor(r() * 4)], r());
    const put = (p: P3, q: P3, s: P3) => {
      const n = norm(crs(sub(q, p), sub(s, p)));
      n[1] > 0.55 ? m.color(mix(MOSS, FALLEN[Math.floor(r() * 3)], 0.3 + r() * 0.6), 0.06) : m.color(mix(c, ROCK[2], Math.max(0, -n[1]) * 0.8));
      m.tri(p, q, s);
    };
    if ((i + seed) % 2) (put(a[i], a[j], b[j]), put(a[i], b[j], b[i]));
    else (put(a[i], a[j], b[i]), put(a[j], b[j], b[i]));
  }
}
function lid(m: Mesher, a: P3[], up: boolean) {
  const c: P3 = [0, a.reduce((s, p) => s + p[1], 0) / P, 0];
  m.color(up ? mix(MOSS, FALLEN[1], 0.6) : ROCK[2]);
  for (let i = 0; i < P; i++) up ? m.tri(a[i], a[(i + 1) % P], c) : m.tri(a[(i + 1) % P], a[i], c);
}
function maple(m: Mesher, x: number, y: number, z: number, r: number, lean: number) {
  const R = m.rnd;
  m.color(rgb(0x3a2620)).stick([x - lean * r * 0.9, y - r * 0.9, z - 0.2], [x - lean * r * 0.2, y - r * 0.2, z], 0.12, 0.07, 5).stick([x - lean * r * 0.2, y - r * 0.2, z], [x + lean * r * 0.5, y + r * 0.2, z], 0.07, 0.03, 4);
  m.sway = 0.12;
  // In flat clouds of leaves, one over the other.
  for (let i = 0; i < 4; i++) m.leaves(x + (R() - 0.4) * lean * r * 1.1, y - r * 0.15 + i * r * 0.26, z + (R() - 0.5) * r * 0.5, r * (0.78 - i * 0.12), r * 0.3, 26, 0.24, i % 2 ? [LEAF[0], LEAF[1], LEAF[2]] : [LEAF[0], LEAF[1], LEAF[3]], { glow: 0.07, flat: 0.5 });
  m.sway = 0;
}
// A lantern of bronze that hangs from the eaves: six sides, a little roof.
function bronze(m: Mesher, x: number, y: number, z: number, r: number) {
  m.color(DARK).stick([x, y, z], [x, y - 0.22, z], 0.02, 0.02, 3).lathe([[r * 1.45, y - 0.42], [r * 0.5, y - 0.24], [0, y - 0.18]], 6, { x, z });
  m.color(LIT, 0.95).lathe([[r * 0.8, y - 0.42 - r * 1.9], [r * 0.86, y - 0.42]], 6, { x, z });
  m.color(DARK).lathe([[0, y - 0.6 - r * 1.9], [r, y - 0.42 - r * 1.9], [r * 0.8, y - 0.38 - r * 1.9]], 6, { x, z });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283;
    m.stick([x + Math.sin(a) * r * 0.86, y - 0.42 - r * 1.9, z + Math.cos(a) * r * 0.86], [x + Math.sin(a) * r * 0.92, y - 0.42, z + Math.cos(a) * r * 0.92], 0.025, 0.025, 3);
  }
  m.lamp([x, y - 0.5 - r, z], 0.8, 4.2, [1, 0.62, 0.28], r * 3.6);
}
// Posts, and the rails let through them, from the floor at h down to low.
function stilts(m: Mesher, W: number, z: number, h: number, low: number, n: number, rails: number[]) {
  for (let j = 0; j <= n; j++) {
    const x = -W + (2 * W * j) / n;
    m.color(j % 2 ? WOOD : PALE).box(0.28, h - low, 0.28, x, low, z, { no: "tb" });
  }
  for (const y of rails) m.color(PALE).box(W * 2 + 0.6, 0.2, 0.14, 0, y, z + 0.02);
}
// The lines of the rock at a storey, from under its floor to under the next: numbered on from the foot up.
const lines = (s: Storey, i: number, next: Storey | null): Line[] => {
  const l = (o: Storey, k: number, y: number, more: number, jamb = false): Line => ({ W: o.w / 2, G: paneW(o) / 2 + 0.52, y, id: k, more, jamb });
  // It juts out now to this side, now to that, and there it has a ledge.
  const f = i % N3, a = JUT[f], b = JUT[f + 1], wide = (k: number) => Math.max(0, 0.5 - k * 0.14);
  const row: [y: number, more: number, lean: number][] = [[0.05, 0.75, a * 1.5], [0.42, 0, a], [2.1, -0.25, a * 0.5], [3.8, 0.1, b * 0.6]];
  return [{ ...l(s, i * 5, -0.55, 0.05 + wide(f)), lean: a }, ...row.map(([y, more, lean], k) => ({ ...l(s, i * 5 + 1 + k, y, more + wide(f), true), lean })), { ...l(next ?? s, i * 5 + 5, s.h - 0.55, 0.05 + wide(f + 1)), lean: b }];
};
function storey(m: Mesher, S: Style, s: Storey, i: number, no: number, next: Storey | null, side: number, stilt: number) {
  const { w, y0, cx, h } = s, W = w / 2, pw = paneW(s) / 2, J = pw + 0.42, D = pw + 1.05, Z = W + 0.85;
  m.obj(cx, y0, no * 0.01, 0, GROW);
  m.foot = 0;
  const L = lines(s, i, next).map(ringOf);
  L.forEach((r, k) => k && face(m, L[k - 1], r, k > 1 && k < 5, no * 6 + k));
  hall(m, S, W, pw, 0.31, TOP, no);
  for (const z of [1, -1]) {
    m.push().turn(0, 0, 0, z > 0 ? 0 : Math.PI);
    // The front of the hall, which stands out from the rock.
    for (const q of [1, -1]) {
      m.color(DARK).box(0.14, WALL - 0.1, 1.7, q * J, 0.1, W - 0.85, { no: "tbk" });
      for (let j = 0; j < 4; j++) m.color(j % 2 ? WOOD : PALE).box(0.05, WALL - 0.5, 0.36, q * (J + 0.08), 0.3, W - 0.24 - j * 0.42, { no: "tb" });
      m.color(WOOD).box(0.34, WALL - 0.2, 0.34, q * J, 0.2, W - 0.02, { no: "b" });
      m.color(PALE).box(0.62, 0.16, 0.7, q * J, WALL - 0.32, W + 0.12).box(0.34, 0.14, 1.1, q * J, WALL - 0.16, W + 0.24);
    }
    m.color(DARK).box(J * 2, WALL - TOP + 0.3, 0.2, 0, TOP, W - 0.1);
    m.color(RED).box(J * 2 + 0.2, 0.18, 0.3, 0, TOP - 0.02, W);
    m.color(WOOD).box(J * 2, 0.16, 0.3, 0, SILL - 0.14, W);
    // The stage before it, on beams whose ends one sees, and struts back to the rock.
    m.color(PALE).box(D * 2, 0.15, Z - W + 1.5, 0, 0.12, (Z + W - 1.5) / 2);
    m.color(WOOD).box(D * 2 - 0.2, 0.2, 0.2, 0, -0.08, Z - 0.16).box(D * 2 - 0.2, 0.2, 0.2, 0, -0.08, W - 0.5);
    const N = Math.round((D * 2) / 0.85);
    for (let j = 0; j <= N; j++) m.color(j % 2 ? CUT : PALE).box(0.17, 0.2, 0.3, -D + 0.16 + ((D * 2 - 0.32) * j) / N, -0.1, Z - 0.02, { no: "k" });
    if (stilt && z > 0) stilts(m, D - 0.2, Z - 0.3, 0, -stilt, 6, stilt > 3 ? [-1.4, -3, -4.6] : [-1.1]);
    else for (const x of [-0.9, -0.42, 0.42, 0.9]) m.color(WOOD).stick([x * D, -0.05, Z - 0.2], [x * D * 0.92, -1.25, W - 0.95], 0.1, 0.1, 4);
    for (const q of [1, -1]) {
      const a = pw + 0.3, l = D - 0.08 - a, x = q * (a + l / 2);
      for (const [y, t] of [[1, 0.1], [0.72, 0.06], [0.46, 0.06]]) {
        m.color(RED).box(l, t, t, x, y, Z - 0.1);
        m.box(t, t, Z - W + 0.3, q * (D - 0.1), y, (Z + W - 0.3) / 2);
      }
      for (const v of [a, D - 0.1]) m.color(RED).box(0.13, 0.82, 0.13, q * v, 0.26, Z - 0.1, { no: "b" });
      m.color(GOLD, 0.1).lathe([[0.1, 1.06], [0.12, 1.18], [0, 1.38]], 6, { x: q * a, z: Z - 0.1 });
    }
    // Its roof runs back into the rock: a gable, a brow or one slope, by turns.
    const low = h < 4.95, kind = no % 3, look = { wall: mix(WOOD, DARK, 0.4), board: PALE, gold: GOLD, thick: 0.26, over: 0.3 };
    if (next && kind !== 1) {
      m.push().turn(0, WALL + 0.02, W + 0.62);
      gable(m, { ...look, w: J * 2 + 2, h: low ? 0.68 : 0.9, deep: 2.4, top: BARK[kind], bow: kind === 2 });
      m.pop();
    } else if (next) {
      const X = J + 0.95, n = 9, rise = 0.78;
      for (let j = 0; j < n; j++) {
        const a = -X + (2 * X * j) / n, b = a + (2 * X) / n, f = (x: number) => (Math.abs(x) / X) ** 3 * 0.26, y = WALL + 0.04;
        m.color((j * 7) % 5 === 0 ? FALLEN[j % 3] : BARK[j % 4]).quad([a, y + 0.24 + f(a), W + 1.05], [b, y + 0.24 + f(b), W + 1.05], [b, y + 0.24 + rise, W - 1.5], [a, y + 0.24 + rise, W - 1.5]);
        m.color(CUT).quad([a, y + f(a), W + 1.02], [b, y + f(b), W + 1.02], [b, y + 0.24 + f(b), W + 1.05], [a, y + 0.24 + f(a), W + 1.05]);
        m.color(DARK).quad([b, y + f(b), W + 1.02], [a, y + f(a), W + 1.02], [a, y + rise * 0.6, W - 1.2], [b, y + rise * 0.6, W - 1.2]);
      }
    } else {
      // The uppermost has the great gable.
      m.push().turn(0, WALL + 0.04, W + 0.7);
      gable(m, { ...look, w: J * 2 + 2.6, h: J * 0.62, deep: 2.6, top: BARK[0], thick: 0.32, over: 0.45, light: 0.6 });
      m.pop();
      m.color(DARK).box(0.38, 0.36, 3.2, 0, WALL + J * 0.62 + 0.3, W - 0.3);
      m.color(GOLD).box(0.42, 0.09, 3.26, 0, WALL + J * 0.62 + 0.44, W - 0.3, { no: "tb" });
    }
    for (const q of [1, -1]) bronze(m, q * (J + 0.62), WALL - 0.06, W + 0.72, 0.18);
    m.lamp([0, 1.9, W + 1.2], 1.3, 6.6, [1, 0.62, 0.28], 0);
    for (const q of [1, -1]) m.lamp([q * (J + 1), 2.2, W + 0.9], 0.9, 4.6, [1, 0.62, 0.28], 0);
    m.pop();
  }
  // In the clefts to both sides.
  maple(m, side * (W + 1.7), h * 0.5 + 0.9, W * 0.12, 1.45, side);
  if (no % 2) maple(m, -side * (W + 1.5), h * 0.24, W * 0.3, 0.85, -side);
  if (next) return;
  // The peak, and what stands on it.
  const up: Line[] = [[1.3, 0.1, 1], [2.9, -0.7, 0.8], [4.5, -1.5, 0.52], [5.7, -2.1, 0.3]].map(([y, more, k], j) => ({ W: W * k + (1 - k) * 1.2, G: (pw + 0.5) * k, y: h - 0.55 + y, id: (i + 1) * 5 + 1 + j, more, set: 1.2 - (1 - k) * 0.6, lean: side * (1 - k) * 1.6 }));
  let was = L[5];
  up.forEach((l, k) => {
    const r = ringOf(l);
    face(m, was, r, false, no * 7 + k);
    was = r;
  });
  lid(m, was, true);
  // A shrine for one candle, and a maple bent over it.
  const y = h + 5, x = side * 0.75;
  maple(m, x - side * 1.1, y + 1.7, -0.8, 1.6, side);
  m.color(PALE).box(1.2, 0.5, 1.2, x, y - 0.35, 0);
  m.color(WOOD).box(0.9, 0.86, 0.9, x, y + 0.15, 0, { no: "b" });
  for (const z of [1, -1]) {
    m.push().turn(x, 0, 0, z > 0 ? 0 : Math.PI);
    m.color(LIT, 0.85).box(0.5, 0.6, 0.04, 0, y + 0.24, 0.46, { no: "b" });
    m.color(RED).box(0.05, 0.66, 0.06, 0, y + 0.2, 0.47).box(0.62, 0.07, 0.08, 0, y + 0.84, 0.47);
    m.turn(0, y + 1.02, 0.55);
    gable(m, { wall: DARK, board: PALE, gold: GOLD, w: 1.5, h: 0.56, deep: 0.56, top: BARK[1], thick: 0.12, over: 0.16 });
    m.pop();
  }
  m.lamp([x, y + 0.7, 1.5], 1.5, 6, [1, 0.62, 0.28], 0);
  m.lamp([x, h + 3.4, W * 0.7 + 1.5], 1.2, 6.5, [1, 0.62, 0.28], 0);
}
// The foot of the rock, in the water. way: how wide it is open where one flies through.
function foot(m: Mesher, s: Storey, w: number, h: number, no: number, id: number, way = 0) {
  m.obj(s.cx, 0, no * 0.01, 0, GROW);
  m.foot = 0;
  const G = way ? way / 2 + 0.1 : paneW(s) / 2 + 0.52, ys = way ? [-3, 0.35, 2.2, 4.15, h - 0.55] : h > 3 ? [-3, 0, 2.4, h - 0.55] : [-3, -0.4, h - 0.55];
  // The last line is the first of the storey above it.
  const L = ys.map((y, k) => ringOf(k === ys.length - 1 ? { ...lines(s, id / 5, null)[0], y } : { W: w / 2, G, y, id: id + 40 + k, more: way ? 0.2 : 0.35 + 0.7 * (1 - k / ys.length) ** 2, jamb: !!way, set: way ? 0.1 : 1.15 }));
  L.forEach((r, k) => k && face(m, L[k - 1], r, !!way && k > 1 && k < 4, no * 9 + k));
  if (way) for (const q of [1, -1]) m.color(ROCK[2]).box(0.3, 4.4, w - 0.6, q * (way / 2 + 0.24), 0, 0, { no: "tb" });
}
export const KAKE: Record<Made, (m: Mesher, S: Style) => void> = {
  five: (m, S) => {
    foot(m, FIVE[0], FIVE[0].w, FIVE[0].y0, 0, 0);
    FIVE.forEach((s, i) => storey(m, S, s, i, i, FIVE[i + 1] ?? null, i % 2 ? -1 : 1, i ? 0 : 4.4));
  },
  three: (m, S) => THREE_.forEach((s, i) => storey(m, S, s, i + N3, 5 + i, THREE_[i + 1] ?? null, i % 2 ? 1 : -1, 0)),
  gate: (m, S) => gate(m, S, 8, (way) => foot(m, { ...THREE_[0] }, GATE.w, FOOT, 8, N3 * 5, way)),
  plain: (m) => {
    foot(m, THREE_[0], THREE_[0].w, FOOT, 8, N3 * 5);
    // The stage of the lowest hall goes down to the water in one great scaffold.
    const W = THREE_[0].w / 2, D = paneW(THREE_[0]) / 2 + 1.05;
    stilts(m, D - 0.2, W + 0.55, FOOT - 0.1, -3, 6, [0.6, 2.2, 3.8]);
    stilts(m, D - 0.5, W - 0.35, FOOT - 0.1, -3, 5, [1.1, 2.7, 4.3]);
    for (const x of [-0.55, 0.5]) bronze(m, x * W, 3.75, W + 0.1, 0.26);
  },
  // The gate by itself: the rock closes over it, and a tree stands on that.
  cap: (m) => {
    m.obj(GATE.cx, FOOT, 0.08, 0, GROW);
    m.foot = 0;
    const s = THREE_[0], L = [ringOf({ ...lines(s, N3, null)[0], y: -0.55 }), ...[[0.6, -0.4, 1], [1.5, -1.1, 0.8], [2.6, -1.9, 0.5], [3.3, -2.2, 0.28]].map(([y, more, k], j) => ringOf({ W: (s.w / 2) * k + (1 - k) * 1.2, G: 1.9 * k, y, id: 90 + j, more, set: 1.4 - (1 - k) * 0.6, lean: (1 - k) * 1.4 }))];
    L.forEach((r, k) => k && face(m, L[k - 1], r, false, 80 + k));
    lid(m, L[4], true);
    maple(m, 0.4, 4.7, 0, 1.7, 1);
    for (const z of [1, -1]) m.lamp([0, 2.2, z * (s.w / 2 + 1)], 1.2, 6, [1, 0.62, 0.28], 0);
    maple(m, -2.6, 1.8, 0.8, 1.1, -1);
  },
};
