// The eleven vessels: an outline turned on the wheel, thickness, and where the face sits. Units: about two across
// the whole piece, the middle at 0. A surface point is asked for by u (once around, .5 is the front) and v (along
// the outline from the rim to the middle of the foot, by length).
import type { VesselKind } from "@/content/kintsugi-roots";

export type P3 = [number, number, number];
type Outline = {
  p: [number, number][]; // half outline on a 240 sheet: distance from the middle, height from the top
  lid?: boolean; // closed on top
  square?: number; // 0 round, 1 a box with soft corners
  disc?: boolean; // stands on its edge, its inside to the front
  face: number; // where on the outline the eyes are, by height on the sheet
  scale?: number;
};
const OUTLINES: Record<VesselKind, Outline> = {
  vase: { p: [[30, 26], [23, 36], [19, 54], [27, 74], [56, 100], [69, 134], [60, 172], [39, 202], [35, 212]], face: 128 },
  teabowl: { p: [[80, 72], [84, 92], [82, 122], [74, 152], [54, 180], [34, 187], [35, 200]], face: 118, scale: 1.06 },
  plate: { p: [[104, 0], [100, 6], [84, 20], [62, 30], [40, 33], [0, 33]], disc: true, face: 0 },
  teapot: { p: [[0, 70], [22, 71], [44, 78], [66, 96], [78, 128], [70, 164], [46, 188], [40, 196]], lid: true, face: 126, scale: 1.02 },
  bell: { p: [[0, 50], [20, 51], [42, 62], [57, 88], [64, 126], [72, 164], [82, 192]], lid: true, face: 118 },
  bottle: { p: [[20, 24], [14, 34], [13, 66], [22, 94], [48, 122], [57, 156], [50, 190], [39, 206], [38, 212]], face: 146, scale: 1.02 },
  jar: { p: [[44, 58], [41, 68], [60, 82], [80, 108], [83, 142], [68, 176], [47, 196], [45, 204]], face: 126 },
  urn: { p: [[40, 42], [31, 54], [44, 70], [71, 92], [78, 120], [62, 158], [40, 190], [42, 206]], face: 116 },
  cup: { p: [[59, 62], [58, 96], [57, 138], [52, 176], [45, 194], [37, 202]], face: 124, scale: 1.08 },
  chest: { p: [[0, 66], [40, 67], [66, 71], [72, 82], [72, 104], [72, 156], [68, 190], [62, 198]], lid: true, square: 1, face: 134, scale: 1.02 },
  bowl: { p: [[92, 84], [89, 112], [76, 144], [52, 170], [32, 177], [34, 192]], face: 122, scale: 1.06 },
};

const N = 260;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export type Shape = {
  kind: VesselKind;
  open: boolean;
  disc: boolean;
  len: number; // along the outline
  wide: number; // the widest it gets, from the middle
  top: number;
  low: number;
  face: { v: number; r: number }; // where the face is, and how far from the middle there
  at: (u: number, v: number, inside?: boolean) => P3;
  normal: (u: number, v: number) => P3;
  r: (v: number) => number;
  y: (v: number) => number;
};

// The sheet with the face on it, as it lies over the front: how high its middle is, and how wide it is.
export const faceOn = (s: Shape) => ({ y: s.disc ? 0.06 : s.y(s.face.v), w: s.disc ? 1.2 : Math.min(1.34, s.face.r * 1.52) });

const made = new Map<VesselKind, Shape>();
export function shapeOf(kind: VesselKind): Shape {
  const old = made.get(kind);
  if (old) return old;
  const o = OUTLINES[kind];
  const k = (o.scale ?? 1) / 88;
  const mid = o.disc ? 0 : (o.p[0][1] + o.p[o.p.length - 1][1]) / 2;
  const src = o.p.map(([x, y]): [number, number] => [x * k, o.disc ? -y * k : (mid - y) * k]);
  // The foot is closed.
  const last = src[src.length - 1];
  const line: [number, number][] = [];
  for (let i = 0; i < src.length - 1; i++) {
    const [a, b, c, d] = [src[i - 1] ?? src[i], src[i], src[i + 1], src[i + 2] ?? src[i + 1]];
    for (let s = 0; s < 24; s++) {
      const t = s / 24;
      const h = (p0: number, p1: number, p2: number, p3: number) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
      line.push([Math.max(0, h(a[0], b[0], c[0], d[0])), h(a[1], b[1], c[1], d[1])]);
    }
  }
  line.push(last);
  if (last[0] > 0) for (let s = 1; s <= 10; s++) line.push([last[0] * (1 - s / 10), last[1] + 0.05 * smooth(0, 0.3, s / 10)]);
  const cum = [0];
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const len = cum[cum.length - 1];
  const R = new Float32Array(N + 1);
  const Y = new Float32Array(N + 1);
  for (let i = 0, j = 0; i <= N; i++) {
    const want = (i / N) * len;
    while (j < line.length - 2 && cum[j + 1] < want) j++;
    const t = Math.min(1, Math.max(0, (want - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j])));
    R[i] = line[j][0] + (line[j + 1][0] - line[j][0]) * t;
    Y[i] = line[j][1] + (line[j + 1][1] - line[j][1]) * t;
  }
  const look = (A: Float32Array, v: number) => {
    const x = Math.min(1, Math.max(0, v)) * N;
    const i = Math.min(N - 1, Math.floor(x));
    return A[i] + (A[i + 1] - A[i]) * (x - i);
  };
  const r = (v: number) => look(R, v);
  const y = (v: number) => look(Y, v);
  const sq = o.square ?? 0;
  const section = (a: number) => {
    if (!sq) return 1;
    const n = 5; // a superellipse: a box with soft corners, turned so that a side faces the front
    return 1.06 / (Math.abs(Math.cos(a)) ** n + Math.abs(Math.sin(a)) ** n) ** (1 / n);
  };
  const open = !o.lid;
  const thick = 0.075;
  // (distance from the middle, height) to a point in the room. A plate stands on its edge.
  const place = (u: number, rr: number, yy: number): P3 => {
    const a = (u - 0.5) * 2 * Math.PI;
    const s = rr * section(a);
    return o.disc ? [-s * Math.sin(a), -s * Math.cos(a), yy + 0.2] : [s * Math.sin(a), yy, s * Math.cos(a)];
  };
  const normal = (u: number, v: number): P3 => {
    const e = 0.004;
    const v0 = Math.max(0, v - e);
    const v1 = Math.min(1, v + e);
    const a = place(u - e, r(v), y(v));
    const b = place(u + e, r(v), y(v));
    const c = place(u, r(v0), y(v0));
    const d = place(u, r(v1), y(v1));
    const du = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const dv = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
    const n: P3 = [dv[1] * du[2] - dv[2] * du[1], dv[2] * du[0] - dv[0] * du[2], dv[0] * du[1] - dv[1] * du[0]];
    const l = Math.hypot(...n);
    if (l < 1e-7) return o.disc ? [0, 0, 1] : [0, v < 0.5 ? 1 : -1, 0];
    return [n[0] / l, n[1] / l, n[2] / l];
  };
  const at = (u: number, v: number, inside = false): P3 => {
    const p = place(u, r(v), y(v));
    if (!inside) return p;
    const n = normal(u, v);
    const t = thick * (open ? 0.42 + 0.58 * smooth(0, 0.07, v) : 1);
    return [p[0] - n[0] * t, p[1] - n[1] * t, p[2] - n[2] * t];
  };
  let fv = 0.3;
  if (!o.disc) {
    const want = (mid - o.face) * k;
    let best = 9;
    for (let i = 0; i <= N * 0.86; i++) if (Math.abs(Y[i] - want) < best) (best = Math.abs(Y[i] - want)), (fv = i / N);
  } else fv = 1;
  const s: Shape = {
    kind, open, disc: !!o.disc, len, wide: Math.max(...R), top: o.disc ? Math.max(...R) : Y[0], low: o.disc ? -Math.max(...R) : Math.min(...Y),
    face: { v: fv, r: Math.max(0.2, r(fv)) }, at, normal, r, y,
  };
  made.set(kind, s);
  return s;
}
