// Folding things out of paper: every shape in the world is made here, sheet by sheet, from flat faces. A thing is
// an object with a pivot, the line it stands up from, so the shader can lay it flat and unfold it again.

export type RGB = [number, number, number];
export type P3 = [number, number, number];
export type Rnd = () => number;
export const rng = (seed: number): Rnd => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
export const rgb = (hex: number): RGB => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
export const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// How a thing comes up out of the page. HINGE: a sheet lying away from us that stands up. GROW: opens like a
// lantern. LAND: ground, only its height rises. STILL: always there.
export const HINGE = 0, GROW = 1, LAND = 2, STILL = 3;
export type Fold = 0 | 1 | 2 | 3;
// of: the foot of the thing it hangs on, and how far that reaches (see raw).
export type Lamp = { x: number; y: number; z: number; k: number; r: number; c: RGB; s: number; of: P3; far?: number };

// Falling water: a curtain w wide from y1 down to y0, facing yaw. stones: in its lip stand three of them, see crag().
export type Fall = { x: number; y0: number; y1: number; z: number; w: number; yaw: number; stones?: boolean };

type M = [number, number, number, number, number, number, number, number, number, number, number, number];
const ID: M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

export class Mesher {
  private cap = 4096;
  n = 0;
  pos = new Float32Array(this.cap * 3);
  piv = new Float32Array(this.cap * 3);
  nor = new Int8Array(this.cap * 4);
  col = new Uint8Array(this.cap * 4);
  aux = new Uint8Array(this.cap * 4); // edge u, edge v, sway, lamp light
  idx: number[] = [];
  lamps: Lamp[] = [];
  falls: Fall[] = [];
  private m: M = [...ID];
  private stack: M[] = [];
  private p: P3 = [0, 0, 0];
  private fold: Fold = GROW;
  private c: RGB = [1, 1, 1];
  private e = 0;
  sway = 0;
  flow: ((p: P3) => number) | null = null; // the sway where it differs from corner to corner, by where that is from the pivot
  jitter = 0.05;
  plain = false; // no light along the folds of what follows: for ground
  // Darker towards the foot: the shade things have where they meet the ground.
  foot = 0.35;
  footH = 1.6;
  constructor(readonly rnd: Rnd) {}

  // ---- Where ----
  private held: { m: M; dye: RGB; foot: number } | null = null;
  private dyed: RGB | null = null;
  white = false;
  // Something that was drawn to stand by itself, put up as part of what was begun last: where the matrix is now, and folded up
  // with it. dye: the colour of what may be of any.
  use(draw: (m: Mesher) => void, dye: RGB = [1, 1, 1]) {
    const was = { m: [...this.m] as M, foot: this.foot, jitter: this.jitter, plain: this.plain };
    this.held = { m: was.m, dye, foot: was.foot };
    draw(this);
    this.held = this.dyed = null;
    return Object.assign(this, was);
  }
  obj(x: number, y: number, z: number, yaw = 0, fold: Fold = GROW, s = 1) {
    if (this.held) {
      this.m = [...this.held.m];
      this.dyed = y === 1 ? this.held.dye : null;
      this.plain = false;
      this.e = 0;
      return this;
    }
    this.p = [x, y, z];
    this.fold = fold;
    this.m = [...ID];
    this.stack = [];
    this.sway = 0;
    this.flow = null;
    this.e = 0;
    this.foot = 0.35;
    this.footH = 1.6;
    this.jitter = 0.05;
    this.plain = false;
    this.turn(0, 0, 0, yaw, 0, 0, s);
    return this;
  }
  push() {
    this.stack.push([...this.m]);
    return this;
  }
  pop() {
    this.m = this.stack.pop() ?? [...ID];
    return this;
  }
  turn(x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    const [a, b] = [Math.cos(ry), Math.sin(ry)], [c, d] = [Math.cos(rx), Math.sin(rx)], [e, f] = [Math.cos(rz), Math.sin(rz)];
    // Ry * Rx * Rz * S
    const r = [
      (a * e + b * d * f) * sx, (-a * f + b * d * e) * sy, b * c * sz,
      c * f * sx, c * e * sy, -d * sz,
      (-b * e + a * d * f) * sx, (b * f + a * d * e) * sy, a * c * sz,
    ];
    const m = this.m, o: number[] = [];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) o[i * 4 + j] = m[i * 4] * r[j] + m[i * 4 + 1] * r[3 + j] + m[i * 4 + 2] * r[6 + j];
      o[i * 4 + 3] = m[i * 4] * x + m[i * 4 + 1] * y + m[i * 4 + 2] * z + m[i * 4 + 3];
    }
    this.m = o as M;
    return this;
  }
  tr(p: P3): P3 {
    const m = this.m;
    return [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]];
  }
  color(c: number | RGB, glow = 0) {
    this.c = typeof c === "number" ? rgb(c) : c;
    if (this.white) {
      // As a model in bare paper: only how light or dark it is is left. The light comes through it a little, like through a
      // paper lamp; without that it is a gravestone at night.
      const l = Math.min(1, 0.3 * this.c[0] + 0.59 * this.c[1] + 0.11 * this.c[2]), k = 0.7 + 0.3 * l;
      this.c = [k, 0.955 * k, 0.86 * k];
      this.e = Math.max(Math.min(glow, 0.3), 0.16 + 0.16 * l);
      return this;
    }
    if (this.dyed) this.c = [this.c[0] * this.dyed[0], this.c[1] * this.dyed[1], this.c[2] * this.dyed[2]];
    this.e = glow;
    return this;
  }

  // ---- Faces ----
  private grow() {
    this.cap *= 2;
    const up = <T extends Float32Array | Uint8Array | Int8Array>(a: T, k: number): T => {
      const b = new (a.constructor as new (n: number) => T)(this.cap * k);
      b.set(a as never);
      return b;
    };
    this.pos = up(this.pos, 3);
    this.piv = up(this.piv, 3);
    this.nor = up(this.nor, 4);
    this.col = up(this.col, 4);
    this.aux = up(this.aux, 4);
  }
  // A corner already in place (after the matrix). n: its normal, already turned.
  private put(p: P3, n: P3, c: RGB, u: number, v: number) {
    if (this.n + 1 >= this.cap) this.grow();
    const i = this.n++;
    this.pos.set(p, i * 3);
    this.piv.set(this.p, i * 3);
    this.nor[i * 4] = n[0] * 127;
    this.nor[i * 4 + 1] = n[1] * 127;
    this.nor[i * 4 + 2] = n[2] * 127;
    this.nor[i * 4 + 3] = this.fold * 32;
    const ao = this.e > 0.5 || this.fold === LAND ? 1 : 1 - (this.held?.foot ?? this.foot) * (1 - clamp(p[1] / this.footH)) ** 1.5;
    this.col[i * 4] = clamp(c[0] * ao) * 255;
    this.col[i * 4 + 1] = clamp(c[1] * ao) * 255;
    this.col[i * 4 + 2] = clamp(c[2] * ao) * 255;
    this.col[i * 4 + 3] = this.e * 255;
    this.aux[i * 4] = u;
    this.aux[i * 4 + 1] = v;
    this.aux[i * 4 + 2] = clamp(this.flow ? this.flow(p) : this.sway) * 255;
    this.aux[i * 4 + 3] = 0;
    return i;
  }
  private tint(c: RGB = this.c): RGB {
    const k = 1 + (this.rnd() - 0.5) * 2 * this.jitter;
    return [c[0] * k, c[1] * k, c[2] * k];
  }
  // Four corners, seen from the front in anticlockwise order.
  quad(a: P3, b: P3, c: P3, d: P3, tone?: [number, number, number, number], normal?: P3) {
    const A = this.tr(a), B = this.tr(b), C = this.tr(c), D = this.tr(d);
    const n = normal ?? cross(A, B, C, D);
    const t = this.tint();
    const k = (x: number): RGB => (tone ? [t[0] * x, t[1] * x, t[2] * x] : t);
    const i = this.put(A, n, k(tone?.[0] ?? 1), 0, 0);
    this.put(B, n, k(tone?.[1] ?? 1), 110, 0);
    this.put(C, n, k(tone?.[2] ?? 1), 110, 110);
    this.put(D, n, k(tone?.[3] ?? 1), 0, 110);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    return this;
  }
  tri(a: P3, b: P3, c: P3, tone?: [number, number, number], normal?: P3) {
    const A = this.tr(a), B = this.tr(b), C = this.tr(c);
    const n = normal ?? cross(A, B, C, A);
    const t = this.tint();
    const k = (x: number): RGB => (tone ? [t[0] * x, t[1] * x, t[2] * x] : t);
    const [lo, hi] = this.plain ? [176, 188] : [145, 255], i = this.put(A, n, k(tone?.[0] ?? 1), lo, lo);
    this.put(B, n, k(tone?.[1] ?? 1), hi, lo);
    this.put(C, n, k(tone?.[2] ?? 1), lo, hi);
    this.idx.push(i, i + 1, i + 2);
    return this;
  }
  // w along x, h up, d along z; standing on y, centred on x and z.
  box(w: number, h: number, d: number, x = 0, y = 0, z = 0, o: { top?: RGB; no?: string } = {}) {
    const [a, b, c, e, f, g] = [x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2];
    const no = o.no ?? "";
    if (!no.includes("f")) this.quad([a, c, g], [b, c, g], [b, e, g], [a, e, g]);
    if (!no.includes("k")) this.quad([b, c, f], [a, c, f], [a, e, f], [b, e, f]);
    if (!no.includes("l")) this.quad([a, c, f], [a, c, g], [a, e, g], [a, e, f], [0.92, 0.92, 0.92, 0.92]);
    if (!no.includes("r")) this.quad([b, c, g], [b, c, f], [b, e, f], [b, e, g], [0.92, 0.92, 0.92, 0.92]);
    const was = this.c;
    if (!no.includes("t")) {
      if (o.top) this.c = o.top;
      this.quad([a, e, g], [b, e, g], [b, e, f], [a, e, f], [1.06, 1.06, 1.06, 1.06]);
      this.c = was;
    }
    if (!no.includes("b")) this.quad([a, c, f], [b, c, f], [b, c, g], [a, c, g], [0.7, 0.7, 0.7, 0.7]);
    return this;
  }
  // A turned shape: [radius, height] from the bottom up.
  lathe(pr: [number, number][], sides = 8, o: { x?: number; y?: number; z?: number; cap?: boolean; twist?: number; tone?: (i: number) => number } = {}) {
    const { x = 0, y = 0, z = 0, twist = 0 } = o;
    const at = (j: number, i: number): P3 => {
      const a = ((i + twist * j) / sides) * Math.PI * 2;
      return [x + Math.sin(a) * pr[j][0], y + pr[j][1], z + Math.cos(a) * pr[j][0]];
    };
    for (let j = 0; j + 1 < pr.length; j++) {
      const t = o.tone?.(j) ?? 1;
      for (let i = 0; i < sides; i++) {
        if (pr[j + 1][0] < 1e-4) this.tri(at(j, i), at(j, i + 1), at(j + 1, i), [t, t, t]);
        else if (pr[j][0] < 1e-4) this.tri(at(j, i), at(j + 1, i + 1), at(j + 1, i), [t, t, t]);
        else this.quad(at(j, i), at(j, i + 1), at(j + 1, i + 1), at(j + 1, i), [t, t, t, t]);
      }
    }
    if (o.cap) {
      const j = pr.length - 1;
      for (let i = 1; i + 1 < sides; i++) this.tri(at(j, 0), at(j, i), at(j, i + 1));
    }
    return this;
  }
  // A stick from a to b, r0 to r1 thick.
  stick(a: P3, b: P3, r0: number, r1: number, sides = 5) {
    const d = norm(sub(b, a));
    const s = norm(Math.abs(d[1]) > 0.9 ? crs(d, [1, 0, 0]) : crs(d, [0, 1, 0]));
    const t = crs(d, s);
    const at = (p: P3, r: number, i: number): P3 => {
      const k = (i / sides) * Math.PI * 2, c = Math.cos(k) * r, e = Math.sin(k) * r;
      return [p[0] + s[0] * c + t[0] * e, p[1] + s[1] * c + t[1] * e, p[2] + s[2] * c + t[2] * e];
    };
    for (let i = 0; i < sides; i++) this.quad(at(a, r0, i), at(a, r0, i + 1), at(b, r1, i + 1), at(b, r1, i));
    return this;
  }
  // A crumpled ball of paper: a rough stone, a clump. ry squashes it.
  lump(x: number, y: number, z: number, r: number, ry = r, rough = 0.18, detail = 1) {
    const g = ball(detail);
    const k = g.v.map(() => 1 - rough + this.rnd() * rough * 2);
    const at = (i: number): P3 => [x + g.v[i][0] * r * k[i], y + g.v[i][1] * ry * k[i], z + g.v[i][2] * r * k[i]];
    for (const [a, b, c] of g.f) {
      const t = 0.8 + 0.25 * ((g.v[a][1] + g.v[b][1] + g.v[c][1]) / 3);
      this.tri(at(a), at(b), at(c), [t, t, t]);
    }
    return this;
  }
  // Leaves: small sheets scattered through a ball, all lit as if they were one round thing.
  leaves(x: number, y: number, z: number, r: number, ry: number, n: number, size: number, cols: RGB[], o: { glow?: number; hollow?: number; flat?: number } = {}) {
    const R = this.rnd;
    const centre = this.tr([x, y, z]);
    for (let i = 0; i < n; i++) {
      const h = R() * 2 - 1, a = R() * Math.PI * 2, q = Math.sqrt(1 - h * h);
      const d: P3 = [q * Math.cos(a), h, q * Math.sin(a)];
      const k = 1 - R() * (o.hollow ?? 0.35);
      const p: P3 = [x + d[0] * r * k, y + d[1] * ry * k, z + d[2] * r * k];
      const s = size * (0.65 + R() * 0.7);
      // Each lies roughly along the ball, tipped at random.
      const nn = norm([d[0] + (R() - 0.5) * 1.3, d[1] + (R() - 0.5) * 1.3 + (o.flat ?? 0), d[2] + (R() - 0.5) * 1.3]);
      const s1 = norm(crs(nn, Math.abs(nn[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]));
      const t1 = crs(nn, s1);
      const b = R() * Math.PI, cb = Math.cos(b), sb = Math.sin(b);
      const e: P3 = [(s1[0] * cb + t1[0] * sb) * s, (s1[1] * cb + t1[1] * sb) * s, (s1[2] * cb + t1[2] * sb) * s];
      const f: P3 = [(t1[0] * cb - s1[0] * sb) * s * 0.62, (t1[1] * cb - s1[1] * sb) * s * 0.62, (t1[2] * cb - s1[2] * sb) * s * 0.62];
      const w = this.tr(p);
      const ln = norm([w[0] - centre[0], (w[1] - centre[1]) * (r / ry), w[2] - centre[2]]);
      const shade = 0.62 + 0.3 * (d[1] * 0.5 + 0.5) + 0.14 * (k - 0.7) / 0.3;
      this.c = cols[Math.floor(R() * cols.length)];
      this.e = o.glow ?? 0;
      const u = shade * (0.94 + R() * 0.14);
      this.quad([p[0] - e[0], p[1] - e[1], p[2] - e[2]], [p[0] - f[0], p[1] - f[1], p[2] - f[2]], [p[0] + e[0], p[1] + e[1], p[2] + e[2]], [p[0] + f[0], p[1] + f[1], p[2] + f[2]], [u, u * 0.95, u * 1.06, u * 0.95], ln);
    }
    return this;
  }
  // A light: glows on everything near it, and has a halo in the air.
  lamp(p: P3, k = 1, r = 7, c: RGB = [1, 0.62, 0.28], s = 1) {
    const [x, y, z] = this.tr(p);
    this.lamps.push({ x: x + this.p[0], y: y + this.p[1], z: z + this.p[2], k, r, c, s, of: this.p });
    return this;
  }

  // ---- Done ----
  // The lamps' light is worked out once, corner by corner, and kept with the paper.
  raw(loop = 0): Raw {
    const { n, pos, piv, nor, aux } = this;
    // What is tall enough to stand before a window says so beside its fold, and how far it reaches: an eighth more for
    // every two and a half metres, up to three of them.
    for (let a = 0, b = 0; a < n; a = b) {
      let far = 0;
      for (b = a; b < n && [0, 1, 2].every((k) => piv[b * 3 + k] === piv[a * 3 + k]); b++) if (pos[b * 3 + 1] + piv[b * 3 + 1] > 2.6) far = Math.max(far, 0.1, Math.abs(pos[b * 3]));
      if (!far) continue;
      const k = Math.min(3, Math.ceil(far / 2.5));
      for (let i = a; i < b; i++) nor[i * 4 + 3] += k * 4;
      for (const l of this.lamps) if ([0, 1, 2].every((j) => Math.abs(l.of[j] - piv[a * 3 + j]) < 1e-3)) l.far = k;
    }
    if (this.lamps.length) {
      const cells = new Map<number, Lamp[]>();
      const S = 12;
      const key = (x: number, z: number) => Math.floor(x / S) * 4096 + Math.floor(z / S);
      const ls = loop ? this.lamps.flatMap((l) => [l, { ...l, z: l.z - loop }, { ...l, z: l.z + loop }]) : this.lamps;
      for (const l of ls)
        for (let i = Math.floor((l.x - l.r) / S); i <= Math.floor((l.x + l.r) / S); i++)
          for (let j = Math.floor((l.z - l.r) / S); j <= Math.floor((l.z + l.r) / S); j++) {
            const k = i * 4096 + j;
            const c = cells.get(k);
            if (c) c.push(l);
            else cells.set(k, [l]);
          }
      for (let i = 0; i < n; i++) {
        const x = pos[i * 3] + piv[i * 3], y = pos[i * 3 + 1] + piv[i * 3 + 1], z = pos[i * 3 + 2] + piv[i * 3 + 2];
        const near = cells.get(key(x, z));
        if (!near) continue;
        let a = 0;
        for (const l of near) {
          const dx = l.x - x, dy = l.y - y, dz = l.z - z;
          const d2 = dx * dx + dy * dy + dz * dz;
          if (d2 > l.r * l.r) continue;
          const d = Math.sqrt(d2) + 1e-4;
          const nl = (nor[i * 4] * dx + nor[i * 4 + 1] * dy + nor[i * 4 + 2] * dz) / 127 / d;
          const w = 1 - d / l.r;
          a += l.k * w * w * (0.3 + 0.7 * Math.abs(nl) * (nl > 0 ? 1 : 0.5));
        }
        aux[i * 4 + 3] = clamp(a / 1.6) * 255;
      }
    }
    return {
      pos: pos.slice(0, n * 3), piv: piv.slice(0, n * 3), nor: nor.slice(0, n * 4), col: this.col.slice(0, n * 4), aux: aux.slice(0, n * 4),
      idx: n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), lamps: this.lamps, falls: this.falls,
    };
  }
}
export type Raw = { pos: Float32Array; piv: Float32Array; nor: Int8Array; col: Uint8Array; aux: Uint8Array; idx: Uint32Array | Uint16Array; lamps: Lamp[]; falls: Fall[] };

export const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const crs = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: P3): P3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: P3, b: P3, c: P3, d: P3): P3 => {
  const n = crs(sub(c, a), sub(d === a ? b : d, b));
  const m = d === a ? crs(sub(b, a), sub(c, a)) : n;
  return norm(m);
};

const balls = new Map<number, { v: P3[]; f: [number, number, number][] }>();
function ball(detail: number) {
  const was = balls.get(detail);
  if (was) return was;
  const t = (1 + Math.sqrt(5)) / 2;
  let v: P3[] = ([[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]] as P3[]).map(norm);
  let f: [number, number, number][] = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let k = 0; k < detail; k++) {
    const mid = new Map<string, number>();
    const half = (a: number, b: number) => {
      const id = a < b ? `${a},${b}` : `${b},${a}`;
      let i = mid.get(id);
      if (i === undefined) {
        i = v.length;
        v.push(norm([(v[a][0] + v[b][0]) / 2, (v[a][1] + v[b][1]) / 2, (v[a][2] + v[b][2]) / 2]));
        mid.set(id, i);
      }
      return i;
    };
    f = f.flatMap(([a, b, c]) => {
      const x = half(a, b), y = half(b, c), z = half(c, a);
      return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]] as [number, number, number][];
    });
    v = [...v];
  }
  const g = { v, f };
  balls.set(detail, g);
  return g;
}

// Noise that repeats every `per` in z, so a stretch of land joins on to itself.
export function hills(seed: number) {
  const R = rng(seed);
  const t = Array.from({ length: 1024 }, () => R());
  const at = (i: number, j: number) => t[(((i * 57 + j * 131) % 1024) + 1024) % 1024];
  return (x: number, z: number, scale: number, per: number) => {
    const n = Math.max(1, Math.round(per / scale));
    const u = x / scale, v = ((((z / per) % 1) + 1) % 1) * n;
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    const s = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b);
    const w = (k: number) => ((k % n) + n) % n;
    return (at(i, w(j)) * (1 - s) + at(i + 1, w(j)) * s) * (1 - q) + (at(i, w(j + 1)) * (1 - s) + at(i + 1, w(j + 1)) * s) * q;
  };
}
