// Above the clouds: 天の海に雲の波立ち月の舟星の林に漕ぎ隠る見ゆ, "on the sea of heaven rise waves of cloud, and the boat of
// the moon is seen to row into the woods of stars" (Man'yoshu, book 7). Five crescents ride there one over the other, each
// with its cabin, moored to the river below by a string of stars.
import { FIVE, FOOT, GATE, paneW, THREE_, type Made, type Storey } from "./forms";
import { hall, PANE, SILL, WALL, type Style } from "./hall";
import { GROW, Mesher, rgb, type P3, type RGB } from "./kit";

const TOP = SILL + PANE;
type Hue = { moon: RGB; post: RGB; wall: RGB; silk: [RGB, RGB]; gold: RGB; dark: RGB; glow: number };
const NIGHT: Hue = { moon: rgb(0xffe6ae), post: rgb(0xc8ceff), wall: rgb(0x3a4192), silk: [rgb(0x5a66d0), rgb(0x8f9af0)], gold: rgb(0xf6cf86), dark: rgb(0x1a1d48), glow: 0.72 };
const DAWN: Hue = { moon: rgb(0xffe2ba), post: rgb(0xfff0e4), wall: rgb(0xb8685e), silk: [rgb(0xe88a74), rgb(0xf8c0a0)], gold: rgb(0xffd27a), dark: rgb(0x6a3a48), glow: 0.74 };
// The crescent, seen from before us as the moon is seen, and from the side a boat. u: from tip to tip.
function crescent(m: Mesher, H: Hue, W: number, seed: number) {
  const L = W + 1.95, N = 22, K = 6, tip = 2.35;
  // Its upper and lower edge, and how broad it is.
  const at = (u: number, k: number): P3 => {
    const a = Math.abs(u), x = Math.sin(u * 1.42) / Math.sin(1.42), up = tip * a ** 3.1 + 0.16, low = -0.8 + (tip + 0.96) * a ** 2.25, d = (W + 0.6) * Math.sqrt(Math.max(0, 1 - a ** 2.6)), q = (k / K) * (Math.PI / 2);
    // From the gunwale round to the keel.
    return [x * L, up + (low - up) * Math.sin(q) ** 1.1, d * Math.cos(q) ** 0.8];
  };
  const spot = (x: number, y: number) => {
    // The seas of the moon.
    let v = 0;
    for (const [a, b, r] of [[0.32, -0.2, 1.5], [-0.5, 0, 1.2], [0.7, 0.6, 0.9], [-0.12, -0.6, 0.9]]) v = Math.max(v, 1 - Math.hypot(x - (a + (seed % 3) * 0.12) * L, (y - b) * 1.6) / r);
    return Math.min(1, Math.max(0, v) * 1.6);
  };
  m.jitter = 0.012;
  for (const z of [1, -1])
    for (let i = 0; i < N; i++)
      for (let k = 0; k < K; k++) {
        const u = -1 + (2 * i) / N, v = -1 + (2 * (i + 1)) / N, A = at(u, k), B = at(v, k), C = at(v, k + 1), D = at(u, k + 1), f = [A, B, C, D].map(([x, y, q]): P3 => [x, y, q * z]) as [P3, P3, P3, P3];
        if (z > 0) f.reverse();
        // Bright along its upper edge, and grey where the seas are.
        const lit = (p: P3, j: number) => (1.04 - 0.36 * (j / K) ** 1.4) * (1 - 0.2 * spot(p[0], p[1])), [a, b, c, d] = [lit(A, k), lit(B, k), lit(C, k + 1), lit(D, k + 1)];
        m.color(H.moon, H.glow).quad(...f, z > 0 ? [d, c, b, a] : [a, b, c, d]);
      }
  // Its rail of gold, and the deck between.
  for (let i = 0; i < N; i++) {
    const u = -1 + (2 * i) / N, v = -1 + (2 * (i + 1)) / N, A = at(u, 0), B = at(v, 0);
    m.color(H.dark).quad([A[0], A[1] - 0.05, A[2]], [B[0], B[1] - 0.05, B[2]], [B[0], B[1] - 0.05, -B[2]], [A[0], A[1] - 0.05, -A[2]]);
    m.color(H.gold, 0.35);
    for (const z of [1, -1]) m.stick([A[0], A[1] + 0.02, A[2] * z], [B[0], B[1] + 0.02, B[2] * z], 0.055, 0.055, 4);
  }
  m.jitter = 0.05;
  for (const q of [1, -1]) star(m, H, q * L, tip + 0.16, 0, 0.2, 1);
  return L;
}
// A star folded of paper, eight points, lit from within.
function star(m: Mesher, H: Hue, x: number, y: number, z: number, r: number, light = 1) {
  m.color(rgb(0xfff0c8), 1).lathe([[0, y - r * 0.5], [r * 0.5, y], [0, y + r * 0.5]], 6, { x, z });
  m.color(H.gold, 0.85);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283, l = r * (i % 2 ? 1.25 : 2.1), w = r * 0.32, c = Math.cos(a), s = Math.sin(a);
    m.tri([x - s * w, y + c * w, z + 0.03], [x + s * w, y - c * w, z + 0.03], [x + c * l, y + s * l, z], undefined, [0, 0, 1]);
  }
  if (light) m.lamp([x, y, z], 0.8 * light, 4.4, [1, 0.84, 0.58], r * 5.5);
}
// o.W: how far before its middle the window is, where that is not half its width; o.last: nothing over it.
function boat(m: Mesher, S: Style, H: Hue, s: Storey, no: number, o: { W?: number; last?: boolean } = {}) {
  const { w, y0, cx } = s, W = o.W ?? w / 2, pw = paneW(s) / 2, J = Math.min(W - 0.1, pw + 0.62);
  m.obj(cx, y0, no * 0.01, 0, GROW);
  m.foot = 0;
  crescent(m, H, Math.max(W, w / 2), no);
  hall(m, S, W, pw, 0.31, TOP, no);
  m.color(H.dark).box(J * 2, 0.12, W * 2 - 0.1, 0, 0.2, 0, { no: "b" });
  for (const z of [1, -1]) {
    m.push().turn(0, 0, 0, z > 0 ? 0 : Math.PI);
    for (const q of [1, -1]) {
      const l = J - pw, x = q * (pw + l / 2);
      m.color(H.wall).box(l, WALL - 0.3, 0.16, x, 0.3, W - 0.08, { no: "b" });
      // Stars set into it.
      m.color(rgb(0xffeec4), 0.8);
      for (let i = 0; i < 5; i++) {
        const a = x + ((((i * 37 + no * 11) % 10) / 10) - 0.45) * l * 0.6, b = 0.8 + i * 0.52, r = 0.05 + ((i * 7 + no) % 3) * 0.022;
        m.quad([a - r, b, W + 0.012], [a, b - r * 1.7, W + 0.012], [a + r, b, W + 0.012], [a, b + r * 1.7, W + 0.012]);
      }
      m.color(H.post, 0.12).lathe([[0.15, 0.3], [0.12, WALL - 0.1]], 8, { x: q * J, z: W });
      m.color(H.gold, 0.2).lathe([[0.2, 0.4], [0.2, 0.52], [0.14, 0.6]], 8, { x: q * J, z: W }).lathe([[0.13, WALL - 0.5], [0.26, WALL - 0.24], [0.26, WALL - 0.12]], 8, { x: q * J, z: W });
    }
    m.color(H.wall).box(J * 2, WALL - TOP, 0.18, 0, TOP, W - 0.09);
    m.color(H.dark).box(pw * 2 + 0.36, 0.17, 0.26, 0, TOP - 0.02, W).box(pw * 2 + 0.36, 0.14, 0.28, 0, SILL - 0.13, W);
    m.color(H.gold, 0.2).box(J * 2 + 0.1, 0.06, 0.24, 0, TOP + 0.17, W);
    m.lamp([0, 1.9, W + 1.3], 1, 6, [1, 0.8, 0.56], 0);
    m.pop();
  }
  if (!S.hall.open)
    for (const q of [1, -1]) {
      m.color(H.wall).box(0.16, WALL - 0.3, W * 2 - 0.2, q * (J - 0.06), 0.3, 0, { no: "b" });
      for (const z of [-0.6, -0.2, 0.2, 0.6]) {
        // Round windows along the side.
        const R = 0.52, X = q * (J + 0.035), v = (a: number): P3 => [X, 1.95 + Math.sin(a) * R, z * W + Math.cos(a) * R];
        m.color(rgb(0xffc98a), 0.62);
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * 6.283, b = ((i + 1) / 10) * 6.283;
          if (q > 0) m.tri([X, 1.95, z * W], v(b), v(a));
          else m.tri([X, 1.95, z * W], v(a), v(b));
        }
      }
      m.lamp([q * (J + 1.2), 2, 0], 0.6, 5, [1, 0.8, 0.56], 0);
    }
  // Silk over it, sagging between its ribs, with a hem of gold.
  const n = 10, X = J + 0.5, Z = W + 0.62, y = WALL + 0.02, rise = o.last ? 1.5 : 0.3;
  // Under the next boat it sags, so that the keel hangs clear of it.
  const top = (a: number, z: number): P3 => {
    const v = 1 - (2 * a) / n;
    return [v * -X, y + 0.05 + rise * (1 - v * v) * (o.last ? 1 : (z / Z) ** 2), z];
  };
  for (let i = 0; i < n; i++) {
    const c = H.silk[i % 2];
    for (let k = 0; k < 4; k++) {
      const a = Z * (1 - k / 2), b = Z * (1 - (k + 1) / 2);
      m.color(c, 0.14).quad(top(i, a), top(i + 1, a), top(i + 1, b), top(i, b), [1, 1, 0.92, 0.92]);
    }
    for (const z of [1, -1]) {
      // Behind the hem it is closed.
      const [E, F] = z > 0 ? [i, i + 1] : [i + 1, i], a = top(E, Z * z), b = top(F, Z * z), e = (W + 0.1) * z;
      m.color(H.dark).quad([a[0], WALL - 0.06, e], [b[0], WALL - 0.06, e], [b[0], b[1] - 0.02, e], [a[0], a[1] - 0.02, e]);
      const [A, B] = [top(i, Z * z), top(i + 1, Z * z)], M: P3 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - 0.36, Z * z * 1.012], N: P3 = [A[0], A[1] - 0.2, Z * z], O: P3 = [B[0], B[1] - 0.2, Z * z];
      const f = z > 0 ? ([N, M, O] as const) : ([O, M, N] as const);
      m.color(c, 0.2);
      if (z > 0) m.quad(N, O, B, A);
      else m.quad(O, N, A, B);
      m.tri(f[0], f[1], f[2]);
      m.color(H.gold, 0.4).stick(N, M, 0.03, 0.03, 3).stick(M, O, 0.03, 0.03, 3);
    }
  }
  for (const z of [1, -1]) m.color(H.gold, 0.3).box(0.1, 0.1, Z * 2, z * X, y - 0.02, 0);
  if (!o.last) return;
  // The mast of the uppermost, its star, and two long pennants.
  const h = y + rise + 0.1;
  m.color(H.gold, 0.25).stick([0, h - 0.1, 0], [0, h + 4.6, 0], 0.09, 0.05, 6).lathe([[0.3, h], [0.36, h + 0.16], [0.12, h + 0.36]], 8);
  star(m, H, 0, h + 5, 0, 0.5, 1.3);
  m.sway = 0.3;
  for (const [a, b, c, e] of [[4.1, 1, 3.2, 0], [3.2, -1, 2.4, 1]] as const) {
    const P = (t: number, u: number): P3 => [b * (0.08 + t * c), h + a - t * 0.7 + Math.sin(t * 5 + e) * 0.24 - u * 0.52 * (1 - t * 0.5), Math.sin(t * 4) * 0.35];
    for (let i = 0; i < 7; i++) m.color(H.silk[(i + e) % 2], 0.22).quad(P(i / 7, 1), P((i + 1) / 7, 1), P((i + 1) / 7, 0), P(i / 7, 0));
  }
  m.sway = 0;
}
// What holds them: a string of stars from the keel down to the river.
function mooring(m: Mesher, H: Hue, cx: number, h: number, no: number) {
  m.obj(cx, 0, no * 0.01, 0, GROW);
  m.foot = 0;
  for (const q of h > 3 ? [-1, 0, 1] : [-1, 1]) {
    const x = q * 1.9, n = h > 3 ? 7 : 3;
    m.color(H.gold, 0.4).stick([x * 0.7, h - 0.9, 0], [x * 1.5, -1, 0], 0.03, 0.03, 4);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5 + (q ? 0.25 : 0)) / n, y = (h - 0.9) * (1 - t);
      if (y > 0.2) star(m, H, x * (0.7 + 0.8 * (1 - (y + 1) / (h + 0.1))), y, 0.04, 0.13 + (i % 3) * 0.045, i % 2 ? 0 : 0.6);
    }
  }
}
const fleet = (H: Hue): Record<Made, (m: Mesher, S: Style) => void> => ({
  five: (m, S) => FIVE.forEach((s, i) => boat(m, S, H, s, i, { last: i === 4 })),
  three: (m, S) => THREE_.forEach((s, i) => boat(m, S, H, s, 5 + i, { last: i === 2 })),
  gate: (m, S) => boat(m, S, H, GATE, 8, { W: GATE.w / 2 + 0.28 }),
  plain: (m) => mooring(m, H, GATE.cx, FOOT, 8),
  cap: (m) => {
    m.obj(GATE.cx, GATE.y0 + WALL + 0.36, 0.08, 0, GROW);
    m.foot = 0;
    m.color(H.gold, 0.25).stick([0, -0.1, 0], [0, 2.6, 0], 0.09, 0.05, 6).lathe([[0.3, 0], [0.36, 0.16], [0.12, 0.36]], 8);
    star(m, H, 0, 3, 0, 0.42, 1.2);
  },
});
export const FUNE = fleet(NIGHT), FUNE_AT_DAWN = fleet(DAWN);
