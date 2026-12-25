// Paper cranes. One square sheet, folded: its four corners become the head, the tail and the two wing tips, and
// what is written on it stays on it.
import * as THREE from "three";
import { BITS_FRAG, BITS_VERT, COMMON, CRANE_FRAG, CRANE_VERT, HAZE, TRAIL_FRAG, TRAIL_VERT } from "./glsl";
import type { Engine } from "./engine";
import { rng, type P3, type RGB } from "./kit";
import { washi } from "./washi";

type Pt = { f: [number, number]; m: P3; p: P3 }; // on the sheet, halfway, on the bird
const pt = (f: [number, number], m: P3, p: P3): Pt => ({ f, m, p });
const lerp = (a: Pt, b: Pt, k: number, bow = 0): Pt => ({
  f: [a.f[0] + (b.f[0] - a.f[0]) * k, a.f[1] + (b.f[1] - a.f[1]) * k],
  m: a.m.map((x, i) => x + (b.m[i] - x) * k) as P3,
  p: a.p.map((x, i) => x + (b.p[i] - x) * k + (i === 1 ? bow * 4 * k * (1 - k) : 0)) as P3,
});
const flip = (a: Pt): Pt => ({ f: [-a.f[0], a.f[1]], m: [-a.m[0], a.m[1], a.m[2]], p: [-a.p[0], a.p[1], a.p[2]] });

function sheet(): THREE.BufferGeometry {
  const pos: number[] = [], fl: number[] = [], mid: number[] = [], ed: number[] = [];
  const tri = (a: Pt, b: Pt, c: Pt) =>
    [a, b, c].forEach((q, i) => {
      pos.push(...q.p);
      fl.push(q.f[0], 0, q.f[1]);
      mid.push(...q.m);
      ed.push(...[[0, 0, 0, 0], [1, 0, 0, 0], [0, 1, 0, 0]][i]);
    });
  const W = pt([1, 0], [0.16, 1.02, 0], [1.14, 0.19, 0.1]);
  const RF = pt([0.26, -0.5], [0.08, 0.1, -0.26], [0.085, 0.12, -0.3]), RB = pt([0.26, 0.5], [0.08, 0.1, 0.26], [0.085, 0.12, 0.3]);
  const E1 = pt([0.5, -0.5], [0.02, -0.18, -0.2], [0.015, -0.17, -0.2]), E2 = pt([0.5, 0.5], [0.02, -0.18, 0.2], [0.015, -0.17, 0.2]);
  const O = pt([0, 0], [0, 0.24, 0], [0, 0.24, 0]), M = pt([0, -0.5], [0, 0.15, -0.3], [0, 0.17, -0.34]), N = pt([0, 0.5], [0, 0.15, 0.3], [0, 0.17, 0.34]);
  const K = pt([0, -0.82], [0, 0.1, -0.86], [0, 0.78, -0.86]), KS = pt([0.1, -0.82], [0.02, 0.06, -0.86], [0.03, 0.72, -0.84]), KE = pt([0.18, -0.82], [0.015, 0.0, -0.8], [0.008, 0.64, -0.78]);
  const H = pt([0, -1], [0, 0.1, -1.05], [0, 0.56, -1.12]);
  const TT = pt([0, 1], [0, 0.1, 1.05], [0, 0.86, 1.04]);
  for (const s of [1, -1]) {
    const q = (a: Pt) => (s > 0 ? a : flip(a));
    const t = (a: Pt, b: Pt, c: Pt) => (s > 0 ? tri(a, b, c) : tri(q(a), q(c), q(b)));
    // Wing, in strips so it can bend; the fold under its leading and trailing edges.
    const n = 6;
    // It stays broad for long and then runs out quickly, and is turned a little towards who flies behind it: a point of paper,
    // and not a wire.
    const wide = (x: Pt, k: number): Pt => {
      if (k > 0.99) return x;
      const z = ((x.p[2] - W.p[2] * k) * (1 - k ** 2.6)) / (1 - k);
      return { ...x, p: [x.p[0], x.p[1] - z * 0.75 * k * k, W.p[2] * k + z] };
    };
    for (let i = 0; i < n; i++) {
      const a = i / n, b = (i + 1) / n, B = 0.03;
      const f0 = wide(lerp(RF, W, a, B), a), f1 = wide(lerp(RF, W, b, B), b), b0 = wide(lerp(RB, W, a, B), a), b1 = wide(lerp(RB, W, b, B), b);
      const c0 = lerp(f0, b0, 0.5), c1 = lerp(f1, b1, 0.5);
      c0.p[1] += 0.035 * (1 - a);
      c1.p[1] += 0.035 * (1 - b);
      t(f0, c0, c1);
      if (i < n - 1) (t(f0, c1, f1), t(c0, b0, b1), t(c0, b1, c1));
      else t(c0, b0, c1);
      const e0 = wide(lerp(E1, W, a), a), e1 = wide(lerp(E1, W, b), b), g0 = wide(lerp(E2, W, a), a), g1 = wide(lerp(E2, W, b), b);
      for (const [x, k] of [[e0, a], [e1, b], [g0, a], [g1, b]] as [Pt, number][]) x.p[1] = Math.max(x.p[1], x.p[1] + 0.12 * k * (1 - k) * 4);
      t(f0, e1, e0);
      t(b0, g0, g1);
      if (i < n - 1) (t(f0, f1, e1), t(b0, g1, b1));
    }
    t(O, M, RF);
    t(O, RF, RB);
    t(O, RB, N);
    t(RF, E1, E2);
    t(RF, E2, RB);
    // Neck, head bent down.
    t(M, K, KS);
    t(M, KS, RF);
    t(RF, KS, KE);
    t(RF, KE, E1);
    t(K, H, KS);
    t(KS, H, KE);
    // Tail.
    t(N, RB, TT);
    t(RB, E2, TT);
  }
  const g = new THREE.InstancedBufferGeometry();
  const set = (n: string, a: number[], k: number) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k));
  set("position", pos, 3);
  set("flat0", fl, 3);
  set("mid", mid, 3);
  set("edge", ed, 4);
  return g;
}

// The hind edge of a wing as it is drawn, at k from the body (0) to the tip (1), and so much behind it. beat: where the wing
// is in its beat; what is farther behind is later.
export function hind(k: number, back: number, beat: number): P3 {
  const q = Math.min(1, k), z = 0.3 * (1 - q ** 2.6), x = 0.085 + 1.055 * k, f = beat - Math.max(0, back) * 0.55;
  const a = (Math.sin(f) * 0.55 + 0.14) * x + Math.sin(f - 1.1) * 0.25 * x * x;
  return [x * Math.cos(a), 0.12 + 0.07 * q + 0.12 * q * (1 - q) - z * 0.75 * q * q + x * Math.sin(a), 0.1 * q + z + back + 0.05 * x * Math.cos(f)];
}

export type Bird = {
  x: number; y: number; z: number; size: number;
  yaw: number; pitch: number; roll: number; beat: number;
  fold: number; // 0 a flat sheet, 1 a crane
  cell: number; glow: number; back: number; tint: RGB; edge: number;
};
export const newBird = (o: Partial<Bird> = {}): Bird => ({ x: 0, y: 0, z: 0, size: 1, yaw: 0, pitch: 0, roll: 0, beat: 0, fold: 1, cell: 0, glow: 0, back: 0, tint: [1, 0.85, 0.6], edge: 1, ...o });

export const CELLS = 8; // sheets each way in the picture of all of them
const CELL = 128;
export class Cranes {
  readonly mesh: THREE.Mesh;
  private geo: THREE.InstancedBufferGeometry;
  private mat: THREE.ShaderMaterial;
  private a: Record<"iPos" | "iRot" | "iHow" | "iTint", THREE.InstancedBufferAttribute>;
  constructor(private e: Engine, readonly max: number, tex: THREE.Texture, cells: number) {
    this.geo = sheet() as THREE.InstancedBufferGeometry;
    const mk = (n: string) => {
      const b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      b.setUsage(THREE.DynamicDrawUsage);
      this.geo.setAttribute(n, b);
      return b;
    };
    this.a = { iPos: mk("iPos"), iRot: mk("iRot"), iHow: mk("iHow"), iTint: mk("iTint") };
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: COMMON + CRANE_VERT, fragmentShader: COMMON + HAZE + CRANE_FRAG, uniforms: { ...e.u, uSheets: { value: tex }, uCells: { value: cells }, uMir: { value: 0 } } });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.onBeforeRender = () => {
      this.mat.uniforms.uMir.value = this.e.u.uClip.value;
      this.mat.uniformsNeedUpdate = true;
    };
    this.geo.instanceCount = 0;
  }
  draw(birds: Bird[]) {
    const n = Math.min(this.max, birds.length);
    for (let i = 0; i < n; i++) {
      const b = birds[i];
      this.a.iPos.setXYZW(i, b.x, b.y, b.z, b.size);
      this.a.iRot.setXYZW(i, b.yaw, b.pitch, b.roll, b.beat);
      this.a.iHow.setXYZW(i, b.fold, b.cell, b.glow, b.back);
      this.a.iTint.setXYZW(i, b.tint[0], b.tint[1], b.tint[2], b.edge);
    }
    for (const k of Object.values(this.a)) k.needsUpdate = true;
    this.geo.instanceCount = n;
  }
}

// All the sheets of the flock, side by side; a new one is laid in without sending the rest again.
export class Sheets {
  readonly tex: THREE.DataTexture;
  private cv = document.createElement("canvas");
  private small: THREE.CanvasTexture;
  constructor(private e: Engine) {
    const S = CELL * CELLS;
    const d = new Uint8Array(S * S * 4).fill(200);
    this.tex = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    this.tex.needsUpdate = true;
    this.cv.width = this.cv.height = CELL;
    this.small = new THREE.CanvasTexture(this.cv);
    this.small.minFilter = THREE.LinearFilter;
    this.small.generateMipmaps = false;
    e.gl.initTexture(this.tex);
  }
  put(cell: number, seed: number, text: string) {
    const g = this.cv.getContext("2d")!;
    const c = washi(g, CELL, seed, text);
    this.small.needsUpdate = true;
    this.e.gl.copyTextureToTexture(this.small, this.tex, null, new THREE.Vector2((cell % CELLS) * CELL, Math.floor(cell / CELLS) * CELL));
    return c;
  }
}

// ---- Bits of paper and light ----
export class Bits {
  readonly mesh: THREE.Mesh;
  private geo = new THREE.InstancedBufferGeometry();
  private at = 0;
  private a: Record<"p0" | "v0" | "tint" | "how", THREE.InstancedBufferAttribute>;
  constructor(private e: Engine, readonly max = 900) {
    this.geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    const mk = (n: string) => {
      const b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      b.setUsage(THREE.DynamicDrawUsage);
      this.geo.setAttribute(n, b);
      return b;
    };
    this.a = { p0: mk("p0"), v0: mk("v0"), tint: mk("tint"), how: mk("how") };
    for (let i = 0; i < max; i++) this.a.how.setXYZW(i, -99, 1, 0, 0);
    this.geo.instanceCount = max;
    this.mesh = new THREE.Mesh(this.geo, e.glow(BITS_VERT, BITS_FRAG));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 72;
  }
  one(p: P3, v: P3, c: RGB, k: number, life: number, size: number, kind: 0 | 1 | 2 | 3) {
    const i = this.at++ % this.max;
    this.a.p0.setXYZW(i, p[0], p[1], p[2], Math.random());
    this.a.v0.setXYZW(i, v[0], v[1], v[2], Math.random());
    this.a.tint.setXYZW(i, c[0], c[1], c[2], k);
    this.a.how.setXYZW(i, this.e.u.uT.value, life, size, kind);
    this.dirty = true;
  }
  private dirty = false;
  lift(by: number) {
    for (let i = 0; i < this.max; i++) this.a.p0.setY(i, this.a.p0.getY(i) + by);
    this.dirty = true;
  }
  flush() {
    if (!this.dirty) return;
    this.dirty = false;
    for (const k of Object.values(this.a)) k.needsUpdate = true;
  }
  burst(p: P3, n: number, speed: number, c: RGB, o: { v?: P3; kind?: 0 | 1 | 2 | 3; life?: number; size?: number; k?: number; r?: number } = {}) {
    for (let i = 0; i < n; i++) {
      const h = Math.random() * 2 - 1, a = Math.random() * 6.283, q = Math.sqrt(1 - h * h), s = speed * (0.35 + Math.random() * 0.8), r = (o.r ?? 0.3) * Math.random();
      const d: P3 = [q * Math.cos(a), h, q * Math.sin(a)];
      this.one([p[0] + d[0] * r, p[1] + d[1] * r, p[2] + d[2] * r * 0.3], [d[0] * s + (o.v?.[0] ?? 0), d[1] * s + (o.v?.[1] ?? 0), d[2] * s + (o.v?.[2] ?? 0)], c, o.k ?? 2, (o.life ?? 1.4) * (0.6 + Math.random() * 0.7), (o.size ?? 0.2) * (0.6 + Math.random() * 0.8), o.kind ?? 1);
    }
  }
}

// ---- Ribbon ----
export class Trail {
  readonly mesh: THREE.Mesh;
  readonly tint = { value: new THREE.Vector4(1, 0.75, 0.4, 0) };
  private pts: { p: P3; a: number }[] = [];
  private buf: THREE.BufferAttribute;
  constructor(e: Engine, readonly n = 40, readonly wide = 0.1) {
    const g = new THREE.BufferGeometry(), q = new Float32Array(n * 6), ix: number[] = [];
    for (let i = 0; i < n; i++) (q.set([-1, i / n, 0, 1, i / n, 0], i * 6), i + 1 < n && ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2));
    g.setAttribute("position", new THREE.BufferAttribute(q, 3));
    this.buf = new THREE.BufferAttribute(new Float32Array(n * 8), 4);
    this.buf.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("p", this.buf);
    g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, e.glow(TRAIL_VERT, TRAIL_FRAG, { uTint: this.tint }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 71;
  }
  add(p: P3, a: number) {
    this.pts.unshift({ p, a });
    if (this.pts.length > this.n / 2 + 2) this.pts.pop();
    // Two pieces from each place to the next, on a bow through them: a roll goes so fast that straight ones look like bent wire.
    const P = this.pts, end = P.length - 1;
    for (let i = 0; i < this.n; i++) {
      const j = Math.min(i >> 1, end), q = P[j], k = 1 - i / this.n, w = this.wide * (0.4 + k * 0.6), al = i >> 1 <= end ? q.a * k * k : 0;
      let [x, y, z] = q.p;
      if (i & 1 && j < end) {
        const a = P[Math.max(0, j - 1)].p, b = P[j + 1].p, c = P[Math.min(end, j + 2)].p, at = (m: 0 | 1 | 2) => (9 * (q.p[m] + b[m]) - a[m] - c[m]) / 16;
        [x, y, z] = [at(0), at(1), at(2)];
      }
      this.buf.setXYZW(i * 2, x - w, y, z, al);
      this.buf.setXYZW(i * 2 + 1, x + w, y, z, al);
    }
    this.buf.needsUpdate = true;
  }
  clear() {
    this.pts = [];
  }
  lift(by: number) {
    for (const q of this.pts) q.p[1] += by;
  }
}
