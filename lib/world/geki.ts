// 芝居. What each verb looks like when somebody does it, and what becomes of that when its ending changes. A deed is told by k,
// from 0, not begun, to 1, done; t is only the time, for what goes on by itself. Nothing is remembered from one moment to the
// next, so any deed can be played slowly, broken off, thought of, or done by three at once.
import * as THREE from "three";
import { FORM_IDS, type FormId } from "@/lib/verbs-model";
import { lookOf, rig, RIVAL, stand, trs, type Company, type Look, type Pose, type Rig } from "./kami";
import { AH } from "./dogu";
import { rgb, type P3, type RGB } from "./kit";

// ---- Time ----
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const soft = (x: number) => x * x * (3 - 2 * x);
export const out = (x: number) => 1 - (1 - x) ** 3;
export const pop = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2);
type Val = number | P3;
// From one moment to the next, each with how it is then.
export function kf(k: number, ...p: [number, P3][]): P3;
export function kf(k: number, ...p: [number, number][]): number;
export function kf(k: number, ...p: [number, Val][]): Val {
  if (k <= p[0][0]) return p[0][1];
  for (let i = 0; i + 1 < p.length; i++) {
    const [a, u] = p[i], [b, v] = p[i + 1];
    if (k > b) continue;
    const q = soft((k - a) / Math.max(1e-6, b - a));
    return typeof u === "number" ? u + ((v as number) - u) * q : (u.map((x, j) => x + ((v as P3)[j] - x) * q) as P3);
  }
  return p[p.length - 1][1];
}
const osc = (t: number, hz: number, off = 0) => Math.sin((t * hz + off) * 6.283);
const TAU = 6.283, HALF = 1.5708;

// ---- The stage as a deed sees it ----
type How = { ry?: number; rx?: number; rz?: number; s?: number; sx?: number; sy?: number; sz?: number; c?: RGB };
// How long that is to write, with a little between one stroke and the next.
const LIFT = 0.22, AH_LONG = AH.reduce((n, l) => n + l.slice(1).reduce((d, p, i) => d + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0), LIFT * (AH.length - 1));
export type Held = { r: Rig; look: Look ; more?: THREE.Matrix4[] };
type Part = "head" | "both" | "L" | "R" | "body" | "root";
const BODY = new THREE.Box3(new THREE.Vector3(-0.5, 0, -0.4), new THREE.Vector3(0.5, 1.95, 0.4));
// What lies about before or after somebody has it in hand.
const CARRIED = new Set(["boot", "gift", "shut", "suitcase"]);
// What hangs in the air about somebody, and goes when they go.
const SIGNS = new Set(["arrow", "bang", "cross", "heart", "star", "quest", "cloud", "puff", "note", "dash", "spark", "zed", "scribble", "bubble", "drop", "arcs", "vein", "ring", "shard", "confetti"]);
// What is only there for us to see, and keeps no light from the boards.
const AIRY = new Set([...SIGNS, "not", "shout", "tick", "you", "sun", "moon", "dotted", "glow"]);
const PART = { body: 0, head: 1, L: 4, R: 5 } as const;
export class Show {
  t = 0;
  cast: Look[] = [];
  // What a different ending does to whoever plays the lead, and to all that belongs to the deed.
  bend: ((p: Pose) => Pose) | null = null;
  fold = 0;
  pale = 0;
  pair = false; // somebody else is in it too
  hero: Look | null = null; // whose doing it is: with others about, there is a ring round the feet
  empty = false; // nothing in the lead's hands yet
  drop = 0; // how far what was in them has gone
  held = false; // there was something in them
  quiet = false; // no signs about it
  airy = false; // and nor does any of it now: it is only thought of
  brace = 0; // the breath before it
  joins = false; // somebody else is at it already
  crew: [number, number][] = []; // friends, that far off the lead, who do as it does
  nay = 0; // how long it has been clear that it will not come to it
  // How much of it is long ago.
  past = 0;
  night = 0; // a moon hangs over them
  fresh = false; // what is laid down now is not
  seen: ((r: Rig) => void) | null = null;
  // Not to be played, only to be measured.
  gauge: THREE.Box3 | null = null;
  private base = new THREE.Matrix4();
  private root = new THREE.Matrix4();
  private stack: THREE.Matrix4[] = [];
  private m = new THREE.Matrix4();
  constructor(readonly co: Company) {}
  start(base: THREE.Matrix4) {
    this.base.copy(base);
    this.root.copy(base);
    this.stack.length = 0;
    this.hero = null;
    this.bend = null;
    this.fold = this.pale = this.past = this.night = 0;
    this.seen = null;
    this.empty = this.quiet = false;
    this.nay = this.brace = 0;
    this.drop = 0;
    this.airy = this.held = false;
    this.crew = [];
  }
  push(x: number, y: number, z: number, s = 1, ry = 0) {
    this.stack.push(this.base.clone());
    this.base.multiply(trs(this.m, x, y, z, ry, 0, 0, s));
    return this;
  }
  // Where on the stage that is.
  of(b: THREE.Matrix4): P3 {
    const v = new THREE.Vector3().setFromMatrixPosition(b).applyMatrix4(this.m.copy(this.root).invert());
    return [v.x, v.y, v.z];
  }
  // A place on the stage, as it is counted in the frame one is in.
  from(x: number, y: number, z: number): P3 {
    const v = new THREE.Vector3(x, y, z).applyMatrix4(this.root).applyMatrix4(this.m.copy(this.base).invert());
    return [v.x, v.y, v.z];
  }
  pop() {
    this.base.copy(this.stack.pop()!);
    return this;
  }
  // Somebody, as they hold themselves now.
  one(p: Partial<Pose>, who = 0): Held {
    const a: Pose = { ...stand(), ...p }, look = this.cast[who % this.cast.length], b = who === 0 && this.bend ? this.bend(a) : a;
    if (who > 0 && this.fold > 0) b.s *= Math.max(0.001, 1 - this.fold);
    // Even who stands still breathes.
    const t = this.t + who * 1.7;
    b.sq *= 1 + 0.012 * osc(t, 0.45);
    if (who === 0 && this.brace > 0 && Math.abs(b.rx) < 0.5) (b.lean -= 0.13 * this.brace), (b.sq *= 1 - 0.07 * this.brace), (b.hx -= 0.05 * this.brace);
    if (b.eye === "dot" && (t * 0.31) % 1 < 0.035) b.eye = "shut";
    const r = rig(b, this.base);
    if (who === 0) this.seen?.(r);
    if (this.gauge) {
      if (who > 0) this.pair = true;
      if (b.s > 0.05) this.gauge.union(BODY.clone().applyMatrix4(r.root));
      return { r, look };
    }
    if (this.pair && look === this.hero && Math.abs(b.rx) < 0.5 && b.y < 0.5) this.co.thing("you", trs(this.m, b.x, b.hip > 0.2 && b.y > 0.15 && b.y < 0.3 ? b.y + 0.02 : 0, b.z, 0, 0, 0, b.s).premultiply(this.base), undefined, Math.max(b.pale, this.pale));
    this.co.person({ ...b, pale: Math.max(b.pale, this.pale) }, look, r, this.airy);
    if (who > 0 || !this.crew.length) return { r, look };
    const back = this.base.clone().invert(), more = this.crew.map(([x, z]) => this.base.clone().multiply(new THREE.Matrix4().makeTranslation(x, 0, z)).multiply(back));
    more.forEach((m, i) => this.co.person({ ...b, pale: Math.max(b.pale, this.pale) }, this.cast[1 + i], { root: m.clone().multiply(r.root), bones: r.bones.map((o) => m.clone().multiply(o)) }, this.airy));
    return { r, look, more };
  }
  private lay(name: string, o: How = {}) {
    const f = 1 - this.fold;
    if (f < 0.02 || ((this.empty || this.quiet) && SIGNS.has(name))) return;
    if (this.gauge) return void this.gauge.union(this.co.box(name).clone().applyMatrix4(this.m));
    this.co.thing(name, this.m, o.c, this.fresh ? -1 : Math.max(this.pale, this.fold > 0 ? Math.min(1, this.fold * 2) : 0) + (this.airy || AIRY.has(name) ? 2 : 0));
  }
  private size = (o: How): P3 => { const s = o.s ?? 1, f = 1 - this.fold; return [(o.sx ?? 1) * s * f, (o.sy ?? 1) * s * f, (o.sz ?? 1) * s * f]; };
  put(name: string, x: number, y: number, z: number, o: How = {}) {
    const [a, b, c] = this.size(o);
    if (a * b * c === 0) return this;
    trs(this.m, x, y, z, o.ry, o.rx, o.rz, a, b, c).premultiply(this.base);
    this.lay(name, CARRIED.has(name) ? this.seenWell(o) : o);
    return this;
  }
  free(name: string, m: THREE.Matrix4, o: How = {}) {
    this.m.copy(m);
    this.lay(name, o);
  }
  // What is held is never of the colour of who holds it, or it would not be seen; and it keeps its colour when it is
  // handed over.
  private seenWell(o: How): How {
    const who = this.cast.slice(0, this.pair ? 2 : 1).map((l) => l.a);
    if (!o.c || !who.some((a) => near(a, o.c!))) return o;
    return { ...o, c: DYES.find((d) => !near(d, o.c!) && !who.some((a) => near(a, d))) ?? CREAM };
  }
  // In somebody's hands, or on the head: there x, y, z are counted from.
  on(h: Held, part: Part, name: string, x = 0, y = 0, z = 0, o: How = {}) {
    const g = h.r, at = part === "both" ? g.bones[4].clone() : part === "root" ? g.root.clone() : g.bones[PART[part]].clone(), mine = h.look === this.cast[0] && (part === "both" || part === "L" || part === "R"), [a, b, c] = this.size(mine && this.drop > 0 ? { ...o, s: (o.s ?? 1) * (1 - this.drop) } : o);
    if (mine) this.held = true;
    if (a * b * c === 0 || (this.empty && mine)) return this;
    if (part === "both") at.setPosition(new THREE.Vector3().setFromMatrixPosition(g.bones[4]).add(new THREE.Vector3().setFromMatrixPosition(g.bones[5])).multiplyScalar(0.5));
    this.m.multiplyMatrices(at, trs(new THREE.Matrix4(), x, y, z, o.ry, o.rx, o.rz, a, b, c));
    const m = h.more?.map((k) => k.clone().multiply(this.m));
    this.lay(name, this.seenWell(o));
    m?.forEach((k) => (this.m.copy(k), this.lay(name, this.seenWell(o))));
    return this;
  }
  // About somebody's head, but always turned to who looks on.
  over(h: Held, name: string, x: number, y: number, z: number, o: How = {}) {
    const [a, b, c] = this.where(h, "head"), k = new THREE.Vector3().setFromMatrixScale(h.r.root).x / Math.max(1e-6, new THREE.Vector3().setFromMatrixScale(this.base).x);
    return this.put(name, a + x * k, b + y * k, c + z * k, { ...o, s: (o.s ?? 1) * k });
  }
  // Where that is, for a string from there to somewhere.
  where(h: Held, part: Part, x = 0, y = 0, z = 0): P3 {
    const g = h.r, m = part === "root" ? g.root : g.bones[part === "both" ? 4 : PART[part]], v = new THREE.Vector3(x, y, z).applyMatrix4(m).applyMatrix4(this.m.copy(this.base).invert());
    return [v.x, v.y, v.z];
  }
  // With its foot at a and its head towards b.
  aim(name: string, a: P3, b: P3, k = 1, o: How = {}) {
    const A = new THREE.Vector3(...a), y = new THREE.Vector3(...b).sub(A).normalize(), x = new THREE.Vector3(y.y, -y.x, 0);
    if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
    x.normalize();
    const z = new THREE.Vector3().crossVectors(x, y), f = k * (1 - this.fold);
    this.m.makeBasis(x.multiplyScalar(f), y.multiplyScalar(f), z.multiplyScalar(f)).setPosition(A).premultiply(this.base);
    this.lay(name, o);
    return this;
  }
  // A thing that is one long, from a to b.
  beam(name: string, a: P3, b: P3, r: number, c?: RGB) {
    return this.rod(a, b, r, c, name);
  }
  rod(a: P3, b: P3, r: number, c?: RGB, name = "rod") {
    const A = new THREE.Vector3(...a), y = new THREE.Vector3(...b).sub(A), l = y.length() || 1e-3;
    y.divideScalar(l);
    const x = new THREE.Vector3(y.y, -y.x, 0);
    if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
    x.normalize();
    const z = new THREE.Vector3().crossVectors(x, y), f = 1 - this.fold;
    this.m.makeBasis(x.multiplyScalar(r * f), y.multiplyScalar(l * f), z.multiplyScalar(r * f)).setPosition(A).premultiply(this.base);
    this.lay(name, { c });
    return this;
  }
}

// ---- Ways of moving ----
type Bit = Partial<Pose>;
// ph counts double steps.
export const walk = (ph: number, big = 1): Bit => {
  const a = ph * TAU, s = Math.sin(a), c = Math.cos(a), w = 0.24 * big;
  return { l: [0.11, Math.max(0, c) * 0.13 * big, s * w], r: [-0.11, Math.max(0, -c) * 0.13 * big, -s * w], lt: -0.4 * s * Math.max(0, c), rt: 0.4 * s * Math.max(0, -c), hip: 0.03 * Math.abs(s), y: 0.035 * Math.abs(c), L: [0.38, 0.06 + 0.05 * Math.abs(s), -s * w * 1.1], R: [-0.38, 0.06 + 0.05 * Math.abs(s), s * w * 1.1], tilt: 0.05 * c, hz: -0.04 * c };
};
export const run = (ph: number): Bit => {
  const a = ph * TAU, s = Math.sin(a), c = Math.cos(a);
  return { l: [0.1, 0.06 + Math.max(0, c) * 0.24, s * 0.36], r: [-0.1, 0.06 + Math.max(0, -c) * 0.24, -s * 0.36], lt: -0.7 * s, rt: 0.7 * s, y: 0.09 * Math.abs(c), lean: 0.3, hx: -0.18, L: [0.36, 0.3, -s * 0.4], R: [-0.36, 0.3, s * 0.4], tilt: 0.07 * c };
};
// Along a way: where one is after k of it, and how one is turned; and how many double steps that has taken.
const along = (k: number, ...p: [number, number][]): { x: number; z: number; ry: number; far: number } => {
  const l = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1])), all = l.reduce((a, b) => a + b, 0);
  let d = clamp(k) * all, i = 0;
  while (i < l.length - 1 && d > l[i]) d -= l[i++];
  const q = d / l[i], [a, b] = [p[i], p[i + 1]];
  return { x: a[0] + (b[0] - a[0]) * q, z: a[1] + (b[1] - a[1]) * q, ry: Math.atan2(b[0] - a[0], b[1] - a[1]), far: clamp(k) * all };
};
export const jump = (q: number, h: number): Bit => (q <= 0 || q >= 1 ? {} : { y: 4 * h * q * (1 - q), sq: 1 + 0.1 * Math.sin(q * Math.PI) });
export const seat = (z = 0.44): Bit => ({ y: 0.06, l: [0.13, -0.02, z], r: [-0.13, -0.02, z] });
const floor = (z = 0.5): Bit => ({ hip: 0.32, l: [0.17, 0, z], r: [-0.17, 0, z], lt: -0.5, rt: -0.5 });
export const face = (eye: Pose["eye"], mouth: Pose["mouth"]): Bit => ({ eye, mouth });
const UP: Bit = { L: [0.42, 1.18, 0.1], R: [-0.42, 1.18, 0.1] };
const RED = rgb(0xe8583c), BLUE = rgb(0x3f7fd0), GOLD = rgb(0xf2b040), GREEN = rgb(0x46a878), PINK = rgb(0xf07a9c), VIOLET = rgb(0x7a68c4), CREAM = rgb(0xfff0d0), INK = rgb(0x3a2c34), WHITE = rgb(0xfffaf0), ORANGE = rgb(0xf0902c), DYES = [RED, BLUE, GOLD, GREEN, PINK, VIOLET];

// Sweat that flies off a brow, and the like.
const sweat = (s: Show, h: Held, t: number, n = 2, side = 0) => { for (let i = 0; i < n; i++) { const q = (t * 1.5 + i / n) % 1; const e = side || (i % 2 ? -1 : 1); s.on(h, "head", "drop", e * (0.42 + q * 0.34), 0.72 + 0.3 * q - 0.55 * q * q, side ? -0.05 : 0.2, { s: 1.15 * Math.sin(q * 3.14), rz: -e * 0.7 }); } };
const notes = (s: Show, x: number, y: number, z: number, t: number, n = 2) => { for (let i = 0; i < n; i++) { const q = (t * 0.55 + i / n) % 1; s.put("note", x + 0.5 * q + 0.12 * osc(q, 1.4), y + q * 0.95, z, { s: 0.95 * Math.sin(q * 3.14) ** 0.6, rz: 0.24 * osc(q, 1.5, i * 0.4) }); } };
const glints = (s: Show, x: number, y: number, z: number, q: number, r = 0.6, n = 6) => { if (q > 0 && q < 1) for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.4, d = r * out(q); s.put("spark", x + Math.cos(a) * d, y + Math.sin(a) * d, z + 0.1, { s: 0.75 * (1 - q) ** 0.7, rz: q * 2 }); } };
const smoke = (s: Show, x: number, y: number, z: number, q: number, r = 0.5, n = 6) => { if (q > 0 && q < 1) for (let i = 0; i < n; i++) { const a = (i / n) * TAU, d = r * out(q); s.put("puff", x + Math.cos(a) * d, y + 0.12 + Math.sin(a) * d * 0.5 + q * 0.15, z + Math.sin(a) * d * 0.4, { s: 1.25 * (1 - q) ** 0.8 }); } };
const party = (s: Show, t: number, w = 1.8, n = 22) => { for (let i = 0; i < n; i++) { const a = (i * 0.618) % 1, q = (t * (0.32 + 0.16 * a) + i * 0.37) % 1; s.put("confetti", (((i * 0.383) % 1) * 2 - 1) * w + 0.12 * osc(t, 0.8, a), 2.9 - q * 2.9, ((i * 0.271) % 1) - 0.4, { rx: t * 5 + i, rz: t * 3 + i, s: 1.4, c: DYES[i % 6] }); } };
// How large something still is that drives off to the right: there is no road past the edge of the boards.
const off = (x: number) => 1 - soft(seg(x, 1.3, 2.7));
// Let down on a string.
const hung = (s: Show, name: string, x: number, y: number, z: number, o: How = {}) => { const k = o.s ?? 1; if (name === "moon") s.night = Math.min(1, k * 1.2); if (k > 0.02) s.put(name, x, y, z, o); if (k > 0.02 && !s.gauge) s.rod([x, y + 0.34 * k, z - 0.02], [x, y + 4, z - 0.02], 0.011, CREAM); };
// From a pillow at the left.
const zeds = (s: Show, t: number, w = 1, high = 1.35) => { for (let i = 0; i < 3; i++) { const e = (t * 0.34 + i / 3) % 1; s.put("zed", -0.75 + 0.75 * e + 0.08 * osc(e, 1), 1.0 + high * e, 0.3, { s: w * (0.55 + 0.75 * e) * (0.4 + 0.45 * high) * Math.min(1, 5 * e, 5 * (1 - e)), rz: 0.15 * osc(t, 0.4, i * 0.3) }); } };
const lines = (s: Show, x: number, y: number, z: number, t: number, dir = -1) => { for (let i = 0; i < 4; i++) { const q = (t * 2.6 + i * 0.27) % 1; s.put("dash", x + dir * (0.4 + q * 0.7), y + 0.3 + i * 0.34, z, { sx: dir * 0.55 * Math.sin(q * 3.14) }); } };
const clock = (s: Show, x: number, z: number, h: number, m: number, size = 1, ry = 0) => { s.push(x, 0, z, size, ry); s.put("clock", 0, 0, 0).put("hand", 0, 1.55, 0.05, { rz: -h * TAU, s: 0.2, sx: 1.5 }).put("hand", 0, 1.55, 0.06, { rz: -m * TAU, s: 0.32 }); s.pop(); };

// A dye that would be lost before the robe it is held against.
const near = (a: RGB, b: RGB) => (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])) < 0.52;
// Somebody has my diary and reads in it, and there is no getting it back.
const diary = (s: Show, t: number) => {
  const mine = s.cast, come = soft(seg(t, 0.55, 1.45)), up = out(seg(t, 1.35, 1.65)), hop = Math.max(0, t - 1.75) * 1.5, q = hop % 1, h = 4 * q * (1 - q), laugh = Math.abs(osc(t, 2.6)) * 0.05;
  s.cast = [mine[0], RIVAL];
  const p = s.one({ x: -0.75, z: 0, ry: 0.5 - 0.2 * up, y: up * laugh, lean: 0.1 * (1 - up) - 0.1 * up, L: kf(up, [0, [0.3, 0.52, 0.5]], [1, [0.2, 1.3, 0.05]]), R: kf(up, [0, [-0.3, 0.52, 0.5]], [1, [-0.24, 1.3, 0.05]]), hx: 0.2 * (1 - up), hy: 0.35 * up, tilt: -0.1 * up, ...face("happy", up > 0.5 || osc(t, 1.3) > 0 ? "open" : "smile") }, 1);
  s.on(p, "both", "book", 0, up > 0.5 ? 0.02 : -0.2, 0.14, { ry: Math.PI + 0.25, rx: 0.32 * (1 - up), s: 1.3, c: PINK });
  if (up < 0.5) notes(s, -1.35, 1.75, 0.1, t, 1);
  const m = s.one({ ...(come < 1 ? run(t * 1.9) : { sq: 1 + 0.08 * h, l: [0.12, 0.05 * h, 0], r: [-0.12, 0.05 * h, 0] }), x: 2.75 - 2.4 * come, z: 0.32, ry: -HALF + 0.55, ...(come < 1 ? {} : { y: 0.42 * h }), red: 2.2, ...(come > 0.5 ? { L: [0.22, 0.8 + 0.42 * h, 0.5] as P3, R: [-0.22, 0.86 + 0.42 * h, 0.5] as P3 } : {}), ...face(come > 0.6 ? "tight" : "wide", "shout") });
  sweat(s, m, t, 2);
  if (come < 1) lines(s, 3.0 - 2.4 * come, 0.4, 0.3, t, 1);
  s.cast = mine;
};
// Round and round, one into the other.
const turning = (s: Show, x: number, y: number, z: number, t: number, r = 0.42) => { for (const e of [0, Math.PI]) { const a = -t * 1.6 + e, at = (u: number, q = r): P3 => [x + Math.cos(u) * q, y + Math.sin(u) * q, z]; for (let i = 0; i < 6; i++) s.rod(at(a - i * 0.36), at(a - (i + 1) * 0.36), 0.045, ORANGE); const h = at(a - 0.42 - 6 * 0.36 + 0.36); for (const d of [r + 0.17, r - 0.17]) s.rod(h, at(a - 6 * 0.36 + 0.34, d), 0.045, ORANGE); } };

// stay: how far it goes when it is to stay as it is; from: where it stands before it is begun; brink: how
// far it can be taken and nothing has been done yet; nay: it has an ending of its own for when it does not come to it;
// crew: where friends stand who do it too, in one and the same place; low: there is no room to
// jump; keep: what is carried goes along to what comes next; pass, not: how it is when it is done to one, or isn't done, where that has to be told.
type Deed = { dur: number; stay?: number; from?: number; brink?: number; nay?: true; crew?: [number, number][]; low?: true; keep?: true; joins?: true; pass?: (s: Show, t: number) => void; not?: (s: Show, t: number) => void; f: (s: Show, k: number, t: number) => void };
export const DEEDS: Record<string, Deed> = {
  飲む: { dur: 3.4, f: (s, k, t) => {
    const h = kf(k, [0.05, [0, 0.26, 0.42]], [0.24, [0, 0.62, 0.5]], [0.62, [0, 0.74, 0.5]], [0.78, [0, 0.24, 0.42]]), a = kf(k, [0.22, 0], [0.34, -0.9], [0.62, -1.75], [0.76, 0]), gulp = k > 0.34 && k < 0.64 ? 0.03 * osc(t, 2.4) : 0;
    const p = s.one({ x: -0.05, ry: 0.55, L: [0.11, h[1], h[2]], R: [-0.11, h[1], h[2]], hx: kf(k, [0.22, 0.06], [0.34, -0.12], [0.62, -0.6], [0.8, 0]) + gulp, sq: 1 + gulp, lean: kf(k, [0.3, 0], [0.62, -0.14], [0.78, 0.04]), ...(k < 0.26 ? face("dot", "smile") : k < 0.7 ? face("shut", "none") : face("happy", "open")) });
    s.on(p, "both", "cup", 0, -0.15, 0, { rx: a, s: 1.5, c: GREEN });
    if (k < 0.3) s.on(p, "both", "steam", 0, 0.34, 0, { s: 1 + 0.1 * osc(t, 0.9), sx: osc(t, 0.5) > 0 ? 1 : -1 });
    if (k > 0.76) for (const e of [-1, 1]) s.on(p, "head", "puff", e * 0.12, 0.24, 0.5 + (k - 0.76) * 1.6, { s: 0.45 * Math.sin(seg(k, 0.76, 1) * 3.14) });
  } },
  食べる: { dur: 3.4, f: (s, k, t) => {
    const n = 3, c = clamp(k) * n, i = Math.min(n - 1, Math.floor(c)), q = k >= 1 ? 1 : c - i, up = kf(q, [0.05, 0], [0.4, 1], [0.62, 1], [0.95, 0]), chew = q > 0.55 || (i > 0 && q < 0.2), left = 1 - (i + (q > 0.45 ? 1 : 0)) / n;
    const p = s.one({ ry: 0.45, L: [0.13, 0.4, 0.44], R: kf(up, [0, [-0.14, 0.52, 0.52]], [1, [-0.16, 0.72, 0.6]]), hx: 0.1 - 0.16 * up, sq: chew ? 1 + 0.025 * osc(t, 3) : 1, ...(k >= 0.97 ? face("happy", "open") : up > 0.6 ? face("dot", "open") : chew ? face("shut", osc(t, 3) > 0 ? "flat" : "wave") : face("dot", "smile")) });
    s.on(p, "L", "bowl", -0.06, -0.02, 0.06, { s: 1.15 });
    if (left > 0.01) s.on(p, "L", "rice", -0.06, 0.16 + 0.06 * left, 0.06, { s: 1.1 * (0.5 + 0.5 * left), sy: 0.4 + left });
    s.on(p, "R", "chop", 0.02, 0, 0, { ry: 2.7, rx: 0.5 - 0.5 * up, s: 0.95 });
    if (up > 0.15 && q < 0.5) s.on(p, "R", "rice", 0.2, -0.16 + 0.2 * up, -0.3 * up - 0.1, { s: 0.3 });
  } },
  行く: { dur: 3.2, keep: true, crew: [[-0.8, -0.5], [-1.55, 0.05]], f: (s, k) => {
    const w = along(soft(k), [-1.55, 0.75], [0.35, 0.45], [1.8, -0.55]), look = Math.sin(seg(k, 0.3, 0.72) * 3.14);
    s.put("post", 0.3, 0, -0.85, { ry: 0.25, s: 1.15 });
    const p = s.one({ ...walk(w.far / 0.95), x: w.x, z: w.z, ry: w.ry - 0.55 * seg(k, 0.72, 0.9), hy: -1.15 * look, L: kf(look, [0, [0.38, 0.06, 0]], [1, [0.44, 1.02 + 0.1 * osc(s.t, 2), 0.12]]), ...face(look > 0.4 ? "happy" : "dot", look > 0.4 ? "open" : "smile") });
    s.on(p, "R", "suitcase", 0, -0.02, 0, { ry: HALF, c: RED });
  } },
  見る: { dur: 3.4, pass: diary, crew: [[-0.85, -0.5], [-0.85, 0.55]], f: (s, k, t) => {
    s.push(0.95, 0, -0.15, 0.95, -0.95).put("screen", 0, 0, 0);
    const q = (t * 0.4) % 1, i = Math.floor(t * 0.4) % 3;
    s.put(["star", "heart", "fruit"][i], -0.6 + q * 1.2, 0.95 + 0.12 * osc(t, 1), 0.08, { s: 1.1 * Math.min(1, 6 * q, 6 * (1 - q)), c: RED, rz: 0.3 * osc(t, 0.7) }).pop();
    s.put("cushion", -0.85, 0, 0.1, { c: BLUE });
    const w = kf(k, [0, 0], [0.4, 1], [0.7, 0.5], [1, 1]);
    s.one({ ...floor(0.44), x: -0.85, y: 0.12, z: 0.1, ry: 0.95, lean: 0.05 + 0.2 * w, L: [0.2, 0.18 + 0.4 * w, 0.4], R: [-0.2, 0.18 + 0.4 * w, 0.4], hx: -0.06, ...(w > 0.8 ? face("wide", "o") : face("star", "open")) });
  } },
  // Gymnastics to the wireless, as everybody does them there.
  する: { dur: 4, f: (s, k, t) => {
    // Three things to be done, and one after the other they are.
    const n = 3, c = clamp(k) * (n + 0.35), i = Math.min(n, Math.floor(c)), q = i < n ? c - i : 1, H = ["milk", "tome", "towel"] as const;
    s.put("board", 1.2, 0.34, -0.55, { ry: -0.4, s: 1.12 });
    s.push(1.2, 0.34, -0.55, 1.12, -0.4);
    for (const e of [-1, 1]) s.rod([e * 0.44, -0.3, 0.12], [e * 0.4, 0.3, -0.05], 0.035, INK);
    for (let j = 0; j < n; j++) { const on = j < i ? 1 : j === i ? pop(seg(q, 0.72, 0.9)) : 0; if (on > 0) s.put("tick", -0.25, 1.0 - j * 0.34, 0.1, { s: 0.55 * on }); }
    s.pop();
    s.put("open", 0.28, 0, 0.55, { s: 0.92 });
    const fly = soft(seg(q, 0.34, 0.62)), at: P3 = [-1.0 + 1.28 * fly, 0.5 + 0.9 * Math.sin(fly * 3.14) - 0.2 * fly, 0.6], up = kf(q, [0, 0], [0.16, 1], [0.34, 1], [0.6, 0]);
    s.put("stand", -1.55, 0, 0.1, { s: 0.7 });
    for (let j = i + 1; j < n; j++) s.put(H[j], -1.72 + (j - 1) * 0.34, 0.45, 0.1, { s: 0.75, c: BLUE });
    const p = s.one({ x: -0.75, z: 0.05, ry: i >= n ? 0.2 : kf(q, [0, -0.3], [0.2, 0.6], [0.6, 0.9], [1, 0.5]), y: i >= n ? 0.22 * Math.sin(q * 3.14) : 0, L: i >= n ? [0.42, 1.1, 0.1] : kf(up, [0, [0.16, 0.3, 0.5]], [1, [0.14, 0.52, 0.56]]), R: i >= n ? [-0.42, 1.1, 0.1] : kf(up, [0, [-0.16, 0.3, 0.5]], [1, [-0.14, 0.52, 0.56]]), hx: i >= n ? 0 : 0.12, ...(i >= n || q > 0.72 ? face("happy", "open") : face("dot", "flat")) });
    if (i < n && q < 0.34) s.on(p, "both", H[i], 0, -0.12, 0.08, { s: 0.85, c: BLUE });
    else if (i < n && q < 0.62) s.put(H[i], at[0] + 0.35 * (1 - fly), at[1], at[2], { s: 0.85, c: BLUE, rz: -1.2 * fly });
    void t;
  } },
  来る: { dur: 3.4, f: (s, k, t) => {
    // Seen from where somebody waits.
    const w = along(soft(seg(k, 0, 0.7)), [1.75, -1.35], [1.45, -0.6], [0.4, 0.25]), there = seg(k, 0.7, 0.82);
    s.one({ x: -0.85, z: 0.75, ry: 2.15 - 0.35 * there, y: 0.04 * Math.abs(osc(t, 1.6)) * (1 - there), L: [0.66, 1.06 + 0.12 * osc(t, 1.8), 0.16], R: [-0.36, 0.1, 0.1], hy: 0.1, ...face("happy", "open") }, 1);
    s.one({ ...walk(w.far / 0.95, 1 - there), x: w.x, z: w.z, ry: w.ry + (-0.45 - w.ry) * there, R: [-0.68, 1.04 + 0.15 * osc(t, 1.9), 0.14], ...jump(seg(k, 0.74, 0.92), 0.2), ...face("happy", "open") });
  } },
  買う: { dur: 3.4, crew: [[-0.8, -0.45], [-1.5, 0.1]], brink: 0.2, f: (s, k) => {
    s.push(0.55, 0, -0.42, 1).put("stall", 0, 0, 0);
    for (let i = 0; i < 3; i++) if (i !== 1 || k < 0.48) s.put(i === 1 ? "milk" : "fruit", -0.5 + i * 0.5, 0.68, 0.02, { s: 0.95, c: [RED, WHITE, GOLD][i] });
    s.pop();
    const give = kf(k, [0.05, 0], [0.24, 1], [0.34, 1], [0.44, 0]), get = seg(k, 0.44, 0.7), glad = seg(k, 0.7, 0.82);
    const p = s.one({ x: -0.75, z: 0.42, ry: kf(k, [0.5, 1.25], [0.75, 0.3]), ...jump(seg(k, 0.74, 0.94), 0.22), L: k < 0.44 ? kf(give, [0, [0.3, 0.2, 0.25]], [1, [0.2, 0.42, 0.72]]) : kf(k, [0.44, [0.2, 0.42, 0.72]], [0.62, [0.12, 0.36, 0.5]], [0.8, [0.6, 0.9, 0.3]]), R: k < 0.44 ? [-0.36, 0.05, 0.1] : kf(k, [0.44, [-0.36, 0.05, 0.1]], [0.62, [-0.12, 0.36, 0.5]], [0.8, [-0.42, 0.62, 0.2]]), ...face(glad > 0.5 ? "happy" : "dot", glad > 0.5 ? "open" : "smile") });
    if (k < 0.32) s.on(p, "L", "coin", 0, 0.12, 0.04, { s: 1.25, ry: 0.4 });
    else s.put("coin", 0.12, 0.72, 0.08, { s: 1.1, rx: -HALF });
    if (get > 0) s.on(p, "L", "milk", -0.12 * (1 - glad), -0.14 + 0.1 * glad, 0.05, { s: 0.95 * pop(clamp(get * 3)) });
    glints(s, -0.1, 1.55, 0.75, seg(k, 0.78, 1), 0.5);
  } },
  // あ.
  書く: { dur: 4, f: (s, k) => {
    const X = (x: number) => (x - 0.5) * 1.02, Y = (y: number) => 1.1 + (y - 0.5) * 1.02, z = (y: number) => 0.1 + (1.5 - y) * 0.1;
    s.push(0.72, 0, -0.1, 1, -0.45).put("easel", 0, 0, 0);
    // Each stroke in its share of the time, and a little to lift the point over to the next.
    let left = clamp(seg(k, 0.08, 0.92)) * AH_LONG, tip: P3 = [X(AH[0][0][0]), Y(AH[0][0][1]), 0];
    for (const l of AH) {
      if (left <= 0) break;
      for (let i = 0; i + 1 < l.length && left > 0; i++) {
        const [a, b] = [l[i], l[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), q = Math.min(1, left / d), x = X(a[0]), y = Y(a[1]);
        s.put("ink", x, y, z(y), { sx: d * q * 1.02 + 0.02, sy: 1.15, rz: Math.atan2(b[1] - a[1], b[0] - a[0]), c: INK });
        tip = [x + (X(b[0]) - x) * q, y + (Y(b[1]) - y) * q, 0];
        left -= d;
      }
      if (left > 0) {
        const n = AH[AH.indexOf(l) + 1], q = Math.min(1, left / LIFT);
        if (n) tip = [tip[0] + (X(n[0][0]) - tip[0]) * q, tip[1] + (Y(n[0][1]) - tip[1]) * q, 0.14 * Math.sin(q * 3.14)];
        left -= LIFT;
      }
    }
    s.pop();
    // Where its point is, seen from the floor and not from the sheet; the hand goes with it.
    const at: P3 = [0.66 + 0.9 * tip[0], tip[1], 0.06 + 0.435 * tip[0] + tip[2]], go = 0.42 * (tip[0] + 0.46), low = 1.55 - tip[1], done = k > 0.94;
    const p = s.one({ x: -0.6 + go, z: 0.42, ry: 1.25, lean: 0.05 + 0.24 * low, L: [0.2, 0.44 - 0.2 * low, 0.4], R: [0.06, tip[1] - 0.62, 0.62], hy: -0.12, hx: -0.06 + 0.2 * low, ...face(done ? "happy" : "dot", done ? "open" : "flat") });
    const hand = s.where(p, "R");
    if (!s.empty) s.aim("pencil", s.quiet ? [hand[0] + 0.12, hand[1] - 0.3, hand[2] + 0.16] : at, hand, 0.85);
  } },
  待つ: { dur: 3.6, pass: (s, t) => {
    // Somebody is waiting, and it is for me.
    const mine = s.cast, tap = Math.max(0, osc(t, 2.2)), a = t * 1.9;
    clock(s, 1.05, -0.5, 0.6 + t * 0.03, t * 0.42, 0.95, 0.1);
    s.cast = [mine[0], RIVAL];
    s.one({ x: 2.05, z: 0.3, ry: -1.0, rt: -0.4 * tap, L: [0.16, 0.5, 0.42], R: [-0.16, 0.44, 0.44], hx: 0.05 + 0.03 * tap, hy: 0.28 * osc(t, 0.3), ...face("tight", "wave") }, 1);
    const e = soft(seg(t, 0.2, 3)), p = s.one({ ...run(a), x: -2.3 + 1.7 * e, z: 0.35, ry: HALF - 0.35, ...face("wide", "shout") });
    s.on(p, "R", "letter", 0, 0.05, 0.05, { rz: 0.2 * osc(t, 1.9), s: 0.9 });
    sweat(s, p, t, 3, -1);
    lines(s, -2.6 + 1.7 * e, 0.4, 0.3, t);
    s.cast = mine;
  }, crew: [[-0.68, 0.25], [0.78, 0.35]], nay: true, f: (s, k, t) => {
    s.put("stop", 0.85, 0, -0.2);
    const lx = kf(k, [0.05, 0], [0.18, 0.9], [0.32, 0.9], [0.45, -0.8], [0.6, -0.8], [0.72, 0]), wrist = kf(k, [0.7, 0], [0.8, 1], [0.96, 1], [1, 0.9]);
    clock(s, -1.15, -0.45, 0.6 + k * 0.17, k * 2.4, 0.95, 0.2);
    if (s.nay > 0) {
      const n = s.nay, w = seg(n, 0.35, 1.7), turn = soft(seg(n, 0.1, 0.35));
      s.one({ ...(w > 0 && w < 1 ? walk(w * 2.2) : {}), x: 0.05 + 1.75 * w, z: 0.42, ry: 0.1 + 1.25 * turn - 0.75 * soft(seg(n, 1.7, 2)), hy: 0.3 * osc(n, 1.2) * seg(n, 1.8, 2), ...face("shut", "flat") });
      return;
    }
    s.one({ x: 0.05, z: 0.35, ry: 0.1, hy: lx, L: kf(wrist, [0, [0.36, 0.02, 0.1]], [1, [0.02, 0.44, 0.42]]), R: [-0.34, 0.06, 0.05], rt: -0.32 * Math.max(0, osc(t, 2.2)), hx: 0.34 * wrist, hz: 0.06 * osc(t, 0.4), ...face(wrist > 0.5 ? "sad" : "dot", "flat") });
  } },
  帰る: { dur: 3.8, crew: [[-1.0, 0.5], [0.95, 0.6]], low: true, f: (s, k, t) => {
    const w = along(soft(seg(k, 0, 0.5)), [-1.75, 0.8], [-0.2, 0.75], [0.35, 0.5]), slide = soft(seg(k, 0.42, 0.56)), enter = soft(seg(k, 0.54, 0.7)), turn = soft(seg(k, 0.7, 0.82));
    s.put("genkan", 0.55, 0, -0.45, { s: 0.98 }).put("tobira", 0.55 + 1.12 * slide, 0.08, -0.62, { s: 0.98 });
    hung(s, "moon", -1.15, 2.5, -0.8, { s: 0.9 });
    const p = s.one({ ...walk(w.far / 0.95 + 0.6 * enter, turn > 0 ? 0 : k < 0.5 || enter > 0 ? 1 : 0.2), x: w.x + (0.55 - w.x) * enter, z: w.z - 0.92 * enter, y: 0.08 * enter, s: 0.96, ry: turn > 0 ? 2.9 - 2.75 * turn : enter > 0 ? w.ry + (2.9 - w.ry) * enter : w.ry, L: kf(turn, [0, [0.38, 0.08, 0.05]], [1, [0.44, 1.0 + 0.08 * osc(t, 2), 0.2]]), hx: 0.12 * (1 - slide), ...(turn > 0.4 ? face("happy", "open") : face("shut", "flat")) });
    s.on(p, "R", "suitcase", 0, -0.02, 0, { ry: HALF, c: rgb(0x8a5a40), s: 0.9 });
  } },
  話す: { dur: 3.6, f: (s, k, t) => {
    const talk = k > 0.04 && k < 0.95, m = osc(t, 2.6) > 0;
    s.one({ x: -0.72, ry: 0.75, L: [0.3 + 0.08 * osc(t, 0.9), 0.5 + 0.16 * osc(t, 1.3), 0.42], R: [-0.24, 0.36 + 0.12 * osc(t, 1.1, 0.4), 0.42], hx: 0.05 * osc(t, 1.3), hz: 0.08 * osc(t, 0.6), ...face("dot", talk ? (m ? "open" : "o") : "smile") });
    s.one({ x: 0.95, z: -0.05, ry: -0.75, hx: 0.12 + 0.14 * Math.max(0, osc(t, 1)), L: [0.26, 0.1, 0.2], R: [-0.26, 0.1, 0.2], ...face("happy", "smile") }, 1);
    const n = 2, i = Math.floor(k * n), q = (k * n) % 1;
    if (talk) {
      const a = pop(clamp(q * 6)) * (q > 0.9 ? (1 - q) * 10 : 1);
      s.push(0.12, 1.92, 0.1, a);
      s.put("bubble", 0, 0, 0, { s: 0.82, sy: 0.92 });
      for (let j = 0; j < 3; j++) { const l = clamp(q * 4.2 - j - 0.3); if (l > 0) s.put("ink", -0.4, 0.72 - j * 0.18, 0.03, { sx: l * [0.82, 0.7, 0.46][(j + i) % 3], sy: 1.1, c: DYES[(i + 1) % 3] }); }
      s.pop();
    }
  } },
  読む: { dur: 3.6, pass: diary, f: (s, k, t) => {
    const n = 2, q = (clamp(k, 0, 0.999) * n) % 1, flip = seg(q, 0.7, 0.98), line = (q * 3) % 1, look = q < 0.7 ? -0.16 + 0.32 * line : 0;
    s.put("cushion", -0.2, 0, 0, { c: VIOLET });
    const p = s.one({ ...floor(0.42), x: -0.2, y: 0.12, ry: 1.0, L: [0.34, 0.5, 0.5], R: [-0.3, 0.42, 0.52], hx: 0.14, hy: -look, ...face(k > 0.55 ? "wide" : "dot", k > 0.55 ? "o" : "smile") });
    const at = { ry: Math.PI + 0.35, rx: 0.32, s: 1.25 };
    s.on(p, "both", "book", 0, -0.2, 0.14, { ...at, c: BLUE });
    if (flip > 0 && flip < 1) s.on(p, "both", "leaf", 0, -0.2, 0.12, { ...at, ry: at.ry + flip * 2.9 });
    // What is told in it rises out of it.
    for (let i = 0; i < 3; i++) { const e = (t * 0.32 + i / 3) % 1; s.put(["star", "crane", "heart"][i], 0.62 + 0.45 * e + 0.1 * osc(e, 1), 1.15 + 1.35 * e, 0.2, { s: 0.8 * Math.sin(e * 3.14) ** 0.7, c: RED, rz: 0.2 * osc(t, 0.6, i * 0.3) }); }
  } },
  遊ぶ: { dur: 3, f: (s, k) => {
    const n = 2, c = clamp(k) * n, i = Math.floor(c), q = c - i, d = q < 0.5 ? q * 2 : (q - 0.5) * 2, right = q < 0.5, x = right ? -0.85 + 1.7 * d : 0.85 - 1.7 * d, y = 1.35 + 1.15 * 4 * d * (1 - d) * 0.8, hit = (a: number) => Math.max(0, 1 - Math.abs(a) * 5);
    const a = Math.max(hit(q), hit(1 - q)), b = hit(q - 0.5);
    s.put("ball", x, k >= 1 ? 1.35 : y, 0.35, { rz: -c * 5, s: 1.05, c: PINK });
    s.one({ x: -1.15, ry: 0.85, y: a * 0.16, L: [0.24, 0.6 + 0.5 * a, 0.44], R: [-0.24, 0.6 + 0.5 * a, 0.44], hx: -0.24, ...face("happy", "open") });
    s.one({ x: 1.15, ry: -0.85, y: b * 0.16, L: [0.24, 0.6 + 0.5 * b, 0.44], R: [-0.24, 0.6 + 0.5 * b, 0.44], hx: -0.24, ...face("happy", "open") }, 1);
  } },
  // In at one end and over to the other, with the head up to breathe.
  泳ぐ: { dur: 4, joins: true, f: (s, k, t) => {
    s.put("basin", 0, 0, 0, { sx: 2.15, sz: 1.12 });
    for (let i = 0; i < 4; i++) { const z = -0.78 + i * 0.44, w = Math.sqrt(1 - (z / 1.12) ** 2); s.put("wave", 0.13 * osc(t, 0.4, i * 0.23) * w, 0.38, z, { sx: 1.82 * w, sy: 0.62 }); }
    // Somebody is in already, up to the chest, and waves.
    if (s.joins) {
      s.one({ x: 1.42, y: -0.3 + 0.03 * osc(t, 0.7), z: -0.42, ry: -0.85, L: [0.42, 0.42, 0.16], R: [-0.42, 1.16 + 0.12 * osc(t, 2.2), 0.12 + 0.1 * osc(t, 2.2, 0.25)], tilt: 0.08 * osc(t, 1.1), ...face("happy", "open") }, 1);
      for (let i = 0; i < 2; i++) { const q = (t * 0.7 + i / 2) % 1; s.put("arcs", 1.42, 0.42, -0.02, { rx: -HALF, s: 0.5 + 0.7 * q, sy: 0.4 }); }
    }
    const far = s.joins ? 0.45 : 1.4, go = seg(k, 0.26, 0.94), x = -0.62 + far * go, a = t * 5.2, dive = seg(k, 0.09, 0.25), ready = seg(k, 0.02, 0.09), home = soft(seg(k, 0.94, 1));
    if (dive < 1) {
      const e = soft(dive);
      s.one({ x: -2.75 + 1.58 * e, y: 0.05 * e + 3 * dive * (1 - dive), z: 0.12, ry: 0.55 + (HALF - 0.55) * Math.max(ready, e), rx: 1.75 * e, lean: 0.35 * ready * (1 - e), hip: 0.1 * ready * (1 - e), L: kf(Math.max(ready, e), [0, [0.36, 0.06, 0.08]], [1, [0.12, 1.1, 0.3]]), R: kf(Math.max(ready, e), [0, [-0.36, 0.06, 0.08]], [1, [-0.12, 1.1, 0.3]]), ...face("dot", "smile") });
      return;
    }
    const wet = (cx: number, q: number, h: number, n = 8, r = 0.4) => { if (q > 0 && q < 1) for (let i = 0; i < n; i++) { const b = (i / n) * TAU + cx; s.put("drop", cx + Math.cos(b) * (0.15 + r * q), 0.4 + h * 4 * q * (1 - q), 0.12 + Math.sin(b) * (0.12 + r * 0.7 * q), { s: 1.5 * (1 - q) }); } };
    wet(-0.8, seg(k, 0.22, 0.36), 1.15, 14, 0.8);
    // Lying on the water the chest is down, so what is behind is up: that way the arms come over. Of the rest only the head
    // and the shoulders are seen.
    const c = Math.cos(a), d = Math.sin(a), b = 1 - home;
    s.one({ x: x - 0.4, y: -0.02 - 0.24 * home + 0.03 * osc(t, 0.83), z: 0.12, ry: HALF - 0.2 - 0.5 * home, rx: 1.12 * b, tilt: 0.12 * d * b, L: [0.4, 0.42 + 0.66 * c * b + 0.6 * home, Math.min(0.16, 0.12 - 0.62 * d) * b], R: [-0.4, 0.42 - 0.66 * c * b + 0.6 * home, Math.min(0.16, 0.12 + 0.62 * d) * b], l: [0.11, -0.02, 0.2 * Math.sin(a * 2) * b], r: [-0.11, -0.02, -0.2 * Math.sin(a * 2) * b], hx: -0.86 * b, hy: -0.28 * b, ...face(home > 0.3 ? "happy" : "dot", home > 0.3 || d > 0 ? "open" : "o") });
    if (home < 1) {
      // Feet that beat, and a hand that goes in, first the one and then the other.
      for (let i = 0; i < 8; i++) { const q = (t * 2 + i / 8) % 1; s.put("drop", x - 0.95 - 0.5 * q * ((i % 3) / 2 + 0.3), 0.42 + 2.2 * q * (1 - q), 0.12 + 0.2 * (i % 2 ? 1 : -1), { s: 1.35 * (1 - q) }); }
      const turn = ((a / Math.PI) % 1 + 1) % 1;
      wet(x + 0.72, turn * 1.6, 0.16, 6, 0.24);
    }
  } },
  断る: { dur: 3.2, f: (s, k, t) => {
    const no = kf(k, [0.18, 0], [0.32, 1]), down = seg(k, 0.6, 0.8);
    const o = s.one({ x: 0.95, z: 0.05, ry: -0.85, lean: 0.16 * (1 - down), L: [0.2, 0.4 - 0.14 * down, 0.62 - 0.2 * down], R: [-0.2, 0.4 - 0.14 * down, 0.62 - 0.2 * down], hx: 0.3 * down, ...(down > 0.5 ? face("sad", "sad") : face("happy", "open")) }, 1);
    s.on(o, "both", "gift", 0, -0.12, 0.12, { s: 0.95, c: PINK });
    s.one({ x: -0.85, ry: 0.7, lean: -0.12 * no, L: kf(no, [0, [0.36, 0.04, 0.1]], [1, [0.2, 0.55, 0.66]]), R: kf(no, [0, [-0.36, 0.04, 0.1]], [1, [-0.14, 0.52, 0.66]]), hy: no * 0.42 * osc(t, 1.7) * (k < 0.95 ? 1 : 0), ...face(no > 0.5 ? "shut" : "dot", no > 0.5 ? "sad" : "flat") });
    if (no > 0) s.put("cross", -0.72, 2.45, 0.1, { s: 0.85 * pop(no) });
  } },
  間に合う: { dur: 3.2, nay: true, f: (s, k, t) => {
    const near = seg(k, 0, 0.5), leap = seg(k, 0.5, 0.66), safe = seg(k, 0.66, 0.76);
    const gone = seg(s.nay, 0, 1.3), bx = 0.35 + 3 * gone ** 1.7, no = s.nay > 0;
    s.put("bus", bx, 0, -0.5, { s: 1.05 * off(bx), c: GREEN });
    clock(s, -1.45, -0.7, 0.75, 0.86 + 0.13 * seg(k, 0, 0.62), 0.92, 0.25);
    const x = -1.7 + 1.75 * near + 0.88 * leap, y = 0.27 * leap + 1.25 * leap * (1 - leap);
    if (no) {
      for (let i = 0; i < 3; i++) { const e = (t * 1.6 + i / 3) % 1; s.put("puff", bx - 1.35 - e * 0.5, 0.25 + 0.2 * e, -0.4, { s: (1 - e) * off(bx) }); }
      const sag = soft(seg(s.nay, 0.9, 1.3)), w = seg(s.nay, 0, 0.35), p = s.one({ ...(w < 1 ? run(t * 2.8) : {}), x: x + 0.45 * out(w), z: 0.5, ry: HALF - 0.45 - 0.3 * sag, s: 0.94, lean: 0.12 + 0.45 * sag, hip: 0.08 * sag, L: kf(sag, [0, [0.2, 0.86, 0.66]], [1, [0.18, 0, 0.34]]), R: kf(sag, [0, [-0.3, 0.3, 0.2]], [1, [-0.18, 0, 0.34]]), hx: -0.15 * sag, sq: 1 + 0.03 * osc(t, 1.6) * sag, ...face(sag > 0.5 ? "sad" : "wide", "shout") });
      sweat(s, p, t);
      return;
    }
    const p = s.one({ ...(safe > 0 ? {} : run(t * 2.8)), x, z: 0.5 - 0.92 * soft(leap), y: y + (leap > 0 ? 0 : 0.03), ry: HALF + 0.9 * leap - 2.2 * safe, s: 0.94, ...(safe > 0 ? { L: kf(safe, [0, [0.36, 0.3, 0.2]], [1, [0.3, 1.02, 0.36]]), R: [-0.32, 0.1, 0.15], sq: 1 - 0.05 * Math.sin(safe * 3.14), ...face("happy", "open") } : leap > 0 ? { l: [0.12, 0.1, 0.42], r: [-0.12, 0.12, -0.3], L: [0.36, 0.86, 0.4], R: [-0.36, 0.8, 0.4], ...face("wide", "shout") } : face("tight", "shout")) });
    if (safe <= 0) (lines(s, x, 0, 0.4, t), sweat(s, p, t));
    else s.put("ring", 0.93, 2.6, 0.1, { s: 0.95 * pop(safe) });
  } },
  手伝う: { dur: 3.4, f: (s, k, t) => {
    const w = soft(seg(k, 0.08, 0.4)), up = kf(k, [0.44, 0], [0.56, 1]), go = 0.5 * seg(k, 0.62, 1), shake = (1 - up) * 0.02 * osc(t, 6);
    const x = -0.25 + go;
    s.put("desk", x, 0.1 + 0.26 * up + 0.02 * osc(t, 1.4) * up, 0, { rz: (1 - up) * -0.3 + shake, s: 1.05 });
    const st = up >= 1 ? walk(t * 1.2, 0.5) : {};
    const o = s.one({ ...st, x: x - 1.18, ry: 1.05, z: 0.1, lean: 0.2 * (1 - up), L: [0.2, 0.36 + 0.12 * up, 0.5], R: [-0.2, 0.36 + 0.12 * up, 0.5], ...(up > 0.6 ? face("happy", "open") : face("tight", "wave")) }, 1);
    if (up < 0.6) sweat(s, o, t);
    s.one({ ...(w < 1 ? walk(w * 1.4) : st), x: 2 - 0.82 * w + go - 0.24 * w, z: 0.1, ry: -1.05, L: kf(up, [0, [0.3, 0.12, 0.3]], [1, [0.2, 0.48, 0.5]]), R: kf(up, [0, [-0.3, 0.12, 0.3]], [1, [-0.2, 0.48, 0.5]]), ...face("happy", "open") });
    if (up > 0) s.put("heart", x, 2.0 + 0.05 * osc(t, 1), 0.1, { s: 0.75 * pop(up) });
  } },
  間違える: { dur: 3.2, f: (s, k, t) => {
    s.push(0.72, 0, -0.1, 1, -0.45).put("easel", 0, 0, 0);
    for (let j = 0; j < 3; j++) { const l = clamp(seg(k, 0, 0.36) * 3 - j); if (l > 0.01) s.put("ink", -0.46, 1.42 - j * 0.3, 0.13 + j * 0.03, { sx: 0.92 * l * [1, 0.8, 0.9][j], sy: 1.1, c: INK }); }
    const bad = seg(k, 0.4, 0.5);
    if (bad > 0) s.put("cross", 0, 1.12, 0.24, { s: 1.75 * (bad < 1 ? 2.2 - 1.2 * out(bad) : 1), rz: 0.1 });
    s.pop();
    const oh = seg(k, 0.46, 0.58);
    const p = s.one({ x: -0.66, z: 0.45, ry: 0.9 - 0.45 * oh, y: 0.16 * Math.sin(seg(k, 0.46, 0.6) * 3.14), L: kf(oh, [0, [0.06, 0.8 - k * 0.5, 0.62]], [1, [0.4, 0.92, 0.2]]), R: kf(oh, [0, [-0.1, 0.72 - k * 0.5, 0.5]], [1, [-0.4, 0.92, 0.2]]), hz: oh * 0.08 * osc(t, 1.4), hx: 0.1 * oh, ...(oh > 0.2 ? face("wide", "wave") : face("dot", "smile")) });
    if (oh < 0.2) s.on(p, "both", "pencil", 0.02, -0.1, 0.06, { rx: 0.7, rz: 0.4, s: 0.62 });
    else sweat(s, p, t);
  } },
  片付ける: { dur: 3.6, f: (s, k, t) => {
    s.put("open", 0.95, 0, -0.1, { s: 1.15, ry: -0.2 });
    const items: [string, number, number, RGB, number][] = [["ball", -1.35, 0.5, PINK, 0.3], ["tome", -0.35, 0.85, BLUE, 0.1], ["fruit", -0.7, -0.55, RED, 0], ["boot", -1.65, -0.3, GOLD, 0]];
    items.forEach(([n, x, z, c, y], i) => { const q = seg(k, 0.08 + i * 0.2, 0.3 + i * 0.2), e = soft(q); if (q < 1) s.put(n, x + (0.95 - x) * e, y + (0.4 - y) * e + 1.7 * 4 * e * (1 - e) * 0.42, z + (-0.1 - z) * e, { rz: (n === "tome" ? HALF : 0.3 * (i % 2)) + e * 5, s: 1 - 0.35 * e, c }); });
    const b = (k - 0.08) / 0.2, q = b % 1, busy = k > 0.05 && k < 0.92, done = seg(k, 0.92, 1);
    s.one({ x: -0.2, z: 0.05, ry: kf(busy ? q : 0.5, [0, -0.8], [0.5, 0.95], [1, -0.8]) * (1 - done) + 0.2 * done, lean: busy ? kf(q, [0, 0.5], [0.4, -0.05], [1, 0.5]) : 0, L: busy ? kf(q, [0, [0.2, 0.05, 0.6]], [0.45, [0.24, 0.86, 0.56]], [1, [0.2, 0.05, 0.6]]) : [0.32, 0.12, 0.08], R: busy ? kf(q, [0, [-0.2, 0.05, 0.6]], [0.45, [-0.24, 0.8, 0.56]], [1, [-0.2, 0.05, 0.6]]) : [-0.32, 0.12, 0.08], ...face(done > 0.2 ? "happy" : "dot", done > 0.2 ? "open" : "flat") });
    glints(s, 0.95, 0.75, 0.4, seg(k, 0.86, 1), 0.8, 7);
    void t;
  } },
  急ぐ: { dur: 2.6, f: (s, k, t) => {
    const x = -1.35 + 2.5 * k, w = 1;
    clock(s, 1.35, -0.75, 0.75, 0.8 + 0.18 * k + 0.004 * osc(t, 8), 1, -0.25);
    s.put("bang", 1.35, 2.55 + 0.05 * Math.abs(osc(t, 3)), -0.6, { s: 0.7 });
    const p = s.one({ ...run(t * 3.4), x, z: 0.35, ry: HALF - 0.3, lean: 0.42 * w, L: [0.3, 0.3, 0.3 * osc(t, 3.4)], ...face("tight", "shout") });
    s.on(p, "R", "suitcase", 0, -0.02, 0, { ry: HALF, rz: 0.5 * osc(t, 3.4), c: BLUE });
    lines(s, x, 0, 0.35, t);
    sweat(s, p, t, 3);
    for (let i = 0; i < 3; i++) { const q = (t * 2.4 + i / 3) % 1; s.put("puff", x - 0.35 - q * 0.7, 0.1 + q * 0.12, 0.35, { s: 0.9 * (1 - q) }); }
  } },
  届く: { dur: 3.2, nay: true, f: (s, k, t) => {
    const q = soft(seg(k, 0, 0.62)), got = seg(k, 0.6, 0.7), no = s.nay, y = 3.3 - 2.02 * q + 0.75 * no ** 1.4, x = 0.75 - 0.72 * q + 0.1 * osc(t, 0.4) * (1 - q) + 0.8 * no ** 1.2, reach = seg(k, 0.1, 0.4), f = 1 - soft(seg(no, 0.8, 2));
    const p = s.one({ x: 0, ry: 0.22, y: got * 0.16 * Math.sin(seg(k, 0.72, 0.92) * 3.14), L: kf(got, [0, [0.36, 0.1 + 0.84 * reach, 0.4]], [1, [0.27, 0.44, 0.46]]), R: kf(got, [0, [-0.36, 0.1 + 0.84 * reach, 0.4]], [1, [-0.27, 0.44, 0.46]]), hx: -0.42 * reach * (1 - got), hy: 0.3 * seg(no, 0, 0.6), ...(no > 0.4 ? face("sad", "wave") : face(got > 0.5 ? "happy" : "wide", "open")) });
    if (got > 0.5) s.on(p, "both", "crate", 0, -0.2, 0.1, { s: 0.66 });
    else s.put("crate", x, y - 0.42 * f, 0.52, { s: 0.66 * f, rz: 0.08 * osc(t, 0.6) });
    const by = got > 0.5 ? y + (k - 0.65) * 5 : y, bx = got > 0.5 ? x + (k - 0.65) * 1.5 : x;
    for (const [i, c] of [[-1, RED], [0, GOLD], [1, BLUE]] as const) { s.put("ball", bx + i * 0.32 * f, by + (0.85 + (i ? 0 : 0.2)) * f, 0.52, { s: 0.92 * f, sy: 1.15, c }); if (f > 0.05) s.rod([bx, by, 0.52], [bx + i * 0.32 * f, by + (0.52 + (i ? 0 : 0.2)) * f, 0.52], 0.012 * f, WHITE); }
    glints(s, 0.1, 1.2, 0.8, seg(k, 0.62, 0.86), 0.7);
  } },
  捨てる: { dur: 2.8, brink: 0.3, f: (s, k) => {
    s.put("bin", 1.0, 0, -0.05, { s: 1.05 });
    const back = kf(k, [0.05, 0], [0.28, 1], [0.4, -0.3], [0.6, 0]), q = seg(k, 0.36, 0.72), ok = seg(k, 0.76, 0.86);
    const p = s.one({ x: -0.95, z: 0.2, ry: 0.95, lean: -0.16 * back, twist: -0.3 * back, L: kf(k, [0.05, [0.24, 0.3, 0.36]], [0.28, [0.36, 0.95, -0.2]], [0.4, [0.2, 0.86, 0.66]], [0.62, [0.34, 0.08, 0.1]]), R: [-0.34, 0.1, 0.16], ...face(ok > 0 ? "happy" : "dot", ok > 0 ? "open" : "flat") });
    if (q <= 0) s.on(p, "L", "wad", 0, 0.06, 0, { s: 1.2 });
    else if (q < 1) { const e = q; s.put("wad", -0.62 + 1.62 * e, 1.25 - 0.75 * e + 2.6 * e * (1 - e), 0.2 - 0.25 * e, { s: 1.2, rz: e * 9 }); }
    if (q >= 1) smoke(s, 1.0, 0.75, 0, seg(k, 0.72, 0.9), 0.3, 5);
  } },
  忘れる: { dur: 3.6, brink: 0.3, f: (s, k, t) => {
    // It was still there, and then it was not.
    const hold = 1 - seg(k, 0.4, 0.5), huh = seg(k, 0.5, 0.62);
    s.put("bin", -1.35, 0, 0.3, { s: 0.82 }).put("shut", -1.32, 0.16, 0.3, { rz: 0.14, s: 1.05, c: GOLD });
    const p = s.one({ x: -0.35, ry: 0.35, L: kf(huh, [0, [0.34, 0.06, 0.1]], [1, [0.3, 0.92 + 0.03 * osc(t, 2.5), 0.4]]), R: [-0.32, 0.1, 0.18], hz: 0.2 * huh, hx: -0.12, ...(huh > 0.3 ? face("wide", "wave") : face("dot", "smile")) });
    for (const [x, y, r] of [[0.24, 1.98, 0.34], [0.45, 2.16, 0.5]] as const) s.put("puff", x, y, 0.1, { s: r });
    s.push(1.0, 2.35, 0).put("cloud", 0, 0, 0, { s: 0.58 });
    if (s.quiet) void 0;
    else if (hold > 0) s.put("shut", 0.02, -0.35 + 0.02 * osc(t, 1), 0.08, { s: 0.62 * hold, rz: 0.4, c: GOLD });
    else s.put("quest", 0, -0.08, 0.1, { s: 0.9 * pop(huh), rz: 0.12 * osc(t, 0.8) });
    s.pop();
    if (hold > 0 && hold < 1) smoke(s, 1.0, 2.3, 0.2, 1 - hold, 0.5, 6);
    void p;
  } },
  伝える: { dur: 3.4, f: (s, k, t) => {
    const a = s.one({ x: -1.25, ry: 0.85, L: [0.12, 0.76, 0.56], R: [-0.34, 0.1, 0.12], hx: 0.04, ...face("dot", k > 0.05 && k < 0.6 && osc(t, 2.4) > 0 ? "open" : "o") }), heard = seg(k, 0.66, 0.76);
    const b = s.one({ x: 1.25, ry: -0.85, L: [0.34, 0.1, 0.12], R: [-0.42, 0.86, 0.12], hz: -0.08, y: 0.14 * Math.sin(seg(k, 0.68, 0.86) * 3.14), ...(heard > 0.4 ? face("happy", "open") : face("dot", "o")) }, 1);
    s.on(a, "L", "can", 0, 0, 0.02, { rx: -HALF, s: 1.15 }).on(b, "R", "can", 0.06, 0, 0, { rz: HALF, s: 1.15 });
    const A = s.where(a, "L", 0, 0, 0.05), B = s.where(b, "R", 0, 0, 0), N = 10, at = (u: number): P3 => { const w = Math.sin(u * 3.14); return [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u - 0.05 * w + 0.05 * w * osc(u * 2 - t * 2, 1) * (k < 0.7 ? 1 : 0), A[2] + (B[2] - A[2]) * u]; };
    if (!s.empty) for (let i = 0; i < N; i++) s.rod(at(i / N), at((i + 1) / N), 0.016, RED);
    const n = 3;
    for (let i = 0; i < n; i++) { const q = seg(k, 0.06 + i * 0.17, 0.34 + i * 0.17); if (q > 0 && q < 1) { const [x, y, z] = at(q); s.put("note", x, y + 0.28, z + 0.05, { s: 0.9 * Math.min(1, q * 6, (1 - q) * 6), rz: 0.2 * osc(t, 1, i) }); } }
    if (heard > 0) s.put("tick", 1.2, 2.45, 0.1, { s: 0.8 * pop(heard) });
  } },
  頼む: { dur: 3.2, f: (s, k, t) => {
    const n = 2, q = (clamp(k, 0, 0.999) * n) % 1, d = k <= 0 ? 0 : Math.sin(q * 3.14) ** 0.7;
    const p = s.one({ x: -0.7, ry: 0.75, lean: 0.12 + 0.5 * d, hx: 0.1 + 0.1 * d, hip: 0.05 * d, L: [0.045, 0.56, 0.5], R: [-0.045, 0.56, 0.5], ...face("tight", "wave") });
    s.one({ x: 0.95, ry: -0.75, L: [0.1, 0.3, 0.34], R: [-0.1, 0.34, 0.34], hz: 0.1, hx: 0.06, ...(k > 0.9 ? face("happy", "smile") : face("side", "flat")) }, 1);
    sweat(s, p, t, 1, -1);
    // Whether somebody might carry that for him.
    const ask = pop(seg(k, 0.06, 0.18)) * (1 - soft(seg(k, 0.9, 0.97)));
    s.push(-0.28, 1.95, -0.1, ask).put("bubble", 0, 0, 0, { s: 0.86, sy: 0.95 }).put("crate", -0.02, 0.4, 0.05, { s: 0.5, sz: 0.1 }).pop();
    s.put("crate", -1.75, 0, -0.35, { s: 0.92, ry: 0.2 }).put("crate", -1.7, 0.57, -0.37, { s: 0.8, ry: -0.15 });
  } },
  選ぶ: { dur: 3.8, brink: 0.36, f: (s, k, t) => {
    const go = [0, 2, 1, 2, 1], c = seg(k, 0.02, 0.6) * 4, i = Math.min(3, Math.floor(c)), e = soft(clamp((c - i) * 2.4 - 1.4)), X = (j: number) => -0.3 + j * 0.88, at = X(go[i]) + (X(go[i + 1]) - X(go[i])) * e, take = soft(seg(k, 0.64, 0.82));
    for (let j = 0; j < 3; j++) { const mine = j === 1 ? take : 0; s.put("stand", X(j), 0, -0.35, { s: 0.9 }); s.put("gift", X(j) + (-1.18 - X(j)) * mine, 0.56 + (j === 1 ? 1.1 * Math.sin(mine * 3.14) + 0.1 * mine : 0) + (Math.abs(at - X(j)) < 0.3 && k < 0.62 ? 0.07 * Math.abs(osc(t, 2)) : 0), -0.35 + 1.0 * mine, { s: 0.95, c: [BLUE, PINK, GOLD][j] }); }
    s.one({ x: -1.25, z: 0.25, ry: 0.95 - 0.7 * take, hy: k < 0.62 ? (at - 0.6) * 0.3 : 0, L: kf(take, [0, [0.3 - 0.12 * at, 0.62, 0.62]], [1, [0.32, 0.36, 0.42]]), R: kf(take, [0, [-0.02, 0.3, 0.36]], [1, [-0.32, 0.36, 0.42]]), hx: -0.12 * take, ...face(take > 0.4 ? "star" : "dot", take > 0.4 ? "open" : "flat") });
    glints(s, -1.18, 1.2, 0.8, seg(k, 0.8, 1), 1.1, 8);
  } },
  運ぶ: { dur: 3.2, f: (s, k, t) => {
    const x = -1.45 + 2.9 * k, p = s.one({ ...walk(k * 3.4, 0.8), x, z: 0.1, ry: 1.0, lean: -0.2, L: [0.34, 0.1, 0.56], R: [-0.34, 0.1, 0.56], hx: -0.04, hy: -0.62, hz: 0.1, ...face("tight", "flat") });
    s.on(p, "both", "crate", 0, -0.24, 0.2, { s: 0.92, rz: 0.03 * osc(t, 1.7) }).on(p, "both", "crate", 0.12, 0.34, 0.24, { s: 0.52, rz: 0.06 * osc(t, 1.7, 0.1), ry: 0.2 });
    sweat(s, p, t);
  } },
  並ぶ: { dur: 3.4, f: (s, k, t) => {
    const w = soft(seg(k, 0, 0.5)), step = soft(seg(k, 0.72, 0.9)) * 0.3, X = (i: number) => 1.25 - i * 0.82 + step;
    s.put("stop", 1.95, 0, -0.35, { s: 0.98 });
    for (let i = 0; i < 3; i++) s.one({ ...(step > 0 && step < 0.3 ? walk(step * 1.7, 0.7) : {}), x: X(i), ry: 1.0, s: [0.95, 0.82, 1][i], hx: 0.05, hz: 0.06 * osc(t, 0.4, i * 0.3), ...face("dot", ["smile", "o", "flat"][i] as "smile") }, 1 + i);
    s.one({ ...(w < 1 ? walk(w * 2.2) : step > 0 && step < 0.3 ? walk(step * 1.7, 0.7) : {}), x: -2.4 + (X(3) - step + 2.4) * w + step, z: 0.5 * (1 - w), ry: 1.0 + 0.4 * (1 - w), y: 0.1 * Math.sin(seg(k, 0.5, 0.62) * 3.14), ...face(k > 0.5 ? "happy" : "dot", k > 0.5 ? "open" : "smile") });
  } },
  遅れる: { dur: 3.4, crew: [[-0.8, -0.5], [-1.55, 0.05]], stay: 0.62, nay: true, f: (s, k, t) => {
    const go = seg(k, 0.12, 0.9), x = -1.5 + 1.35 * out(seg(k, 0, 0.55)), stop = seg(k, 0.55, 0.66);
    const far = 0.6 + 2.2 * go ** 1.6;
    s.put("train", far, 0, -0.5 - 0.5 * seg(far, 1.4, 3), { c: BLUE, s: 1.02 * off(far) });
    if (go > 0.1 && go < 1) for (let i = 0; i < 3; i++) { const e = (t * 1.6 + i / 3) % 1; s.put("puff", far - (1.7 + e * 0.5) * off(far), 0.25 + 0.2 * e, -0.4, { s: (1 - e) * off(far) }); }
    clock(s, -1.45, -0.8, 0.75, 1.02 + 0.13 * k, 0.92, 0.25);
    if (s.nay > 0) {
      // It has waited, and she is in.
      const n = s.nay, near = seg(n, 0, 0.45), leap = seg(n, 0.45, 0.8), safe = seg(n, 0.8, 1), door = far + 0.2;
      s.one({ ...(near < 1 ? run(t * 3) : {}), x: x + (door - 0.5 - x) * near + 0.5 * leap, z: 0.42 - 0.84 * soft(leap), y: 0.27 * leap + 1.25 * leap * (1 - leap), ry: HALF - 0.35 + 0.8 * leap * (1 - safe) - 0.95 * safe, s: 1 - 0.06 * leap, ...(safe > 0 ? { L: kf(safe, [0, [0.36, 0.3, 0.2]], [1, [0.3, 1.02 + 0.08 * osc(t, 2), 0.36]]), ...face("happy", "open") } : leap > 0 ? { l: [0.12, 0.1, 0.42] as P3, r: [-0.12, 0.12, -0.3] as P3, L: [0.36, 0.86, 0.4] as P3, R: [-0.36, 0.8, 0.4] as P3, ...face("wide", "open") } : face("wide", "shout")) });
      return;
    }
    const p = s.one({ ...(stop > 0 ? {} : run(t * 3)), x, z: 0.42, ry: HALF - 0.35 - 0.3 * stop, ...(stop > 0 ? { lean: 0.55 * stop, hip: 0.08 * stop, L: [0.18, 0.0, 0.34], R: [-0.18, 0.0, 0.34], hx: -0.15, sq: 1 + 0.035 * osc(t, 1.6), ...face("sad", "shout") } : { L: [0.3, 0.72, 0.6], ...face("wide", "shout") }) });
    sweat(s, p, t);
    if (stop <= 0) lines(s, x, 0, 0.42, t);
  } },
  謝る: { dur: 3.2, f: (s, k, t) => {
    const d = kf(k, [0.04, 0], [0.2, 1], [0.44, 1], [0.54, 0.25], [0.66, 1], [0.92, 1], [1, 0.8]);
    const p = s.one({ x: -0.75, ry: 0.85, lean: 1.25 * d, hx: 0.1 * d, L: [0.3, 0.02 + 0.06 * d, 0.1 + 0.05 * d], R: [-0.3, 0.02 + 0.06 * d, 0.1 + 0.05 * d], ...face(d > 0.3 ? "tight" : "sad", "sad") });
    s.one({ x: 0.9, ry: -0.65, L: [0.34, 0.2, 0.06], R: [-0.34, 0.2, 0.06], hz: 0.04, ...(k > 0.86 ? face("shut", "flat") : face("angry", "sad")) }, 1);
    if (k < 0.86) s.put("vein", 1.38, 1.98, 0.3, { s: 0.8 + 0.1 * osc(t, 1.6) });
    if (d > 0.5) sweat(s, p, t);
  } },
  調べる: { dur: 3.6, f: (s, k, t) => {
    s.put("easel", 0.95, 0, -0.45, { ry: -0.35 });
    for (let j = 0; j < 4; j++) s.put(j === 2 ? "gear" : "ink", (j === 2 ? 0.95 : 0.6) - 0.02, 1.42 - j * 0.26, -0.28 + j * 0.02, { ry: -0.35, sx: j === 2 ? 1 : 0.6, sy: 1, c: INK, s: j === 2 ? 0.7 : 1 });
    const q = kf(k, [0, 0], [0.3, 0.55], [0.55, 0.3], [0.78, 1]), ah = seg(k, 0.8, 0.9);
    const p = s.one({ ...walk(q * 1.2, 0.4), x: -0.75 + 0.45 * q, z: 0.35, ry: 0.95, lean: 0.3 - 0.2 * ah, L: [0.02, 0.76, 0.66], R: [-0.32, 0.1, -0.1], hx: 0.04 + 0.12 * osc(t, 0.6) * (1 - ah), ...(ah > 0 ? face("star", "open") : face("wide", "flat")) });
    s.on(p, "L", "lens", 0, -0.3, 0.12, { s: 0.95, ry: 0.25 });
    if (ah > 0) s.put("bang", -0.1, 2.4, 0.3, { s: 0.85 * pop(ah) });
  } },
  直す: { dur: 3.6, f: (s, k, t) => {
    const ok = seg(k, 0.66, 0.76), hit = k > 0.05 && k < 0.64, tilt = 0.3 * (1 - pop(ok)), hop = Math.abs(Math.sin(seg(k, 0.76, 1) * 9.4)) * 0.2 * (ok >= 1 ? 1 : 0);
    s.push(0.75, hop, -0.05, 1.12, -0.35);
    s.put("robot", 0, 0, 0, { rz: -tilt + (hit ? 0.02 * osc(t, 5) : 0) }).put(ok > 0 ? "awake" : "asleep", 0, 0, 0, { rz: -tilt }).pop();
    if (ok <= 0) for (let i = 0; i < 3; i++) { const q = (t * 0.7 + i / 3) % 1; s.put("puff", 1.05 + 0.1 * osc(q, 1), 1.35 + q * 0.8, 0, { s: 0.9 * Math.sin(q * 3.14) }); }
    const p = s.one({ x: -0.55, z: 0.4, ry: ok > 0 ? 0.45 : 1.05, lean: 0.22 * (1 - ok), L: ok > 0 ? kf(ok, [0, [0.2, 0.5, 0.5]], [1, [0.42, 1.0, 0.2]]) : [0.05, 0.42 + 0.16 * osc(t, 1.5), 0.62], R: [-0.24, 0.3, 0.4], ...(ok > 0 ? face("happy", "open") : face("dot", "flat")) });
    s.on(p, "L", "wrench", 0, 0, 0.04, { rx: ok > 0 ? 0 : 0.9 + 0.7 * osc(t, 1.5), s: 1.05 });
    glints(s, 0.8, 1.4, 0.4, seg(k, 0.68, 0.94), 0.9, 8);
  } },
  確かめる: { dur: 3.4, f: (s, k, t) => {
    s.put("board", 0.92, 0.28, -0.3, { ry: -0.5, s: 1.12 });
    const n = 3, c = clamp(k) * n, i = Math.min(n - 1, Math.floor(c)), q = c - i, aim = k >= 1 ? 0 : kf(q, [0, 0], [0.32, 1], [0.7, 1], [0.95, 0]);
    s.push(0.92, 0.28, -0.3, 1.12, -0.5);
    for (const e of [-1, 1]) s.rod([e * 0.44, -0.25, 0.12], [e * 0.4, 0.3, -0.05], 0.035, INK);
    s.rod([0, -0.25, -0.6], [0, 1.1, -0.06], 0.035, INK);
    for (let j = 0; j < n; j++) { const on = j < i || k >= 1 ? 1 : j === i ? pop(seg(q, 0.42, 0.62)) : 0; if (on > 0) s.put("tick", -0.25, 1.0 - j * 0.34, 0.1, { s: 0.55 * on }); }
    s.pop();
    // Out with the arm, and said aloud: that is how it is done there.
    s.one({ x: -0.75, z: 0.35, ry: 0.92, L: kf(aim, [0, [0.3, 0.7, 0.05]], [1, [0.12, 0.78 - i * 0.16, 0.9]]), R: [-0.34, 0.16, 0.06], lean: 0.1 * aim, hx: 0.06 * i, ...face("dot", aim > 0.9 ? "open" : "flat") });
    void t;
  } },
  決める: { dur: 3.4, f: (s, k, t) => {
    const doubt = k < 0.36, back = kf(k, [0.36, 0], [0.52, 1], [0.58, 1], [0.64, 0]), hit = seg(k, 0.64, 0.8), off = soft(seg(k, 0.8, 0.94)), which = osc(t, 0.6) > 0;
    s.push(0.95, 0, -0.35, 1.12, -0.35).put("easel", 0, 0, 0);
    if (doubt) for (const e of [-1, 1]) s.put(e > 0 ? "star" : "heart", e * 0.27, 1.05, 0.22, { s: (e > 0) === which ? 0.92 : 0.6, c: RED });
    else { s.put("star", 0, 1.05, 0.2, { s: 1.15 }); if (hit > 0) s.put("seal", 0, 0.92, 0.27, { s: 1.35 }); }
    s.pop();
    const p = s.one({ x: -0.62 + 0.2 * (1 - back) * (doubt ? 0 : 1), z: 0.35, ry: 0.95 - 0.55 * off, lean: doubt ? 0 : -0.18 * back + 0.14 * (1 - back) * (1 - off), hy: doubt ? (which ? 0.2 : -0.15) : 0, hz: doubt ? 0.14 * osc(t, 0.6) : 0, L: doubt ? [0.05, 0.66, 0.46] : kf(back, [0, [0.1, 0.72, 0.68 - 0.24 * off]], [1, [0.16, 0.9, 0.2]]), R: doubt ? [-0.1, 0.3, 0.36] : kf(back, [0, [-0.1, 0.72, 0.64 - 0.24 * off]], [1, [-0.12, 0.9, 0.16]]), ...(hit > 0 ? face("happy", "grin") : doubt ? face("side", "wave") : face("angry", "shout")) });
    if (!doubt) s.on(p, "both", "stamp", 0, 0, 0.1, { rx: HALF - 0.9 * back - 1.3 * off, s: 0.95 });
    if (hit > 0) smoke(s, 0.72, 1.1, 0.2, hit, 0.9, 9);
  } },
  続ける: { dur: 4, f: (s, k, t) => {
    const ph = t * 1.5, q = ph % 1, up = Math.max(0, Math.sin(q * TAU - 1.1)), day = (k * 2.98) % 1, n = Math.floor(k * 2.98);
    const p = s.one({ x: 0, ry: 0.3, y: 0.3 * up, L: [0.5, 0.2 + 0.05 * osc(t, 1.5), 0.12], R: [-0.5, 0.2 + 0.05 * osc(t, 1.5), 0.12], sq: 1 + 0.06 * up - 0.03, ...face(n > 1 ? "happy" : "dot", "open") });
    const A = s.where(p, "L"), B = s.where(p, "R"), N = 14, a = q * TAU + 0.45, at = (i: number): P3 => { const u = i / N, w = Math.sin(u * 3.14) ** 0.7; return [A[0] + (B[0] - A[0]) * u + (u - 0.5) * -0.35 * w, (A[1] + (B[1] - A[1]) * u) + Math.cos(a) * 1.28 * w + 0.25 * w, A[2] + (B[2] - A[2]) * u + Math.sin(a) * 1.0 * w]; };
    if (!s.empty) for (let i = 0; i < N; i++) s.rod(at(i), at(i + 1), 0.026, RED);
    // Days go over it, and it is still being done.
    const g = -0.3 + day * 3.74;
    hung(s, n % 2 ? "moon" : "sun", -Math.cos(g) * 1.75, 0.72 + Math.max(0, Math.sin(g)) * 1.93, -0.9, { s: 0.95 * soft(seg(Math.sin(g), -0.3, 0.1)) });
    sweat(s, p, t, 1);
  } },
  慣れる: { dur: 4, nay: true, f: (s, k, t) => {
    if (s.nay > 0) {
      const n = s.nay, f = seg(n, 0, 0.42), hit = Math.sin(seg(n, 0.42, 0.62) * 3.14), roll = 1.05 * out(seg(n, 0.02, 1));
      s.put("ball", roll, 0.6, 0, { s: 2, rz: -roll / 0.6, c: BLUE });
      const p = s.one({ ...(f < 1 ? { l: [0.14, 0.1, 0.3] as P3, r: [-0.14, 0.2, 0.1] as P3 } : floor(0.5)), x: -0.85 * f, z: 0.25 * f, y: f < 1 ? 1.17 + 0.9 * f - 2.07 * f * f : 0.06 * hit, ry: 0.3, rz: 0.5 * Math.sin(f * 3.14), s: 0.95, sq: 1 - 0.12 * hit, L: kf(seg(n, 0.42, 0.6), [0, [0.6, 0.9, 0.2]], [1, [0.4, 0.05, -0.1]]), R: kf(seg(n, 0.42, 0.6), [0, [-0.6, 0.9, 0.2]], [1, [-0.4, 0.05, -0.1]]), hz: f < 1 ? 0 : 0.12 * osc(t, 0.8), ...(f < 1 ? face("wide", "shout") : face("tight", "wave")) });
      if (f >= 1) for (let i = 0; i < 3; i++) { const b = t * 2.6 + i * 2.094; s.over(p, "star", 0.52 * Math.cos(b), 1.12 + 0.08 * Math.sin(b), 0.2 * Math.sin(b), { s: 0.5 * pop(seg(n, 0.45, 0.65)) }); }
      return;
    }
    const w = 1 - soft(seg(k, 0.1, 0.62)), a = w * 0.42 * osc(t, 1.15), done = seg(k, 0.64, 0.76);
    s.put("ball", 0.12 * osc(t, 1.15) * w, 0.6, 0, { s: 2, rz: -a, c: BLUE });
    const p = s.one({ x: 0.1 * osc(t, 1.15) * w, y: 1.17 + 0.02 * osc(t, 1.4), ry: 0.25, rz: a, tilt: -a * 0.8, s: 0.95, L: kf(done, [0, [0.62, 0.62 + 0.4 * a, 0.05]], [1, [0.08, 0.34, 0.36]]), R: kf(done, [0, [-0.62, 0.62 - 0.4 * a, 0.05]], [1, [-0.08, 0.38, 0.36]]), ...(done > 0.3 ? face("happy", "smile") : w > 0.5 ? face("wide", "wave") : face("dot", "flat")) });
    if (w > 0.5) sweat(s, p, t);
    if (done > 0) notes(s, 0.55, 2.4, 0, t, 2);
  } },
  借りる: { dur: 3.6, brink: 0.2, f: (s, k, t) => {
    const give = soft(seg(k, 0.12, 0.36)), mine = seg(k, 0.42, 0.52), open = pop(seg(k, 0.56, 0.7));
    s.put("puff", -0.75, 2.75, 0, { s: 2.3, sx: 1.5 });
    for (let i = 0; i < 9; i++) { const q = (t * 1.5 + i * 0.31) % 1, x = -1.2 + ((i * 0.37) % 1) * 0.95; if (open > 0.4 && q > 0.33) continue; s.put("drop", x, 2.65 - q * 2.5, 0.25 - 0.3 * (i % 3) * 0.6, { s: 0.85 }); }
    const o = s.one({ x: 1.0, z: -0.1, ry: -0.9, lean: 0.12 * give, L: kf(mine, [0, [0.1, 0.2 + 0.3 * give, 0.3 + 0.44 * give]], [1, [0.34, 0.08, 0.1]]), R: [-0.32, 0.08, 0.1], ...face("happy", "smile") }, 1);
    if (mine < 0.5) s.on(o, "L", "shut", 0, -0.55, 0, { c: RED, s: 0.95 });
    const p = s.one({ x: -0.7, ry: 0.62 - 0.3 * open, lean: 0.34 * Math.sin(seg(k, 0.74, 0.95) * 3.14), L: kf(k, [0.12, [0.3, 0.1, 0.2]], [0.4, [0.14, 0.52, 0.72]], [0.56, [0.12, 0.5, 0.36]]), R: [-0.3, 0.1, 0.2], ...(k < 0.4 ? face("sad", "sad") : face("happy", "open")) });
    if (mine >= 0.5) (open > 0.05 ? s.on(p, "L", "brolly", -0.04, -0.12, 0, { s: 1.22, sx: 0.3 + 0.7 * open, sz: 0.3 + 0.7 * open, c: RED, rz: 0.08 }) : s.on(p, "L", "shut", 0, -0.55, 0, { c: RED, s: 0.95 }));
  } },
  貸す: { dur: 3.6, f: (s, k, t) => {
    const give = soft(seg(k, 0.2, 0.44)), got = seg(k, 0.5, 0.6), bow = Math.sin(seg(k, 0.66, 0.92) * 3.14);
    const p = s.one({ x: -0.85, ry: 0.8, lean: 0.1 * give * (1 - got), L: got > 0 ? kf(got, [0, [0.12, 0.42, 0.76]], [1, [0.42, 0.62, 0.3]]) : kf(give, [0, [0.2, 0.32, 0.42]], [1, [0.12, 0.42, 0.76]]), R: [-0.24, 0.34, 0.34], ...face("happy", got > 0 ? "smile" : "open") });
    const o = s.one({ x: 0.9, ry: -0.8, lean: 0.5 * bow, L: got > 0 ? [0.12, 0.34, 0.5] : [0.32, 0.12, 0.2], R: got > 0 ? [-0.12, 0.34, 0.5] : [-0.16, 0.4, 0.5], ...(got > 0.3 ? face("happy", "open") : face("sad", "wave")) }, 1);
    // One purse is full, the other has nothing in it, shaken as it may be.
    s.on(p, "R", "wallet", 0, 0, 0.04, { s: 1.15 });
    if (got < 0.5) s.on(o, "R", "wallet", 0, -0.02 + 0.03 * osc(t, 3), 0.04, { rz: 2.7, s: 1.15 });
    for (let i = 0; i < 2; i++) { const a = { rz: 0.16 - i * 0.3, s: 1.3 }; if (got < 0.5) s.on(p, "L", "bill", 0.05 - i * 0.06, 0.12, 0.05 + i * 0.03, { ...a, ry: -0.5 }); else s.on(o, "both", "bill", 0.05 - i * 0.06, 0.1, 0.05 + i * 0.03, { ...a, ry: 0.3 }); }
  } },
  返す: { dur: 3.4, f: (s, k, t) => {
    const w = soft(seg(k, 0, 0.3)), give = soft(seg(k, 0.3, 0.48)), got = seg(k, 0.52, 0.6), bow = Math.sin(seg(k, 0.62, 0.9) * 3.14);
    const p = s.one({ ...(w < 1 ? walk(w * 1) : {}), x: -1.6 + 0.8 * w, ry: 0.9, lean: 0.12 * give + 0.6 * bow, L: got > 0 ? [0.2, 0.06, 0.24] : [0.2, 0.34 + 0.08 * give, 0.44 + 0.24 * give], R: got > 0 ? [-0.2, 0.06, 0.24] : [-0.2, 0.34 + 0.08 * give, 0.44 + 0.24 * give], ...face("happy", bow > 0.2 ? "smile" : "open") });
    const o = s.one({ x: 0.85, ry: -0.8, L: kf(got, [0, [0.18, 0.1 + 0.3 * give, 0.3 + 0.26 * give]], [1, [0.12, 0.42, 0.34]]), R: kf(got, [0, [-0.18, 0.1 + 0.3 * give, 0.3 + 0.26 * give]], [1, [-0.12, 0.42, 0.34]]), ...face("happy", got > 0 ? "open" : "smile") }, 1);
    if (got < 0.5) s.on(p, "both", "tome", 0, 0.12, 0.06, { rx: -0.3, s: 1.1, c: BLUE });
    else s.on(o, "both", "tome", 0, 0.06, 0.04, { rx: -0.1, s: 1.1, c: BLUE });
    // Back to where it came from.
    const N = 9, e = s.empty ? 0 : seg(k, 0.1, 0.46);
    for (let i = 0; i < N * e; i++) { const a = 2.75 - (i / N) * 2.3, b = 2.75 - ((i + 1) / N) * 2.3; s.rod([0.05 + Math.cos(a) * 0.95, 1.95 + Math.sin(a) * 0.45, 0], [0.05 + Math.cos(b) * 0.95, 1.95 + Math.sin(b) * 0.45, 0], 0.05, ORANGE); }
    if (e >= 1) for (const d of [0.65, -0.65]) s.rod([0.92, 2.13, 0], [0.92 + Math.cos(2.75 + d) * 0.32, 2.13 + Math.sin(2.75 + d) * 0.32, 0], 0.055, ORANGE);
    void t;
  } },
  払う: { dur: 3.4, f: (s, k, t) => {
    s.push(0.75, 0, -0.3, 0.98).put("stall", 0, 0, 0).put("board", 0.42, 0.68, -0.1, { s: 0.4 }).pop();
    const n = 5;
    const p = s.one({ x: -0.75, z: 0.42, ry: 1.0 - 0.6 * seg(k, 0.76, 0.86), L: [0.12, 0.52, 0.6], R: [-0.12, 0.4, 0.46], hx: k > 0.76 ? 0.3 : 0.1, ...(k > 0.76 ? face("sad", "wave") : face("dot", "flat")) });
    s.on(p, "R", "wallet", 0.06, 0.02, 0.06, { s: 1.15, rx: k > 0.76 ? 2.6 : -0.3 });
    for (let i = 0; i < n; i++) { const q = seg(k, 0.06 + i * 0.12, 0.24 + i * 0.12), e = soft(q); if (q <= 0) continue; s.put("coin", -0.32 + 0.8 * e, 1.05 + (0.72 + i * 0.05 - 1.05) * e + 1.5 * e * (1 - e), 0.72 - 0.86 * e, { rx: -HALF * e, ry: (1 - e) * t * 9, s: 1.25 }); }
    if (k > 0.8) { const q = seg(k, 0.8, 1); s.put("puff", -0.35, 0.62 - 0.3 * q, 0.95, { s: 0.6 * Math.sin(q * 3.14) }); }
  } },
  誘う: { dur: 3.8, f: (s, k, t) => {
    const show = soft(seg(k, 0.06, 0.24)), take = seg(k, 0.44, 0.54), hop = seg(k, 0.54, 0.72), go = soft(seg(k, 0.74, 1)) * 0.6;
    const p = s.one({ ...(go > 0 ? walk(go * 1.3) : {}), x: -0.85 + go * 0.2, ry: 0.8 - 0.55 * seg(k, 0.56, 0.7), y: 0.16 * Math.sin(hop * 3.14), L: take > 0 ? kf(take, [0, [0.1, 0.62, 0.78]], [1, [0.52, 0.72, 0.2]]) : kf(show, [0, [0.24, 0.3, 0.3]], [1, [0.1, 0.5, 0.78]]), R: kf(show, [0, [-0.24, 0.3, 0.3]], [1, [-0.56, 0.7, 0.3]]), ...face("happy", "open") });
    const o = s.one({ ...(go > 0 ? walk(go * 1.3 + 0.5) : {}), x: 0.95 - 0.2 * go, ry: -0.8 + 0.5 * seg(k, 0.56, 0.7), y: 0.2 * Math.sin(hop * 3.14), hz: take > 0 ? 0 : 0.12, R: take > 0 ? kf(take, [0, [-0.12, 0.5, 0.66]], [1, [-0.56, 0.72, 0.3]]) : [-0.32, 0.1, 0.12], ...(take > 0.3 ? face("star", "open") : face(show > 0.5 ? "wide" : "dot", "o")) }, 1);
    s.on(p, "R", "tix", 0, 0.2, 0.05, { rz: 0.12, s: 1.05, c: GOLD });
    if (take < 0.5) s.on(p, "L", "tix", 0, 0.18, 0.06, { ry: -0.55, rz: -0.08, s: 1.05, c: PINK });
    else s.on(o, "R", "tix", 0, 0.2, 0.05, { rz: -0.12, s: 1.05, c: PINK });
  } },
  迎える: { dur: 3.6, f: (s, k, t) => {
    s.put("genkan", 0.8, 0, -0.75, { s: 0.98 }).put("tobira", 1.92, 0.08, -0.92, { s: 0.98 });
    const w = soft(seg(k, 0, 0.6)), near = seg(k, 0.6, 0.72), bow = Math.sin(seg(k, 0.74, 0.98) * 3.14);
    s.one({ x: 0.8, z: 0.3, ry: -0.75, y: near <= 0 ? 0.05 * Math.abs(osc(t, 1.4)) : 0, L: kf(bow, [0, [0.62, 0.62, 0.2]], [1, [0.2, 0.1, 0.24]]), R: kf(bow, [0, [-0.62, 0.62, 0.2]], [1, [-0.2, 0.1, 0.24]]), lean: 0.4 * bow, ...face("happy", "open") });
    const o = s.one({ ...(w < 1 ? walk(w * 2) : {}), x: -2.2 + 1.25 * w, z: 0.5, ry: 0.95, lean: 0.34 * bow, ...face("happy", near > 0 ? "open" : "smile") }, 1);
    s.on(o, "R", "bag", -0.04, -0.52, 0, { s: 1.05, c: VIOLET });
  } },
  送る: { dur: 4, brink: 0.21, f: (s, k, t) => {
    const drop = kf(k, [0.06, 0], [0.2, 1], [0.28, 1], [0.38, 0]), q = soft(seg(k, 0.32, 0.72)), got = seg(k, 0.72, 0.8), at = (e: number): P3 => [-0.5 + 1.8 * e, 1.5 + 1.05 * Math.sin(e * 3.14) - 0.42 * e, 0.1 + 0.25 * e];
    s.put("postbox", -0.5, 0, -0.2, { ry: -0.75 });
    const off = soft(seg(k, 0.26, 0.4)), p = s.one({ x: -1.35 - 0.22 * off, z: 0.3, ry: 1.15 - 0.45 * off, lean: 0.12 * drop, L: kf(drop * (1 - off), [0, off > 0 ? [0.34, 0.12, 0.1] : [0.16, 0.52, 0.5]], [1, [0.06, 0.62, 0.78]]), R: kf(off, [0, [-0.32, 0.1, 0.1]], [1, [-0.72, 1.06 + 0.12 * osc(t, 2), 0.26]]), ...face("happy", q > 0 ? "open" : "smile") });
    if (k < 0.24) s.on(p, "L", "letter", 0, 0.1, 0.1, { s: 1.25, ry: -0.6 });
    // The way it goes, dash by dash, as far as somebody who has been waiting for it.
    if (q > 0) for (let i = 1; i < 13; i++) { const e = i / 13, a = at(e), b = at(e + 0.02); if (e < q - 0.03) s.put("dash", a[0], a[1], a[2] - 0.05, { sx: 0.17, sy: 0.8, rz: Math.atan2(b[1] - a[1], b[0] - a[0]) }); }
    if (q > 0 && got <= 0) { const a = at(q); s.put("letter", a[0], a[1], a[2], { s: 1.35, rz: 0.5 - 1.0 * q }); }
    const o = s.one({ x: 1.45, z: 0.2, ry: -0.75, s: 0.94, hx: -0.2 * Math.sin(q * 3.14) * (got > 0 ? 0 : 1), L: kf(got, [0, [0.3, 0.12 + 0.55 * q, 0.2 + 0.25 * q]], [1, [0.15, 0.5, 0.48]]), R: kf(got, [0, [-0.3, 0.12 + 0.55 * q, 0.2 + 0.25 * q]], [1, [-0.15, 0.5, 0.48]]), ...jump(seg(k, 0.8, 0.96), 0.16), ...(got > 0.6 ? face("happy", "open") : got > 0 ? face("star", "o") : q > 0.35 ? face("wide", "o") : face("dot", "flat")) }, 1);
    if (got > 0) s.on(o, "both", "letter", 0, 0.08, 0.08, { s: 1.35 });
  } },
  探す: { dur: 4, f: (s, k, t) => {
    s.put("key", 1.55, 0.3, -0.42, { rz: 0.5, s: 0.95 });
    const lift = Math.sin(seg(k, 0.42, 0.66) * 3.14);
    s.put("bush", -0.05, 0.5 * lift, -0.35, { s: 1.15, rz: -0.5 * lift }).put("bush", 1.5, 0, -0.3, { s: 1.12, ry: 0.6 }).put("crate", -1.55, 0, -0.45, { s: 0.7, ry: 0.4 });
    const w = kf(k, [0, 0], [0.16, 0], [0.38, 1], [0.7, 1], [0.92, 0.4]), look = kf(k, [0, 0.7], [0.08, -0.7], [0.16, 0.7], [0.3, 0], [0.7, 0], [0.8, -0.8], [0.92, 0.7], [1, 0]);
    const p = s.one({ ...walk(w * 1.1, k > 0.16 && k < 0.92 ? 1 - lift : 0), x: -1.05 + 0.75 * w, z: 0.4, ry: 0.5 + 0.35 * lift, hy: look, lean: 0.12 + 0.4 * lift, L: kf(lift, [0, [0.2, 0.98, 0.42]], [1, [0.2, 0.42, 0.66]]), R: kf(lift, [0, [-0.3, 0.1, 0.1]], [1, [-0.16, 0.4, 0.62]]), ...face(lift > 0.3 ? "wide" : "side", "wave") });
    s.over(p, "quest", 0.05, 1.2 + 0.05 * osc(t, 1), 0, { s: 0.8 });
  } },
  見つける: { dur: 3.2, pass: (s, t) => {
    // Hide and seek: of me only the hair is seen behind the bush. Somebody looks behind the wrong one first, then turns round.
    const mine = s.cast, hero = s.hero, look = hump(t, 0.75, 1.75), turn = soft(seg(t, 1.75, 2.05)), seen = seg(t, 2.6, 2.8), up = out(seg(t, 2.85, 3.15)), leap = seg(t, 2.85, 3.3);
    const x = 3.0 - 1.15 * soft(seg(t, 0, 0.7)) - 1.05 * soft(seg(t, 1.95, 2.6)), going = t < 0.7 || (t > 1.95 && t < 2.6);
    s.put("bush", -1.05, 0, 0.62, { s: 1.75, rz: 0.03 * osc(t, 3) * (1 - up) }).put("bush", 1.75, 0, -0.45, { s: 1.15, rz: 0.05 * osc(t, 2.4) * look });
    if (up < 0.5) s.hero = null;
    s.one({ x: -1.05, z: 0, ry: 0.35, y: 2.2 * leap * (1 - leap) - 0.22 * (1 - up), hip: 0.2 * (1 - up), lean: 0.2 * (1 - up), sq: 1 - 0.1 * (1 - up) + 0.02 * osc(t, 1.2), L: kf(up, [0, [0.14, 0.42, 0.42]], [1, [0.52, 1.02, 0.2]]), R: kf(up, [0, [-0.14, 0.42, 0.42]], [1, [-0.52, 1.02, 0.2]]), hy: 0.35 * (1 - up), ...(seen > 0 ? face("wide", "shout") : face("dot", "flat")) });
    s.hero = hero;
    s.cast = [mine[0], RIVAL];
    const p = s.one({ ...(going ? walk(t * 1.6) : {}), x, z: 0.42, ry: kf(turn, [0, -HALF - 0.75 * soft(seg(t, 0.6, 0.85))], [1, -HALF + 0.4]), lean: 0.38 * look, hx: 0.12 * look, hy: 0.25 * osc(t, 1.4) * look, L: [0.3, 0.2, 0.1], R: kf(seen, [0, [-0.34, 0.34 + 0.2 * look, 0.36]], [1, [-0.24, 0.62, 0.74]]), ...(seen > 0 ? face("happy", "open") : turn > 0 ? face("wide", "o") : face("side", "flat")) }, 1);
    if (look > 0.5) s.over(p, "quest", 0.05, 1.3, 0, { s: 0.7 * pop(look) });
    if (seen > 0) s.over(p, "bang", 0, 1.42, 0, { s: 0.85 * pop(seen) });
    s.cast = mine;
  }, f: (s, k, t) => {
    const lift = soft(seg(k, 0.12, 0.34)), got = seg(k, 0.44, 0.56), high = soft(seg(k, 0.56, 0.7));
    s.put("bush", 0.75 + 0.25 * lift, 0.42 * lift * (1 - high), -0.25, { s: 1.15, rz: -0.6 * lift * (1 - high) }).put("bush", -1.5, 0, -0.5, { s: 0.95 });
    const p = s.one({ x: -0.15, z: 0.35, ry: kf(high, [0, 1.0], [1, 0.2]), lean: 0.42 * (1 - high), ...jump(seg(k, 0.66, 0.86), 0.3), L: kf(high, [0, [0.14, 0.24 + 0.1 * lift, 0.7]], [1, [0.6, 1.12, 0.3]]), R: kf(high, [0, [-0.16, 0.24, 0.55]], [1, [-0.36, 0.5, 0.1]]), ...(got > 0 ? face("star", "open") : face("wide", "o")) });
    if (got < 1 && high <= 0) s.put("key", 0.72, 0.36 + 0.05 * osc(t, 1.2) * lift, 0.12, { s: 1.1 * lift, rz: 0.2 });
    else s.on(p, "L", "key", 0, 0.26, 0.02, { s: 1.35 });
    if (lift > 0.4 && high <= 0) glints(s, 0.72, 0.42, 0.2, (t * 0.9) % 1, 0.5, 5);
    if (high > 0) (glints(s, 0.6, 2.0, 0.6, seg(k, 0.66, 1), 0.95, 9), s.put("bang", -0.78, 2.15, 0.1, { s: 0.85 * pop(high) }));
  } },
  落とす: { dur: 3.4, brink: 0.3, f: (s, k, t) => {
    const x = -1.4 + 2.75 * k, q = seg(k, 0.3, 0.5), y = q < 0.55 ? 0.72 * (1 - (q / 0.55) ** 2) : 0.26 * Math.sin(((q - 0.55) / 0.45) * 3.14), hx = -1.4 + 2.75 * 0.3 - 0.26;
    s.one({ ...walk(k * 3), x, z: 0.2, ry: 1.2, hz: 0.1 * osc(t, 0.8), ...face("shut", "o") });
    notes(s, x + 0.35, 1.7, 0.2, t, 2);
    if (q <= 0) s.put("wallet", x - 0.34, 0.74 + 0.03 * osc(k * 6, 1), 0.3, { rz: 0.3, s: 1.1 });
    else s.put("wallet", hx, 0.15 + y, 0.45, { rz: 0.3 + q * 5.98, s: 1.1 + 0.2 * q });
    if (k > 0.5) { s.put("bang", hx, 0.95 + 0.06 * osc(t, 1.4), 0.45, { s: 0.75 * pop(seg(k, 0.5, 0.6)) }); s.put("coin", hx + 0.34, 0.14, 0.6, { s: 0.9, rz: 0.3 }); }
  } },
  使う: { dur: 3, f: (s, k, t) => {
    s.put("desk", 0.42, 0, 0.05, { s: 1.05 }).put("chair", -0.78, 0, -0.05, { ry: 1.3 });
    s.put("laptop", 0.22, 0.72, 0.02, { ry: -1.12, s: 1.3 });
    const a = Math.max(0, osc(t, 3.6)), b = Math.max(0, osc(t, 3.6, 0.5));
    s.one({ ...seat(), x: -0.66, z: 0, y: 0.1, ry: 1.22, lean: 0.1, L: [0.13, 0.36 + 0.07 * a, 0.62], R: [-0.13, 0.36 + 0.07 * b, 0.62], hx: 0.1, hy: 0.08 * osc(t, 0.5), ...face(k > 0.86 ? "happy" : "dot", k > 0.86 ? "open" : "flat") });
  } },
  作る: { dur: 3.6, f: (s, k, t) => {
    s.put("desk", 0.0, 0, 0.42, { s: 1.0 });
    const f = seg(k, 0.06, 0.6), busy = f > 0 && f < 1, made = seg(k, 0.62, 0.74), fly = soft(seg(k, 0.74, 1));
    if (made <= 0) { const n = Math.floor(f * 4), q = f * 4 - n, w = [1, 0.72, 0.52, 0.38, 0.3][Math.min(4, n)] * (1 - 0.24 * soft(q)); s.put("sheet", 0, 0.7, 0.45, { rx: -HALF + 0.24 * Math.sin(q * 3.14), ry: n * 0.785, sx: 1.9 * w, sy: 1.5 * w * (1 - 0.3 * soft(q)), sz: 1 + n * 1.6 }); }
    else s.put("crane", 0.75 * fly, 0.98 + 1.35 * fly + 0.05 * osc(t, 1), 0.5, { s: 1.55 * pop(made), ry: 0.6, rz: 0.12 * osc(t, 1.6) * fly });
    s.one({ x: 0, z: -0.28, ry: 0, lean: 0.14 * (1 - made), L: made > 0 ? kf(made, [0, [0.2, 0.4, 0.6]], [1, [0.46, 0.9, 0.3]]) : [0.16 + 0.12 * (busy ? osc(t, 1.6) : 1), 0.38, 0.62], R: made > 0 ? kf(made, [0, [-0.2, 0.4, 0.6]], [1, [-0.46, 0.9, 0.3]]) : [-0.16 - 0.12 * (busy ? osc(t, 1.6) : 1), 0.38, 0.62], hx: 0.22 * (1 - made), hy: 0.3 * fly, ...(made > 0 ? face("star", "open") : face("dot", "flat")) });
    if (made > 0 && made < 1) smoke(s, 0, 0.9, 0.5, made, 0.6, 7);
    glints(s, 0.75 * fly, 1.2 + 1.35 * fly, 0.7, seg(k, 0.68, 0.98), 0.8, 7);
  } },
  触る: { dur: 3.4, f: (s, k, t) => {
    const n = 2, c = clamp(k) * n, q = k >= 1 ? 1 : c % 1, poke = kf(q, [0.08, 0], [0.32, 1], [0.44, 1], [0.66, 0]), i = Math.floor(c) % 2, hit = seg(q, 0.32, 0.72), lit = q > 0.32 || c >= 1;
    s.put("stand", 0.95, 0, -0.25, { s: 1.1 });
    s.push(0.95, 0.62, -0.25, 0.94, -0.62).put("screen", 0, 0, 0);
    // What lies under the finger lights up.
    for (let j = 0; j < 3; j++) { const mine = j === 0, b = mine && lit ? 1 : 0; s.put(["heart", "star", "note"][j], -0.56 + j * 0.56, j === 2 ? 0.6 : 0.78, 0.09, { s: (0.62 + 0.42 * (mine ? Math.exp(-3 * hit) * Math.abs(Math.sin(hit * 9)) : 0) + 0.2 * b) }); }
    if (hit > 0 && hit < 1) for (let j = 0; j < 9; j++) { const a = j * 0.698; s.put("dash", -0.56 + Math.cos(a) * (0.32 + 0.5 * hit), 0.78 + Math.sin(a) * (0.32 + 0.5 * hit), 0.12, { sx: 0.3 * (1 - hit), rz: a }); }
    s.pop();
    s.one({ x: -0.62 + 0.18 * poke, z: 0.34, ry: 1.12, lean: 0.06 + 0.14 * poke, L: kf(poke, [0, [0.16, 0.6, 0.46]], [1, [0.12, 0.98, 0.84]]), R: [-0.3, 0.12, -0.06], hx: 0.02, ...(q > 0.34 && k > 0 ? face("star", "open") : face("wide", "o")) });
    void i;
    void t;
  } },
  消す: { dur: 3, brink: 0.3, f: (s, k, t) => {
    const pull = kf(k, [0.3, 0], [0.44, 1], [0.52, 0]), off = k > 0.44;
    s.put(off ? "lampOff" : "lampOn", 0.72, 0, -0.1, { s: 1.12 });
    if (!off) for (let i = 0; i < 8; i++) { const a = -0.3 + i * 0.52; s.put("dash", 0.72 + Math.cos(a) * 0.66, 1.62 + Math.sin(a) * 0.5, -0.1, { sx: 0.2 + 0.05 * osc(t, 1.3, i * 0.2), rz: a }); }
    const y = 1.0 - 0.2 * pull, w = soft(seg(k, 0, 0.26));
    s.rod([0.5, 1.4, 0.12], [0.46, y, 0.2], 0.014, CREAM);
    s.put("ball", 0.46, y - 0.04, 0.2, { s: 0.2, c: RED });
    const p = s.one({ ...(w < 1 ? walk(w * 0.9) : {}), x: -0.8 + 0.6 * w, z: 0.35, ry: off ? 0.45 : 1.15, L: off ? kf(k, [0.52, [0.1, 0.5, 0.6]], [0.68, [0.12, 0.76, 0.52]]) : kf(w, [0, [0.36, 0.06, 0.1]], [1, [0.12, 0.62 - 0.2 * pull, 0.66]]), hx: off ? -0.2 : 0, ...(off ? face("shut", "o") : face("dot", "smile")) });
    if (off) for (let i = 0; i < 2; i++) { const q = (t * 0.5 + i / 2) % 1; s.put("zed", 0.12 + 0.4 * q, 2.0 + 0.6 * q, 0.35, { s: 0.7 * Math.sin(q * 3.14) }); }
    void p;
  } },
  壊す: { dur: 3, brink: 0.36, f: (s, k, t) => {
    const up = kf(k, [0.05, 0], [0.34, 1], [0.42, 1], [0.5, 0]), bang = seg(k, 0.5, 0.95), hit = k >= 0.5;
    s.put("stand", 0.75, 0, 0.05, { s: 1, sx: 1.7, sz: 1.5 });
    if (!hit) s.put("laptop", 0.75, 0.62, 0.05, { ry: -0.6, s: 1.2 });
    else {
      for (let i = 0; i < 14; i++) { const a = i * 2.4, v = 0.7 + ((i * 0.618) % 1) * 0.9, q = bang * 1.25, y = 0.8 + q * (1.9 + ((i * 0.37) % 1)) - 3.2 * q * q; s.put("shard", 0.75 + Math.cos(a) * v * q, Math.max(0.05, y), 0.1 + Math.sin(a) * v * q * 0.7, { s: 1.5, rx: i + q * 7 * (y > 0.05 ? 1 : 0), rz: i * 2 + q * 5 * (y > 0.05 ? 1 : 0), c: i % 3 ? rgb(0xb8c0cc) : rgb(0x9fd4ff) }); }
      s.put("laptop", 0.75, 0.62, 0.05, { ry: -0.6, s: 1.2, sy: 0.25, rz: 0.12 });
      smoke(s, 0.75, 0.7, 0.2, seg(k, 0.5, 0.72), 0.9, 9);
    }
    const p = s.one({ x: -0.55, z: 0.25, ry: 0.95, y: 0.1 * up, lean: kf(k, [0.05, 0], [0.34, -0.2], [0.5, 0.36], [0.7, 0.1]), L: kf(up, [0, [0.08, hit ? 0.5 : 0.3, 0.66]], [1, [-0.1, 1.16, 0.34]]), R: kf(up, [0, [-0.08, hit ? 0.48 : 0.26, 0.58]], [1, [-0.34, 1.2, 0.24]]), ...(k > 0.72 ? face("wide", "wave") : hit ? face("angry", "shout") : face("angry", "grin")) });
    s.on(p, "both", "hammer", 0, 0, 0, { rx: kf(k, [0.05, 0.5], [0.34, -0.35], [0.42, -0.35], [0.5, 1.12], [0.8, 1.0]), rz: 0.5 * up, s: 1.25 });
    void t;
  } },
  切る: { dur: 3.2, brink: 0.1, f: (s, k, t) => {
    // The table is low, so that the face stays free.
    s.push(0, -0.13, 0).put("desk", 0.15, 0.13, 0.35, { s: 1.12, sy: 0.83 }).put("plank", 0.15, 0.77, 0.38, { s: 0.92 });
    // The knife stays where it is, away from the face; what is cut comes to it.
    const n = 5, c = clamp(k) * n, i = Math.min(n, Math.floor(c)), q = k >= 1 ? 0 : c - i, y = kf(q, [0, 1], [0.42, 1.1], [0.62, 0], [0.8, 0], [1, 1]), done = i + (q > 0.62 ? 1 : 0), L = 1.0 - done * 0.14, cut = -0.05, on = i > 0 ? (1 - soft(seg(q, 0.05, 0.35))) * 0.14 * (k < 1 ? 1 : 0) : 0;
    const X = cut + on + (q > 0.62 ? 0.14 : 0);
    s.put("carrot", X, 0.99, 0.4, { sx: L }).put("leafy", X + L, 0.99, 0.4, { s: 0.95 });
    for (let j = 0; j < done; j++) { const f = j === done - 1 && q > 0.62 ? soft(seg(q, 0.62, 0.78)) : 1; s.put("slice", cut - 0.09 - 0.07 * (done - 1 - j) - 0.02 * f, 0.99 - 0.02 * f, 0.4, { rz: 0.75 * f }); }
    s.put("knife", cut, 1.34 + 0.26 * y, 0.35, { s: 1.15, ry: 0, rx: 0.2 * y });
    s.pop();
    const dx = cut - 0.52, dz = 0.7;
    s.one({ x: 0.55, z: -0.35, ry: -0.45, L: [0.3, 0.42, 0.62], R: [0.9 * dx + 0.435 * dz, 0.66 + 0.24 * y, -0.435 * dx + 0.9 * dz], hx: 0.2, hy: 0.1, hz: 0.05, ...face(k >= 0.97 ? "happy" : "dot", q > 0.6 && k < 1 ? "o" : "flat") });
    void t;
  } },
  入る: { dur: 3.6, brink: 0.1, f: (s, k, t) => {
    const up = seg(k, 0.08, 0.34), sit = soft(seg(k, 0.34, 0.54)), in1 = k > 0.36;
    s.put("tub", 0.35, 0, 0, { s: 1.28 }).put("water", 0.35, 0.68 + 0.09 * sit + 0.01 * osc(t, 1), 0, { s: 0.98 });
    for (let i = 0; i < 3; i++) s.put("steam", -0.15 + i * 0.5, 0.95 + 0.12 * osc(t, 0.4, i * 0.3), -0.3 + 0.2 * (i % 2), { s: 1.35, sx: osc(t, 0.6, i * 0.3) > 0 ? 1 : -1 });
    const x = -1.35 + 0.25 * seg(k, 0, 0.1) + 1.45 * soft(up), p = s.one({ x, ry: 0.5 - 0.2 * sit, y: 1.5 * 4 * up * (1 - up) * 0.42 + (in1 ? 0.55 - 0.62 * sit : 0.5 * up * up), ...(in1 ? { l: [0.14, 0.1, 0.25], r: [-0.14, 0.1, 0.25] } : up > 0 ? { l: [0.12, 0.2, 0.3], r: [-0.12, 0.05, -0.05] } : {}), L: sit > 0 ? kf(sit, [0, [0.4, 0.6, 0.1]], [1, [0.62, 0.62, 0.36]]) : [0.42, 0.62, 0.12], R: sit > 0 ? kf(sit, [0, [-0.4, 0.6, 0.1]], [1, [-0.62, 0.62, 0.36]]) : [-0.42, 0.62, 0.12], hx: -0.14 * sit, ...(sit > 0.6 ? face("shut", "open") : face("happy", "smile")) });
    s.on(p, "head", "towel", 0, 0.88, 0, { s: 0.95 });
    const q = seg(k, 0.4, 0.62);
    if (q > 0 && q < 1) for (let i = 0; i < 12; i++) { const a = i * 0.5236; s.put("drop", 0.35 + Math.cos(a) * (0.9 + 0.7 * q), 0.75 + 2.4 * q * (1 - q), Math.sin(a) * (0.9 + 0.5 * q), { s: 1.3 * (1 - q) }); }
  } },
  走る: { dur: 2.6, crew: [[-0.8, -0.5], [-1.55, 0.05]], f: (s, k, t) => {
    const x = -1.3 + 2.5 * k;
    for (let i = 0; i < 6; i++) { const q = (i / 6 + 1 - ((t * 0.55) % 1)) % 1; s.put("bush", -2.3 + 4.6 * q, 0, -0.85, { s: 0.6 * Math.min(1, 8 * q, 8 * (1 - q)) }); }
    for (const z of [0.05, 0.75]) s.put("ink", -2, 0.02, z, { sx: 4, rx: -HALF, sy: 0.6, c: WHITE });
    const p = s.one({ ...run(t * 2.5), x, z: 0.4, ry: HALF - 0.25, ...face("dot", "open") });
    s.on(p, "head", "band", 0, 0.52, 0);
    for (let i = 0; i < 2; i++) { const q = (t * 2 + i / 2) % 1; s.put("puff", x - 0.35 - q * 0.5, 0.08, 0.4, { s: 0.75 * (1 - q) }); }
    sweat(s, p, t, 1);
  } },
  座る: { dur: 2.8, brink: 0.3, f: (s, k, t) => {
    s.put("chair", 0.25, 0, -0.1, { s: 1.15, ry: 0.35 });
    const w = soft(seg(k, 0, 0.36)), d = soft(seg(k, 0.44, 0.66)), b = Math.sin(seg(k, 0.6, 0.8) * 3.14);
    s.one({ ...(w < 1 ? walk(w * 1.4) : {}), x: -1.35 + 1.72 * w - 0.12 * d, z: 0.55 - 0.05 * w - 0.45 * d, ry: kf(w, [0, 1.3], [0.8, 1.2], [1, 0.35]), ...(d > 0 ? { y: 0.1 * d, hip: 0.05 * Math.sin(d * 3.14), l: [0.13, -0.06 * d, 0.42 * d], r: [-0.13, -0.06 * d, 0.42 * d], lean: 0.35 * Math.sin(d * 3.14) - 0.08 * d, L: [0.24, 0.06, 0.24], R: [-0.24, 0.06, 0.24], sq: 1 - 0.07 * b } : {}), ...(d > 0.8 ? face("happy", "open") : face("dot", "flat")) });
    if (k > 0.62) smoke(s, 0.25, 0.5, 0.35, seg(k, 0.62, 0.82), 0.6, 6);
    if (k > 0.76) s.put("puff", 0.95, 1.6 + 0.3 * seg(k, 0.76, 1), 0.5, { s: 0.7 * Math.sin(seg(k, 0.76, 1) * 3.14) });
    void t;
  } },
  降りる: { dur: 3.4, brink: 0.3, stay: 0.78, from: 0.2, f: (s, k, t) => {
    const come = out(seg(k, 0, 0.2)), q = seg(k, 0.3, 0.5), away = seg(k, 0.66, 1), bx = -1.1 + 0.7 * come + 3.4 * away ** 1.6;
    s.put("bus", bx, 0, -0.5 - 0.5 * seg(bx, 1.4, 3), { s: 1.05 * off(bx) * (0.4 + 0.6 * come), c: GREEN });
    const door = bx + 0.58 * (0.4 + 0.6 * come), land = Math.sin(seg(k, 0.5, 0.62) * 3.14);
    s.one({ x: q > 0 ? 0.18 + 0.42 * q : door, z: -0.42 + 0.95 * soft(q), y: 0.27 * (1 - q) + 1.25 * q * (1 - q), ry: 0.35, s: 0.94 * (0.4 + 0.6 * come), sq: 1 - 0.14 * land, hip: 0.06 * land, L: [0.42 + 0.12 * land, 0.16 + 0.5 * Math.sin(q * 3.14), 0.1], R: [-0.36, 0.1, 0.1], ...(q > 0 && q < 1 ? { l: [0.12, 0.08, 0.2], r: [-0.12, 0.16, -0.12] } : {}), ...(away > 0 ? { L: [0.67, 1.08 + 0.12 * osc(t, 2), 0.1] } : {}), ...face("happy", away > 0 ? "open" : "smile") });
  } },
  乗る: { dur: 3.4, brink: 0.34, from: 0.2, f: (s, k, t) => {
    const come = out(seg(k, 0, 0.2)), q = seg(k, 0.36, 0.54), away = seg(k, 0.7, 1), bx = -1.2 + 0.75 * come + 0.7 * soft(away), w = soft(seg(k, 0.14, 0.34)), inside = q >= 1;
    s.put("bus", bx, away > 0 ? 0.03 * Math.abs(osc(t, 4)) : 0, -0.5, { s: 1.05 * (0.4 + 0.6 * come), c: RED });
    const door = bx + 0.58;
    s.one({ ...(q <= 0 && w > 0 && w < 1 ? walk(w * 0.8) : {}), x: q > 0 ? (inside ? door : 0.1 + (door - 0.1) * q) : 0.75 - 0.65 * w, z: 0.55 - 0.97 * soft(q), y: 0.27 * q + 1.15 * q * (1 - q), ry: inside ? 0.25 : q > 0 ? 2.8 : -0.9 - 1.6 * w, s: 0.94, ...(q > 0 && !inside ? { l: [0.12, 0.2, 0.26], r: [-0.12, 0.04, -0.15], L: [0.36, 0.7, 0.3], R: [-0.36, 0.7, 0.3] } : {}), ...(inside ? { L: [0.4, 0.94 + 0.1 * osc(t, 2), 0.24], ...face("happy", "open") } : face("dot", "smile")) });
    if (away > 0) for (let i = 0; i < 3; i++) { const e = (t * 1.6 + i / 3) % 1; s.put("puff", bx - 1.3 - e * 0.6, 0.25 + 0.2 * e, -0.4, { s: (1 - e) * 1 }); }
  } },
  起きる: { dur: 3.6, nay: true, f: (s, k, t) => {
    // Half up, and down again, and the clock may ring as it likes.
    if (s.nay > 0) (k *= 1 - soft(seg(s.nay, 0.1, 0.6))), zeds(s, t, pop(seg(s.nay, 0.8, 1.2)), 0.8);
    s.put("futon", 0, 0, 0, { s: 1.12, ry: 0.12 });
    const ring = k < 0.3, up = pop(seg(k, 0.3, 0.44)), arm = seg(k, 0.5, 0.66), sun = soft(seg(k, 0.1, 0.8));
    hung(s, "sun", 1.45, 0.62 + 1.73 * sun, -0.9, { s: 0.98 });
    s.put("alarm", -1.62, ring ? 0.06 * Math.abs(osc(t, 5)) : 0, 0.35, { s: 1.25, ry: 0.2, rz: ring ? 0.12 * osc(t, 7) : 0, c: RED });
    if (ring) for (const e of [-1, 1]) s.put("arcs", -1.62 + e * 0.42, 0.5, 0.35, { s: 0.55 + 0.1 * osc(t, 5), ry: e > 0 ? 0 : Math.PI });
    const a = 1 - up;
    s.one({ bare: 1, x: 0.72 - 0.62 * up, z: 0.05, y: 0.42 * a + 0.2 * up, ry: HALF, twist: -0.95 * up, rx: -1.5 * a, hip: 0.3 * up, l: [0.13, 0, 0.5 * up], r: [-0.13, 0, 0.5 * up], L: arm > 0 ? kf(arm, [0, [0.3, 0.2, 0.3]], [1, [0.44, 1.16, 0.02]]) : [0.26 + 0.04 * up, 0.04 + 0.16 * up, 0.3 * up - 0.1], R: arm > 0 ? kf(arm, [0, [-0.3, 0.2, 0.3]], [1, [-0.44, 1.16, 0.02]]) : [-0.26 - 0.04 * up, 0.04 + 0.16 * up, 0.3 * up - 0.1], hy: a > 0.5 ? -0.95 : 0, lean: -0.12 * arm, sq: 1 + 0.06 * arm, ...(up < 0.3 ? face("shut", "flat") : arm > 0.3 ? face("happy", "shout") : face("wide", "o")) });
    if (up < 1) s.put("quilt", -0.12 + 0.6 * up, 0.0, 0.0, { s: 1.12, sx: 1.18 - 0.4 * up, sy: 1 - 0.38 * up, ry: 0.12, c: BLUE });
    else s.put("quilt", 0.48, 0.0, 0.0, { s: 1.12, sx: 0.78, sy: 0.62, ry: 0.12, c: BLUE });
  } },
  寝る: { dur: 4, f: (s, k, t) => {
    s.put("futon", 0, 0, 0, { s: 1.12, ry: 0.12 });
    hung(s, "moon", 1.4, 2.35, -0.8, { s: 0.95 });
    const d = soft(seg(k, 0.12, 0.38)), q = soft(seg(k, 0.36, 0.54)), br = 0.03 * osc(t, 0.4);
    s.one({ bare: 1, x: -0.25 + 0.97 * d, z: 0.05, y: 0.2 * (1 - d) + 0.42 * d, ry: 0.5 + (HALF - 0.5) * d, rx: -1.5 * d, hip: 0.3 * (1 - d), l: [0.13, 0, 0.45 * (1 - d)], r: [-0.13, 0, 0.45 * (1 - d)], L: k < 0.12 ? [0.16, 0.78, 0.46] : [0.3 - 0.04 * d, 0.2 - 0.16 * d, 0.2 - 0.3 * d], R: [-0.3 + 0.04 * d, 0.2 - 0.16 * d, 0.2 - 0.3 * d], hy: -0.95 * d, sq: 1 + br, ...(k < 0.12 ? face("shut", "o") : face("shut", d > 0.6 ? (br > 0 ? "o" : "smile") : "smile")) });
    s.put("quilt", 1.25 - 1.37 * q, 0, 0, { s: 1.12, sx: 0.3 + 0.88 * q, sy: 0.35 + 0.65 * q + 1.2 * br, ry: 0.12, c: VIOLET });
    if (k > 0.5) zeds(s, t);
  } },
  働く: { dur: 3.8, f: (s, k, t) => {
    s.put("desk", 0, 0, 0.42, { s: 1.28 });
    const n = 6, c = clamp(k) * n, i = Math.min(n, Math.floor(c)), q = k >= 1 ? 1 : c - i;
    for (let j = 0; j < n - i; j++) s.put("sheet", -0.7, 0.9 + j * 0.045, 0.42, { rx: -HALF, rz: (j % 3) * 0.07, s: 0.72 });
    for (let j = 0; j < i; j++) s.put("sheet", 0.7, 0.9 + j * 0.045, 0.42, { rx: -HALF, rz: (j % 3) * -0.07, s: 0.72 });
    if (k < 1) { const e = soft(q); s.put("sheet", -0.7 + 1.4 * e, 0.92 + 0.4 * Math.abs(Math.cos(e * 3.14)) * Math.sin(e * 3.14), 0.42, { rx: -HALF, s: 0.72 }); }
    const hit = Math.max(0, 1 - Math.abs(q - 0.5) * 6);
    const p = s.one({ x: 0, z: -0.38, y: 0.06, ry: 0, lean: 0.1 + 0.06 * hit, L: [0.4, 0.5 + 0.08 * osc(t, 1.6), 0.6], R: [-0.36, 0.8 - 0.26 * hit, 0.62], hy: kf(q, [0, -0.3], [1, 0.3]), hx: 0.16, ...face("dot", "flat") });
    s.on(p, "R", "stamp", 0, -0.34, 0, { s: 0.52 });
    clock(s, -1.45, -0.75, 0.75 + k * 0.4, k * 3.6, 0.92, 0.3);
  } },
  休む: { dur: 4, f: (s, k, t) => {
    const w = soft(seg(k, 0, 0.22)), d = soft(seg(k, 0.22, 0.4)), sw = 0.09 * osc(t, 0.32) * d;
    s.put("hammock", 0, 0, 0, { s: 1.12, rx: sw }).put("suitcase", -1.35, 0.47, 0.72, { ry: 0.4, c: rgb(0x8a5a40) });
    const p = s.one({ ...(w < 1 ? walk(w * 0.9) : {}), x: -0.95 + 0.35 * w + 1.42 * d, z: 0.7 * (1 - d) + 0.5 * sw, y: 0.86 * d + 0.3 * Math.sin(d * 3.14), ry: 0.9 + (HALF - 0.9) * d, rx: -1.12 * d, l: [0.12, 0, 0.28 * d], r: [-0.12, 0.08 * d, 0.2 * d], L: d > 0.5 ? [0.3, 0.42, 0.46] : [0.36, 0.06, 0.1], R: d > 0.5 ? [-0.32, 0.86, -0.22] : [-0.36, 0.06, 0.1], hy: -0.85 * d, hx: 0.1 * d, ...(d > 0.6 ? face("shut", "smile") : face("shut", "wave")) });
    if (d > 0.5) s.on(p, "L", "cup", 0, -0.02, 0.04, { s: 1, rx: 1.0, c: GOLD });
    if (d >= 1) notes(s, -0.65, 1.75, 0.2, t, 2);
    hung(s, "sun", 1.35, 2.5, -1, { s: 0.85 });
  } },
  申し込む: { dur: 3.4, brink: 0.25, f: (s, k, t) => {
    s.put("slot", 0.85, 0, -0.05, { s: 1.12, ry: -0.35 });
    const w = seg(k, 0, 0.34), put = soft(seg(k, 0.42, 0.62)), done = seg(k, 0.68, 0.8);
    const p = s.one({ x: -0.55, z: 0.3, ry: kf(done, [0, 0.95], [1, 0.3]), lean: 0.14 * put * (1 - done), L: done > 0 ? kf(done, [0, [0.1, 0.62, 0.7]], [1, [0.36, 1.24, 0.06]]) : kf(k, [0, [0.16, 0.5, 0.5]], [0.36, [0.16, 0.5, 0.5]], [0.44, [0.1, 0.76, 0.6]], [0.62, [0.08, 0.6, 0.82]]), R: k < 0.36 ? [0.02 + 0.08 * osc(t, 1.7), 0.54, 0.54] : [-0.34, 0.08, 0.1], ...jump(seg(k, 0.7, 0.88), 0.16), ...(done > 0 ? face("happy", "shout") : face("dot", "flat")) });
    if (k < 0.42) s.on(p, "L", "sheet", 0, 0.06, 0.08, { s: 0.85, ry: 0.3, rx: -0.4 });
    else if (put < 1) s.put("sheet", 0.1 + 0.72 * put, 1.55 - 0.62 * put + 0.3 * Math.sin(put * 3.14), 0.55 - 0.58 * put, { s: 0.85 * (1 - 0.2 * put), ry: -0.35 });
    if (k < 0.36) s.on(p, "R", "pencil", 0, -0.12, 0.06, { s: 0.42, rx: 0.5, rz: 0.4 });
    if (w >= 1 && done > 0) s.put("star", 0.85, 1.7, 0.2, { s: 0.9 * pop(done), rz: 0.15 * osc(t, 0.7) });
  } },
  辞める: { dur: 3.8, brink: 0.2, f: (s, k, t) => {
    s.put("desk", 1.0, 0, 0.1, { s: 0.92, ry: -0.35 });
    const give = soft(seg(k, 0.08, 0.28)), bow = Math.sin(seg(k, 0.3, 0.5) * 3.14), go = soft(seg(k, 0.52, 1));
    s.one({ x: 1.35, z: -0.5, ry: -0.6, ...(k > 0.28 ? face("wide", "o") : face("dot", "flat")), L: [0.3, 0.3, 0.34], R: [-0.3, 0.3, 0.34] }, 1);
    const p = s.one({ ...(go > 0 ? walk(go * 1.9) : {}), x: -0.1 - 1.75 * go, z: 0.35 + 0.3 * go, ry: go > 0 ? -1.15 : 0.95, lean: 0.6 * bow, hy: go > 0 ? 0.55 : 0, L: go > 0 ? [0.34, 0.1, 0.1] : kf(give, [0, [0.14, 0.4, 0.44]], [1, [0.1, 0.42, 0.84]]), R: go > 0 ? [-0.62, 1.08 + 0.1 * osc(t, 2), 0.3] : kf(give, [0, [-0.14, 0.4, 0.44]], [1, [-0.34, 0.06, 0.12]]), ...(go > 0 ? face("happy", "open") : face("shut", "flat")) });
    if (k < 0.26) s.on(p, "both", "letter", 0, 0.08, 0.08, { s: 1.35 });
    else s.put("letter", 0.86, 0.64, 0.24, { rx: -HALF, rz: 0.3, s: 1.35 });
    if (go > 0) s.on(p, "L", "bag", 0, -0.5, 0, { s: 0.95, c: BLUE });
  } },
  変える: { dur: 3, brink: 0.3, f: (s, k, t) => {
    const w = kf(k, [0.1, 0], [0.3, 1], [0.44, -1], [0.6, 0]), q = seg(k, 0.42, 0.7), b = k > 0.48;
    s.put("stand", 0.85, 0, 0, { s: 1.05 });
    if (!b) s.put("ball", 0.85, 0.96 + 0.03 * osc(t, 1), 0, { c: BLUE, s: 1.05 });
    else s.put("sprout", 0.85, 0.62, 0, { c: PINK, s: 1.6 * pop(seg(k, 0.48, 0.62)) });
    if (q > 0 && q < 1) (smoke(s, 0.85, 0.95, 0.15, q, 0.75, 9), glints(s, 0.85, 1.1, 0.3, q, 1, 8));
    const p = s.one({ x: -0.55, z: 0.2, ry: 0.85, L: [0.24 + 0.1 * w, 0.62 + 0.42 * Math.max(0, w), 0.6 - 0.1 * w], R: [-0.36, 0.3, 0.16], lean: -0.08 * w, ...(b ? face("happy", "open") : face("dot", "flat")) });
    s.on(p, "L", "wand", 0, 0, 0, { rx: 0.8 - 0.6 * w, s: 1.1 });
    turning(s, 0.85, 2.3, 0, t);
  } },
  増やす: { dur: 3.4, f: (s, k, t) => {
    const n = [1, 2, 4, 8], c = seg(k, 0.12, 0.86) * 3, i = Math.min(3, Math.floor(c + 0.001)), q = c - Math.floor(c), clap = k > 0.12 && k < 0.86 ? Math.max(0, 1 - Math.abs(q - 0.02) * 6, 1 - Math.abs(q - 0.98) * 6) : 0;
    for (let j = 0; j < n[i]; j++) { const fresh = i > 0 && j >= n[i - 1], back = j > 3, x = 0.02 + [1, 2, 0, 3][j % 4] * 0.5 + (back ? 0.25 : 0), y = back ? 0.34 : 0, z = back ? -0.45 : 0.32; if (back) s.put("crate", x, 0, z, { sx: 0.82, sz: 0.6, sy: 0.55 }); s.put("sprout", x, y, z, { c: DYES[(j * 5) % 6], s: 1.4 * (fresh ? pop(clamp(q * 3.4)) : 1) }); if (fresh && q < 0.5) glints(s, x, y + 0.75, z + 0.2, q * 2, 0.35, 4); }
    s.one({ x: -0.95, ry: 0.72, L: [0.05 + 0.3 * (1 - clap), 0.52, 0.52], R: [-0.05 - 0.3 * (1 - clap), 0.52, 0.52], y: 0.07 * clap, ...face(i > 1 ? "star" : "happy", i > 0 ? "open" : "smile") });
    s.put("arrow", 1.75, 1.72 + 0.05 * osc(t, 1.2), -0.5, { rz: HALF, s: 0.5 + 0.15 * i });
  } },
  比べる: { dur: 3.6, f: (s, k, t) => {
    const a = k <= 0 ? 0 : 0.26 * Math.sin(k * 13) * (1 - k) + 0.17 * soft(k), X = 0.35;
    s.put("pillar", X, 0, -0.1, { s: 1.18 }).put("beam", X, 1.62, -0.1, { rz: -a, s: 1 });
    for (const e of [-1, 1]) { const x = X + e * 0.93 * Math.cos(a), y = 1.62 - e * 0.93 * Math.sin(a); s.put("pan", x, y, -0.1).put("fruit", x, y - 0.58, -0.1, { c: e > 0 ? RED : GOLD, s: e > 0 ? 1.18 : 0.9 }); }
    s.one({ x: -1.25, z: 0.45, ry: 0.95, hy: 0.32 * osc(t, 0.55), hx: -0.05, L: [0.16, 0.7, 0.48], R: [0.02, 0.32, 0.34], ...face("side", "flat") });
  } },
  考える: { dur: 4, f: (s, k, t) => {
    const ah = seg(k, 0.74, 0.82);
    s.put("cushion", -0.2, 0, 0, { c: GREEN });
    const p = s.one({ ...floor(0.42), x: -0.2, y: 0.12 + 0.16 * Math.sin(seg(k, 0.76, 0.9) * 3.14), ry: 0.4, lean: 0.16 * (1 - ah), L: ah > 0 ? kf(ah, [0, [0.12, 0.68, 0.48]], [1, [0.3, 1.1, 0.3]]) : [0.1, 0.62, 0.5], R: [-0.02, 0.3, 0.4], hz: 0.15 * osc(t, 0.3) * (1 - ah), hx: 0.02, ...(ah > 0 ? face("star", "open") : face("shut", "wave")) });
    if (ah <= 0) { for (const [x, y, r] of [[0.32, 1.95, 0.4], [0.55, 2.12, 0.58]] as const) s.put("puff", x, y, 0.1, { s: r }); s.put("cloud", 1.15, 2.35, 0, { s: 0.56 }); if (!s.quiet) for (let i = 0; i < 3; i++) s.put("ball", 0.9 + i * 0.25, 2.33 + 0.07 * Math.max(0, osc(t, 0.8, -i * 0.16)), 0.1, { s: 0.28, c: VIOLET }); }
    else { s.on(p, "head", "bulb", 0, 1.05, 0, { s: 1.15 * pop(ah) }); for (let i = 0; i < 8; i++) { const a = i * 0.7854; s.over(p, "dash", Math.cos(a) * 0.42, 1.34 + Math.sin(a) * 0.42, 0, { sx: 0.2 * ah, rz: a }); } }
  } },
  覚える: { dur: 3.8, f: (s, k, t) => {
    s.put("cushion", -0.1, 0, 0, { c: RED });
    const n = 4, last = seg(k, 0.82, 0.92);
    const p = s.one({ ...floor(0.42), x: -0.1, y: 0.12, ry: 0.35, L: last > 0 ? kf(last, [0, [0.2, 0.36, 0.5]], [1, [0.36, 0.86, 0.3]]) : [0.2, 0.36, 0.5], R: [-0.2, 0.36, 0.5], hx: 0.12 * (1 - last) + 0.07 * osc(t, 1.2) * (1 - last), ...(last > 0 ? face("happy", "grin") : face("shut", osc(t, 2.4) > 0 ? "o" : "flat")) });
    s.on(p, "R", "book", 0.2, -0.24, 0.08, { rx: 0.75, ry: Math.PI, s: 0.82, c: GOLD });
    const H = s.where(p, "body", 0, 1.32, 0);
    for (let i = 0; i < n; i++) { const q = seg(k, 0.06 + i * 0.17, 0.3 + i * 0.17), e = soft(q); if (q <= 0 || q >= 1) continue; const b: P3 = [0.12, 0.8, 0.62], x = b[0] + (H[0] - b[0]) * e + 0.95 * Math.sin(e * 3.14), y = b[1] + (H[1] + 0.05 - b[1]) * e + 1.25 * Math.sin(e * 3.14) * 0.62; s.put(["star", "note", "heart", "fruit"][i], x, y, b[2] * (1 - e), { s: 0.85 * Math.min(1, q * 5, (1 - q) * 4 + 0.2), c: RED, rz: e * 3 }); }
    // It is in there now.
    const lit = k * n;
    for (let i = 0; i < Math.min(n, Math.floor(lit - 0.4)); i++) s.on(p, "head", "spark", -0.42 + i * 0.28, 1.0 + 0.1 * Math.sin(i * 1.05), 0, { s: 0.62, rz: t + i });
  } },
  教える: { dur: 3.6, f: (s, k, t) => {
    s.put("black", 0.12, 0, -0.62, { s: 1.02 });
    const n = 3, c = clamp(k) * n, i = Math.min(2, Math.floor(c));
    ["ring", "arrow", "star"].forEach((m, j) => { if (j < c) s.put(m, -0.42 + j * 0.54, 1.24, -0.5, { s: 0.62 * pop(clamp((c - j) * 4)) }); });
    const p = s.one({ x: -1.28, z: -0.05, ry: 0.55, L: [0.42 + i * 0.05, 0.62 + 0.03 * osc(t, 2), 0.18], R: [-0.34, 0.16, 0.08], ...face("happy", osc(t, 2.2) > 0 && k < 1 ? "open" : "smile") });
    const A = s.where(p, "L");
    if (!s.empty) s.rod(A, [-0.5 + i * 0.52, 1.02, -0.42], 0.022, rgb(0xb8845a));
    s.put("cushion", 1.15, 0, 0.55, { s: 0.85, c: GOLD });
    s.one({ ...floor(0.36), x: 1.15, y: 0.1, z: 0.55, ry: -2.05, s: 0.8, hx: -0.12 + 0.16 * Math.max(0, osc(t, 0.9)), hy: 0.75, L: [0.26, 0.08, 0.3], R: [-0.26, 0.08, 0.3], ...face("star", "o") }, 1);
  } },
  聞く: { dur: 3.4, f: (s, k, t) => {
    const b = osc(t, 1.1);
    const p = s.one({ x: 0, ry: 0.25, y: 0.05 * Math.abs(b), L: [0.52, 0.82, 0.05], R: [-0.52, 0.82, 0.05], hz: 0.16 * b, tilt: -0.05 * b, hx: 0.08 * Math.abs(osc(t, 2.2)), ...face("shut", "smile") });
    s.on(p, "head", "phones", 0, 0.42, 0, { c: RED });
    for (const e of [-1, 1]) for (let i = 0; i < 2; i++) { const q = (t * 0.5 + i / 2 + (e > 0 ? 0.25 : 0)) % 1; s.put("note", e * (1.75 - q * 1.0), 1.2 + 0.7 * Math.sin(q * 3) + i * 0.1, 0.1, { s: 1.05 * Math.sin(q * 3.14), rz: 0.25 * osc(t, 0.9, i * 0.4) }); }
    void k;
  } },
  呼ぶ: { dur: 3.4, f: (s, k, t) => {
    const call = k > 0.04 && k < 0.5, come = out(seg(k, 0.42, 0.84)), there = seg(k, 0.84, 0.94);
    s.one({ x: -0.85, z: 0.35, ry: 1.0, lean: call ? 0.12 + 0.05 * osc(t, 1.4) : 0, L: k < 0.5 ? [0.2, 0.6, 0.5] : [0.34, 0.1, 0.1], R: k < 0.5 ? [-0.5, 1.1 + 0.05 * osc(t, 2.4), 0.24] : [-0.5, 1.0 + 0.1 * osc(t, 2.2), 0.2], ...(call ? face("tight", "shout") : face("happy", there > 0 ? "open" : "smile")) });
    if (call) { const q = (t * 1.4) % 1; s.put("arcs", -0.25 + q * 0.4, 1.32, 0.55, { s: 0.8 + q * 0.7 }); }
    s.put("car", 3.6 - 2.65 * come, 0.03 * Math.abs(osc(t, 3)) * (1 - there), -0.35, { c: GOLD, ry: Math.PI, rz: -0.05 * Math.sin(seg(k, 0.74, 0.92) * 3.14), s: 1.08 });
  } },
  脱ぐ: { dur: 3, f: (s, k, t) => {
    const pull = seg(k, 0.06, 0.46), q = seg(k, 0.46, 0.8), free = q > 0, hop = pull > 0 && !free ? Math.abs(osc(t, 1.6)) * 0.1 : 0, x = -0.35;
    s.put("boot", x + 0.42, 0, -0.42, { c: RED, s: 1.05, rz: 1.35 });
    const up = kf(k, [0.02, 0], [0.12, 1], [0.46, 1.06], [0.56, 0.9], [0.76, 0]);
    const p = s.one({ x, ry: 0.75, y: hop, rz: free ? 0 : 0.09 * osc(t, 0.8) * up, lean: 0.22 * up, l: [0.14, 0.42 * up, 0.42 * up], r: [-0.08, 0, 0], L: kf(up, [0, [0.36, 0.06, 0.12]], [1, [0.22, 0.28, 0.62]]), R: free ? [-0.4, 0.5, 0.1] : kf(up, [0, [-0.36, 0.06, 0.12]], [1, [0.02, 0.24, 0.6]]), ...(k > 0.6 ? face("happy", "open") : pull > 0 ? face("tight", "wave") : face("dot", "flat")) });
    if (!free) s.on(p, "root", "boot", 0.14, 0.42 * up - 0.02, 0.42 * up, { c: RED, s: 1.05, rx: -0.5 * up });
    else s.put("boot", x + 0.5 + 1.35 * q, 0.75 + 2.9 * q - 3.55 * q * q, 0.45 + 0.1 * q, { c: RED, s: 1.05, rz: -q * 7.6 });
    if (k > 0.8) smoke(s, x + 1.85, 0.05, 0.5, seg(k, 0.8, 0.98), 0.45, 6);
    if (pull > 0 && !free) sweat(s, p, t);
  } },
  着る: { dur: 3.2, f: (s, k, t) => {
    const dye = near(BLUE, s.cast[0].a) ? RED : BLUE, fly = soft(seg(k, 0.12, 0.42)), on = seg(k, 0.42, 0.52), proud = seg(k, 0.6, 0.72), arms = kf(k, [0.1, 0], [0.32, 1], [0.48, 1], [0.62, 0]);
    const p = s.one({ x: 0, ry: 0.25 + 6.283 * soft(seg(k, 0.56, 0.86)), L: proud > 0 ? kf(proud, [0, [0.4, 0.1, 0.1]], [1, [0.56, 0.02, 0.08]]) : [0.4 + 0.2 * arms, 0.06 + 0.56 * arms, 0.08], R: proud > 0 ? kf(proud, [0, [-0.4, 0.1, 0.1]], [1, [-0.56, 0.02, 0.08]]) : [-0.4 - 0.2 * arms, 0.06 + 0.56 * arms, 0.08], sq: 1 - 0.06 * Math.sin(on * 3.14), hx: -0.05 * proud, ...(k > 0.5 ? face("happy", "grin") : face("dot", "smile")) });
    if (on <= 0) s.put("coat", 1.15 - 1.15 * fly, kf(fly, [0, 1.22], [0.5, 1.75], [1, 0.95]), -0.3 + 0.25 * fly, { c: dye, s: 1.15, rz: 0.4 * Math.sin(fly * 3.14), ry: 0.25 * fly });
    else s.on(p, "body", "coat", 0, 0, 0, { c: dye, s: 1.12 + 0.12 * (1 - on), sy: 1 });
    if (on > 0) glints(s, 0, 1.0, 0.5, seg(k, 0.44, 0.7), 0.95, 8);
    s.rod([1.15, 0, -0.3], [1.15, 1.9, -0.3], 0.035, rgb(0x7a5240)).rod([0.85, 1.85, -0.3], [1.45, 1.85, -0.3], 0.03, rgb(0x7a5240));
  } },
  洗う: { dur: 3.4, f: (s, k, t) => {
    s.put("tub", 0.0, 0, 0.42, { s: 0.98 }).put("water", 0, 0.52, 0.42, { s: 0.76 });
    const a = t * 7, done = seg(k, 0.84, 0.92);
    const p = s.one({ x: 0, z: -0.45, y: 0.05, ry: 0.15, lean: 0.16 * (1 - done), L: done > 0 ? [0.62, 0.92, 0.36] : [0.18, 0.58, 0.56], R: [-0.02 + 0.11 * Math.cos(a) * (1 - done) - 0.3 * done, 0.6 + 0.11 * Math.sin(a) * (1 - done) - 0.3 * done, 0.66 - 0.3 * done], hx: 0.14 * (1 - done), hz: 0.05 * osc(t, 0.8), ...face("happy", done > 0 ? "open" : "smile") });
    s.on(p, "L", "plate", -0.12, 0.04, 0.05, { s: 1.12 }).on(p, "R", "sponge", 0.02, 0, 0.06, { rz: 0.3 * osc(t, 1.1) });
    for (let i = 0; i < 12; i++) { const q = (t * (0.3 + 0.12 * ((i * 0.37) % 1)) + i * 0.29) % 1, r = 0.62 * ((i * 0.618) % 1); s.put("foam", (i % 2 ? 1 : -1) * (0.5 + 0.35 * r) + 0.12 * osc(t, 0.5, i * 0.2), 0.6 + q * 1.9 * ((i % 3) / 3 + 0.35), 0.42 + Math.sin(i * 2.4) * r * 0.7, { s: (0.7 + ((i * 0.77) % 1) * 1.1) * Math.min(1, 6 * (1 - q)) }); }
    for (let i = 0; i < 9; i++) s.put("foam", Math.cos(i * 0.7) * 0.5, 0.5 + 0.05 * (i % 2), 0.42 + Math.sin(i * 0.7) * 0.42, { s: 1.5 + (i % 3) * 0.3 });
    glints(s, 0.66, 1.5, 0.3, seg(k, 0.88, 1), 0.6, 5);
  } },
  驚く: { dur: 2.8, f: (s, k, t) => {
    const out1 = pop(seg(k, 0.2, 0.32)), q = seg(k, 0.24, 0.56), fell = seg(k, 0.52, 0.6), wob = Math.exp(-seg(k, 0.3, 1) * 4) * osc(t, 2.4);
    s.put("jack", 0.85, 0, 0, { s: 1.12, ry: -0.35 });
    if (out1 > 0) { s.put("spring", 0.85, 0.45, 0, { sy: 0.95 * out1, s: 1, rz: 0.22 * wob }).put("clown", 0.85 - 0.22 * wob, 0.42 + 0.95 * out1, 0.02, { s: 1.15, ry: -0.35, rz: 0.3 * wob }); }
    s.one({ x: -0.5 - 0.42 * q, ry: 0.85, y: 2.6 * q * (1 - q), ...(fell > 0 ? { ...floor(0.5), lean: -0.22, L: [0.4, 0.08, -0.26], R: [-0.4, 0.08, -0.26], sq: 1 - 0.1 * Math.sin(fell * 3.14) } : q > 0 ? { l: [0.3, 0.12, 0.2], r: [-0.3, 0.1, 0.1], L: [0.62, 0.95, 0.05], R: [-0.62, 0.95, 0.05] } : { lean: 0.2, hx: 0.08 }), ...(k > 0.22 ? face("wide", "shout") : face("dot", "o")) });
    if (q > 0.08) s.put("bang", -0.98, 2.55, 0.1, { s: 1.0 * pop(clamp(q * 4)), rz: 0.1 + 0.04 * osc(t, 4) });
  } },
  笑う: { dur: 3, f: (s, k, t) => {
    const b = Math.abs(osc(t, 1.9)), roll = soft(seg(k, 0.5, 0.64));
    s.one({ x: -0.1 * roll, ry: 0.35, y: 0.04 * b * (1 - roll), ...(roll > 0 ? { hip: 0.32 * roll, l: [0.18, 0.12 * roll * (1 + osc(t, 2.4)), 0.46 * roll], r: [-0.18, 0.12 * roll * (1 - osc(t, 2.4)), 0.46 * roll] } : {}), lean: -0.2 - 0.12 * b - 0.12 * roll, L: [0.12, 0.24, 0.34], R: [-0.12, 0.2, 0.34], hx: -0.3 - 0.1 * b, sq: 1 + 0.05 * osc(t, 1.9), ...face(roll > 0.5 ? "tight" : "happy", "grin") });
    for (let i = 0; i < 4; i++) { const q = (t * 0.8 + i / 4) % 1, e = i % 2 ? 1 : -1; s.put("arcs", e * (0.55 + 0.6 * q), 1.5 + 0.35 * (i > 1 ? 1 : 0) - 0.5 * roll, 0.1, { s: 0.7 * Math.sin(q * 3.14), ry: e > 0 ? 0 : Math.PI, rz: 0.35 }); }
    if (k > 0.3) for (const e of [-1, 1]) { const q = (t * 1.2 + (e > 0 ? 0.5 : 0)) % 1; s.put("drop", e * (0.42 + 0.3 * q), 1.45 - 0.5 * roll + 0.4 * q - 0.7 * q * q, 0.45, { s: 0.9 * (1 - q) }); }
  } },
  泣く: { dur: 3.4, f: (s, k, t) => {
    const on = soft(seg(k, 0, 0.18));
    s.put("pool", 0, 0, 0.35, { s: 0.35 + 0.95 * k, sz: 0.65 });
    s.one({ x: 0, ry: 0.12, ...floor(0.42), L: [0.3, 0.8, 0.44], R: [-0.3, 0.8, 0.44], lean: 0.06, hx: -0.16, sq: 1 + 0.025 * osc(t, 2.6), ...face("tight", "shout") });
    if (on > 0) for (const e of [-1, 1]) for (let i = 0; i < 7; i++) { const q = (t * 1.35 + i / 7) % 1; s.put("drop", e * (0.24 + 0.85 * q), 1.12 + 1.15 * q - 2.35 * q * q, 0.42 + 0.12 * q, { s: 1.5 * on * (1 - 0.4 * q), rz: -e * (0.9 + 1.4 * q) }); }
  } },
  怒る: { dur: 3, f: (s, k, t) => {
    const st = osc(t, 1.7), on = seg(k, 0, 0.14);
    const p = s.one({ x: 0, ry: 0.25, l: [0.17, 0.16 * Math.max(0, st), 0.04], r: [-0.17, 0.16 * Math.max(0, -st), 0.04], tilt: 0.05 * st, L: [0.38, 0.12 + 0.24 * on, 0.24], R: [-0.38, 0.12 + 0.24 * on, 0.24], lean: 0.1, red: 1, sq: 1 + 0.03 * osc(t, 3.4), ...face("angry", osc(t, 0.7) > 0 ? "shout" : "sad") });
    s.on(p, "head", "vein", 0.36, 0.72, 0.28, { s: (0.95 + 0.14 * osc(t, 1.7)) * pop(on) });
    for (const e of [-1, 1]) for (let i = 0; i < 2; i++) { const q = (t * 1.1 + i / 2 + (e > 0 ? 0.2 : 0)) % 1; s.on(p, "head", "puff", e * (0.48 + 0.55 * q), 0.62 + 0.35 * q, 0, { s: 1.35 * on * Math.sin(q * 3.14) }); }
    for (const e of [-1, 1]) { const q = (t * 1.7 + (e > 0 ? 0 : 0.5)) % 1; if (q < 0.4) s.put("puff", e * (0.25 + q * 0.9), 0.08, 0.2, { s: 0.9 * (1 - q * 2.4) }); }
  } },
  諦める: { dur: 4, brink: 0.3, f: (s, k, t) => {
    const j = seg(k, 0.02, 0.46), n = 2, q = (j * n) % 1, up = j > 0 && j < 1 ? Math.max(0, Math.sin(q * 3.14 * 1.4 - 0.5)) : 0, d = soft(seg(k, 0.5, 0.66)), f = pop(seg(k, 0.7, 0.8));
    s.put("bar", 0.75, 0, -0.35, { s: 0.92, sx: 0.6 });
    s.rod([0.75, 2.66, -0.35], [0.75, 2.45, -0.35], 0.015, CREAM).put("fruit", 0.75, 2.02 + 0.02 * osc(t, 1), -0.35, { c: RED, s: 1.1 });
    s.one({ x: 0.45 - 0.75 * d, z: 0.2, y: 0.45 * up, ry: 0.5 - 0.15 * d, ...(d > 0 ? { hip: 0.32 * d, l: [0.16, 0, 0.44 * d], r: [-0.16, 0, 0.44 * d], lean: 0.32 * d, hx: 0.34 * d, L: kf(d, [0, [0.36, 0.06, 0.1]], [1, [0.3, 0.32, 0.36]]), R: [-0.26, 0.04, 0.3], ...face("shut", "sad") } : { L: [0.28, 0.5 + 0.7 * Math.min(1, up * 1.6), 0.3], R: [-0.3, 0.4 + 0.3 * up, 0.1], hx: -0.3, ...face("tight", up > 0.2 ? "shout" : "flat") }) });
    if (f > 0) { s.put("flag", 0.06, 0.45, 0.6, { s: 1.0 * f, rz: 0.22 * osc(t, 0.8) - 0.1 }); s.put("puff", -0.5, 1.7 + 0.25 * seg(k, 0.7, 1), 0.3, { s: 0.7 * Math.sin(seg(k, 0.7, 1) * 3.14) }); }
  } },
  頑張る: { dur: 3.8, f: (s, k, t) => {
    s.put("slope", 0.1, 0, -0.1, { s: 1 });
    const u = 0.06 + 0.7 * k + 0.012 * osc(t, 1.6), x = -1.8 + 3.8 * u, y = (x + 1.8) * 0.3026, a = 0.294;
    const p = s.one({ ...walk(k * 5, 0.9), x: x - 0.2, y: Math.max(0, y - 0.1), z: 0.25, ry: HALF - 0.25, lean: 0.42, L: [0.24, 0.56, 0.72], R: [-0.24, 0.56, 0.72], hx: -0.16, ...face("angry", "grin") });
    const rz = -k * 4.4, cx = x + 0.66, cy = Math.max(0, (cx + 1.8) * 0.3026) + 0.66; s.put("boulder", cx + Math.sin(rz) * 0.66, cy - Math.cos(rz) * 0.66, 0, { s: 0.92, rz });
    s.on(p, "head", "band", 0, 0.52, 0);
    sweat(s, p, t, 3);
    void a;
  } },
  迷う: { dur: 4, f: (s, k, t) => {
    s.put("fork", 0.8, 0, -0.95, { s: 1.22 });
    const a = kf(k, [0, 0.5], [0.24, 0.5], [0.36, -0.7], [0.56, -0.7], [0.7, 0.9], [0.9, 0.9], [1, 0.3]), mv = Math.abs(Math.sin(k * 9.4));
    const p = s.one({ ...walk(k * 2.6, 0.45 * mv), x: -0.45 + 0.18 * Math.sin(k * 6.3), z: 0.3, ry: a, L: [0.36, 0.42, 0.48], R: [-0.36, 0.42, 0.48], hx: k % 0.36 < 0.18 ? 0.2 : -0.05, hy: 0.34 * osc(t, 0.6), ...face("sad", "wave") });
    s.on(p, "both", "chart", 0, -0.26, 0.06, { s: 0.92, rx: 0.35, ry: Math.PI, rz: 0.15 * osc(t, 0.35) });
    for (let i = 0; i < 3; i++) { const e = t * 1.6 + i * 2.094; s.over(p, "quest", Math.cos(e) * 0.72, 1.12 + 0.07 * osc(t, 1, i * 0.3), Math.sin(e) * 0.5, { s: 0.62 + 0.18 * Math.sin(e) }); }
    sweat(s, p, t, 1);
  } },
  逃げる: { dur: 2.8, crew: [[-0.8, -0.5], [-1.55, 0.05]], f: (s, k, t) => {
    const x = -0.55 + 1.95 * k;
    const p = s.one({ ...run(t * 3.2), x, z: 0.35, ry: HALF - 0.4, L: [0.64, 1.12 + 0.12 * osc(t, 3.2), 0.1], R: [-0.46, 1.08 - 0.12 * osc(t, 3.2), 0.1], lean: 0.2, ...face("wide", "shout") });
    s.put("ghost", x - 1.45 + 0.12 * osc(t, 0.7), 0.2 + 0.12 * osc(t, 1.1), 0.1, { ry: 0.5, rz: -0.22, s: 1.22 });
    sweat(s, p, t, 3);
    lines(s, x - 0.15, 0.1, 0.35, t);
  } },
  褒める: { dur: 3.2, f: (s, k, t) => {
    const pat = Math.abs(osc(t, 1.5)), on = soft(seg(k, 0.02, 0.18));
    const o = s.one({ x: 0.5, z: 0.15, ry: -0.3, s: 0.74, sq: 1 - 0.05 * pat * on, L: [0.3, 0.1, 0.2], R: [-0.3, 0.1, 0.2], hx: 0.05, ...face(on > 0.5 ? "happy" : "dot", on > 0.5 ? "open" : "smile") }, 1);
    s.one({ x: -0.4, z: 0.02, ry: 1.02, lean: 0.14 * on, L: kf(on, [0, [0.36, 0.06, 0.1]], [1, [0.02, 1.12 + 0.07 * pat, 0.84]]), R: [-0.32, 0.12, 0.1], ...face("happy", "open") });
    if (k > 0.4) s.on(o, "body", "medal", 0.02, 0.32, 0.34, { s: 1.35 * pop(seg(k, 0.4, 0.5)) });
    for (let i = 0; i < 3; i++) { const q = (t * 0.5 + i / 3) % 1; s.put(i % 2 ? "heart" : "star", 0.75 + 0.3 * osc(q, 0.7, i * 0.4), 1.55 + 1.05 * q, 0.1, { s: 0.7 * on * Math.sin(q * 3.14) }); }
  } },
  悩む: { dur: 4, f: (s, k, t) => {
    s.put("cushion", 0, 0, 0, { c: BLUE });
    const p = s.one({ ...floor(0.4), y: 0.12, ry: 0.22, L: [0.42, 0.86, 0.24], R: [-0.42, 0.86, 0.24], lean: 0.24 + 0.05 * osc(t, 0.5), hz: 0.2 * osc(t, 0.45), hx: 0.12, ...face("tight", "wave") });
    s.push(0.05, 2.35 + 0.05 * osc(t, 0.6), 0).put("scribble", 0, 0, 0, { rz: -t * 1.1, s: 1.15 }).put("scribble", 0, 0, 0, { rz: t * 0.8, s: 0.85, rx: 0.4 }).pop();
    sweat(s, p, t, 1);
    void k;
  } },
  喜ぶ: { dur: 3.4, f: (s, k, t) => {
    // Something was in it that had long been wished for.
    const lid = pop(seg(k, 0.16, 0.26)), up = soft(seg(k, 0.24, 0.36)), q = seg(k, 0.36, 1), j = (q * 2.4) % 1, air = q > 0 && q < 1 ? 4 * j * (1 - j) : 0;
    if (lid <= 0) s.put("gift", 0.62, 0, 0.35, { s: 1.45 + 0.05 * osc(t, 3) * seg(k, 0.02, 0.1), c: RED });
    else s.put("open", 0.72, 0, 0.3, { s: 0.74, ry: -0.3 });
    const p = s.one({ x: -0.5 + 0.12 * up, z: 0.1, ry: 0.7 - 0.45 * up, y: 0.42 * air, lean: 0.24 * (1 - up), ...(air > 0.1 ? { l: [0.2, 0.06 * air, -0.1], r: [-0.2, 0.18 * air, -0.24 * air] } : {}), sq: 1 - 0.08 * (q > 0 && q < 1 && j < 0.08 ? 1 : 0), L: kf(up, [0, [0.18, 0.26, 0.62]], [1, [0.27, 1.2, 0.2]]), R: kf(up, [0, [-0.18, 0.26, 0.62]], [1, [-0.27, 1.2, 0.2]]), hx: -0.16 * up, ...(up > 0.2 ? face(j > 0.5 ? "happy" : "star", "open") : face("wide", lid > 0 ? "open" : "o")) });
    if (lid > 0) s.on(p, "both", "robot", 0, 0.04, 0.02, { s: 0.62 * clamp(lid), rz: 0.12 * osc(t, 1.2) });
    if (up > 0.5) party(s, t, 1.6, 12);
  } },
  防ぐ: { dur: 3, f: (s, k, t) => {
    const p = s.one({ x: -0.45, z: 0.1, ry: 1.0, hip: 0.07, lean: 0.16, l: [0.16, 0, 0.18], r: [-0.16, 0, -0.18], L: [0.14, 0.3, 0.62 + 0.02 * osc(t, 5)], R: [-0.14, 0.24, 0.58], hy: -0.5, ...face("tight", "grin") });
    s.on(p, "both", "shield", 0, -0.06, 0.18, { s: 1.12 });
    // They come flying and are turned away.
    for (let i = 0; i < 4; i++) { const q = (t * 0.85 + i / 4) % 1, y0 = 0.75 + i * 0.32, hit = 0.55; if (q < hit) s.put("shard", 2.3 - (2.05 * q) / hit, y0 + 0.2 * (1 - q / hit), 0.45, { s: 1.9, rz: t * 6 + i, c: RED }); else { const e = (q - hit) / (1 - hit); s.put("shard", 0.25 + 1.3 * e, y0 + 1.5 * e - 2.2 * e * e, 0.45 + 0.7 * e, { s: 1.9 * (1 - e * 0.5), rz: -t * 9 + i, c: RED }); if (e < 0.4) s.put("spark", 0.24, y0, 0.55, { s: 1.0 * (1 - e * 2.5), rz: i }); } }
    void k;
  } },
};

// ---- What an ending makes of it ----
// From one way of holding oneself to another.
const between = (a: Pose, b: Bit, q: number): Pose => {
  if (q <= 0) return a;
  const to: Pose = { ...a, ...b }, r = { ...to } as unknown as Record<string, unknown>;
  for (const [key, v] of Object.entries(a)) {
    const w = to[key as keyof Pose];
    if (typeof v === "number") r[key] = v + ((w as number) - v) * q;
    else if (Array.isArray(v)) r[key] = v.map((x, i) => x + ((w as P3)[i] - x) * q);
    else r[key] = q > 0.4 ? w : v;
  }
  return r as unknown as Pose;
};
// On one's own two feet, whatever one was at.
const UPRIGHT: Bit = { y: 0, rx: 0, rz: 0, hip: 0, lean: 0, tilt: 0, twist: 0, hx: 0, hy: 0, hz: 0, l: [0.11, 0, 0], r: [-0.11, 0, 0], lt: 0, rt: 0, L: [0.36, 0.06, 0.08], R: [-0.36, 0.06, 0.08] };
const bowing = (q: number) => (p: Pose): Pose => between(p, { ...(Math.abs(p.rx) > 0.5 ? {} : { ry: 0.7, lean: 0.78, x: p.x - 0.22, z: p.z + 0.12, hy: 0 }), hx: 0.12, L: [0.2, 0.02, 0.26], R: [-0.2, 0.02, 0.26], ...face("shut", "smile") }, q);
// Nothing has happened yet there.
const brink = (x: Deed) => x.brink ?? (x.nay ? 0.36 : 0.15);
const hump = (t: number, a: number, b: number) => Math.sin(seg(t, a, b) * Math.PI) ** 0.7;
// What it is like when it is done to one, where the deed itself, done by somebody else, wouldn't tell. Always me, whom the ring
// is round, and the one who does it; now and then a third.
const FLAIL = (t: number): Bit => ({ L: [0.5, 0.95 + 0.25 * osc(t, 2.6), 0.3], R: [-0.5, 0.95 - 0.25 * osc(t, 2.6), 0.3], y: 0.07 * Math.abs(osc(t, 2.6)), red: 2, ...face("tight", "shout") });
const ON_ME: Record<string, (s: Show, t: number) => void> = {
  // My secret, passed on.
  話す: (s, t) => {
    const told = seg(t, 0.35, 0.6), know = seg(t, 1.7, 1.95), run1 = soft(seg(t, 1.95, 2.6)), mute = seg(t, 2.6, 2.8);
    s.one({ x: 0.72, z: 0, ry: 0.95 - 1.7 * mute, lean: 0.12 * (1 - mute), L: [0.1, 0.62, 0.42], R: [-0.3, 0.2, 0.2], ...(mute > 0 ? face("side", "smile") : face("happy", osc(t, 2.6) > 0 ? "open" : "o")) }, 1);
    s.one({ x: 1.85, z: 0.1, ry: -0.95, hx: -0.04, y: 0.05 * Math.abs(osc(t, 2.4)) * seg(t, 1.2, 1.4), L: [0.12, 0.66, 0.44], R: [-0.12, 0.66, 0.44], ...(t > 1.2 ? face("happy", "open") : face("wide", "o")) }, 2);
    const b = pop(told) * (1 - seg(t, 2.6, 2.75));
    if (b > 0.02) s.push(1.02, 1.95, 0.1, b).put("bubble", 0, 0, 0, { s: 0.86 }).put("heart", 0.02, 0.62 + 0.03 * osc(t, 1.4), 0.05, { s: 0.95 }).pop();
    const m = s.one({ ...(run1 > 0 && run1 < 1 ? run(t * 2) : {}), x: -1.75 + 1.15 * run1, z: 0.35, ry: 1.1, ...(run1 >= 1 ? FLAIL(t) : { ...face(know > 0 ? "wide" : "dot", know > 0 ? "shout" : "smile"), red: 2 * know }) });
    if (know > 0 && run1 < 1) s.over(m, "bang", 0, 1.35, 0, { s: 0.85 * pop(know) });
    if (run1 >= 1) sweat(s, m, t);
  },
  // Out of three, me.
  選ぶ: (s, t) => {
    const hit = seg(t, 2.1, 2.3), at = kf(t, [0.4, 0], [0.7, 0], [1.0, 2], [1.4, 2], [1.75, 1]) - 1, X = (i: number) => 0.1 + i * 0.95;
    s.one({ x: -1.6, z: 0.3, ry: 1.05, L: [0.12 - 0.16 * at, 0.6, 0.74], R: [-0.34, 0.12, 0.1], hy: 0.2 * at, ...(hit > 0 ? face("happy", "open") : face("side", "flat")) }, 1);
    for (const [who, i] of [[2, 0], [3, 2]] as const) s.one({ x: X(i), z: -0.3, ry: hit > 0 ? (i ? -1 : 0.9) : -0.35, L: hit > 0 ? [0.08 + 0.1 * Math.abs(osc(t, 2)), 0.5, 0.42] : [0.3, 0.05, 0.1], R: hit > 0 ? [-0.08 - 0.1 * Math.abs(osc(t, 2)), 0.5, 0.42] : [-0.3, 0.05, 0.1], ...face(hit > 0 ? "happy" : "dot", "smile") }, who);
    const m = s.one({ x: X(1), z: 0.15 + 0.2 * hit, ry: -0.3 * (1 - hit), ...(hit > 0 ? { ...jump(((t - 2.2) * 1.3) % 1, 0.22), L: [0.46, 1.12, 0.12] as P3, R: [-0.46, 1.12, 0.12] as P3, ...face("star", "open") } : face("dot", "flat")) });
    if (hit > 0) (s.over(m, "star", 0, 1.5, 0, { s: 1.15 * pop(hit), rz: 0.15 * osc(t, 0.8) }), glints(s, X(1), 1.6, 0.4, seg(t, 2.15, 3), 1.1, 9));
  },
  // What I wrote, gone over in red.
  直す: (s, t) => {
    const n = 3, c = seg(t, 0.5, 2.7) * n, X = 0.42;
    s.push(X, 0, -0.25, 1.05, -0.15).put("easel", 0, 0, 0);
    for (let j = 0; j < n; j++) s.put("ink", -0.42, 1.5 - j * 0.32, 0.12, { sx: [0.84, 0.7, 0.78][j], sy: 1.1, c: INK });
    for (let j = 0; j < n; j++) { const q = clamp(c - j); if (q > 0) s.put("ink", -0.42, 1.5 - j * 0.32, 0.135, { sx: [0.84, 0.7, 0.78][j] * soft(Math.min(1, q * 1.6)), sy: 1, c: RED }).put("cross", 0.42, 1.5 - j * 0.32, 0.15, { s: 0.34 * pop(clamp(q * 3 - 1.8)) }); }
    s.pop();
    const j = Math.min(n - 1, Math.floor(c)), q = c >= n ? 1 : c - j, r = s.one({ x: X + 1.2, z: 0.1, ry: -1.05, L: [0.32, 0.1, 0.1], R: [-0.02 - 0.3 * soft(Math.min(1, q * 1.6)), 0.98 - 0.3 * j, 0.62], hx: 0.05, ...face(c >= n ? "happy" : "dot", c >= n ? "smile" : "flat") }, 1), h = s.where(r, "R");
    s.aim("pencil", [h[0] - 0.2, h[1] - 0.1, h[2] - 0.05], h, 0.8);
    const low = seg(c, 0, n), m = s.one({ x: -1.15, z: 0.35, ry: 0.95, lean: 0.12 * low, hx: 0.14 * low, sq: 1 - 0.07 * low, L: [0.16, 0.5 + 0.2 * low, 0.44], R: [-0.16, 0.5 + 0.2 * low, 0.44], red: 1.4 * low, ...(low > 0.85 ? face("sad", "wave") : face("wide", "o")) });
    if (low > 0.3) sweat(s, m, t);
  },
  // I was singing, all by myself, as I thought.
  聞く: (s, t) => {
    const come = soft(seg(t, 0.5, 1.5)), seen = seg(t, 2.5, 2.65), b = osc(t, 1.1);
    s.rod([-0.42, 0, 0.62], [-0.42, 0.98, 0.62], 0.026, INK).put("stand", -0.42, 0, 0.62, { s: 0.34, sy: 0.12 }).put("ball", -0.42, 1.02, 0.62, { s: 0.42, c: INK });
    const m = s.one({ x: -0.75, z: 0.25, ry: 0.6, hz: 0.14 * b * (1 - seen), y: 0.05 * Math.abs(b) * (1 - seen), ...(seen > 0 ? { L: [0.14, 0.72, 0.44] as P3, R: [-0.14, 0.72, 0.44] as P3, red: 2.2, sq: 0.93, hy: 0.35, ...face("wide", "wave") } : { L: [0.5, 0.66 + 0.2 * b, 0.3] as P3, R: [-0.5, 0.66 - 0.2 * b, 0.3] as P3, ...face("shut", osc(t, 1.6) > 0 ? "open" : "o") }) });
    if (seen <= 0) (notes(s, -1.5, 1.75, 0.1, t, 2), notes(s, 0.1, 1.85, 0.1, t + 0.7, 1));
    else (sweat(s, m, t, 3), s.over(m, "bang", 0, 1.35, 0, { s: 0.85 * pop(seen) }));
    s.put("bush", 1.55, 0, 0.5, { s: 1.75 });
    s.one({ x: 1.65, z: 0, ry: -0.9, y: 0.1 * come, hip: 0.32 * (1 - come), sq: 0.82 + 0.18 * come, lean: 0.16 + 0.2 * (1 - come), hz: 0.12, L: [0.32, 0.5, 0.3], R: [-0.34, 0.98, 0.1], ...face("happy", seen > 0 ? "open" : "smile") }, 1);
  },
  // Me?
  呼ぶ: (s, t) => {
    const w = soft(seg(t, 0, 1.0)), hark = seg(t, 1.15, 1.35), turn = soft(seg(t, 1.35, 1.7)), go = soft(seg(t, 2.5, 3.3)), q = (t * 1.4) % 1, call = t > 0.5 && t < 2.3;
    s.one({ x: 1.65, z: 0.1, ry: -1.0, lean: call ? 0.12 : 0, L: [0.24, 0.6, 0.5], R: t > 2.2 ? [-0.5, 0.95 + 0.12 * osc(t, 2), 0.3] : [-0.24, 0.6, 0.5], ...(call ? face("tight", "shout") : face("happy", "smile")) }, 1);
    if (call) s.put("arcs", 0.95 - 0.5 * q, 1.32, 0.35, { s: 0.75 + 0.8 * q, ry: Math.PI });
    const m = s.one({ ...((w > 0 && w < 1) || (go > 0 && go < 1) ? walk(t * 1.7) : {}), x: 0.1 - 1.35 * w + 1.5 * go, z: 0.42, ry: -1.25 + 2.35 * turn, y: 0.12 * hump(t, 1.15, 1.5), ...(turn > 0.5 && go <= 0 ? { L: [0.04, 0.5, 0.34] as P3, hz: 0.12 } : {}), ...(go > 0 ? face("dot", "o") : hark > 0 ? face("wide", "o") : face("happy", "smile")) });
    if (hark > 0 && turn < 1) s.over(m, "bang", 0, 1.35, 0, { s: 0.85 * pop(hark) });
    else if (turn >= 1 && go <= 0) s.over(m, "quest", 0, 1.35, 0, { s: 0.8 });
  },
  // Next to the big one.
  比べる: (s, t) => {
    s.cast[2] = { ...s.cast[2], cut: 1 };
    const u = osc(t, 0.42), k = seg(t, 1.5, 2.4);
    s.one({ x: -1.7, z: 0.35, ry: 1.1, hy: 0.42 * u, L: [0.1, 0.7, 0.46], R: [-0.02, 0.32, 0.34], ...face("side", "flat") }, 1);
    s.one({ x: 1.35, z: -0.15, ry: -0.3, s: 1.3, L: [0.5, 0.2, 0.12], R: [-0.5, 0.2, 0.12], hx: -0.12, ...face("happy", "grin") }, 2);
    for (let i = 0; i < 3; i++) s.put("star", 0.93 + i * 0.42, 2.72 - 0.1 * Math.abs(i - 1), 0, { s: 0.6 * pop(seg(t, 0.5 + i * 0.25, 0.75 + i * 0.25)) });
    s.put("star", 0.05, 1.95, 0.3, { s: 0.4 * pop(seg(t, 1.5, 1.75)) });
    const m = s.one({ x: 0.05, z: 0.3, s: 0.84, ry: -0.2, hy: 0.45 * soft(k), lean: 0.14 * k, hx: 0.16 * k, sq: 1 - 0.06 * k, L: [0.28, 0.02, 0.2], R: [-0.28, 0.02, 0.2], ...(k > 0.4 ? face("sad", "wave") : face("wide", "flat")) });
    if (k > 0.4) sweat(s, m, t, 1);
  },
  // In the middle of the night, and of my sleep.
  来る: (s, t) => {
    if (s.cast[0].cut === 4) s.hero = s.cast[0] = { ...s.cast[0], cut: 0 }; // nobody sleeps in a hat
    const come = soft(seg(t, 0.7, 1.7)), up = soft(seg(t, 1.7, 2.1)), x = -0.85;
    s.put("futon", x + 0.1, 0, -0.1, { s: 1.08 });
    hung(s, "moon", -1.9, 2.45, -0.9, { s: 0.9 });
    const m = s.one({ bare: 1, x: x - 0.45 + 0.7 * (1 - up), z: -0.05, y: 0.42 - 0.22 * up, ry: HALF, rx: -1.5 * (1 - up), hip: 0.3 * up, l: [0.13, 0, 0.45 * up], r: [-0.13, 0, 0.45 * up], L: [0.26, 0.04 + 0.08 * up, -0.1 + 0.42 * up], R: [-0.26, 0.04 + 0.08 * up, -0.1 + 0.42 * up], hy: -0.95 * (1 - up) - 0.6 * up, ...(up > 0.5 ? face(osc(t, 0.6) > 0.2 ? "shut" : "sad", "wave") : face("shut", "o")) });
    s.put("quilt", x + 0.45 + 0.35 * up, 0, -0.1, { s: 1.08, sx: 0.95 - 0.35 * up, c: VIOLET });
    if (up < 0.3) s.push(-0.5, 0.1, 0), zeds(s, t, 0.8, 0.9), s.pop();
    else sweat(s, m, t, 1);
    const p = s.one({ ...(come < 1 ? walk(t * 1.8) : jump(((t - 1.7) * 1.2) % 1, 0.2)), x: 3.2 - 1.7 * come, z: 0.35, ry: -HALF + 0.45, L: [0.42, 0.42, -0.1], R: [-0.42, 0.56 + 0.12 * osc(t, 1.9), 0.42], ...face("happy", "open") }, 1);
    s.on(p, "L", "bag", 0, -0.5, 0, { c: GOLD, s: 1.1 });
    notes(s, 1.6, 1.8, 0.2, t, 2);
  },
  // Cut off in the middle of a word.
  切る: (s, t) => {
    const snap = seg(t, 1.8, 1.92), gone = soft(seg(t, 2.1, 2.9)), v = t - 1.8;
    const a = s.one({ x: -1.35, z: 0.2, ry: 0.85, L: v > 0.5 ? [0.14, 0.52, 0.5] : [0.12, 0.76, 0.5], R: [-0.34, 0.1, 0.12], hx: v > 0.5 ? 0.2 : 0.04, ...(v > 0 ? face(v > 1.2 ? "sad" : "wide", v > 1.2 ? "wave" : "o") : face("dot", osc(t, 2.4) > 0 ? "open" : "o")) });
    const b = s.one({ ...(gone > 0 && gone < 1 ? walk(t * 1.7) : {}), x: 1.3 + 0.75 * gone, z: 0.05, ry: v > 0.15 ? 1.1 : -0.85, L: [0.34, 0.1, 0.12], R: v > 0 ? [-0.52, 0.7 - 0.4 * seg(v, 0.1, 0.4), 0.2] : [-0.42, 0.86, 0.12], ...face(v > 0 ? "shut" : "dot", "flat") }, 1);
    s.on(a, "L", "can", 0, 0, 0.02, { rx: -HALF, s: 1.15 }).on(b, "R", "can", 0.06, 0, 0, { rz: HALF, s: 1.15 });
    const A = s.where(a, "L", 0, 0, 0.05), B = s.where(b, "R"), N = 8, f = soft(seg(v, 0, 0.45));
    // Two loose ends, each hanging down from its own can.
    for (const [P, Q] of [[A, B], [B, A]] as const) {
      const e = Math.sign(Q[0] - P[0]), at = (u: number): P3 => { const o: P3 = [P[0] + ((Q[0] - P[0]) * u) / 2, P[1] + ((Q[1] - P[1]) * u) / 2 - 0.06 * Math.sin((u * 3.14) / 2), P[2] + ((Q[2] - P[2]) * u) / 2], h: P3 = [P[0] + e * 0.12 * Math.sin(u * 5), Math.max(0.03, P[1] - u * 1.25), P[2] + 0.1 + e * Math.max(0, u * 1.25 - P[1]) * 0.3]; return [0, 1, 2].map((i) => o[i] + (h[i] - o[i]) * f) as P3; };
      for (let i = 0; i < N; i++) s.rod(at(i / N), at((i + 1) / N), 0.016, RED);
    }
    if (snap > 0) glints(s, 0, 1.25, 0.2, seg(v, 0, 0.5), 0.6, 8);
    if (v > 0.15 && v < 1.3) s.over(a, "bang", 0, 1.35, 0, { s: 0.85 * pop(seg(v, 0.15, 0.35)) });
    if (v > 1.3) sweat(s, a, t, 1);
  },
  // Just when it was good.
  変える: (s, t) => {
    const come = soft(seg(t, 0.4, 1.3)), on = t > 1.7, fizz = seg(t, 1.7, 1.95);
    s.push(1.2, 0, -0.2, 0.95, -0.6).put("screen", 0, 0, 0);
    if (!on) s.put("heart", 0, 0.98 + 0.05 * osc(t, 1), 0.1, { s: 1.1 }); else { s.put("robot", 0, 0.42, 0.1, { s: 0.8, sz: 0.2, ry: 0.2 * osc(t, 1.2) }).put("awake", 0, 0.42, 0.14, { s: 0.8, sz: 0.2, ry: 0.2 * osc(t, 1.2) }); }
    s.pop();
    if (fizz > 0) smoke(s, 1.2, 0.9, 0.2, fizz, 0.8, 9);
    s.put("cushion", -0.55, 0, 0.3, { c: BLUE });
    const m = s.one({ ...floor(0.44), x: -0.55, y: 0.12, z: 0.3, ry: 1.05, L: on ? [0.42, 1.0 + 0.15 * osc(t, 2.4), 0.3] : [0.18, 0.58, 0.4], R: on ? [-0.42, 1.0 - 0.15 * osc(t, 2.4), 0.3] : [-0.18, 0.58, 0.4], red: on ? 1.8 : 0, ...(on ? face("tight", "shout") : face("star", "open")) });
    if (on) sweat(s, m, t);
    const p = s.one({ ...(come < 1 ? walk(t * 1.5) : {}), x: -2.7 + 1.0 * come, z: -0.15, ry: 1.2, L: [0.1, 0.62 + 0.05 * hump(t, 1.55, 1.85), 0.66], R: [-0.34, 0.1, 0.1], ...face("happy", on ? "open" : "smile") }, 1);
    s.on(p, "L", "wallet", 0, 0.06, 0.06, { c: INK, s: 0.8, rx: 0.9 });
  },
  // Everything out on the table.
  調べる: (s, t) => {
    const open1 = seg(t, 1.2, 1.4), X = 0.55, look = osc(t, 0.45);
    s.put("desk", X, 0, 0.25, { s: 1.15 }).put("suitcase", X, 1.16, 0.2, { s: 1.15, c: BLUE });
    const p = s.one({ x: X + 0.15 + 0.3 * look, z: -0.45, ry: -0.25, lean: 0.12, L: [0.32, 0.3, 0.3], R: [-0.3, 0.72, 0.62], hx: 0.14, ...(t > 1.3 ? face("wide", "o") : face("side", "flat")) }, 1);
    s.on(p, "R", "lens", 0, -0.2, 0.1, { s: 0.95 });
    ([["fruit", RED], ["boot", GOLD], ["milk", WHITE], ["crane", PINK]] as const).forEach(([name, c], i) => { const q = seg(t, 1.3 + i * 0.28, 1.75 + i * 0.28), to = X + [-0.62, 0.66, -0.3, 0.98][i], y = [0.72, 0.72, 0.72, 0.9][i]; if (q > 0) s.put(name, X + (to - X) * q, 0.95 + (y - 0.95) * q + 1.1 * Math.sin(q * 3.14), 0.3 + 0.18 * q, { s: 0.75, c, rz: (1 - q) * 3 }); });
    if (open1 > 0) smoke(s, X, 1.15, 0.3, seg(t, 1.25, 1.7), 0.5, 7);
    const m = s.one({ x: -1.3, z: 0.4, ry: 0.95, L: [0.16, 0.58, 0.44], R: [-0.16, 0.58, 0.44], y: 0.03 * Math.abs(osc(t, 3)), red: open1, ...face(t > 1.3 ? "wide" : "dot", t > 1.3 ? "shout" : "wave") });
    sweat(s, m, t);
  },
  // Off it goes, the lead behind it.
  逃げる: (s, t) => {
    const go = soft(seg(t, 0.9, 2.2)), pull = hump(t, 0.6, 1.0), x = 0.35 + 2.3 * go, gone = 1 - soft(seg(x, 1.75, 2.6)), run1 = soft(seg(t, 1.0, 1.9)), sit = soft(seg(t, 2.1, 2.45));
    const hop = go > 0 && go < 1 ? Math.abs(osc(t, 2.4)) : 0;
    const m = s.one({ ...(run1 > 0 && run1 < 1 ? run(t * 2) : sit > 0 ? { hip: 0.2 * sit, l: [0.14, 0, 0.1] as P3, r: [-0.14, 0, 0.25 * sit] as P3 } : {}), x: -1.25 + 1.35 * run1, z: 0.3, ry: 1.25 - 0.3 * sit, lean: 0.12 * pull + 0.1 * sit, L: sit > 0 ? [0.2, 0.62, 0.72] : [0.2, 0.42 + 0.1 * pull, 0.62], R: [-0.34, 0.2, 0.1], ...(t < 0.9 ? face("happy", "smile") : face(sit > 0.5 ? "tight" : "wide", "shout")) });
    const h = s.where(m, "L"), n: P3 = [x + 0.1, 0.42 + 0.16 * hop, 0.32], N = 7, loose = seg(t, 0.95, 1.2), end: P3 = [h[0] + (x - 1.1 - h[0]) * loose, h[1] + (0.05 - h[1]) * loose, h[2] + (0.4 - h[2]) * loose];
    if (gone > 0.03) {
      s.put("dog", x, 0.16 * hop, 0.3, { s: 1.15 * gone, rz: go > 0 && go < 1 ? 0.14 * osc(t, 2.4, 0.25) : 0 });
      const at = (u: number): P3 => [n[0] + (end[0] - n[0]) * u, Math.max(0.03, n[1] + (end[1] - n[1]) * u - 0.16 * Math.sin(u * 3.14)), n[2] + (end[2] - n[2]) * u];
      for (let i = 0; i < N; i++) s.rod(at(i / N), at((i + 1) / N), 0.02 * gone, BLUE);
    }
    if (go > 0 && go < 1) smoke(s, x - 0.6, 0.02, 0.35, (t * 2) % 1, 0.3, 5);
    if (sit > 0.5) for (const e of [-1, 1]) for (let i = 0; i < 2; i++) { const q = (t * 1.1 + i / 2) % 1; s.on(m, "head", "drop", e * (0.3 + 0.3 * q), 0.4 + 0.35 * q - 0.9 * q * q, 0.2, { s: 0.8 * Math.sin(q * 3.14) }); }
  },
};
for (const [id, f] of Object.entries(ON_ME)) DEEDS[id].pass = (s, t) => {
  const mine = s.cast;
  s.cast = [mine[0], RIVAL, mine[2], mine[3]];
  f(s, t);
  s.cast = mine;
};


// How it is when somebody doesn't, where beginning it and leaving it off again would say something else.
const NO = (t: number, q: number): Bit => ({ L: [-0.04, 0.6, 0.42], R: [0.06, 0.48, 0.44], hy: 0.42 * osc(t, 1.2) * q, ...face("shut", "flat") });
const nay = (s: Show, x: number, y: number, t: number, at: number) => { const q = seg(t, at, at + 0.25); if (q > 0) s.put("not", x, y, 0.35, { s: 0.98 * pop(q), rz: 0.06 * osc(t, 1.25) }); };
const NOT: Record<string, (s: Show, t: number) => void> = {
  // Too heavy: there they stay.
  運ぶ: (s, t) => {
    const w = soft(seg(t, 0, 0.8)), down = hump(t, 0.85, 1.9), back = soft(seg(t, 1.9, 2.5)), pull = t > 1.0 && t < 1.75 ? 0.03 * osc(t, 7) : 0;
    s.put("crate", 0.85, 0.02 + 0.05 * down * (0.5 + 0.5 * osc(t, 2)), 0.1, { s: 1.15, rz: pull }).put("crate", 0.88, 0.78 + 0.05 * down * (0.5 + 0.5 * osc(t, 2)), 0.1, { s: 0.88, rz: pull * 1.6, ry: 0.25 });
    const p = s.one({ ...(w < 1 ? walk(w * 1.3) : back > 0 && back < 1 ? walk(back) : {}), x: -1.55 + 1.35 * w - 0.75 * back, z: 0.25, ry: 1.2 - 1.05 * back, hip: 0.1 * down, lean: 0.34 * down, ...(w >= 1 ? { L: [0.3, 0.3, 0.6 * down + 0.08] as P3, R: [-0.3, 0.3, 0.6 * down + 0.08] as P3 } : {}), ...(down > 0.1 ? { red: 1 + down, ...face("tight", "wave") } : face("dot", "smile")), ...(back >= 1 ? NO(t, 1) : {}) });
    if (down > 0.3) sweat(s, p, t);
    nay(s, -0.95, 2.5, t, 2.5);
  },
  // Word for word, and all of it right.
  間違える: (s, t) => {
    const n = 3, c = seg(t, 0.2, 1.7) * n, good = seg(t, 2.0, 2.25), up = seg(t, 2.1, 2.4);
    s.push(0.72, 0, -0.1, 1, -0.45).put("easel", 0, 0, 0);
    for (let j = 0; j < n; j++) { const l = clamp(c - j); if (l > 0.01) s.put("ink", -0.46, 1.42 - j * 0.3, 0.13 + j * 0.03, { sx: 0.92 * l * [1, 0.8, 0.9][j], sy: 1.1, c: INK }); }
    if (good > 0) s.put("ring", 0, 1.12, 0.26, { s: 1.75 * (good < 1 ? 2.2 - 1.2 * out(good) : 1) });
    s.pop();
    const j = Math.min(n - 1, Math.floor(c)), q = c >= n ? 1 : c - j;
    const p = s.one({ x: -0.66, z: 0.45, ry: 0.9 - 0.5 * up, ...jump(((t - 2.2) * 1.3) % 1, t > 2.2 && t < 3.7 ? 0.2 : 0), L: up > 0 ? kf(up, [0, [0.16, 0.6, 0.6]], [1, [0.46, 1.1, 0.12]]) : [-0.02 + 0.2 * q, 0.86 - 0.2 * j, 0.62], R: up > 0 ? kf(up, [0, [-0.2, 0.3, 0.3]], [1, [-0.46, 1.1, 0.12]]) : [-0.22, 0.42, 0.4], hx: 0.05, ...(up > 0 ? face("happy", "open") : face("dot", "smile")) });
    if (up <= 0) s.on(p, "L", "pencil", 0.02, -0.1, 0.06, { rx: 0.7, rz: 0.4, s: 0.62 });
    glints(s, 0.72, 1.15, 0.4, seg(t, 2.1, 3), 1, 8);
    nay(s, -0.75, 2.75, t, 2.4);
  },
  // The table is laid for two.
  来る: (s, t) => {
    const low = seg(t, 1.9, 2.3), look = osc(t, 0.42);
    s.put("desk", 0.15, 0, 0.1, { s: 1.0 }).put("chair", -1.35, 0, -0.05, { ry: 1.3 }).put("chair", 1.55, 0, -0.05, { ry: -1.3 });
    for (const e of [-1, 1]) (s.put("cup", 0.15 + e * 0.42, 0.72, 0.15, { s: 1.0, c: e < 0 ? GREEN : PINK }), s.put("steam", 0.15 + e * 0.42, 1.0, 0.15, { s: (1 - 0.8 * low) * (1 + 0.1 * osc(t, 0.9)) }));
    clock(s, -2.45, -0.7, 0.45 + 0.14 * t, 1.7 * t, 0.92, 0.3);
    s.one({ ...seat(), x: -1.2, z: 0, y: 0.1, ry: 1.2, hy: low > 0 ? 0 : 0.3 * look - 0.1, hx: 0.26 * low, lean: 0.18 * low, L: low > 0 ? [0.12, 0.72, 0.5] : [0.2, 0.42, 0.5], R: [-0.16, 0.42, 0.5], ...(low > 0 ? face("sad", "wave") : face("dot", "o")) }, 1);
    if (low > 0) s.put("puff", -0.7 + 0.3 * seg(t, 2.4, 3.6), 1.25 + 0.2 * seg(t, 2.4, 3.6), 0.4, { s: 0.55 * Math.sin(seg(t, 2.4, 3.6) * 3.14) });
    nay(s, 1.5, 1.75, t, 1.9);
  },
  // With pleasure.
  断る: (s, t) => {
    const think = hump(t, 0.3, 1.2), took = seg(t, 1.35, 1.7), e = soft(took), joy = t > 1.8;
    const o = s.one({ x: 0.95, z: 0.05, ry: -0.85, lean: 0.16 * (1 - e), L: took < 1 ? [0.2, 0.4, 0.62] : [0.32, 0.2, 0.2], R: took < 1 ? [-0.2, 0.4, 0.62] : [-0.32, 0.2, 0.2], ...face("happy", "open") }, 1);
    const p = s.one({ x: -0.6 - 0.15 * e, z: 0.15, ry: 0.9 - 0.45 * e, hz: 0.14 * think, ...(joy ? jump(((t - 1.8) * 1.2) % 1, 0.18) : {}), L: kf(t, [1.0, [0.2, 0.3, 0.3]], [1.35, [0.2, 0.42, 0.66]], [1.7, [0.2, 0.36, 0.46]]), R: kf(t, [1.0, [-0.2, 0.3, 0.3]], [1.35, [-0.2, 0.42, 0.66]], [1.7, [-0.2, 0.36, 0.46]]), ...(t > 1.2 ? face("happy", "open") : face("side", "flat")) });
    s.on(took < 0.5 ? o : p, "both", "gift", 0, -0.12, 0.12, { s: 0.95, c: PINK });
    if (joy) s.put("heart", 0.22, 2.1 + 0.06 * osc(t, 1), 0.1, { s: 0.8 * pop(seg(t, 1.8, 2.1)) });
    nay(s, -1.0, 2.75, t, 1.9);
  },
  // Almost.
  忘れる: (s, t) => {
    const out1 = soft(seg(t, 0, 0.7)), hit = seg(t, 0.75, 0.95), back = soft(seg(t, 1.2, 1.85)), got = seg(t, 1.95, 2.15), up = soft(seg(t, 2.05, 2.4));
    s.put("bin", -1.35, 0, 0.3, { s: 0.82 });
    if (got <= 0) s.put("shut", -1.32, 0.16, 0.3, { rz: 0.14, s: 1.05, c: GOLD });
    const x = -0.75 + 1.7 * out1 - 1.6 * back, going = (out1 > 0 && out1 < 1) || (back > 0 && back < 1);
    const p = s.one({ ...(going ? walk(t * 1.9) : {}), x, z: 0.4, ry: back > 0 ? -1.1 + 1.45 * up : HALF - 0.35, y: 0.14 * hump(t, 0.75, 1.1), ...(got > 0 ? { L: [0.32, 0.1, 0.1] as P3, R: kf(up, [0, [-0.3, 0.6, 0.4]], [1, [-0.5, 1.02 + 0.04 * osc(t, 1.4), 0.24]]) } : {}), ...(got > 0 ? face("happy", "open") : hit > 0 ? face("wide", "o") : face("dot", "smile")) });
    if (hit > 0 && back <= 0) s.over(p, "bang", 0, 1.35, 0, { s: 0.85 * pop(hit) });
    if (got > 0) s.on(p, "R", "shut", 0, -0.55 + 0.25 * up, 0.02, { c: GOLD, s: 0.95, rz: 0.25 * up });
    glints(s, x - 0.45, 1.7, 0.6, seg(t, 2.1, 2.9), 0.6, 7);
    nay(s, x + 0.35, 2.55, t, 2.3);
  },
  // By hand; the other one may sleep.
  使う: (s, t) => {
    s.put("desk", 0.42, 0, 0.05, { s: 1.12 }).put("chair", -0.78, 0, -0.05, { ry: 1.3 }).put("laptop", 0.98, 0.76, -0.02, { ry: -0.9, s: 1.12 });
    const push = seg(t, 0.4, 0.8), j = Math.floor(t * 0.75) % 4, q = (t * 0.75) % 1;
    s.put("tome", 0.12, 0.76, 0.18, { s: 0.95, c: GOLD });
    const p = s.one({ ...seat(), x: -0.66, z: 0, y: 0.1, ry: 1.12, lean: 0.14, L: push > 0 ? [0.0 + 0.16 * q, 0.46 - 0.03 * j, 0.66] : [0.2, 0.42, 0.62], R: [-0.24, 0.4, 0.56], hx: 0.16, hy: t < 0.7 ? 0 : 0.05 * osc(t, 0.5), ...(push > 0 ? face("happy", "smile") : face("side", "flat")) });
    s.on(p, "L", "pencil", 0.02, 0, 0.04, { rx: 0.7, rz: 0.4, s: 0.55 });
    s.push(1.55, 0.55, 0); zeds(s, t, 0.7, 0.85); s.pop();
    nay(s, -0.55, 2.6, t, 1.2);
  },
  // Quiet, please.
  聞く: (s, t) => {
    const off1 = soft(seg(t, 0.8, 1.2)), hold = soft(seg(t, 1.3, 1.6)), b = osc(t, 1.1) * (1 - off1);
    s.put("stand", 1.15, 0, 0.1, { s: 0.95 });
    const p = s.one({ x: -0.55, z: 0.2, ry: 0.25 + 0.75 * hump(t, 0.7, 1.4) - 0.35 * hold, hz: 0.14 * b, L: hold > 0 ? [0.36, 0.98, 0.1] : off1 > 0 ? kf(off1, [0, [0.36, 1.0, 0.1]], [1, [0.3, 0.6, 0.72]]) : [0.52, 0.82, 0.05], R: hold > 0 ? [-0.36, 0.98, 0.1] : off1 > 0 ? kf(off1, [0, [-0.36, 1.0, 0.1]], [1, [-0.1, 0.6, 0.72]]) : [-0.52, 0.82, 0.05], hy: hold * 0.4 * osc(t, 1.2), ...(hold > 0 ? face("tight", "flat") : off1 > 0 ? face("side", "flat") : face("shut", "smile")) });
    if (off1 < 1) s.on(p, "head", "phones", 0.9 * off1, 0.42 + 0.25 * Math.sin(off1 * 3.14), 0.6 * off1, { c: BLUE });
    else s.put("phones", 1.15, 0.86, 0.1, { c: BLUE, s: 0.9, ry: -0.4 });
    if (off1 < 1) notes(s, -1.4, 1.6, 0.1, t, 2);
    else for (let i = 0; i < 3; i++) { const q = (t * 0.55 + i / 3) % 1; s.put("note", 1.15 + (i - 1) * 0.35 * (0.5 + q) - 0.5 * q, 1.25 + 0.95 * q, 0.1, { s: 0.85 * Math.sin(q * 3.14), rz: 0.24 * osc(t, 1, i * 0.4) }); }
    nay(s, -0.6, 2.6, t, 1.6);
  },
  // Tomorrow, perhaps.
  洗う: (s, t) => {
    const n = 7, see = seg(t, 0.3, 0.6), turn = soft(seg(t, 1.1, 1.5)), wob = 0.02 * osc(t, 0.9);
    s.put("tub", 0.85, 0, 0.1, { s: 0.98 }).put("water", 0.85, 0.52, 0.1, { s: 0.76 });
    for (let i = 0; i < n; i++) s.put("plate", 0.85 + wob * i + 0.05 * (i % 3) - 0.05, 0.62 + i * 0.1, 0.1, { s: 1.12, rx: -HALF + 0.08 * ((i % 3) - 1), rz: i });
    s.put("bowl", 0.9 + wob * n, 0.55 + n * 0.1, 0.1, { s: 1.0, rz: 0.1 + wob * 4 });
    const p = s.one({ x: -0.75, z: 0.25, ry: 1.0 - 1.35 * turn, hx: -0.1 * see * (1 - turn), L: [0.3, 0.3, 0.2], R: [-0.3, 0.3, 0.2], ...face(see > 0 ? "wide" : "dot", see > 0 ? "wave" : "flat"), ...(turn >= 1 ? NO(t, 1) : {}) });
    if (see > 0 && turn < 1) sweat(s, p, t, 1);
    nay(s, -0.8, 2.6, t, 1.5);
  },
  // Up it jumps, and the tea stays in its cup.
  驚く: (s, t) => {
    const out1 = pop(seg(t, 0.8, 1.05)), wob = Math.exp(-seg(t, 1.0, 3) * 4) * osc(t, 2.4), sip = hump(t, 1.7, 2.9);
    s.put("jack", 0.95, 0, 0, { s: 1.12, ry: -0.35 });
    if (out1 > 0) s.put("spring", 0.95, 0.45, 0, { sy: 0.95 * out1, s: 1, rz: 0.22 * wob }).put("clown", 0.95 - 0.22 * wob, 0.42 + 0.95 * out1, 0.02, { s: 1.15, ry: -0.35, rz: 0.3 * wob });
    s.put("cushion", -0.7, 0, 0.15, { c: BLUE });
    const p = s.one({ ...floor(0.42), x: -0.7, y: 0.12, z: 0.15, ry: 0.5, hy: 0.5 * hump(t, 1.15, 1.65), hx: -0.2 * sip, L: [0.11, 0.4 + 0.26 * sip, 0.46], R: [-0.11, 0.4 + 0.26 * sip, 0.46], ...(sip > 0.3 ? face("shut", "none") : face(t > 1.1 && t < 1.7 ? "side" : "dot", "flat")) });
    s.on(p, "both", "cup", 0, -0.12, 0, { s: 1.25, c: GREEN, rx: -0.7 * sip });
    if (sip < 0.4) s.on(p, "both", "steam", 0, 0.32, 0, { s: 0.9 + 0.1 * osc(t, 0.9) });
    nay(s, -0.75, 2.45, t, 1.7);
  },
  // Once more. And once more.
  諦める: (s, t) => {
    const n = 4, T = 0.85, i = Math.min(n - 1, Math.floor(t / T)), q = t / T - i, last = i === n - 1, h = [0.32, 0.42, 0.52, 0.72][i], y = q < 1 ? 4 * h * q * (1 - q) : 0, got = t > T * (n - 1) + T * 0.45, down = t > T * n, slip = i > 0 && i < n && !down && q < 0.16;
    s.put("bar", 0.55, 0, -0.35, { s: 0.92, sx: 0.6 });
    if (!got) s.rod([0.55, 2.66, -0.35], [0.55, 2.45, -0.35], 0.015, CREAM).put("fruit", 0.55, 2.02 + 0.02 * osc(t, 1), -0.35, { c: RED, s: 1.1 });
    const p = s.one({ x: 0.3 - 0.2 * soft(seg(t, T * n, T * n + 0.3)), z: 0.2, y: down ? 0 : y, sq: slip ? 0.88 : 1 + 0.06 * Math.min(1, y * 3), ry: down ? 0.15 : 0.45, ...(y > 0.08 ? { l: [0.14, 0.05, -0.12] as P3, r: [-0.14, 0.12, -0.2] as P3 } : {}), L: got ? [0.24, 1.22 - (down ? 0.1 : 0), 0.2] : [0.28, 0.6 + 1.3 * Math.min(0.5, y), 0.26], R: got ? [-0.24, 1.22 - (down ? 0.1 : 0), 0.2] : [-0.3, 0.45 + 0.6 * y, 0.1], hx: -0.3 * (down ? 0.3 : 1), ...(got ? face(down ? "star" : "happy", "open") : face("tight", y > 0.12 ? "shout" : "flat")) });
    if (got) { const [a, b] = [s.where(p, "L"), s.where(p, "R")]; s.put("fruit", (a[0] + b[0]) / 2, a[1] + 0.2, (a[2] + b[2]) / 2, { c: RED, s: 1.1 }); }
    else sweat(s, p, t, i + 1);
    if (!last && q < 0.3 && i > 0) smoke(s, 0.3, 0.02, 0.4, q / 0.3, 0.45, 5);
    if (down) glints(s, 0.1, 2.0, 0.5, seg(t, T * n, T * n + 0.8), 0.9, 9);
    nay(s, -1.35, 2.35, t, T * 1.6);
  },
  // It had thought to be feared.
  逃げる: (s, t) => {
    const come = soft(seg(t, 0.1, 1.0)), small = soft(seg(t, 1.9, 2.5)), stare = seg(t, 1.0, 1.25);
    s.put("ghost", -2.3 + 1.35 * come - 0.45 * small, 0.2 + 0.1 * osc(t, 1.1) - 0.1 * small, 0.1, { ry: 0.55, rz: -0.18 * come * (1 - small) + 0.1 * small, s: 1.22 - 0.5 * small });
    const p = s.one({ x: 0.75, z: 0.3, ry: -0.75, l: [0.17, 0, 0.05], r: [-0.17, 0, -0.05], lean: -0.05 + 0.14 * small, L: [0.44, 0.34, 0.12], R: [-0.44, 0.34, 0.12], hx: -0.08 + 0.1 * small, ...(small > 0.6 ? face("shut", "grin") : face(stare > 0 ? "angry" : "dot", "flat")) });
    if (small > 0.3) for (let i = 0; i < 2; i++) { const q = (t * 1.2 + i / 2) % 1; s.put("drop", -1.2 + (i ? 0.5 : -0.5) * (0.6 + 0.5 * q), 1.35 + 0.3 * q - 0.6 * q * q, 0.4, { s: 1.0 * Math.sin(q * 3.14) }); }
    void p;
    nay(s, 0.8, 2.55, t, 1.4);
  },
  // All day by the door.
  届く: (s, t) => {
    const low = seg(t, 2.0, 2.4), d = pop(seg(t, 0.4, 0.7));
    s.put("genkan", 1.8, 0, -0.55, { s: 0.92 });
    s.put("cushion", -0.35, 0, 0.35, { c: BLUE });
    clock(s, -2.3, -0.6, 0.4 + 0.15 * t, 1.8 * t, 0.92, 0.3);
    s.one({ ...floor(0.42), x: -0.35, y: 0.12, z: 0.35, ry: 0.75 - 0.35 * low, hx: 0.24 * low, lean: 0.12 + 0.14 * low, hz: 0.1 * osc(t, 0.4) * (1 - low), L: [0.1, 0.62, 0.46], R: [-0.1, 0.62, 0.46], ...(low > 0 ? face("sad", "wave") : face("dot", "o")) });
    for (const [x, y, r] of [[-0.62, 1.95, 0.34], [-0.82, 2.14, 0.48]] as const) s.put("puff", x, y, 0.1, { s: r * d });
    s.push(-1.45, 2.55, 0, d).put("cloud", 0, 0, 0, { s: 0.62, sx: 1.1 });
    s.put("crate", 0, -0.32, 0.1, { s: 0.55 * (1 - low), ry: 0.3 });
    if (low > 0) s.put("quest", 0, -0.02, 0.1, { s: 0.85 * pop(low) });
    s.pop();
    nay(s, 0.2, 2.45, t, 2.1);
  },
  // There he sits, and there it lies.
  働く: (s, t) => {
    const down = soft(seg(t, 0.9, 1.5)), nod = t < 0.9 ? 0.16 * Math.abs(osc(t, 0.9)) : 0;
    s.put("desk", 0, 0, 0.42, { s: 1.28 });
    for (let j = 0; j < 12; j++) s.put("sheet", -0.78, 0.9 + j * 0.05, 0.42, { rx: -HALF, rz: (j % 3) * 0.09 - 0.06, s: 0.72 });
    s.one({ x: 0.2, z: -0.3, y: 0.06, ry: 0.1, lean: 0.12 + 0.3 * down, hx: 0.12 + nod - 0.12 * down, hz: 0.85 * down, L: kf(down, [0, [0.3, 0.52, 0.5]], [1, [0.26, 0.56, 0.62]]), R: kf(down, [0, [-0.3, 0.52, 0.5]], [1, [-0.26, 0.56, 0.62]]), ...(down > 0 ? face("shut", "o") : face(osc(t, 0.9) > 0.3 ? "shut" : "sad", "flat")) });
    if (down > 0.7) (s.push(1.35, 0.75, 0.4), zeds(s, t, 0.9, 1.0), s.pop());
    clock(s, -1.6, -0.75, 0.75 + 0.1 * t, 1.2 * t, 0.92, 0.3);
    nay(s, -0.55, 2.65, t, 1.6);
  },
};
for (const [id, f] of Object.entries(NOT)) DEEDS[id].not = f;

type Turn = { lasts: (d: number, x: Deed) => number; f: (s: Show, x: Deed, t: number, d: number) => void };
// Until when it is best looked at, if somebody is gone by the end of it.
const play = (s: Show, x: Deed, t: number, d: number, stay = false) => { s.brace = hump(t, 0, 0.32); const e = d * (stay ? (x.stay ?? 1) : 1); x.f(s, clamp(Math.min(t, e) / d), Math.max(0, t)); s.brace = 0; };
// How much room it takes up from beginning to end: from where, to where, how high.
type Room = [from: number, to: number, high: number, pair: boolean, held: boolean];
const rooms = new Map<Deed, Room>();
const room = (s: Show, x: Deed): Room => {
  let r = rooms.get(x);
  if (!r) {
    const w = new Show(s.co), b = new THREE.Box3();
    w.start(new THREE.Matrix4());
    w.cast = s.cast;
    for (let i = 0; i <= 16; i++) (w.gauge = new THREE.Box3()), (w.t = (i / 16) * x.dur * (x.stay ?? 1)), x.f(w, (i / 16) * (x.stay ?? 1), w.t), b.union(w.gauge);
    w.held = false;
    x.f(w, x.from ?? 0, (x.from ?? 0) * x.dur);
    rooms.set(x, (r = [b.min.x, b.max.x, b.max.y, w.pair, w.held]));
  }
  return r;
};
// Into a place w wide and h high whose middle is at x: not larger than most, and no smaller than it has to be. In a cloud
// there is no floor, so there it hangs in the middle.
const into = (s: Show, d: Deed, x: number, z: number, w: number, h: number, most: number, hang = false): number => {
  const [a, b, top] = room(s, d), k = Math.min(most, w / (b - a), h / top);
  s.push(x - ((a + b) / 2) * k, hang ? 0.06 - (top * k) / 2 : 0, z, k);
  return top * k;
};
export const TURNS: Record<FormId, Turn> = {
  dic: { lasts: (d) => d + 1, f: (s, x, t, d) => { into(s, x, 0, 0, 7, 3.6, 1); play(s, x, t, d); s.pop(); } },
  // Before a paper screen, and a long bow when it is done.
  masu: { lasts: (d) => d * 0.8 + 2.5, f: (s, x, t, d) => {
    const e = 0.2 + d * 0.8, b = soft(seg(t, e, e + 0.35)) * (1 - soft(seg(t, e + 1.85, e + 2.2)));
    s.put("byobu", 0, 0, -1.45, { sx: 1.12 });
    if (b > 0) s.bend = bowing(b);
    into(s, x, 0, 0, 5.8, 3.4, 1);
    play(s, x, (t - 0.2) / 0.8, d, true);
    s.pop();
  } },
  // Done, and on to whatever comes next: out of the door.
  te: { lasts: (d) => d * 0.7 + 3.1, f: (s, x, t, d) => {
    const e = d * 0.7, q = t - e, wide = soft(seg(q, 0.75, 1.2)), X = 2.45, w = soft(seg(q, 0.25, 1.35)), out1 = seg(q, 1.35, 1.65);
    s.put("exit", X, 0, -0.3).push(X - 0.56, 0, -0.32, 1, 1.95 * wide).put("leaf2", 0, 0, 0).pop();
    s.drop = x.keep ? 0 : seg(q, 0, 0.15);
    const hands: P3[] = [];
    s.held = false;
    if (q > 0) s.seen = (r) => hands.push(s.of(r.bones[4]), s.of(r.bones[5]));
    if (q > 0.12) { s.empty = q > 0.15 && !x.keep; s.bend = (p) => { const a = soft(seg(q, 0.05, 0.3)), f = s.from(p.x, 0, p.z), near = s.from(0, 0, 0), k = (s.from(1, 0, 0)[0] - near[0]) * 0.86, to = s.from(X, 0.06 * out1, 0.42), out = Math.hypot(to[0] - p.x, to[2] - p.z); void f; return between(p, { ...UPRIGHT, ...walk((w * out) / 0.95, w > 0 && w < 1 ? 1 : 0), x: p.x + (to[0] - p.x) * w, z: p.z + (to[2] - p.z) * w + 0.5 * k * Math.sin(w * 3.14), y: to[1] * w, s: p.s + (k - p.s) * w, ry: out1 > 0 ? HALF - 1.3 * out1 : HALF - 0.25, red: 0, ...(out1 > 0 ? { L: [0.67, 1.08 + 0.12 * osc(t, 2), 0.16] as P3 } : {}), ...face("happy", "open") }, a); }; }
    into(s, x, -1.45, 0, 3.9, 3, 0.86);
    play(s, x, t / 0.7, d, true);
    s.pop();
    s.empty = false;
    s.seen = null;
    s.drop = 0;
    // What was in the hands is put away.
    if (s.held && !x.keep && hands.length) smoke(s, (hands[0][0] + hands[1][0]) / 2, (hands[0][1] + hands[1][1]) / 2 - 0.1, 0.45, seg(q, 0.03, 0.4), 0.3, 6);
  } },
  // It is a picture in an album now.
  ta: { lasts: (d) => d * 0.75 + 3, f: (s, x, t, d) => {
    const e = d * 0.75, q = t - e - 0.25;
    if (q > 0) s.t = d;
    into(s, x, 0, 0, 4.1, 2.75, 1);
    play(s, x, q > 0 ? d : t / 0.75, d, true);
    s.pop();
    if (q > 0) {
      const f = seg(q, 0, 0.34), y = 4.2 * (1 - f * f) + 0.22 * Math.sin(seg(q, 0.34, 0.6) * 3.14);
      s.past = 0.55 * seg(q, 0.24, 0.8);
      s.fresh = true;
      s.put("frame", 0, y, 1.15, { rz: 0.05 * Math.sin(q * 9) * (1 - seg(q, 0.3, 1.2)) }).put("tick", 1.95, 0.42, 1.25, { s: 1.25 * pop(seg(q, 0.75, 1)) });
      s.fresh = false;
    }
  } },
  // Begun, and then not: it all goes back to where it was, and the head says so.
  nai: { lasts: (d, x) => (x.not ? 5 : d * brink(x) + 3.4), f: (s, x, t, d) => {
    if (x.not) return x.not(s, t);
    // Up to the edge of it, a moment there, and back.
    const e = d * brink(x), q = t - e, no = soft(seg(q, 0.75, 1)), from = (x.from ?? 0) * d, u = q <= 0 ? t : e + (from - e) * soft(seg(q, 0.4, 0.85));
    s.brace = hump(t, 0, 0.3);
    if (q > 0.75 && !x.nay) s.bend = (p) => { const up = Math.abs(p.rx) < 0.5; return between(p, { ry: up ? p.ry * 0.5 : p.ry, hx: 0.04, hz: 0, hy: 0.46 * osc(q, 1.25) * seg(q, 0.8, 1), red: 0, ...face("shut", "flat") }, no); };
    let top = 0, at0 = 0;
    s.seen = (r) => { const h = s.of(r.bones[1]); (top = Math.max(top, h[1])), (at0 = h[0]); };
    into(s, x, 0, 0, 6.5, 3.4, 1);
    if (x.nay) (s.nay = Math.max(0, q)), x.f(s, clamp(Math.min(t, e) / d), t);
    else (s.quiet = q > 0.8), (s.t = u), x.f(s, clamp(u / d), u);
    s.pop();
    s.quiet = false;
    s.seen = null;
    s.nay = 0;
    s.t = t;
    const at = x.nay ? 0.5 : 0.8;
    if (q > at) s.put("not", clamp(at0 + 0.04, -2.4, 2.4), Math.max(2.35, top + 1.42), 0.3, { s: 0.98 * pop(seg(q, at, at + 0.25)), rz: 0.06 * osc(q, 1.25) });
  } },
  // Only in the head as yet.
  tai: { lasts: (d) => d + 1.6, f: (s, x, t, d) => {
    s.one({ x: -2.35, z: 0.45, s: 1.12, ry: 0.75, hx: -0.28, hz: 0.1 * osc(t, 0.45), y: 0.05 * Math.abs(osc(t, 0.9)), L: [0.05, 0.6, 0.42], R: [-0.05, 0.6, 0.42], ...face("star", "open") });
    const o = pop(seg(t, 0.25, 0.65));
    s.put("puff", -1.5, 1.95, 0.1, { s: 0.7 * pop(seg(t, 0.1, 0.3)) }).put("puff", -1.15, 2.15, 0, { s: 1.0 * pop(seg(t, 0.18, 0.4)) });
    s.push(0.95, 2.1 + 0.05 * osc(t, 0.4), 0, o).put("cloud", 0, 0.1, -0.75, { s: 1.4, sx: 1.12 });
    s.airy = true;
    into(s, x, 0, 0, 3.9, 2.05, 0.82, true);
    play(s, x, t - 0.6, d);
    s.pop().pop();
    s.airy = false;
    s.put("heart", -2.05 + 0.1 * osc(t, 0.5), 2.35 + 0.1 * osc(t, 0.8), 0.6, { s: 0.72 * o });
  } },
  // Look what I can do.
  pot: { lasts: (d) => d + 2.4, f: (s, x, t, d) => {
    const q = t - d - 0.1, e = soft(seg(q, 0, 0.3));
    if (q > 0) s.bend = (p) => between(p, { y: p.y + 0.36 * (hump(q, 0.05, 0.4) + 0.6 * hump(q, 0.5, 0.8)), ry: Math.abs(p.rx) > 0.5 ? p.ry : 0.2, hy: 0, hx: -0.1, red: 0, ...face("happy", "grin") }, e);
    const h = into(s, x, 0, 0, 6, 3.2, 1), over = clamp(h + 0.75, 2.75, 3.05);
    play(s, x, t, d, true);
    s.pop();
    for (let i = 0; i < 8; i++) { const u = (t * 0.45 + i / 8) % 1, a = i * 2.4; s.put("spark", Math.cos(a) * 1.9, 0.2 + u * 2.3, -0.75 + Math.sin(a) * 0.35, { s: 1.15 * Math.sin(u * 3.14), rz: u * 3 }); }
    const w = pop(seg(q, 0.15, 0.4));
    if (w > 0) { s.put("ring", 0, over, 0.7, { s: 1.75 * w }); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + 0.3 * q; s.put("dash", Math.cos(a) * 0.98, over + Math.sin(a) * 0.98, 0.65, { sx: 0.3 * w, sy: 1.7, rz: a }); } }
  } },
  // If. White paper, not true yet; and what would come of it.
  ba: { lasts: (d) => d + 2.8, f: (s, x, t, d) => {
    const q = t - d - 0.5, yes = seg(q, 0.35, 0.6);
    const p = s.one({ x: -2.55, z: 0.45, ry: 0.85, hz: yes > 0 ? 0 : 0.14 * osc(t, 0.4), y: 0.3 * hump(q, 0.5, 0.95), L: yes > 0 ? [0.42, 1.0, 0.2] : [0.1, 0.62, 0.46], R: yes > 0 ? [-0.42, 1.0, 0.2] : [-0.08, 0.3, 0.36], ...(yes > 0 ? face("star", "open") : face("dot", "o")) });
    if (yes <= 0) s.over(p, "quest", 0, 1.35 + 0.05 * osc(t, 0.8), 0, { s: 1.05 * pop(seg(t, 0.2, 0.45)), rz: 0.1 * osc(t, 0.5) });
    s.put("dotted", -0.25, 0, -0.95, { s: pop(seg(t, 0.25, 0.5)), sy: 0.9 });
    s.pale = 0.52;
    into(s, x, -0.25, -0.1, 3.1, 2.3, 0.86);
    play(s, x, t - 0.4, d, true);
    s.pop();
    s.pale = 0;
    s.put("arrow", 1.9 + 0.07 * osc(t, 1), 0.95, 0.45, { s: 0.95 * pop(seg(q, 0, 0.25)) });
    s.put("sprout", 2.92, 0, 0.3, { c: PINK, s: 2.4 * pop(yes) });
    glints(s, 2.92, 1.2, 0.5, seg(q, 0.4, 1.1), 1, 9);
  } },
  // Somebody else does it, and to me.
  pass: { lasts: (d) => d + 2.4, f: (s, x, t, d) => {
    if (x.pass) return void ((s.pair = true), x.pass(s, t));
    const mine = s.cast;
    if (room(s, x)[3]) {
      // It is done to somebody, and that is me now.
      s.cast = [RIVAL, mine[0], mine[2], mine[3]];
      into(s, x, 0, 0, 6.5, 3.4, 1);
      play(s, x, t - 0.2, d);
      s.pop();
      s.cast = mine;
      return;
    }
    s.pair = true;
    // It was mine: I had just come to it.
    const swap = 0.75, hop = seg(t, swap, swap + 0.5);
    let P: P3 = [0, 0, 0];
    if (hop < 1) {
      s.gauge = new THREE.Box3();
      s.seen = (r) => (P = s.of(r.root));
      into(s, x, 0.95, -0.05, 5, 3.2, 0.95);
      x.f(s, 0, 0);
      s.pop();
      s.gauge = s.seen = null;
    }
    if (t < swap) {
      into(s, x, 0.95, -0.05, 5, 3.2, 0.95);
      play(s, x, 0, d);
      s.pop();
      return;
    }
    if (hop < 1) {
      smoke(s, P[0], P[1] + 0.9, P[2] + 0.3, seg(t, swap - 0.02, swap + 0.42), 0.8, 10);
      const u = soft(hop);
      s.one({ x: P[0] + (-2.35 - P[0]) * u, z: P[2] + (0.55 - P[2]) * u, y: P[1] * (1 - u) + 2.6 * hop * (1 - hop), s: 1.05, ry: 0.85, rz: 0.35 * Math.sin(hop * 3.14), l: [0.14, 0.1, 0.2], r: [-0.14, 0.14, -0.1], L: [0.62, 0.95, 0.2], R: [-0.62, 0.95, 0.2], ...face("wide", "shout") });
    }
    const sob = osc(t, 2.6);
    if (hop >= 1) {
      const me = s.one({ x: -2.35, z: 0.55, s: 1.05, ry: 0.85, y: 0.03 * Math.abs(sob), L: [0.2, 0.62 + 0.06 * sob, 0.62], R: [-0.24, 0.56 - 0.06 * sob, 0.6], lean: 0.18, hx: -0.12, ...face("tight", "shout") });
      for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const q = (t * 1.3 + i / 4 + (e > 0 ? 0.12 : 0)) % 1; s.on(me, "head", "drop", e * (0.28 + 0.55 * q), 0.36 + 0.85 * q - 1.7 * q * q, 0.36, { s: 1.5 * (1 - 0.5 * q), rz: -e * (0.9 + 1.2 * q) }); }
    }
    s.cast = [RIVAL, mine[1], mine[2], mine[3]];
    into(s, x, 0.95, -0.05, 5, 3.2, 0.95);
    play(s, x, t - swap - 0.3, d);
    s.pop();
    s.cast = mine;
  } },
  // I point, and it gets done.
  caus: { lasts: (d) => d + 1.6, f: (s, x, t, d) => {
    s.pair = true;
    const mine = s.cast, w = osc(t, 1.4);
    s.put("crate", -2.45, 0, 0.1, { s: 0.95, ry: 0.2 });
    const me = s.one({ x: -2.45, y: 0.55, z: 0.15, ry: 0.95, lean: 0.08, L: [0.16, 0.72, 0.52], R: [-0.3, 0.56 + 0.08 * w, 0.84], hx: 0.05, ...face("angry", "shout") });
    s.on(me, "head", "mega", 0.02, 0.2, 0.52, { rx: -0.06 + 0.05 * w, s: 1.25 + 0.06 * Math.max(0, w), c: RED });
    if (w > 0) s.on(me, "head", "arcs", 0.02, 0.24, 1.42 + 0.1 * w, { ry: -HALF, s: 0.8 * w });
    // Not of their own will.
    let brow: Held | null = null;
    s.bend = (p) => ({ ...p, ...(p.eye === "happy" || p.eye === "star" || p.eye === "dot" ? { eye: "tight" as const } : {}), ...(p.mouth === "open" || p.mouth === "smile" || p.mouth === "grin" ? { mouth: "wave" as const } : {}) });
    s.seen = (r) => { brow ??= { r, look: mine[1] }; };
    s.cast = [mine[1], mine[2], mine[3], mine[0]];
    into(s, x, 1.05, 0, 4.8, 3, 0.86);
    play(s, x, t - 0.35, d);
    s.pop();
    s.cast = mine;
    s.bend = s.seen = null;
    if (brow) sweat(s, brow, t);
  } },
  // Now!
  imp: { lasts: (d) => d * 0.6 + 2.4, f: (s, x, t, d) => {
    const e = d * 0.6, q = t - 1.25, up = hump(t, 0.3, 0.72), at = 1 - soft(seg(t, 1.05, 1.25)), z = seg(t, 0.12, 0.3);
    s.empty = t < 1.15;
    if (t < 1.25) s.bend = (p) => between(p, { ...UPRIGHT, y: 0.5 * up, ry: 0.1, sq: 1 + 0.12 * up, L: [0.3, 0.02, 0], R: t > 0.72 ? [-0.3, 0.84, 0.3] : [-0.42, 0.5, 0.1], ...(t > 0.72 ? face("wide", "flat") : face("wide", "shout")) }, at);
    s.t = t * 1.7;
    into(s, x, 0.85, 0, 4.2, 3, 1);
    x.f(s, clamp(q / e), Math.max(0, q) * 1.7);
    s.pop();
    const o = z > 0 ? 1 + 0.9 * (1 - out(z)) : 0, j = 0.07 * Math.sin(t * 40) * (1 - seg(t, 0.3, 0.9));
    s.put("shout", -1.75 + j, 2.35, 0.75, { s: 1.15 * o, rz: 0.1 + 0.5 * j });
  } },
  // Together!
  vol: { lasts: (d) => d + 2.6, f: (s, x, t, d) => {
    const mine = s.cast, q = t - d - 0.9, in1 = hump(t, 0.05, 0.85), e = soft(seg(q, 0, 0.25)), up = x.low ? 0.1 : 0.42;
    // All to one place, where there is one to go to; or else each with their own.
    if (x.crew) s.crew = x.crew;
    s.joins = !!x.joins;
    const one = !!x.crew || s.joins;
    (one ? [0] : [0, -1, 1]).forEach((i, n) => {
      s.cast = [mine[n], mine[(n + 1) % 4], mine[(n + 2) % 4], mine[3]];
      s.bend = q > 0 ? (p) => between(p, { ry: Math.abs(p.rx) > 0.5 ? p.ry : 0.2, hy: 0, y: p.y + up * Math.abs(Math.sin(q * 5.2)) * (q < 1.2 ? 1 : 0), red: 0, ...face("happy", "shout") }, e) : in1 > 0 && n === 0 ? (p) => between(p, { ...UPRIGHT, ry: 0.1, L: [0.67, 1.06 + 0.15 * osc(t, 2.4), 0.24], ...face("happy", "shout") }, in1) : null;
      s.empty = n === 0 && in1 > 0.1;
      if (one) into(s, x, 0.45, 0, 5.4, 3.2, 0.9);
      else into(s, x, i * 2.5, n ? -0.6 : 0.45, 2.6, 2.8, 0.8);
      play(s, x, t - 0.8 - (n ? 0.1 * n : 0), d, true);
      s.pop();
    });
    s.bend = null;
    s.empty = false;
    s.crew = [];
    s.joins = false;
    s.cast = mine;
    if (q > 0) party(s, t, 3.2, 26);
  } },
  // Two things at once: with music in the ears, whatever else there is to do; or with a hoop, where that is what is done.
  ren: { lasts: (d) => d + 1.2, f: (s, x, t, d) => {
    const music = x !== DEEDS["聞く"], a = t * 8.5, b = osc(t, 1.35);
    let one: Rig | null = null;
    s.bend = (p) => ({ ...p, ...(music ? { hz: p.hz + 0.13 * b, tilt: p.tilt - 0.05 * b, y: p.y + (Math.abs(p.rx) > 0.5 ? 0 : 0.035 * Math.abs(b)) } : { x: p.x + 0.07 * Math.cos(a), z: p.z + 0.05 * Math.sin(a), tilt: p.tilt - 0.06 * Math.cos(a) }), ...(p.eye === "tight" || p.eye === "wide" ? {} : { eye: "happy" as const }) });
    s.seen = (r) => { one ??= r; };
    into(s, x, 0, 0, 6.5, 3.4, 1);
    play(s, x, t, d);
    s.pop();
    s.seen = null;
    if (!one) return;
    const h: Held = { r: one, look: s.cast[0] };
    if (music) { s.on(h, "head", "phones", 0, 0.42, 0, { c: RED }); for (let i = 0; i < 4; i++) { const q = (t * 0.5 + i / 4) % 1, e = i % 2 ? 1 : -1; s.over(h, "note", e * (0.72 + 0.55 * q), 0.5 + 0.75 * q, 0.1, { s: 1.0 * Math.sin(q * 3.14), rz: 0.25 * osc(t, 0.9, i * 0.4) }); } }
    else s.free("hoop", (one as Rig).bones[0].clone().multiply(trs(new THREE.Matrix4(), 0.12 * Math.cos(a + 1.6), 0.2, 0.12 * Math.sin(a + 1.6), -a * 0.5, 0.14 * Math.sin(a), 0.14 * Math.cos(a), 1)));
  } },
};

// ---- To be called from outside ----
const VERBS = Object.keys(DEEDS);
const far = (a: RGB, b: RGB) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
// Where nobody keeps a cap on.
const BARE = new Set(["寝る", "起きる", "入る", "洗う", "休む", "着る"]), CAP = 4;
const casts = new Map<string, Look[]>();
// Who plays it: always the same people for the same word, and no two of them alike.
export const castOf = (verb: string): Look[] => {
  let c = casts.get(verb);
  if (!c) {
    const n = VERBS.indexOf(verb) * 31 + 1, all = Array.from({ length: 30 }, (_, i) => lookOf(n + i));
    c = [BARE.has(verb) ? all.find((l) => l.cut !== CAP)! : all[0]];
    while (c.length < 4) {
      const unlike = (l: Look) => Math.min(...c!.map((o) => far(l.a, o.a) + (l.cut === o.cut ? 0 : 0.4)));
      c.push(all.reduce((p, q) => (unlike(q) > unlike(p) ? q : p)));
    }
    casts.set(verb, c);
  }
  return c;
};
export const lasts = (verb: string, form: FormId | null): number => (form && DEEDS[verb] ? TURNS[form].lasts(DEEDS[verb].dur, DEEDS[verb]) : 2.6);
// How far into it the picture is taken that says it best.
export const MOMENT: Record<string, number> = { 話す: 0.66, 片付ける: 0.3, 急ぐ: 0.3, 捨てる: 0.5, 降りる: 0.52, 届く: 0.6, 遊ぶ: 0.25, 決める: 0.62, 直す: 0.62, 作る: 0.74, 変える: 0.38, 返す: 0.3, 触る: 0.5, 続ける: 0.74, 諦める: 0.38, 辞める: 0.5 };
export const moment = (verb: string) => MOMENT[verb] ?? 0.86;
// t seconds into it. Without a form nobody knows what is wanted, and says so with the shoulders.
export const perform = (s: Show, base: THREE.Matrix4, verb: string, form: FormId | null, t: number) => {
  s.start(base);
  s.t = Math.max(0, t);
  s.cast = castOf(verb);
  const x = DEEDS[verb], f = form && FORM_IDS.includes(form) ? TURNS[form] : null;
  s.pair = !!x && room(s, x)[3];
  s.hero = s.cast[0];
  if (f && x) return f.f(s, x, s.t, x.dur);
  const q = soft(seg(t, 0.1, 0.35)), full = !!x && room(s, x)[4];
  // With empty hands the shoulders say it; whoever holds something lets it sink a little; who lies there only looks up.
  const low = (h: P3, e: 1 | -1): P3 => (h[1] < 0.3 ? h : [e * Math.max(0.2, e * h[0]), clamp(h[1] - 0.2, 0.2, 0.26), Math.max(0.36, h[2])]);
  const huh = (p: Pose): Pose => (Math.abs(p.rx) > 0.5 ? { ...p, ...face("wide", "o") } : between(p, { ry: p.ry * (full ? 0.55 : 0) + 0.1, lean: 0, hx: 0, hy: full ? -0.3 * p.ry : 0, hz: 0.2, y: p.y + 0.03, L: full ? low(p.L, 1) : [0.58, 0.4, 0.3], R: full ? low(p.R, -1) : [-0.58, 0.4, 0.3], red: 0, ...face("wide", q > 0.4 ? "flat" : "o") }, q));
  let me = null as Rig | null, top = 1.6;
  if (x) {
    // All is there as it was, and nothing is begun.
    s.bend = huh;
    s.quiet = true;
    s.seen = (r) => { me ??= r; top = Math.max(top, s.of(r.bones[1])[1]); };
    into(s, x, 0, 0, 6.5, 3.4, 1);
    s.t = 0;
    x.f(s, x.from ?? 0, (x.from ?? 0) * x.dur);
    s.pop();
    s.t = t;
    s.quiet = false;
    s.bend = s.seen = null;
  } else me = s.one({ ry: 0.1, L: [0.58, 0.4 * q, 0.3], R: [-0.58, 0.4 * q, 0.3], hz: 0.2 * q, ...face("wide", "flat") }).r;
  const at = me ? s.of(me.bones[1]) : [0, 0, 0];
  s.put("quest", clamp(at[0] + 0.12, -3, 3), Math.max(top, at[1]) + 1.05, 1, { s: 1.15 * pop(seg(t, 0.25, 0.5)), rz: 0.12 * osc(t, 0.7) });
};
