// Breaking a vessel: the surface is divided among points strewn over it, every bit of clay going to the nearest,
// with the distances shaken a little so that the edges run like real cracks. Inside, outside and the broken faces
// are made for each shard, all in one geometry; which shard a corner belongs to is written on it.
import type { P3, Shape } from "./shapes";

export const MAX_SHARDS = 40;
export type Broken = {
  n: number;
  pos: Float32Array;
  nor: Float32Array;
  uv: Float32Array;
  // shard, the shard across the nearest crack, how far that crack is, and what this is: 0 outside, 1 inside, 2 broken face, 3 a part put on
  tag: Float32Array;
  pivot: P3[]; // the middle of each shard
  out: P3[]; // the way it flies off
  box: [number, number][]; // its top, and its height
};

export function rng(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

const wob = (x: number, y: number, z: number, k: number) => Math.sin(x * 7.3 + k * 1.7 + 2.1 * Math.sin(y * 5.1 + k)) * 0.5 + Math.sin(y * 9.7 - z * 6.1 + k * 2.3) * 0.33 + Math.sin(z * 13.3 + x * 11.9 + k * 0.7) * 0.2;

type C = { u: number; v: number; f: Float32Array };
const lerpC = (a: C, b: C, t: number): C => {
  const f = new Float32Array(a.f.length);
  for (let i = 0; i < f.length; i++) f[i] = a.f[i] + (b.f[i] - a.f[i]) * t;
  return { u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t, f };
};

export type Extra = { pos: ArrayLike<number>; nor: ArrayLike<number>; index: ArrayLike<number> };
export function shatter(s: Shape, count: number, seed: number, extras: Extra[] = []): Broken {
  const n = Math.min(MAX_SHARDS, count);
  const r = rng(seed);
  // Points spread over the surface, each the farthest of a handful from those already there.
  const seeds: P3[] = [];
  const spot = (): P3 => {
    for (;;) {
      const v = r();
      if (r() * s.wide <= s.r(v)) return s.at(r(), v);
    }
  };
  for (let i = 0; i < n; i++) {
    let best: P3 = spot();
    let far = -1;
    for (let k = 0; k < 14; k++) {
      const p = spot();
      let d = 9;
      for (const q of seeds) d = Math.min(d, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
      if (d > far) (far = d), (best = p);
    }
    seeds.push(best);
  }
  const dist2 = (p: P3, k: number) => {
    const a = 0.055;
    const q = seeds[k];
    const x = p[0] + a * wob(p[0], p[1], p[2], 1) - q[0];
    const y = p[1] + a * wob(p[1], p[2], p[0], 2) - q[1];
    const z = p[2] + a * wob(p[2], p[0], p[1], 3) - q[2];
    return x * x + y * y + z * z;
  };
  const gap = seeds.map((a) => seeds.map((b) => 2 * Math.max(0.05, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]))));
  const U = 84;
  const V = 44;
  const grid: C[] = [];
  for (let j = 0; j <= V; j++)
    for (let i = 0; i <= U; i++) {
      const u = i / U;
      const v = j / V;
      const p = s.at(i === U ? 0 : u, v);
      const f = new Float32Array(n);
      for (let k = 0; k < n; k++) f[k] = dist2(p, k);
      grid.push({ u, v, f });
    }
  const near = (f: Float32Array, not = -1) => {
    let b = -1;
    for (let k = 0; k < n; k++) if (k !== not && (b < 0 || f[k] < f[b])) b = k;
    return b;
  };
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const tag: number[] = [];
  const put = (c: C, inside: boolean, id: number, nb: number, e: number, kind: number, flat?: P3) => {
    const p = s.at(c.u, c.v, inside);
    let m = flat;
    if (!m) {
      m = s.normal(c.u, c.v);
      if (inside) m = [-m[0], -m[1], -m[2]];
    }
    pos.push(p[0], p[1], p[2]);
    nor.push(m[0], m[1], m[2]);
    uv.push(c.u, c.v);
    tag.push(id, nb, e, kind);
  };
  const faces = (poly: C[], id: number) => {
    const mid = new Float32Array(n);
    for (const c of poly) for (let k = 0; k < n; k++) mid[k] += c.f[k];
    const nb = near(mid, id);
    const e = poly.map((c) => Math.max(0, (c.f[nb] - c.f[id]) / gap[id][nb]));
    for (let i = 1; i < poly.length - 1; i++) {
      for (const k of [0, i, i + 1]) put(poly[k], false, id, nb, e[k], 0);
      for (const k of [0, i + 1, i]) put(poly[k], true, id, nb, e[k], 1);
    }
  };
  // The face between outside and inside along a crack, or along the rim.
  const wall = (a: C, b: C, id: number, nb: number, kind: number) => {
    const p = s.at(a.u, a.v);
    const q = s.at(b.u, b.v);
    const w = s.at(a.u, a.v, true);
    const x = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const y = [w[0] - p[0], w[1] - p[1], w[2] - p[2]];
    const m: P3 = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    const l = Math.hypot(...m) || 1;
    const f: P3 = [-m[0] / l, -m[1] / l, -m[2] / l];
    const e = kind === 2 ? 0 : 9;
    put(a, false, id, nb, e, kind, f);
    put(a, true, id, nb, e, kind, f);
    put(b, false, id, nb, e, kind, f);
    put(b, false, id, nb, e, kind, f);
    put(a, true, id, nb, e, kind, f);
    put(b, true, id, nb, e, kind, f);
  };
  const tri = (a: C, b: C, c: C) => {
    const who = [...new Set([near(a.f), near(b.f), near(c.f)])];
    for (const id of who) {
      let poly: { c: C; cut: number }[] = [a, b, c].map((x) => ({ c: x, cut: -1 })); // cut: the edge from here to the next lies on the crack with that shard
      for (const j of who) {
        if (j === id || !poly.length) continue;
        const out: typeof poly = [];
        for (let i = 0; i < poly.length; i++) {
          const p = poly[i];
          const q = poly[(i + 1) % poly.length];
          const dp = p.c.f[j] - p.c.f[id];
          const dq = q.c.f[j] - q.c.f[id];
          if (dp >= 0) out.push(p);
          if (dp >= 0 !== dq >= 0) {
            const x = lerpC(p.c, q.c, dp / (dp - dq));
            // Going out: the crack begins here. Coming in: the old edge goes on.
            out.push(dp >= 0 ? { c: x, cut: j } : { c: x, cut: p.cut });
          }
        }
        poly = out;
      }
      if (poly.length < 3) continue;
      faces(poly.map((p) => p.c), id);
      for (let i = 0; i < poly.length; i++) if (poly[i].cut >= 0) wall(poly[i].c, poly[(i + 1) % poly.length].c, id, poly[i].cut, 2);
      if (s.open)
        for (let i = 0; i < poly.length; i++) {
          const p = poly[i].c;
          const q = poly[(i + 1) % poly.length].c;
          if (p.v < 1e-6 && q.v < 1e-6 && poly[i].cut < 0) wall(p, q, id, id, 3);
        }
    }
  };
  const W = U + 1;
  for (let j = 0; j < V; j++)
    for (let i = 0; i < U; i++) {
      const [a, b, c, d] = [grid[j * W + i], grid[j * W + i + 1], grid[(j + 1) * W + i], grid[(j + 1) * W + i + 1]];
      tri(a, c, b);
      tri(b, c, d);
    }
  // Spout, handle and knob go with the shard they are fixed to.
  for (const x of extras) {
    const at: P3 = [x.pos[0], x.pos[1], x.pos[2]];
    const id = near(Float32Array.from({ length: n }, (_, k) => dist2(at, k)));
    for (let i = 0; i < x.index.length; i++) {
      const k = x.index[i] * 3;
      pos.push(x.pos[k], x.pos[k + 1], x.pos[k + 2]);
      nor.push(x.nor[k], x.nor[k + 1], x.nor[k + 2]);
      uv.push(0.02, 0.5);
      tag.push(id, id, 9, 3);
    }
  }
  const sum = seeds.map(() => [0, 0, 0, 0]);
  const box = seeds.map((): [number, number] => [-9, 9]);
  for (let i = 0; i < pos.length / 3; i++) {
    const id = tag[i * 4];
    if (tag[i * 4 + 3] !== 0) continue;
    const m = sum[id];
    m[0] += pos[i * 3];
    m[1] += pos[i * 3 + 1];
    m[2] += pos[i * 3 + 2];
    m[3]++;
    box[id][0] = Math.max(box[id][0], pos[i * 3 + 1]);
    box[id][1] = Math.min(box[id][1], pos[i * 3 + 1]);
  }
  const pivot = sum.map((m, i): P3 => (m[3] ? [m[0] / m[3], m[1] / m[3], m[2] / m[3]] : seeds[i]));
  const out = pivot.map((p): P3 => {
    const q: P3 = s.disc ? [p[0], p[1], 0.5] : [p[0], p[1] * 0.55, p[2]];
    const l = Math.hypot(...q) || 1;
    return [q[0] / l, q[1] / l, q[2] / l];
  });
  return {
    n, pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), tag: new Float32Array(tag), pivot, out,
    box: box.map(([a, b]) => [a, Math.max(0.05, a - b)]),
  };
}
