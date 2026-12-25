// The two great trees that lean out over the water where one stops before the towers: the picture is seen from under their
// boughs, dark and near, with everything lit beyond them. Each country has its own.
import * as THREE from "three";
import type { Engine } from "./engine";
import { toGeo } from "./geo";
import { GROW, Mesher, crs, norm, rgb, rng, type P3, type RGB } from "./kit";
import type { Country } from "./land";
import type { Seat } from "./tower";

type Kind = { bark: RGB; stone: RGB; cols: RGB[]; dress: "weep" | "pads" | "pine"; y: number; x: number };
const KINDS: Partial<Record<Country, Kind>> = {
  haru: { stone: rgb(0x8a7a8c), bark: rgb(0x3a2630), cols: [rgb(0xffd0dc), rgb(0xffb2c8), rgb(0xffe8ee), rgb(0xf58db0)], dress: "weep", y: 1.5, x: 11.4 },
  natsu: { stone: rgb(0x4c5a5c), bark: rgb(0x2c2a24), cols: [rgb(0x2c7a50), rgb(0x3f9a5c), rgb(0x1f5a48), rgb(0x68b464)], dress: "pads", y: 0.3, x: 10.8 },
  aki: { stone: rgb(0x6a5a5c), bark: rgb(0x33201c), cols: [rgb(0xd8402a), rgb(0xf07030), rgb(0xa82a2c), rgb(0xf2a03c)], dress: "pads", y: 0.8, x: 11.4 },
  fuyu: { stone: rgb(0xc8d6ee), bark: rgb(0x2e2830), cols: [rgb(0x24564e), rgb(0x1c4444), rgb(0x2f6a58)], dress: "pine", y: 0.8, x: 11.4 },
};
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const LEAN = 12; // metres before the glass
const EYE = 7; // how high the glass hangs where there are any

// Whether something this big, here before the towers, would stand in front of a window: x from the line of sight, z towards
// the glass, which waits `hold` before the towers.
const covers = (seats: Seat[], hold: number, x: number, y: number, z: number, r: number) =>
  seats.some((w) => {
    const k = (hold - w.z) / (LEAN - z);
    return Math.abs(x * k - w.x) < w.w / 2 + r * k + 1.2 + 0.13 * w.z && Math.abs(EYE + (y - EYE) * k - w.y) < w.h / 2 + r * k + 0.9;
  });

// A blossom of five folded petals, open towards n.
function flower(m: Mesher, p: P3, n: P3, r: number, c: RGB, spin: number) {
  const s = norm(crs(n, Math.abs(n[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), t = crs(n, s);
  const at = (a: number, l: number, up: number): P3 => [0, 1, 2].map((i) => p[i] + (s[i] * Math.cos(a) + t[i] * Math.sin(a)) * l + n[i] * up) as P3;
  m.color(c);
  for (let k = 0; k < 5; k++) {
    const a = spin + k * 1.2566;
    m.quad(at(a, r * 0.06, 0), at(a - 0.5, r * 0.72, r * 0.24), at(a, r, r * 0.34), at(a + 0.5, r * 0.72, r * 0.24), [0.62, 1, 1.12, 1]);
  }
}
// Blossoms all round a middle.
function posy(m: Mesher, p: P3, rx: number, ry: number, n: number, r: number, cols: RGB[]) {
  const R = m.rnd;
  for (let i = 0; i < n; i++) {
    const h = R() * 2 - 1, a = R() * 6.283, q = Math.sqrt(1 - h * h), d: P3 = [q * Math.cos(a), h, q * Math.sin(a)], k = 0.55 + R() * 0.45, shade = 0.72 + 0.2 * h + 0.12 * k, c = cols[Math.floor(R() * cols.length)];
    flower(m, [p[0] + d[0] * rx * k, p[1] + d[1] * ry * k, p[2] + d[2] * rx * k], norm([d[0] + (R() - 0.5) * 0.9, d[1] + (R() - 0.5) * 0.9, d[2] + (R() - 0.5) * 0.9 + 0.3]), r * (0.75 + R() * 0.5), [c[0] * shade, c[1] * shade, c[2] * shade], R() * 6);
  }
}
// side: 1 on the right bank, -1 on the left. Built towards the river, which is at -side.
function tree(m: Mesher, k: Kind, side: 1 | -1, hold: number, seats: Seat[]) {
  const R = m.rnd, X = (x: number) => -side * x;
  m.obj(side * k.x, k.y, side * 0.8, 0, GROW);
  m.foot = 0.4;
  const w = 0.9 + R() * 0.2;
  const free = (p: P3, r: number) => !covers(seats, hold, side * k.x + p[0], k.y + p[1], side * 0.8 + p[2], r);
  const spine: P3[] = [[0, -1.4, 0], [X(0.5), 2.4, 0.2], [X(1.5), 5.2, -0.2], [X(3.1), 7.8, 0.1], [X(4.9), 9.7 * w, 0.3], [X(6.6), 10.9 * w, 0]];
  const thick = [0.78, 0.6, 0.48, 0.36, 0.24, 0.13];
  m.color(k.bark);
  for (let i = 0; i + 1 < spine.length; i++) m.stick(spine[i], spine[i + 1], thick[i], thick[i + 1], 7);
  // Roots, and the ring of stones round them.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.283 + R() * 0.4, l = 1.3 + R() * 0.5;
    m.stick([Math.cos(a) * 0.35, 0.95 + R() * 0.3, Math.sin(a) * 0.35], [Math.cos(a) * l, -0.25, Math.sin(a) * l], 0.34, 0.1, 5);
  }
  m.color(k.stone).lathe([[1.95, -0.6], [2, 0.16], [1.72, 0.2], [1.66, -0.1]], 12);
  // Boughs: from where on the trunk, how far towards the river, up, and along it. Each grows as far as it leaves the
  // windows free.
  const arms: [number, number, number, number][] = [[2, -2.6, 3.2, 1.8], [2, 0.9, 3.4, -3], [3, 0.8, 3.2, 3.2], [3, 2.2, 2.6, -2.6], [4, 1.6, 2.2, 2.4], [4, 0.6, 2.4, -2.2], [5, 1.4, 0.7, 0.7], [5, 0.9, 0.9, -1.3], [5, 2.7, 0.9, 0.3], [5, 1.9, 0.5, -1.9], [3, 1.4, 0.9, 1.2], [4, 0.9, -0.3, -0.9]];
  const fat = k.dress === "weep" ? 0.8 : 0.9;
  const ends: ((t: number) => P3)[] = [];
  for (const [i, dx, dy, dz] of arms) {
    const p = spine[i], d: P3 = [X(dx * (0.85 + R() * 0.3)), dy * (0.8 + R() * 0.3), dz * (0.85 + R() * 0.3)];
    for (let f = 1; f > 0.35; f -= 0.08) {
      const q: P3 = [p[0] + d[0] * f, p[1] + d[1] * f, p[2] + d[2] * f], c: P3 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 0.45, (p[2] + q[2]) / 2];
      const on = (t: number): P3 => [0, 1, 2].map((j) => (1 - t) * (1 - t) * p[j] + 2 * t * (1 - t) * c[j] + t * t * q[j]) as P3;
      if (!free(q, fat) || [0.2, 0.4, 0.6, 0.8].some((t) => !free(on(t), 0.15))) continue;
      m.color(k.bark);
      for (let j = 0; j < 3; j++) m.stick(on(j / 3), on((j + 1) / 3), thick[i] * (0.55 - j * 0.16), thick[i] * (0.39 - j * 0.16) + 0.02, 5);
      ends.push(on);
      break;
    }
  }
  m.foot = 0;
  const off = (n: number) => (R() - 0.5) * n;
  if (k.dress === "weep")
    for (const on of ends) {
      m.sway = 0.2;
      for (const [t, n, r, h] of [[1, 34, 0.95, 0.5], [0.55, 18, 0.8, 0.36]]) {
        const a = on(t);
        if (free(a, r + 0.14)) posy(m, a, r, h, n, 0.18, k.cols);
      }
      // What hangs down, as long as it covers no window.
      for (let i = 0; i < 9; i++) {
        const a = on(0.2 + (i / 9) * 0.85), x = a[0] + off(0.9), z = a[2] + off(1.1), o = off(0.5), long = Math.min(a[1] - 2.2, 0.8 + R() * R() * 6);
        const at = (d: number): P3 => [x + o * (d / 4) * (d / 4) + 0.12 * Math.sin(d * 1.3 + x), a[1] - d, z + o * 0.12 * d];
        let l = 0;
        while (l < long && free(at(l), 0.16)) l += 0.2;
        if (l < 0.6) continue;
        const n = Math.round(l / 0.27);
        m.color(rgb(0x7a3f50)).stick(at(0), at(l * 0.35), 0.018, 0.014, 3).stick(at(l * 0.35), at(l * 0.7), 0.014, 0.01, 3).stick(at(l * 0.7), at(l), 0.01, 0.006, 3);
        for (let j = 0; j < n; j++) {
          const u = (j + 0.6) / n;
          m.sway = 0.2 + 0.5 * u;
          posy(m, at(l * u), 0.15, 0.15, u < 0.7 ? 3 : u < 0.9 ? 2 : 1, 0.155 - u * 0.05, k.cols);
        }
      }
    }
  else
    for (const on of ends)
      for (let i = 0; i < 6; i++) {
        const a = on(0.25 + i * 0.15), p: P3 = [a[0] + off(0.9), a[1] - R() * 0.4, a[2] + off(0.9)];
        let r = 0.6 + R() * 0.5;
        while (r > 0.4 && !free(p, r * 1.1 + 0.2)) r *= 0.85;
        if (r <= 0.4) continue;
        m.sway = 0.25;
        if (k.dress === "pads") m.leaves(...p, r * 1.2, r * 0.34, 46, 0.24, k.cols, { hollow: 0.7, flat: 0.9 });
        else {
          m.leaves(...p, r * 1.05, r * 0.3, 54, 0.2, k.cols, { hollow: 0.5, flat: 0.5 });
          m.color(rgb(0xe4edfb)).lump(p[0], p[1] + r * 0.24, p[2], r * 0.8, r * 0.17, 0.2, 1);
        }
      }
  m.sway = 0;
  // The lamps of the town, from below.
  m.lamp([X(4.6), 6.4, 1.6], 0.9, 6.5, [1, 0.62, 0.3], 0);
}
const KEPT = new Map<string, THREE.BufferGeometry>();
// The two of a country, for a glass that waits so far off. Made ahead of need, since it takes a moment.
export function grown(c: Country, hold: number, seats: Seat[]): THREE.BufferGeometry | null {
  const k = KINDS[c], id = `${c}${Math.round(hold)}/${seats.map((w) => Math.round(w.x)).join()}`;
  if (!k) return null;
  let g = KEPT.get(id);
  if (!g) {
    const m = new Mesher(rng(23));
    tree(m, k, 1, hold, seats);
    tree(m, k, -1, hold, seats);
    KEPT.set(id, (g = toGeo(m.raw())));
  }
  return g;
}
const ASIDE = 13;
export class Boughs {
  readonly group = new THREE.Group();
  s = -1e9;
  private off = { value: 0 };
  private aside = { value: new THREE.Vector4(0, 0, 0, 0) };
  private mesh: THREE.Mesh;
  // How far off to their sides they still are: nothing passes before the windows, and nothing is there until the glass has arrived.
  private come = { value: new THREE.Vector4(0, 0, 1e6, 0) };
  private up = 0;
  constructor(private e: Engine) {
    // It is what the way is cleared for, so it takes no part in the clearing.
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), e.paper({ uOff: this.off, uFree: this.aside, uCome: this.come, uFront: { value: 1e9 }, uClear: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uSight: { value: [0, 1].map(() => new THREE.Vector4(-1e9, 0, 0, 1)) }, uOpen: { value: 0 } }));
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    this.group.visible = false;
  }
  // Stand at s in this country, by the line of sight: x to the side of the middle of the river, which it leaves at this
  // slope. The glass waits `hold` before the towers. False where nothing grows.
  set(c: Country, s: number, x: number, slope: number, hold: number, seats: Seat[]): boolean {
    const k = KINDS[c];
    this.group.visible = !!k;
    if (!k) return false;
    this.mesh.geometry = grown(c, hold, seats)!;
    this.s = s;
    this.off.value = -s;
    this.aside.value.set(x, 1, slope, 0);
    this.up = 0;
    this.drawn = false;
    this.come.value.x = ASIDE;
    return true;
  }
  // Drawn aside like a curtain: the way to a window goes right under them.
  part() {
    this.drawn = true;
  }
  private drawn = false;
  // Behind the glass it is done.
  step(at: number, dt: number) {
    if (this.s < at - 14 || this.s > at + 400) this.group.visible = false;
    if (!this.group.visible) return;
    this.up = clamp(this.up + dt * (this.drawn ? -3.4 : 0.9), 0, 1);
    if (this.drawn && !this.up) this.group.visible = false;
    this.come.value.x = ASIDE * (1 - this.up) ** (this.drawn ? 1 : 3);
  }
}
