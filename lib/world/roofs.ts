// Roofs and gables that the castle, the halls on the crag and those on the mist are put together from.
import { mix, type Mesher, type P3, type RGB } from "./kit";

type Pair = [x: number, z: number];
// A roof that goes round: from the eaves (half as wide and deep as a) up to b. walls: where the walls under it stand. belly: how
// much of the rise comes late. load: the snow on it, how deep and of what colour at its edge. lift: how far the corners turn up. skin: what lies on it, by side, column, row.
export type Skirt = { a: Pair; b: Pair; walls: Pair; y: number; rise: number; lift?: number; belly?: number; thick?: number; skin: (k: number, q: number, j: number) => RGB; edge: RGB; hem?: RGB; under: RGB; n?: number; rows?: number; ribs?: RGB; rib?: number; load?: [number, RGB] };
export function skirt(m: Mesher, o: Skirt) {
  const { y, rise, lift = 0.5, belly = 0.5, thick = 0.2, n = 12, rows = 4 } = o;
  for (let k = 0; k < 4; k++) {
    const [l, d] = k % 2 ? [1, 0] : [0, 1], N = Math.max(4, Math.round((n * o.a[l]) / Math.max(...o.a)));
    const at = (t: number, u: number, h = 0): P3 => [u * (o.a[l] + (o.b[l] - o.a[l]) * t), y + rise * (t * (1 - belly) + t * t * belly) + Math.abs(u) ** 3.6 * (1 - t) ** 2.2 * lift + h, o.a[d] + (o.b[d] - o.a[d]) * t];
    m.push().turn(0, 0, 0, (k * Math.PI) / 2);
    for (let q = 0; q < N; q++) {
      const u = -1 + (2 * q) / N, v = -1 + (2 * (q + 1)) / N;
      for (let j = 0; j < rows; j++) {
        const s = j / rows, t = (j + 1) / rows, g = 0.9 + 0.14 * s, h = o.load?.[0] ?? 0;
        m.color(o.skin(k, q, j)).quad(at(s, u, h), at(s, v, h), at(t, v, h), at(t, u, h), [g, g, g * 0.94, g * 0.94]);
      }
      const A = at(0, u), B = at(0, v), C = at(0, u, -thick), D = at(0, v, -thick);
      m.color(o.edge).quad(C, D, B, A);
      if (o.load) {
        // It bulges a little over the edge.
        const [d, c] = o.load, f = (x: number, h: number, z: number): P3 => { const p = at(0, x, h); return [p[0], p[1], p[2] + z]; };
        m.color(c).quad(f(u, -0.02, 0.05), f(v, -0.02, 0.05), f(v, d * 0.6, 0.1), f(u, d * 0.6, 0.1), [0.86, 0.86, 1, 1]).quad(f(u, d * 0.6, 0.1), f(v, d * 0.6, 0.1), f(v, d, 0), f(u, d, 0));
      }
      const h = thick + 0.09, E: P3 = [C[0] * 0.985, A[1] - h, C[2] - 0.08], G: P3 = [D[0] * 0.985, B[1] - h, D[2] - 0.08];
      m.color(o.hem ?? o.under).quad(E, G, D, C);
      const w = (x: number): P3 => [x * o.walls[l], y - 0.05, o.walls[d]];
      m.color(o.under).quad(w(u), w(v), G, E, [0.62, 0.62, 1, 1]);
    }
    // Ribs from the eave upwards.
    if (o.ribs)
      for (let q = 1; q < N; q++)
        for (let j = 0; j < rows; j++) {
          const u = -1 + (2 * q) / N, r = (o.rib ?? 0.075) / o.a[l], s = j / rows, t = (j + 1) / rows, h = 0.12;
          m.color(o.ribs).quad(at(s, u - r), at(s, u, h), at(t, u, h), at(t, u - r)).quad(at(s, u, h), at(s, u + r), at(t, u + r), at(t, u, h), [0.8, 0.8, 0.8, 0.8]);
        }
    // Down along the corner.
    for (let j = 0; j < rows; j++) m.color(o.ribs ?? o.edge).stick(at(j / rows, 1, 0.05 + (o.load?.[0] ?? 0)), at((j + 1) / rows, 1, 0.05 + (o.load?.[0] ?? 0)), o.load ? 0.11 : 0.15, o.load ? 0.09 : 0.12, 5);
    m.pop();
  }
  return (t: number, k = 0): [y: number, z: number] => [y + rise * (t * (1 - belly) + t * t * belly), o.a[k ? 0 : 1] + (o.b[k ? 0 : 1] - o.a[k ? 0 : 1]) * t];
}
// A gable that looks out of a roof: w wide, h high, its foot in the middle at the origin, z towards us, and deep to the back.
// bow: with the round brow of a gate instead of a point.
export type Gable = { w: number; h: number; deep: number; wall: RGB; board: RGB; top: RGB; gold: RGB; bow?: boolean; thick?: number; light?: number; over?: number };
export function gable(m: Mesher, g: Gable) {
  const { w, h, deep, over = 0.28, thick = 0.16 } = g, n = 7;
  const f = (u: number) => (g.bow ? h * (0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, Math.abs(u) * 1.12))) * 0.94 + 0.06 * h : h * (1 - Math.abs(u)) ** 1.22);
  const x = (u: number) => (u * w) / 2;
  for (let i = -n; i < n; i++) {
    const a = i / n, b = (i + 1) / n, A = f(a), B = f(b);
    // What fills it.
    m.color(g.wall).quad([x(a), -0.1, 0], [x(b), -0.1, 0], [x(b), B, 0], [x(a), A, 0], [0.8, 0.8, 1, 1]);
    // The board along its edge, and the roof on that.
    m.color(g.board).quad([x(a), A - 0.17, over], [x(b), B - 0.17, over], [x(b), B + 0.02, over], [x(a), A + 0.02, over]);
    m.quad([x(a), A - 0.17, 0], [x(b), B - 0.17, 0], [x(b), B - 0.17, over], [x(a), A - 0.17, over], [0.6, 0.6, 0.6, 0.6]);
    m.color(mix(g.top, g.board, 0.12)).quad([x(a), A + 0.02, over + 0.06], [x(b), B + 0.02, over + 0.06], [x(b), B + thick, over + 0.06], [x(a), A + thick, over + 0.06]);
    m.color(g.top).quad([x(a), A + thick, over + 0.06], [x(b), B + thick, over + 0.06], [x(b), B + thick, -deep], [x(a), A + thick, -deep], i < 0 ? [0.92, 1, 1, 0.92] : [1, 0.92, 0.92, 1]);
  }
  // What hangs under its point, and a light behind a lattice.
  const p = f(0) - 0.16, s = Math.min(0.34, h * 0.24);
  m.color(g.gold, 0.12);
  for (const q of [1, -1]) m.tri([0, p, over + 0.03], [q * s * 0.62, p - s * 0.5, over + 0.03], [0, p - s * 1.25, over + 0.03], undefined, [0, 0, 1]);
  if (g.light) {
    const a = w * 0.09, b = h * 0.1, c = h * 0.42;
    m.color([1, 0.78, 0.46], g.light).quad([-a, b, 0.02], [a, b, 0.02], [a, c, 0.02], [-a, c, 0.02]);
    m.color(g.board);
    for (const u of [-1, -0.33, 0.33, 1]) m.box(0.05, c - b, 0.05, u * a, b, 0.05, { no: "kb" });
  }
}
