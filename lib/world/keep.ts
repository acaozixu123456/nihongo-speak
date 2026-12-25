// Winter's: a castle's keep. White plaster over black boards on a high foot of stone, gables that look out of the roofs to all
// sides, and on the ridge the two golden fish that keep fire away.
import { FIVE, FOOT, GATE, gate, paneW, rampart, THREE_, type Made, type Storey } from "./forms";
import { hall, PANE, SILL, WALL, type Style } from "./hall";
import { GROW, Mesher, mix, rgb, type P3, type RGB } from "./kit";
import { gable, skirt, type Gable } from "./roofs";

const PLASTER = rgb(0xbcc7dd), SHADE = rgb(0x8c9aba), BOARD = rgb(0x1d2233), LINE = rgb(0x2b3148), SNOW = rgb(0xd3deF2), DIM = rgb(0xbccbe6), WARM = rgb(0xffcf8c), GOLD = rgb(0xf0c060);
const TOP = SILL + PANE;
// The lattice windows of a castle: bars as thick as the gaps between them, the light behind.
function bars(m: Mesher, x: number, y: number, z: number, w: number, h: number, n: number) {
  m.color(WARM, 0.62).quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], [0.86, 0.86, 1, 1]);
  m.color(PLASTER);
  for (let i = 0; i <= n; i++) m.box((w / n) * 0.42, h, 0.09, x - w / 2 + (w * i) / n, y, z + 0.05, { no: "kbt" });
  m.color(BOARD).box(w + 0.3, 0.12, 0.16, x, y - 0.12, z + 0.06, { no: "k" }).box(w + 0.3, 0.12, 0.16, x, y + h, z + 0.06, { no: "k" });
}
const skin = (m: Mesher): ((k: number, q: number, j: number) => RGB) => (_, q, j) => mix(SNOW, DIM, ((q * 7 + j * 3) % 5) * 0.05);
// out: how much wider than its hall the walls stand, to the sides.
function storey(m: Mesher, S: Style, s: Storey, i: number, out: number, up: { x: number; z: number; rise: number } | null, big: boolean) {
  const { w, y0, cx } = s, W = w / 2, B = W + out, pw = paneW(s) / 2;
  m.obj(cx, y0, i * 0.01, 0, GROW);
  m.foot = 0;
  hall(m, S, W, pw, 0.31, TOP, i);
  for (let k = 0; k < 4; k++) {
    m.push().turn(0, 0, 0, (k * Math.PI) / 2);
    if (k % 2 === 0) {
      const l = B - pw, z = W - 0.08;
      m.color(BOARD).box(B * 2, 0.31, 0.2, 0, 0, W - 0.06, { no: "kb" });
      for (const q of [1, -1]) {
        const x = q * (pw + l / 2);
        m.color(PLASTER).box(l, WALL - 0.3, 0.16, x, 0.3, z, { no: "b" });
        // Black boards below, each over the next, and the line of the beam above them.
        for (let j = 0; j < 3; j++) m.color(j % 2 ? BOARD : LINE).box(l + 0.02, 0.27, 0.07 + (2 - j) * 0.015, x, 0.3 + j * 0.25, W + 0.03, { no: "kb" });
        m.color(SHADE).box(l, 0.09, 0.06, x, 2.98, W + 0.02, { no: "kb" });
        const f = l - 0.62;
        if (f > 0.7) bars(m, q * (pw + 0.42 + f / 2), 1.36, W + 0.02, f, 1.25, Math.max(3, Math.round(f / 0.3)));
      }
      m.color(PLASTER).box(B * 2, WALL - TOP, 0.18, 0, TOP, z);
      // The way in, set in black lacquer.
      m.color(BOARD).box(pw * 2 + 0.5, 0.2, 0.3, 0, TOP, W);
      m.color(S.gold).box(pw * 2 + 0.52, 0.05, 0.32, 0, TOP + 0.075, W, { no: "tb" });
      for (const q of [1, -1]) {
        m.color(BOARD).box(0.24, TOP - 0.3, 0.3, q * (pw + 0.1), 0.3, W, { no: "tb" });
        m.color(S.gold).box(0.26, 0.09, 0.32, q * (pw + 0.1), TOP - 0.5, W, { no: "tb" }).box(0.26, 0.09, 0.32, q * (pw + 0.1), 0.62, W, { no: "tb" });
      }
      m.color(BOARD).box(pw * 2 + 0.5, 0.14, 0.34, 0, SILL - 0.13, W);
    } else {
      m.color(PLASTER).box(W * 2, WALL, 0.16, 0, 0, B - 0.08, { no: "b" });
      for (let j = 0; j < 4; j++) m.color(j % 2 ? BOARD : LINE).box(W * 2 + 0.06, 0.27, 0.07 + (3 - j) * 0.015, 0, 0.05 + j * 0.25, B + 0.03, { no: "kb" });
      m.color(SHADE).box(W * 2, 0.09, 0.06, 0, 2.98, B + 0.02, { no: "kb" });
      for (const x of [-0.58, 0, 0.58]) bars(m, x * W, 1.36, B + 0.02, W * 0.34, 1.25, 4);
    }
    m.pop();
  }
  for (const z of [1, -1]) (m.lamp([0, 1.9, z * (W + 1.3)], 1.1, 6, [1, 0.66, 0.34], 0), m.lamp([z * (B + 1.2), 1.9, 0], 0.7, 5, [1, 0.66, 0.34], 0));
  const look = { skin: skin(m), edge: mix(BOARD, S.tile, 0.4), hem: PLASTER, under: SHADE, thick: 0.15, load: [0.16, SNOW] as [number, RGB] };
  const g: Omit<Gable, "w" | "h" | "deep"> = { wall: PLASTER, board: BOARD, top: SNOW, gold: GOLD };
  if (up) {
    const at = skirt(m, { ...look, a: [B + 1, W + 1.2], b: [up.x, up.z], walls: [B, W], y: WALL, rise: up.rise, lift: 0.42 });
    const put = (k: number, x: number, t: number, o: Partial<Gable> & { w: number; h: number }) => {
      const [y, z] = at(t, k % 2);
      m.push().turn(0, 0, 0, (k * Math.PI) / 2).turn(x, y, z);
      gable(m, { ...g, deep: z - (k % 2 ? up.x : up.z) + 0.1, ...o });
      m.pop();
    };
    for (const k of [0, 2]) {
      if (i % 2) put(k, 0, 0.1, { w: W * 0.94, h: 0.62, bow: true });
      else for (const q of [1, -1]) put(k, q * W * 0.88, 0.12, { w: W * 0.68, h: W * 0.4, light: 0.6 });
    }
    for (const k of [1, 3]) put(k, 0, 0.1, i % 2 ? { w: W * 0.8, h: W * 0.34 } : { w: W * 1.1, h: W * 0.46, light: 0.6 });
    return;
  }
  // The uppermost: hips below, a gable to both sides above, and along the ridge.
  const bx = B * 0.78, bz = W * 0.6, r1 = 1.3, r2 = big ? 2.7 : 2.1;
  const at = skirt(m, { ...look, a: [B + 1.25, W + 1.4], b: [bx, bz], walls: [B, W], y: WALL, rise: r1, lift: 0.5 });
  const y = WALL + r1, N = 5, e = bx + 0.42;
  for (const q of [1, -1]) {
    for (let j = 0; j < N; j++) {
      const t0 = j / N, t1 = (j + 1) / N, p = (t: number): [number, number] => [y - 0.06 + r2 * t ** 1.18, q * (bz + 0.18) * (1 - t)], [h0, z0] = p(t0), [h1, z1] = p(t1);
      for (let c = 0; c < 8; c++) {
        const x0 = -e + (2 * e * c) / 8, x1 = x0 + (2 * e) / 8, v: [P3, P3, P3, P3] = [[x0, h0, z0], [x1, h0, z0], [x1, h1, z1], [x0, h1, z1]];
        if (q < 0) v.reverse();
        m.color(look.skin(0, c, j)).quad(...v);
      }
      // Barge boards at both ends, and the wall under them.
      for (const s of [1, -1]) {
        const E: [P3, P3, P3, P3] = [[s * e, h0 - 0.24, z0], [s * e, h1 - 0.24, z1], [s * e, h1, z1], [s * e, h0, z0]], F: [P3, P3, P3, P3] = [[s * bx, y - 0.2, z0], [s * bx, y - 0.2, z1], [s * bx, h1 - 0.1, z1], [s * bx, h0 - 0.1, z0]];
        if (q * s > 0) (E.reverse(), F.reverse());
        m.color(BOARD).quad(E[0], E[1], E[2], E[3]).color(PLASTER).quad(F[0], F[1], F[2], F[3]);
      }
    }
    m.color(GOLD, 0.12).tri([q * (e + 0.03), y + r2 - 0.4, -0.22 * q], [q * (e + 0.03), y + r2 - 0.4, 0.22 * q], [q * (e + 0.03), y + r2 - 0.86, 0]);
  }
  const top = y + r2 - 0.08;
  m.color(BOARD).box(e * 2 + 0.1, 0.3, 0.42, 0, top - 0.06, 0);
  m.color(SNOW).box(e * 2 + 0.16, 0.13, 0.5, 0, top + 0.22, 0);
  for (const q of [1, -1]) fish(m, q, q * (e - 0.35), top + 0.3, big ? 1.3 : 1);
  const [fy, fz] = at(0.08);
  for (const k of [0, 2]) {
    m.push().turn(0, 0, 0, (k * Math.PI) / 2).turn(0, fy, fz);
    gable(m, { ...g, w: W * 1.15, h: 0.78, deep: fz - bz, bow: true });
    m.pop();
  }
}
// A golden fish standing on its head on the ridge, its tail in the air.
function fish(m: Mesher, q: number, x: number, y: number, k: number) {
  const P: [number, number, number][] = [[-0.5, 0.2, 0.2], [-0.2, 0.26, 0.37], [0.12, 0.4, 0.38], [0.32, 0.74, 0.29], [0.3, 1.1, 0.18], [0.14, 1.36, 0.1]];
  const at = (p: [number, number, number]): P3 => [x + q * p[0] * k, y + p[1] * k, 0];
  m.jitter = 0.12;
  m.color(GOLD, 0.34);
  for (let i = 0; i + 1 < P.length; i++) m.stick(at(P[i]), at(P[i + 1]), P[i][2] * k, P[i + 1][2] * k, 6);
  const t = P[5], v = (a: number, b: number, z = 0): P3 => [x + q * a * k, y + b * k, z * k];
  // The tail, spread, and the fins along its back.
  const o = v(t[0] + 0.04, t[1] - 0.14), e = [v(-0.52, 1.66, 0.12), v(-0.24, 1.74), v(-0.16, 2.06, 0.05), v(0.12, 1.84), v(0.36, 2.02, -0.05), v(0.4, 1.7), v(0.68, 1.68, -0.12)];
  for (let i = 0; i + 1 < e.length; i++) m.tri(o, e[i + 1], e[i]);
  // Its lips, and an eye.
  for (const z of [1, -1]) m.color(BOARD).box(0.09 * k, 0.09 * k, 0.05, x - q * 0.26 * k, y + 0.36 * k, z * 0.33 * k);
  m.color(GOLD, 0.34).stick(v(-0.44, 0.3), v(-0.7, 0.44), 0.16 * k, 0.09 * k, 5).stick(v(-0.44, 0.14), v(-0.66, 0.06), 0.13 * k, 0.07 * k, 5);
  for (const [a, b] of [[0.46, 0.4], [0.58, 0.72], [0.48, 1.04]]) m.tri(v(a - 0.14, b - 0.12), v(a + 0.2, b + 0.08), v(a - 0.12, b + 0.16));
  for (const z of [1, -1]) m.tri(v(-0.1, 0.24, z * 0.34), v(0.16, 0, z * 0.68), v(0.2, 0.36, z * 0.34));
  m.jitter = 0.05;
}
// A basket of iron with a fire in it, on a post at the water's edge.
function brazier(m: Mesher, x: number, y: number, z: number) {
  m.color(BOARD);
  for (let i = 0; i < 3; i++) m.stick([x + Math.sin(i * 2.094) * 0.34, y - 1.9, z + Math.cos(i * 2.094) * 0.34], [x - Math.sin(i * 2.094) * 0.16, y, z - Math.cos(i * 2.094) * 0.16], 0.045, 0.045, 4);
  m.lathe([[0.14, y - 0.05], [0.36, y + 0.34]], 7, { x, z });
  m.color([1, 0.5, 0.16], 1).lathe([[0.26, y + 0.12], [0.33, y + 0.36], [0.17, y + 0.72], [0, y + 1.12]], 6, { x, z, twist: 0.5 });
  m.color([1, 0.82, 0.44], 1).lathe([[0.2, y + 0.2], [0.2, y + 0.4], [0, y + 0.8]], 5, { x, z: z + 0.16 });
  m.lamp([x, y + 0.6, z], 1.5, 8, [1, 0.5, 0.2], 1.9);
}
const OUT5 = [0.72, 0.56, 0.4, 0.22, 0.06], OUT3 = [0.3, 0.16, 0.04];
const stack = (m: Mesher, S: Style, L: Storey[], out: number[], first: number, big: boolean) =>
  L.forEach((s, i) => storey(m, S, s, first + i, out[i], i + 1 < L.length ? { x: L[i + 1].w / 2 + out[i + 1] + 0.04, z: L[i + 1].w / 2 + 0.02, rise: s.h - WALL + 0.03 } : null, big));
export const KEEP: Record<Made, (m: Mesher, S: Style) => void> = {
  five: (m, S) => {
    const s = FIVE[0], w = s.w + 1.6;
    rampart(m, S, s.cx, w, s.y0, 0, { flare: 1.5 });
    for (const q of [1, -1]) brazier(m, q * (w / 2 + 0.75), 1.15, w / 2 + 0.7);
    stack(m, S, FIVE, OUT5, 0, true);
  },
  three: (m, S) => stack(m, S, THREE_, OUT3, 5, false),
  gate: (m, S) => gate(m, S, 8),
  plain: (m, S) => rampart(m, S, GATE.cx, GATE.w + 0.3, FOOT, 8, { flare: 1.7 }),
  // The gate by itself: a turret on its walls.
  cap: (m, S) => {
    const w = GATE.w * 0.8, s: Storey = { key: "ped", cx: GATE.cx, y0: FOOT, w, h: 4 };
    m.obj(s.cx, s.y0, 0.08, 0, GROW);
    m.foot = 0;
    m.color(PLASTER).box(w, 1.7, w, 0, 0, 0, { no: "tb" });
    m.color(BOARD).box(w + 0.1, 0.5, w + 0.1, 0, 0, 0, { no: "tb" });
    for (let k = 0; k < 4; k++) {
      m.push().turn(0, 0, 0, (k * Math.PI) / 2);
      for (const x of [-0.3, 0, 0.3]) bars(m, x * w, 0.75, w / 2 + 0.02, w * 0.16, 0.62, 4);
      m.pop();
    }
    m.lamp([0, 0.6, w / 2 + 1], 1, 6, [1, 0.66, 0.34], 0);
    skirt(m, { a: [w / 2 + 1.1, w / 2 + 1.1], b: [0.4, 0.4], walls: [w / 2, w / 2], y: 1.7, rise: 2.4, lift: 0.4, skin: skin(m), edge: BOARD, hem: PLASTER, under: SHADE, thick: 0.17 });
    m.color(GOLD, 0.15).lathe([[0.3, 4], [0.36, 4.24], [0.12, 4.46], [0.26, 4.74], [0, 5.3]], 8);
  },
};
