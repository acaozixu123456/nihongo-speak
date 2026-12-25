// What lies far off: ridges cut from paper, Fuji, the sea of clouds, and what swims in it.
import * as THREE from "three";
import { CLOUD_FRAG, CLOUD_VERT, COMMON, HAZE, WHALE_FRAG, WHALE_VERT } from "./glsl";
import type { Engine } from "./engine";
import { toGeo } from "./geo";
import { Mesher, STILL, hills, mix, rgb, rng, smooth, type P3, type RGB } from "./kit";

// ---- Ridges and Fuji: they keep their distance ----
export function ridges(seed: number, c: RGB, o: { r: number; h: number; n?: number; snow?: boolean; gap?: number }): THREE.BufferGeometry {
  const m = new Mesher(rng(seed)), n = o.n ?? 64, f = hills(seed), span = 2.7;
  m.obj(0, 0, 0, 0, STILL);
  m.foot = 0;
  m.jitter = 0.06;
  const crest = (i: number) => {
    const u = i / n, a = Math.abs(u - 0.5) * 2;
    const v = f(u * 100, 3, 9, 1000) * 0.62 + f(u * 100 + 50, 3, 3.1, 1000) * 0.28 + f(u * 100 + 90, 3, 1.2, 1000) * 0.12;
    return o.h * v * (1 - (o.gap ?? 0.55) * (1 - smooth(0.02, 0.5, a))) * (1 - smooth(1.02, 1.36, a));
  };
  const at = (i: number, y: number, dr: number): P3 => {
    const a = (i / n - 0.5) * span;
    return [Math.sin(a) * (o.r + dr), y, -Math.cos(a) * (o.r + dr)];
  };
  // Spurs run down from the crest, each fold taking the light or the shade.
  const J = 5, foot = -30, spur = hills(seed + 40);
  const pt = (i: number, j: number): P3 => {
    const t = j / J, h = crest(i), v = spur((i + j * 0.6) * 4, j * 5 + 3, 7, 1000), e = Math.sin(t * Math.PI);
    const y = foot + (h - foot) * (1 - t) ** (1.1 + v * 0.9) + (v - 0.5) * o.h * 0.16 * e;
    return at(i + (j % 2 ? 0.5 : 0) + (v - 0.5) * 0.8 * e, y, -o.h * (0.95 * t + (v - 0.5) * 0.9 * e));
  };
  // Beyond what is seen from the way they run on, and out into the water.
  const more = Math.round(n * 0.18);
  for (let i = -more; i < n + more; i++)
    for (let j = 0; j < J; j++) {
      const A = pt(i, j), B = pt(i + 1, j), C = pt(i + 1, j + 1), D = pt(i, j + 1), w = o.snow && A[1] > o.h * 0.3;
      const k = 1.04 - 0.05 * j;
      m.color(w && j < 2 ? rgb(0xeaf2ff) : c);
      if (j % 2) m.tri(D, C, A, [k, k, k]).tri(C, B, A, [k, k, k]);
      else m.tri(D, B, A, [k, k, k]).tri(D, C, B, [k, k, k]);
    }
  return toGeo(m.raw());
}
// Its snow gives a little light of its own: with the moon behind it, it is still the palest thing in the land.
const SNOW = rgb(0xf6f8ff);
export function fuji(): THREE.BufferGeometry {
  const m = new Mesher(rng(8)), S = 44, rows = [0, 0.12, 0.26, 0.42, 0.58, 0.72, 0.84, 0.93, 1], R = m.rnd;
  m.obj(0, 0, 0, 0, STILL);
  m.foot = 0;
  m.jitter = 0.03;
  const H = 300, B = 640, jag = Array.from({ length: S }, () => 0.46 + R() * 0.2);
  const rad = (t: number) => B * ((1 - t) ** 1.55 * 0.94 + 0.045 * (1 - t) + 0.036);
  const at = (i: number, j: number): P3 => {
    const a = (i / S) * Math.PI * 2, t = rows[j], k = 1 + (i % 2 ? 0.05 : -0.03) * (1 - t * 0.6);
    return [Math.sin(a) * rad(t) * k, -30 + (H + 30) * t - (j === rows.length - 1 ? (i % 3) * 3.4 : 0), Math.cos(a) * rad(t) * k];
  };
  for (let j = 0; j + 1 < rows.length; j++)
    for (let i = 0; i < S; i++) {
      // The snow runs down the gullies in long tongues.
      const line = jag[i] - (i % 2 ? 0.14 : 0), snow = rows[j] + 0.05 > line, half = !snow && rows[j + 1] > line;
      const rock = mix(rgb(0x4a5a92), rgb(0x7a74a8), rows[j]), k = i % 2 ? 0.94 : 1.05;
      if (half) {
        m.color(rock, 0.24).quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), [k, k, k, k]);
        const a = at(i, j + 1), b = at(i + 1, j + 1), c0 = at(i, j), c1 = at(i + 1, j), q = 0.62;
        const tip: P3 = [((a[0] + b[0]) / 2) * (1 - q) + ((c0[0] + c1[0]) / 2) * q, a[1] * (1 - q) + c0[1] * q, ((a[2] + b[2]) / 2) * (1 - q) + ((c0[2] + c1[2]) / 2) * q];
        const up = 1.012;
        m.color(SNOW, 0.26).tri([a[0] * up, a[1] + 0.6, a[2] * up], [tip[0] * up, tip[1] + 0.6, tip[2] * up], [b[0] * up, b[1] + 0.6, b[2] * up], [k, k, k]);
      } else m.color(snow ? SNOW : rock, snow ? 0.34 : 0.24).quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), [k, k, k, k]);
    }
  return toGeo(m.raw());
}

// ---- The sea of clouds ----
export class Clouds {
  readonly mesh: THREE.Mesh;
  readonly hole = { value: new THREE.Vector4(0, 0, 20, 0) };
  readonly shut = { value: 1e9 }; // from here on no valley runs through them
  readonly wool = { value: 0 }; // how much they are heaped wool, and not cut paper
  constructor(e: Engine, rows = 46, n = 184) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(rows * n * 3 * 3), ix: number[] = [];
    // Nearest first: what is behind is then not painted at all.
    for (let k = 0; k < rows; k++)
      for (let i = 0; i < n; i++) {
        const at = (k * n + i) * 3;
        p.set([i - n / 2, 0, k, i - n / 2, 1, k, i - n / 2, 2, k], at * 3);
        for (const j of [at + 1, at]) if (i + 1 < n) ix.push(j, j + 3, j + 1, j + 1, j + 3, j + 4);
      }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: COMMON + CLOUD_VERT, fragmentShader: COMMON + HAZE + CLOUD_FRAG, uniforms: { ...e.u, uHole: this.hole, uShut: this.shut, uWool: this.wool } }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 30;
  }
}

// ---- The whale ----
// Sixty-eight metres of folded night. Nose towards -z.
export class Whale {
  readonly mesh: THREE.Mesh;
  readonly pose = { value: new THREE.Matrix4() };
  readonly swim = { value: new THREE.Vector3(0, 1, 1) };
  readonly lit = { value: 0 };
  constructor(e: Engine) {
    const m = new Mesher(rng(3));
    m.obj(0, 0, 0, 0, STILL);
    m.foot = 0;
    m.jitter = 0;
    // z, half width, back, belly
    const sec: [number, number, number, number][] = [[-34, 1.2, 1.4, -0.6], [-31, 3.0, 2.7, -2.6], [-26, 4.7, 3.9, -4.6], [-20, 5.9, 4.8, -6.0], [-12, 6.5, 5.5, -6.6], [-4, 6.2, 5.6, -5.9], [4, 5.2, 5.0, -4.5], [11, 3.9, 4.0, -3.0], [18, 2.6, 2.9, -1.7], [24, 1.5, 1.9, -0.8], [29, 0.75, 1.15, -0.25]];
    const ring = (s: (typeof sec)[number]): P3[] => {
      const [z, w, t, b] = s;
      return [[0, t, z], [w * 0.55, t * 0.86, z], [w * 0.93, t * 0.36, z], [w, b * 0.12, z], [w * 0.8, b * 0.62, z], [w * 0.42, b * 0.94, z], [0, b, z], [-w * 0.42, b * 0.94, z], [-w * 0.8, b * 0.62, z], [-w, b * 0.12, z], [-w * 0.93, t * 0.36, z], [-w * 0.55, t * 0.86, z]];
    };
    const rs = sec.map(ring), N = 12;
    for (let i = 0; i + 1 < rs.length; i++)
      for (let k = 0; k < N; k++) {
        const pale = k >= 4 && k <= 7 && i < 7 ? 0.9 : k === 3 || k === 8 ? (i < 6 ? 0.35 : 0) : 0;
        m.color([pale, 0, 0]);
        const [a, b, c, d] = [rs[i][k], rs[i][(k + 1) % N], rs[i + 1][(k + 1) % N], rs[i + 1][k]];
        if ((i + k) % 2) m.tri(a, b, c).tri(a, c, d);
        else m.tri(a, b, d).tri(b, c, d);
      }
    const nose: P3 = [0, 0.3, -35.6];
    m.color([0.3, 0, 0]);
    for (let k = 0; k < N; k++) m.tri(nose, rs[0][(k + 1) % N], rs[0][k]);
    // Flukes.
    const root = rs[rs.length - 1], tail: P3 = [0, 0.5, 31];
    m.color([0, 0, 0]);
    for (let k = 0; k < N; k++) m.tri(root[k], root[(k + 1) % N], tail);
    for (const s of [1, -1]) {
      const a: P3 = [0, 0.9, 27.5], b: P3 = [s * 4.4, 1.0, 30.2], c: P3 = [s * 9.6, 1.6, 36.5], d: P3 = [s * 4.6, 0.8, 34.6], e2: P3 = [0, 0.6, 33.2], lo: P3 = [s * 2.6, 0.1, 31];
      m.tri(a, b, e2).tri(b, d, e2).tri(b, c, d).tri(a, lo, b).tri(lo, d, b).tri(lo, e2, d).tri(a, e2, lo);
      // Long flippers, folded once along their length.
      m.sway = 1;
      const f0: P3 = [s * 5.3, -2.6, -17], f1: P3 = [s * 5.5, -3.2, -12.5], f2: P3 = [s * 11.5, -5.2, -13.5], f3: P3 = [s * 11.2, -5.4, -9.8], f4: P3 = [s * 17.5, -6.6, -7.5], up: P3 = [s * 8.4, -3.3, -13];
      m.tri(f0, f2, up).tri(up, f2, f3).tri(f1, up, f3).tri(f0, up, f1).tri(f2, f4, f3).tri(f0, f1, f2).tri(f1, f3, f2);
      m.sway = 0;
      // The eye, and the long line of its mouth.
      m.color([0, 0, 0], 1).push().turn(s * 5.45, -1.0, -22.5).lump(0, 0, 0, 0.34, 0.34, 0, 1).pop();
      const mouth: P3[] = [[s * 1.7, -0.5, -33.2], [s * 4.1, -1.35, -28.5], [s * 5.35, -1.75, -24.5], [s * 5.75, -2.3, -21.5]];
      for (let i = 0; i < 3; i++) m.color([0, 0, 0], 0.35).stick(mouth[i], mouth[i + 1], 0.07, 0.07, 3);
      m.color([0, 0, 0]);
    }
    m.tri([0, 5.0, 7], [0.5, 4.2, 12.5], [0, 7.0, 12.6]).tri([0, 5.0, 7], [0, 7.0, 12.6], [-0.5, 4.2, 12.5]).tri([0.5, 4.2, 12.5], [-0.5, 4.2, 12.5], [0, 7.0, 12.6]);
    const g = toGeo(m.raw());
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: COMMON + WHALE_VERT, fragmentShader: COMMON + HAZE + WHALE_FRAG, uniforms: { ...e.u, uPose: this.pose, uSwim: this.swim, uLit: this.lit } }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
}
