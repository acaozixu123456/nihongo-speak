// 庭. Home: one's own water early in the day. What was said right lies on it as lotus, open since this morning or still a bud;
// behind it the islands of those verbs, and Fuji.
import * as THREE from "three";
import type { FormId } from "../verbs-model";
import { Cranes, newBird, type Bird, type Bits } from "./crane";
import type { Engine } from "./engine";
import { castOf, Show } from "./geki";
import { Gunto, type Climate, type Plot } from "./gunto";
import { Hasu } from "./hasu";
import { Company, type Shapes } from "./kami";
import { mix, rgb, rng, type P3, type RGB } from "./kit";
import type { Season } from "./light";
import { Ryu } from "./ryu";
import { SHAPES } from "./tabi";

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const soft = (k: number) => k * k * (3 - 2 * k);
const seg = (x: number, a: number, b: number) => clamp((x - a) / (b - a));
const near = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
const osc = (t: number, hz: number, off = 0) => Math.sin((t * hz + off) * 6.283);

export type Bloom = { id: string; form: FormId; climate: Climate; age: number; day: string }; // age: 0 said today, 1 the last time before
const TIP: Record<Climate, RGB> = { haru: rgb(0xf27aa0), natsu: rgb(0x9ad0f0), aki: rgb(0xff8f62), fuyu: rgb(0xfafcff), kin: rgb(0xffdc78), fuji: rgb(0xb89cf4) };

// Everything is laid out as it is seen: so far to the right of the middle, so far off. The glass looks a little to the right of north.
const YAW = 0.15, EYE = 4.4;
const at = (x: number, d: number): [number, number] => [x * Math.cos(YAW) + d * Math.sin(YAW), x * Math.sin(YAW) - d * Math.cos(YAW)];
// The bend that leaves and flowers lie along, from the front to far out.
const BED: [number, number, number][] = [[2.6, 12.5, 1.6], [2.2, 17, 2.2], [3.4, 23, 2.8], [2.6, 31, 4], [-3.4, 41, 5], [-9, 54, 6], [-4, 72, 7], [9, 94, 8]];
const bed = (u: number): [number, number, number] => {
  const k = clamp(u, 0, 0.9999) * (BED.length - 1), i = Math.floor(k), f = k - i, a = BED[Math.max(0, i - 1)], b = BED[i], c = BED[i + 1], d = BED[Math.min(BED.length - 1, i + 2)];
  return [0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f ** 3)) as [number, number, number];
};
const ISLES = ([[-19, 88, 1], [20, 112, -1], [-2, 150, 1], [-46, 142, -1], [50, 178, 1], [-20, 205, -1]] as const).map(([x, d, flip]) => { const [X, Z] = at(x, d); return { x: X, z: Z, flip }; });
// The jetty: its end, and the way it points.
const END = at(-1.9, 21.5), WAY = Math.atan2(at(-1.9, 21.5)[0] - at(-5.6, 9)[0], at(-1.9, 21.5)[1] - at(-5.6, 9)[1]);
const JETTY = 22, HALF = 1.15;
const SITS = -1.75, CATS = -0.5; // which way they are turned, she over its edge, the cat along it
const hump = (x: number, a: number, b: number) => Math.sin(Math.PI * seg(x, a, b));
const PALE = rgb(0xe2b87e), WOOD = rgb(0xb98450), DARK = rgb(0x6a4636), RED = rgb(0xe0452a), WHITE = rgb(0xfffaf0), INK = rgb(0x33262a), FUR = rgb(0xfff6ea), GINGER = rgb(0xf0a050);
const MINE: Shapes = {
  ...SHAPES,
  jetty: (m) => {
    const R = m.rnd;
    for (let i = 0; i * 0.59 < JETTY - 0.4; i++) m.color(mix(PALE, WOOD, R() * 0.8)).box(HALF * 2 + (R() - 0.5) * 0.14, 0.14, 0.53, (R() - 0.5) * 0.08, 1.2 - 0.14, -0.3 - i * 0.59);
    m.color(DARK);
    m.box(HALF * 2 - 0.3, 0.04, JETTY - 0.4, 0, 1.03, -JETTY / 2); // under the planks, so that the water doesn't show every gap
    for (const x of [-0.85, 0.85]) m.box(0.18, 0.2, JETTY - 0.4, x, 0.86, -JETTY / 2);
    for (let i = 0; i < 6; i++) for (const e of [-1, 1]) {
      // The one beside her ends under the planks, or it would look like something her feet stand on.
      const z = -0.35 - i * 3.9, low = !i && e < 0, x = e * (low ? 0.85 : HALF + 0.12), top = low ? 1 : 1.75;
      m.color(DARK).stick([x, -2, z], [x, top, z], 0.15, 0.13, 7);
      if (!low) (m.color(WHITE).stick([x, top - 0.2, z], [x, top - 0.06, z], 0.145, 0.145, 7), m.color(RED).lump(x, top, z, 0.15, 0.08, 0, 1));
    }
    // A lantern on a bent post, at its end.
    const x = HALF + 0.12;
    m.color(DARK).stick([x, 1.6, -0.35], [x, 4.3, -0.35], 0.09, 0.07, 6).stick([x + 0.1, 4.1, -0.35], [x - 0.95, 4.35, -0.35], 0.06, 0.05, 5);
  },
  // It sits, and looks to where the jetty leads.
  cat: (m) => {
    m.color(FUR).lathe([[0.02, 0], [0.24, 0.02], [0.27, 0.16], [0.2, 0.36], [0.13, 0.5], [0.05, 0.56]], 9, { z: -0.04 });
    for (const e of [-1, 1]) m.color(FUR).stick([e * 0.08, 0.34, 0.12], [e * 0.085, 0.02, 0.19], 0.055, 0.045, 6).lump(e * 0.085, 0.03, 0.22, 0.055, 0.035, 0, 1);
    m.color(GINGER);
    const P: [number, number][] = [[0.276, 0.16], [0.206, 0.36], [0.136, 0.5]], on = (j: number, i: number): P3 => [Math.sin((i / 9) * 6.2832) * P[j][0], P[j][1], Math.cos((i / 9) * 6.2832) * P[j][0] - 0.04];
    for (const [j, i] of [[0, 4], [1, 4], [0, 5]]) m.quad(on(j, i), on(j, i + 1), on(j + 1, i + 1), on(j + 1, i));
  },
  catHead: (m) => {
    m.color(FUR).lathe([[0, -0.03], [0.1, -0.01], [0.175, 0.06], [0.2, 0.14], [0.175, 0.23], [0.1, 0.3], [0, 0.315]], 12).lump(0, 0.09, 0.15, 0.08, 0.055, 0, 1);
    for (const e of [-1, 1]) {
      m.color(e < 0 ? GINGER : FUR).tri([e * 0.05, 0.27, 0.02], [e * 0.19, 0.2, 0.02], [e * 0.15, 0.42, -0.01]).tri([e * 0.05, 0.27, -0.05], [e * 0.15, 0.42, -0.01], [e * 0.19, 0.2, -0.05]).tri([e * 0.05, 0.27, 0.02], [e * 0.15, 0.42, -0.01], [e * 0.05, 0.27, -0.05]).tri([e * 0.19, 0.2, 0.02], [e * 0.19, 0.2, -0.05], [e * 0.15, 0.42, -0.01]);
      m.color(INK).lump(e * 0.085, 0.16, 0.172, 0.022, 0.032, 0, 1);
    }
    m.color(rgb(0xf08a90)).lump(0, 0.115, 0.226, 0.018, 0.013, 0, 1);
    m.color(GINGER).lump(-0.09, 0.22, 0.03, 0.12, 0.09, 0, 1);
  },
};

// The darker the hour, the more they shine by themselves.
const SHINE: Partial<Record<Season, number>> = { tsuki: 2.1, yoi: 2.3, ake: 1.6, yuu: 1.15, asa: 1, hiru: 0.9 };
const NOTES = [62, 64, 67, 69, 71, 74, 76, 79, 81, 83, 86];
const SHOW = { first: 0.4, next: 2.5, gap: 0.24, wide: 2.3, back: 5.3 }; // when the first opens, when the others begin, one after the other; when the glass draws back, and when it is there
const ASKS = 4, WAITS = 9; // so many of the others wait in the morning to be asked and touched, each for so long
const WARM: Climate[] = ["haru", "aki", "kin", "fuji"];
const TELLS = 10; // so many in front say their word, by and by

export class Niwa {
  readonly gunto: Gunto;
  readonly hasu: Hasu;
  readonly blooms: Bloom[];
  // What says its word just now: since when, and for how long.
  readonly words = new Map<number, { t: number; for: number }>();
  private co: Company;
  private s: Show;
  private birds: Cranes;
  private ryu: Ryu | null = null; // the last dragon brought to life has its way round before the mountain
  private now = 0;
  private at0: number[] = []; // when each opens, or comes up
  // Those that open only when they are touched, and the one whose turn it is: its slip asks for the word.
  private shut: number[] = [];
  asking: number | null = null;
  private turnAt = SHOW.back + 0.5;
  private gaze: P3 | null = null; // where whoever sits there looks
  private look = 0;
  private catLook = 0;
  private hop = { girl: 9, cat: 9 }; // how long ago they were touched
  private idle = 3;
  constructor(private e: Engine, private bits: Bits, plots: Plot[], blooms: Bloom[], paper: THREE.Texture, private fx: (name: "unfold" | "gold" | "splash", k: number, rate: number, wait?: number) => void, private twang: (midi: number, vol: number) => void, private how: { fresh: boolean; risen: number; light: Season; dragons: number }) {
    this.gunto = new Gunto(e, plots.slice(0, ISLES.length), paper, bits, () => {}, ISLES.slice(0, plots.length));
    this.gunto.glass = (_, P, L) => this.glass(P, L);
    this.gunto.reach = 330;
    this.hasu = new Hasu(e);
    this.co = new Company(e, MINE, 4);
    this.s = new Show(this.co);
    this.birds = new Cranes(e, 12, paper, 1);
    this.gunto.group.add(this.hasu.group, this.co.group, this.birds.mesh);
    if (how.dragons > 0) {
      const r = (this.ryu = new Ryu(e));
      r.dye(how.dragons - 1);
      r.done.value = r.eye.value = 1;
      r.glow.value = 0.7;
      r.thin.value = 0.3;
      r.mesh.visible = true;
      // It has been flying for long: all of it already lies along its way.
      for (let k = 240; k > 0; k--) r.move(0.05, this.round(-k * 0.05), (q) => q);
      this.gunto.group.add(r.mesh);
    }
    // In front the open ones and the buds take turns; what is older lies farther out.
    const open = blooms.filter((b) => b.age === 1), first = open.findIndex((b) => WARM.includes(b.climate));
    if (first > 0) open.unshift(...open.splice(first, 1)); // the one that is seen from close by is a warm one
    const buds = blooms.filter((b) => b.age === 0), mixed: Bloom[] = [];
    for (let i = 0; i < Math.max(open.length, buds.length); i++) mixed.push(...open.slice(i, i + 1), ...buds.slice(i, i + 1));
    this.blooms = [...mixed, ...blooms.filter((b) => b.age > 1)];
    this.plant();
    let n = 0;
    const bud0 = buds.length - how.risen;
    this.blooms.forEach((b) => {
      this.at0.push(b.age === 1 ? (how.fresh ? (n ? SHOW.next + SHOW.gap * (n - 1) : SHOW.first) : -9) : b.age === 0 && buds.indexOf(b) >= bud0 ? (how.fresh ? SHOW.back + 0.4 : 0.7) + 0.42 * (buds.indexOf(b) - bud0) : -9);
      if (b.age === 1) n++;
    });
    if (how.fresh) this.shut = this.blooms.flatMap((b, i) => (i && b.age === 1 && b.form !== "dic" && i < TELLS ? [i] : [])).slice(0, ASKS);
    this.shut.forEach((i) => (this.at0[i] = Infinity));
  }
  private plant() {
    const R = rng(11), { flowers, pads } = this.hasu;
    // Whether that is far enough from the jetty: how far beside its line, and how far before its end.
    const clear = (x: number, z: number, r: number) => { const u = x - END[0], v = z - END[1], a = u * Math.sin(WAY) + v * Math.cos(WAY), b = u * Math.cos(WAY) - v * Math.sin(WAY); return a > r + 0.4 || Math.abs(b) > HALF + 0.3 + r; };
    // As they are seen from here, too, none is to stand right before another.
    const seen: [number, number, number][] = [];
    this.blooms.forEach((b, i) => {
      let p: [number, number, number, number, number] = [0, 0, 1, 0, 1], best = -9;
      for (let k = 0; k < 90; k++) {
        const u = 0.03 + (i / Math.max(15, this.blooms.length)) * 0.8 + R() * 0.07, [bx, bd, w] = bed(u), size = (1.02 + R() * 0.4) * (1 + 0.3 * u), x = bx + (R() - 0.5) * 2.1 * w, d = bd + (R() - 0.5) * 4;
        const [X, Z] = at(x, d), r = (size * 0.92) / d, sx = x / d, sy = -EYE / d + (0.7 * size) / d;
        if (!clear(X, Z, size)) continue;
        const room = Math.min(1, ...flowers.map((f) => Math.hypot(f.x - X, f.z - Z) / ((f.size + size) * 0.95)), ...seen.map(([a, b, q]) => Math.hypot(a - sx, (b - sy) * 1.7) / ((q + r) * 0.8))) - Math.max(0, Math.abs(sx) - 0.27) * 6;
        if (room > best) (best = room), (p = [X, Z, size, sx, d]);
        if (room >= 1) break;
      }
      seen.push([p[3], (-EYE + 0.7 * p[2]) / p[4], (p[2] * 0.92) / p[4]]);
      flowers.push({ x: p[0], z: p[1], size: p[2], yaw: R() * 6, open: 0, glow: 0.3, c: TIP[b.climate], up: 1, sway: 0 });
    });
    for (let i = 0; i < 420 && pads.length < 200; i++) {
      const u = R() ** 1.15, [x, d, w] = bed(u), size = (0.7 + R() * 0.75) * (1 + 0.5 * u), up = R() < 0.2 ? 0.4 + R() * 0.8 : 0, [X, Z] = at(x + (R() + R() - 1) * 1.7 * w, d + (R() - 0.5) * 6);
      if (!clear(X, Z, size) || (up && d < 19) || pads.some((p) => Math.hypot(p.x - X, p.z - Z) < (p.size + size) * (up || p.up ? 0.6 : 0.9)) || (up && flowers.some((f) => Math.hypot(f.x - X, f.z - Z) < f.size * 0.9 + size))) continue;
      // A stalk comes up through the slit of a leaf, never through the leaf.
      const through = up ? [] : flowers.filter((f) => Math.hypot(f.x - X, f.z - Z) < size + 0.1), stalk = through[0];
      if (through.length > 1 || (stalk && Math.hypot(stalk.x - X, stalk.z - Z) < size * 0.45)) continue;
      pads.push({ x: X, z: Z, size, yaw: stalk ? Math.atan2(Z - stalk.z, stalk.x - X) : R() * 6.28, up, cup: up ? 0.42 + R() * 0.4 : 0, tone: R() });
    }
  }
  // One that was shut opens, and its word is there.
  private open(i: number) {
    this.at0[i] = this.now;
    this.shut = this.shut.filter((k) => k !== i);
    if (this.asking === i) this.asking = null;
    this.turnAt = this.now + 2.7;
    this.words.clear();
    this.words.set(i, { t: this.now, for: 2.5 });
  }
  // It is touched: it nods, and says its word.
  touch(i: number): Bloom {
    if (this.shut.includes(i)) this.open(i);
    const f = this.hasu.flowers[i], b = this.blooms[i], bud = b.age === 0;
    f.sway = 1;
    this.words.clear();
    this.words.set(i, { t: this.now, for: 2.4 });
    this.idle = 4;
    this.gaze = [f.x, 1, f.z];
    this.spark(i, bud ? 14 : 34);
    this.twang(NOTES[i % NOTES.length], 0.5);
    return b;
  }
  private spark(i: number, n: number) {
    const f = this.hasu.flowers[i], c = f.c;
    this.bits.burst([f.x, 0.9 * f.size, f.z], n, 2.6, [1, 0.86, 0.5], { kind: 1, size: 0.07 * f.size, life: 1.1, k: 1.5, r: 0.3 * f.size, v: [0, 1.9, 0] });
    this.bits.burst([f.x, 0.9 * f.size, f.z], Math.round(n / 3), 1.7, [c[0], c[1], c[2]], { kind: 0, size: 0.11 * f.size, life: 1.7, k: 1.2, r: 0.4 * f.size, v: [0, 1.5, 0] });
    this.e.ripple(f.x, f.z, 0.7);
  }
  // What is there on the page: a flower, or one of the two on the jetty.
  hit(px: number, py: number): number | "girl" | "cat" | null {
    let best: number | "girl" | "cat" | null = null, d0 = 1;
    const on = (p: P3, r: number, who: number | "girl" | "cat") => {
      const [x, y, k] = this.spot(p), d = Math.hypot((px - x) * innerWidth, (py - y) * innerHeight) / Math.max(24, r * k);
      if (d < d0) (d0 = d), (best = who);
    };
    this.hasu.flowers.forEach((f, i) => on([f.x, 0.95 * f.size, f.z], f.size * 0.95, i));
    // The slip that asks may be touched as well as its flower.
    const ask = this.asking === null ? null : this.hasu.flowers[this.asking];
    if (ask) on([ask.x, 1.9 * ask.size, ask.z], ask.size * 1.1, this.asking!);
    on(this.world([-HALF, 2.3, -1.7]), 1.2, "girl");
    on(this.world([0.35, 1.7, -4.2]), 0.8, "cat");
    return best;
  }
  pat(who: "girl" | "cat") {
    this.hop[who] = 0;
    this.gaze = null;
    this.twang(who === "cat" ? 88 : 79, 0.3);
  }
  private world(p: P3): P3 {
    const c = Math.cos(WAY), s = Math.sin(WAY);
    return [END[0] + p[0] * c + p[2] * s, p[1], END[1] - p[0] * s + p[2] * c];
  }
  // Where that is on the page, 0 to 1 each way, and how many points one unit is long there.
  spot(p: P3): [number, number, number] {
    const c = this.e.cam, v = new THREE.Vector3(...p).applyMatrix4(c.matrixWorldInverse), z = -v.z;
    v.applyMatrix4(c.projectionMatrix);
    return [v.x / 2 + 0.5, 0.5 - v.y / 2, (c.projectionMatrix.elements[5] * innerHeight) / 2 / Math.max(0.1, z)];
  }
  // Over a flower, and how much of its word is there.
  word(i: number): { x: number; y: number; k: number; big: number } | null {
    const w = this.words.get(i), f = this.hasu.flowers[i];
    if (!w) return null;
    const q = this.now - w.t, [x, y, u] = this.spot([f.x, (0.5 + 1.02 - 0.16 * f.open) * f.size, f.z]);
    return { x, y, k: soft(seg(q, 0, 0.35)) * (1 - soft(seg(q, w.for - 0.45, w.for))), big: u * f.size };
  }
  get done() {
    return !this.how.fresh || this.now > SHOW.back;
  }
  step(dt: number) {
    const was = this.now, t = (this.now += dt), hit = (at: number) => was < at && t >= at;
    let k = 0;
    this.hasu.flowers.forEach((f, i) => {
      const b = this.blooms[i], q = t - this.at0[i], front = k++ < TELLS;
      f.sway *= Math.exp(-2.6 * dt);
      if (b.age === 1) {
        const u = seg(q, 0, i ? 1.9 : 2.3);
        f.open = (i ? 1.03 : 1.1) * (0.5 * soft(u) + 0.5 * (1 - (1 - u) ** 2));
        f.glow = 0.26 + 0.42 * Math.sin(Math.PI * seg(q, 0, 2.6)) + 0.2 * f.sway + (this.asking === i ? 0.22 + 0.16 * osc(t - this.turnAt, 0.8) : 0);
        if (hit(this.at0[i] + (i ? 0.35 : 0.7))) {
          this.spark(i, i ? 16 : 40);
          this.fx("unfold", i ? 0.12 : 0.4, 1.2);
          this.twang(NOTES[i % NOTES.length], i ? 0.26 : 0.5);
          this.gaze = [f.x, 1, f.z];
          if (!i) this.words.set(i, { t: t + 0.15, for: 2.6 });
        }
      } else if (b.age === 0) {
        f.up = 1 + 2.2 * (seg(q, 0, 0.8) - 1) ** 3 + 1.2 * (seg(q, 0, 0.8) - 1) ** 2;
        f.open = 0.03 + 0.05 * f.sway;
        f.glow = 0.42 + 0.1 * osc(t, 0.16, i * 0.21) + 0.3 * f.sway;
        if (hit(this.at0[i])) (this.e.ripple(f.x, f.z, 1.5), this.fx("splash", 0.12, 1.5));
        if (hit(this.at0[i] + 0.5)) (this.spark(i, 12), this.twang(NOTES[i % NOTES.length], 0.3), (this.gaze = [f.x, 1, f.z]), front && !this.shut.length && k % 3 === 1 && (this.words.clear(), this.words.set(i, { t, for: 1.6 })));
      } else {
        f.open = b.age === 2 ? 1.28 : 1.5;
        f.glow = 0.16 + 0.2 * f.sway;
      }
      f.glow = Math.min(1.1, f.glow * (SHINE[this.how.light] ?? 1));
    });
    // In the morning one after the other asks for its word. Left alone, it opens after a while.
    if (this.asking !== null && t - this.turnAt > WAITS) this.open(this.asking);
    if (this.asking === null && this.shut.length && t > this.turnAt) {
      const f = this.hasu.flowers[(this.asking = this.shut[0])];
      this.turnAt = t;
      this.words.clear();
      this.words.set(this.asking, { t, for: 99 });
      this.gaze = [f.x, 1, f.z];
      f.sway = 0.6;
    }
    // Now and then one of those in front says its word by itself.
    for (const [i, w] of this.words) if (t - w.t > w.for) this.words.delete(i);
    if (this.done && !this.shut.length && !this.words.size && (this.idle -= dt) < 0) {
      const n = Math.min(TELLS, this.blooms.length);
      this.idle = 2.6;
      if (n) (this.turn = (this.turn + 4) % n), this.words.set(this.turn, { t, for: 2.6 }), (this.gaze = [this.hasu.flowers[this.turn].x, 1, this.hasu.flowers[this.turn].z]);
    }
    this.hop.girl += dt;
    this.hop.cat += dt;
    this.hasu.draw();
    this.draw(dt);
    this.gunto.step(dt);
  }
  private turn = -1;
  private draw(dt: number) {
    const { s, co } = this, t = this.now;
    // How far round from the way they sit: she looks over the water beside the jetty, the cat along it.
    const to = (x: number, z: number, ry: number) => {
      if (!this.gaze) return 0;
      const p = this.world([x, 0, z]), a = Math.atan2(this.gaze[0] - p[0], this.gaze[2] - p[2]) - WAY - ry;
      return clamp(Math.atan2(Math.sin(a), Math.cos(a)), -0.95, 0.95);
    };
    this.look = near(this.look, this.hop.girl < 2 ? -0.9 : to(-HALF, -1.7, SITS), 3.2, dt);
    this.catLook = near(this.catLook, this.hop.cat < 1.6 ? -1.6 : to(0.35, -4.2, CATS), 5, dt);
    co.begin();
    s.t = t;
    s.cast = [castOf("行く")[0]];
    s.start(new THREE.Matrix4().makeRotationY(WAY).setPosition(END[0], 0, END[1]));
    s.put("jetty", 0, 0, 0).put("lampion", HALF - 0.75, 4.28, -0.35, { s: 1.5, rz: 0.06 * osc(t, 0.23) });
    // She sits on its edge, and her feet swing over the water. When she is called she waves.
    const kick = 0.1 * osc(t, 0.36), hi = seg(this.hop.girl, 0, 0.25) * (1 - seg(this.hop.girl, 1.5, 1.9)), wave = 0.16 * osc(t, 2.2) * hi;
    s.one({
      x: -HALF + 0.12, y: 1.13, z: -1.7, s: 1.5, ry: SITS, hip: 0.4, lean: -0.08 + 0.05 * hi, l: [0.13, -0.3 + kick, 0.46], r: [-0.13, -0.3 - kick, 0.46],
      L: [0.36 + 0.12 * hi + wave, 0.1 + 0.95 * hi, -0.16 + 0.26 * hi], R: [-0.36, 0.1, -0.16], hy: this.look, hx: -0.04, hz: 0.05 * osc(t, 0.11), eye: hi > 0.5 ? "happy" : "dot", mouth: hi > 0.5 ? "open" : "smile",
    });
    // And the cat behind her.
    const up = this.hop.cat, jump = up < 0.5 ? 4 * (up / 0.5) * (1 - up / 0.5) : 0;
    s.push(0.35, 1.2 + 0.7 * jump, -4.2, 1.5, CATS).put("cat", 0, 0, 0, { sy: 1 + 0.02 * osc(t, 0.4) - 0.1 * hump(up, 0.5, 0.72) }).put("catHead", 0, 0.5, 0.03, { ry: this.catLook, rz: 0.06 * osc(t, 0.13), rx: 0.04 * osc(t, 0.09) });
    let p: P3 = [0.04, 0.06, -0.24];
    for (let i = 0; i < 8; i++) {
      const a = i * 0.36 + 0.24 * osc(t, 0.3, -i * 0.07) * (i / 7), q: P3 = [p[0] + 0.09 * Math.sin(a) * (i < 5 ? 1 : 0.4), p[1] + (i > 4 ? 0.055 : 0), p[2] - 0.09 * Math.cos(a) * (i < 5 ? 1 : 0.3)];
      s.rod(p, q, 0.045 - i * 0.002, i > 5 ? FUR : GINGER);
      p = q;
    }
    s.pop();
    co.end();
    this.birds.draw(this.flock());
    this.ryu?.move(dt, this.round(t), (q) => q);
  }
  // Some of the cranes go over in a line.
  private round(t: number): P3 {
    // A leaning ring in the sky to the left, where the title isn't; it winds as it goes.
    const a = 1.2 + t * 0.2, r = 1 + 0.13 * Math.sin(a * 5), [x, z] = at(-21 + 24 * r * Math.cos(a), 196 - 22 * Math.sin(a));
    return [x, 43 + 11 * r * Math.sin(a), z];
  }
  private flock(): Bird[] {
    const t = this.now, q = (t * 0.018 + 0.42) % 1, out: Bird[] = [];
    for (let i = 0; i < 7; i++) {
      const e = i % 2 ? 1 : -1, r = Math.ceil(i / 2), [x, z] = at(-48 + 96 * q - r * 3.4, 74 + e * r * 2.6);
      out.push(newBird({ x, y: 6 + 1.6 * Math.sin(q * 6) + 0.5 * osc(t, 0.2, i * 0.2) - 0.3 * r, z, size: 1.3, yaw: YAW - Math.PI / 2, beat: t * 5 + i * 0.7, glow: 0.2 }));
    }
    return out;
  }
  private glass(P: THREE.Vector3, L: THREE.Vector3) {
    const t = this.now, yaw = YAW + 0.02 * Math.sin(t * 0.17), [x, z] = at(0.9 * Math.sin(t * 0.13), 0);
    P.set(x, EYE, z);
    L.set(x + 40 * Math.sin(yaw), EYE - 5.6, z - 40 * Math.cos(yaw));
    // In the morning first close to the one that opens before all others.
    const f = this.hasu.flowers[0];
    if (this.how.fresh && f && t < SHOW.back) {
      const q = 1 - soft(seg(t, SHOW.wide, SHOW.back)), a = -0.06 - 0.09 * t, d = f.size * (4.4 - 0.35 * t), up = f.size * (1.6 + 1.1 * soft(seg(t, 0.9, 3))); // it rises, to look into it
      P.lerp(new THREE.Vector3(f.x + Math.sin(a - YAW) * d, up, f.z + Math.cos(a - YAW) * d), q);
      L.lerp(new THREE.Vector3(f.x, f.size * 0.7, f.z), q);
    }
    return 0;
  }
  destroy() {
    this.co.destroy();
    this.hasu.destroy();
    (this.ryu?.mesh.material as THREE.Material | undefined)?.dispose();
    this.birds.mesh.geometry.dispose();
    (this.birds.mesh.material as THREE.Material).dispose();
    this.gunto.destroy();
  }
}
