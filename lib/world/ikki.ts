// 一気呵成: three towers in a lake, near, further and far away, and the further the larger, so that in the picture they stand
// side by side like the three columns of a page. A tap in each, from the left to the right, and a thread of light goes in at
// one window and out to the next; with the third the crane flies all of it in one breath, the glass close behind it, and
// where it comes out the next three are already coming up.
import * as THREE from "three";
import type { Pane } from "@/lib/verbs-model";
import { blend, ease, Thread, type Eye } from "./breath";
import type { Engine } from "./engine";
import { ALL, FIVE, paneW } from "./forms";
import { PANE, SILL } from "./hall";
import type { P3 } from "./kit";
import type { Country } from "./land";
import { Rack, type Labels } from "./tower";

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const near = (x: number, to: number, k: number, dt: number) => to + (x - to) * Math.exp(-k * dt);
const turned = (a: number, to: number, k: number, dt: number) => a + Math.atan2(Math.sin(to - a), Math.cos(to - a)) * (1 - Math.exp(-k * dt));

// ---- How they stand ----
export const COLUMN = FIVE.map((s) => s.key).reverse(); // from the top down
const EYE = 7; // how high the glass is over the water
const FAR = [1, 1.6, 2.5, 3.6]; // how far off, the first being one
const LOOKS = [1.04, 0.94, 0.86, 0.74]; // and how large in the picture
const BENT = [-0.1, 0.24, 0.36, 0.42]; // which way the halls run, to the right of straight on: as the line comes to them
const SLIM = 0.72; // three in a row have to be slender
const TOP = FIVE[4].y0 + SILL + PANE + 0.3; // the highest window, in metres of the first of them
const OVER = 20.2; // what they need of the picture over the horizon, in the same

class Spire extends Rack {
  g = 1;
  way = 0; // the way its halls run: to the right of north
  place() {
    const g = this.g || 1, wide = SLIM * g;
    this.spots.forEach((p) => p.value.set(-FIVE[0].cx, 0, p.value.z, 0));
    ALL.forEach((s, i) => {
      this.iAt.setX(i, 0);
      this.iSize.setW(i, 0);
      this.seats[s.key] = { x: 0, y: (s.y0 + SILL + PANE / 2) * g, z: (s.w / 2) * wide, w: paneW(s) * wide, h: PANE * g, y0: s.y0 * g, back: (-s.w / 2) * wide };
    });
    this.eye = EYE;
    this.span = { left: -6, right: 6, top: 28, win: TOP };
    this.iAt.needsUpdate = this.iSize.needsUpdate = true;
  }
  // at: where on the water; way: how its halls run; g: how large.
  stand(at: P3, way: number, g: number, labels: Labels, c: Country) {
    this.g = g;
    this.way = way;
    this.slim = SLIM;
    this.place();
    this.set(-at[2], labels, COLUMN, false, { c, quick: true });
    this.at.set(at[0], 0, at[2]);
    this.pos.value.set(at[0], 0, at[2], g - 1);
    this.turn.value.set(Math.cos(way) * SLIM * g, -Math.sin(way) * SLIM * g);
  }
  // How brightly it burns: it is asked, it will be, it has been.
  burns(k: number, dt: number) {
    this.glow = near(this.glow, k, 9, dt);
    this.dimmed((1 - this.glow) * 0.95);
    this.lamp.value = 0.25 + 0.75 * this.glow;
  }
  glow = 0;
}

// ---- A line through the air ----
type Knot = [p: P3, d: P3];
const plus = (a: P3, d: P3, k: number): P3 => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k];
const apart = (a: P3, b: P3) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
class Course {
  private pts: P3[] = [];
  private to: number[] = [0];
  readonly marks: number[] = [0]; // how far along each knot is
  constructor(k: Knot[]) {
    this.pts.push(k[0][0]);
    for (let i = 0; i + 1 < k.length; i++) {
      const [a, da] = k[i], [b, db] = k[i + 1], L = apart(a, b), N = clamp(Math.ceil(L / 1.4), 3, 48);
      for (let j = 1; j <= N; j++) {
        const u = j / N, u2 = u * u, u3 = u2 * u, h0 = 2 * u3 - 3 * u2 + 1, h1 = u3 - 2 * u2 + u, h2 = 3 * u2 - 2 * u3, h3 = u3 - u2;
        const p = [0, 1, 2].map((q) => h0 * a[q] + h1 * L * da[q] + h2 * b[q] + h3 * L * db[q]) as P3;
        this.to.push(this.to.at(-1)! + apart(this.pts.at(-1)!, p));
        this.pts.push(p);
      }
      this.marks.push(this.to.at(-1)!);
    }
  }
  get long() {
    return this.to.at(-1)!;
  }
  at(s: number): P3 {
    const T = this.to, n = T.length - 1;
    if (s <= 0) return this.pts[0];
    if (s >= T[n]) return plus(this.pts[n], [this.pts[n][0] - this.pts[n - 1][0], this.pts[n][1] - this.pts[n - 1][1], this.pts[n][2] - this.pts[n - 1][2]].map((x) => x / Math.max(1e-6, T[n] - T[n - 1])) as P3, s - T[n]);
    let a = 0, b = n;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (T[m] <= s) a = m;
      else b = m;
    }
    const u = (s - T[a]) / Math.max(1e-6, T[b] - T[a]), p = this.pts[a], q = this.pts[b];
    return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u];
  }
}
// So far along at such times, always on, and without a jolt in between. out: how fast it is at the end.
class Pace {
  private v: number[];
  constructor(readonly t: number[], readonly s: number[], from = 0, out = 0) {
    const n = t.length, m = t.slice(1).map((x, i) => (s[i + 1] - s[i]) / Math.max(1e-3, x - t[i]));
    this.v = t.map((_, i) => (i === 0 ? Math.min(from, 3 * m[0]) : i === n - 1 ? Math.min(out, 3 * m[n - 2]) : (2 * m[i - 1] * m[i]) / Math.max(1e-6, m[i - 1] + m[i])));
  }
  get end() {
    return this.t.at(-1)!;
  }
  at(x: number): number {
    const { t, s, v } = this, n = t.length - 1;
    if (x <= t[0]) return s[0];
    if (x >= t[n]) return s[n] + v[n] * (x - t[n]);
    let i = 0;
    while (t[i + 1] < x) i++;
    const T = t[i + 1] - t[i], u = (x - t[i]) / T, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * s[i] + (u3 - 2 * u2 + u) * T * v[i] + (3 * u2 - 2 * u3) * s[i + 1] + (u3 - u2) * T * v[i + 1];
  }
}

export type Host = {
  e: Engine;
  world: (s: number, x: number, y: number) => P3;
  c: Country; // whose towers they are
  torn: (p: P3, r: Rack, k: Pane, i: number, last: boolean) => void;
  rises: (p: P3) => void;
};
export type Page = { W: number; H: number; sheet: number; tan: number; fov: number; slide: number };
type Set3 = { list: Labels[]; s: number; yaw: number; towers: Spire[]; keys: Pane[]; right: P3; ahead: P3; o: P3 };
type Ride = { crane: Course; cp: Pace; glass: Course; gp: Pace; from: Eye; t: number; hits: number[]; n: number; to: number }; // to: which set it ends before; one more than there are: out

export class Ikki {
  eye: Eye;
  p: P3; // the crane
  gone = false;
  beyond = 0; // how far along the way it comes out at the end
  private sets: Set3[] = [];
  private pool: Spire[] = [];
  private i = 0;
  private ride: Ride | null = null;
  private thread: Thread;
  private tip = 0;
  private sheet = 0;
  private tapped = -9;
  private now = 0;
  private yaw = 0;
  private pitch = 0;
  private roll = 0;
  private lean = 0;
  private begun = false;
  private p0: P3;
  // words: what the towers of each word say. from: the glass as it is; crane: where that is.
  constructor(private h: Host, private words: Labels[][], start: number, from: Eye, crane: P3) {
    this.eye = from;
    this.p = this.p0 = crane;
    this.start = start;
    this.yaw = from.yaw;
    this.pitch = from.pitch;
    this.thread = new Thread(h.e);
    h.e.scene.add(this.thread.group);
  }
  private start: number;
  get rack(): Spire | null {
    const q = this.sets[this.i];
    return q ? (q.towers[Math.min(q.keys.length, q.towers.length - 1)] ?? null) : null;
  }
  get flying() {
    return !!this.ride;
  }
  // The windows can be read and one is asked for.
  get legible() {
    const q = this.sets[this.i], r = this.ride;
    if (!q?.towers.length || q.keys.length >= q.towers.length || this.now < this.tapped + 0.12) return false;
    return q.towers[0].up > 0.92 && (!r || (r.to === this.i && r.t > r.gp.end - 0.16));
  }
  get still() {
    return this.legible && !this.ride;
  }
  private focal(p: Page) {
    return p.H / 2 / p.tan;
  }
  // Pixels to a metre at the first of them, and where the horizon is.
  private laid(p: Page) {
    const wide = p.W > p.H, top = wide ? p.H * 0.07 : this.sheet + 12, low = p.H - (wide ? 70 : clamp(p.H * 0.112, 68, 90)), per = (low - top) / (OVER + EYE);
    return { per, sea: top + OVER * per, wide };
  }
  private set3(j: number, s: number): Set3 {
    const [x0, y0, z0] = this.h.world(s, 0, 0), [x1, , z1] = this.h.world(s + 1, 0, 0), yaw = Math.atan2(x1 - x0, z0 - z1);
    return { list: this.words[j], s, yaw, towers: [], keys: [], o: [x0, y0, z0], ahead: [Math.sin(yaw), 0, -Math.cos(yaw)], right: [Math.cos(yaw), 0, Math.sin(yaw)] };
  }
  private in(q: Set3, x: number, d: number, y: number): P3 {
    const p = plus(plus(q.o, q.right, x), q.ahead, d);
    return [p[0], y, p[2]];
  }
  // They come up.
  private raise(j: number, page: Page) {
    const q = this.sets[j], { per, wide } = this.laid(page), f = this.focal(page), d0 = f / per, n = q.list.length;
    const pitch = Math.min((page.W / (n + 0.12)) * (wide ? 0.62 : 1), 8.3 * per * (n > 3 ? 0.9 : 1));
    q.towers = q.list.map((labels, i) => {
      let r = this.pool.find((t) => !this.sets.some((o) => o.towers.includes(t)) && !t.group.visible);
      if (!r) (this.pool.push((r = new Spire(this.h.e))), this.h.e.scene.add(r.group));
      const d = FAR[i] * d0, at = this.in(q, ((i - (n - 1) / 2) * pitch * d) / f, d, 0);
      r.stand(at, q.yaw + BENT[i], FAR[i] * LOOKS[i], labels, this.h.c);
      this.h.rises(at);
      return r;
    });
  }
  // From where it is looked at.
  private over(q: Set3, page: Page): Eye {
    const { sea, wide, per } = this.laid(page), last = (FAR[q.list.length - 1] * this.focal(page)) / per;
    // With every window it draws a little to the side, about the last of them, and what stands one behind the other comes apart.
    return { p: plus(plus(q.o, [0, 1, 0], EYE + Math.sin(this.now * 0.9) * 0.05), q.right, this.lean), yaw: q.yaw - Math.atan(this.lean / last), pitch: 0, lx: wide ? page.slide : 0, ly: (2 * sea) / page.H - 1, fov: page.fov, roll: 0 };
  }
  // Where the crane waits: over the water below them.
  private rest(q: Set3, page: Page): P3 {
    const { sea } = this.laid(page), f = this.focal(page), d = 15, y = EYE - (((page.W > page.H ? 0.9 : 0.915) * page.H - sea) / f) * d;
    return this.in(q, Math.sin(this.now * 0.8) * 0.25, d, Math.max(1, y + Math.sin(this.now * 1.6) * 0.14));
  }
  // In at the front of a window and out at the back of its hall.
  private gate(r: Spire, k: Pane): [Knot, Knot] {
    const d: P3 = [Math.sin(r.way), 0, -Math.cos(r.way)], p = r.where(k), long = r.seat(k).z - r.seat(k).back;
    return [[plus(p, d, -1.6 * r.g), d], [plus(p, d, long + 1.8 * r.g), d]];
  }
  // Right: that window is part of the line.
  pass(k: Pane) {
    const q = this.sets[this.i], r = this.rack;
    if (!q || !r) return;
    r.clear();
    r.mark(k, 1);
    r.touch(k, true);
    q.keys.push(k);
    this.tapped = this.now;
  }
  // All of them: off. Seconds until each of the windows bursts. beat: so long from one to the next.
  fly(page: Page, first: number, beat: number): number[] {
    this.lean = 0; // the next are looked at from the middle again
    const q = this.sets[this.i], n = q.towers.length, last = this.i + 1 >= this.words.length, hits = q.towers.map((_, i) => first + beat * i);
    const ways = q.towers.flatMap((r, i) => this.gate(r, q.keys[i])), fwd: P3 = [Math.sin(this.eye.yaw), 0, -Math.cos(this.eye.yaw)], f = q.towers[0], up = Math.atan2(ways[0][0][1] - this.p[1], apart(this.p, ways[0][0]));
    const reach = apart(q.o, ways[n * 2 - 1][0]), next = last ? null : this.sets[this.i + 1] ?? (this.sets[this.i + 1] = this.set3(this.i + 1, q.s + reach + 74));
    const head: P3 = [Math.sin(f.way) * Math.cos(up), Math.sin(up), -Math.cos(f.way) * Math.cos(up)];
    // Behind the last of them down in a wide bow to where the next three are looked at; or out over the lake, into the open.
    this.beyond = q.s + reach + 120;
    const out = this.h.world(q.s + reach + 120, 0, 9), on = this.h.world(q.s + reach + 121, 0, 9), od: P3 = [on[0] - out[0], 0, on[2] - out[2]];
    const crane = new Course([[this.p, head], ...ways, next ? [this.rest(next, page), next.ahead] : [out, od]]), glass = new Course([[this.eye.p, fwd], ...ways, next ? [this.over(next, page).p, next.ahead] : [out, od]]);
    // The paper is a little behind the knot before it.
    const hit = q.towers.map((r, i) => crane.marks[1 + i * 2] + 1.6 * r.g), over = glass.marks[1] - crane.marks[1], T = hits[n - 1], end = T + (last ? 1.5 : 1.12);
    const cp = new Pace([0, ...hits, end], [0, ...hit, last ? Math.min(crane.long, hit[n - 1] + 100) : crane.long], 4, last ? 40 : 6);
    // Close behind the crane from the first window to the last; from there on each to its own place.
    const LAG = 8.5, ts = [0], ss = [0], outAt = T + 0.16;
    for (let t = hits[0] + 0.02; t < outAt; t += 0.07) (ts.push(t), ss.push(cp.at(t) + over - LAG));
    const gp = new Pace([...ts, outAt, end], [...ss, cp.at(outAt) + over - LAG, last ? cp.at(end) + over - LAG : glass.long], 0, last ? 40 : 0);
    this.ride = { crane, cp, glass, gp, from: this.eye, t: 0, hits, n: 0, to: this.i + 1 };
    return hits;
  }
  step(dt: number, page: Page, ready: boolean) {
    this.now += dt;
    const want = page.W > page.H ? 0 : Math.max(page.sheet, 0.2 * page.H);
    this.sheet = this.sheet ? near(this.sheet, want, 7, dt) : want;
    if (!this.sets.length) this.sets.push(this.set3(0, this.start));
    // On its way there, from wherever it was.
    if (!this.begun) {
      this.begun = true;
      const q = this.sets[0], g: P3 = [Math.sin(this.eye.yaw), 0, -Math.cos(this.eye.yaw)], T = 1.7;
      const crane = new Course([[this.p0, q.ahead], [this.rest(q, page), q.ahead]]), glass = new Course([[this.eye.p, g], [this.over(q, page).p, q.ahead]]);
      this.ride = { crane, cp: new Pace([0, T], [0, crane.long], 24), glass, gp: new Pace([0, T], [0, glass.long], 24), from: this.eye, t: 0, hits: [], n: 0, to: 0 };
    }
    const r = this.ride, was = this.sets[this.i];
    if (ready && !this.sets[0].towers.length) this.raise(0, page);
    if (r) this.riding(r, dt, page);
    const q = this.sets[this.i];
    if (!this.ride && q) {
      const e = this.over(q, page);
      this.lean = near(this.lean, Math.min(q.keys.length, 2) * 1.9, 3.4, dt);
      this.eye = e;
      this.yaw = e.yaw;
      this.pitch = 0;
      this.roll = 0;
      const p = this.rest(q, page);
      this.p = [near(this.p[0], p[0], 6, dt), near(this.p[1], p[1], 6, dt), near(this.p[2], p[2], 6, dt)];
    }
    // ---- The towers ----
    this.sets.forEach((s, j) => {
      s.towers.forEach((t, i) => {
        const asks = j === this.i && (!r || r.to === j) && i === s.keys.length, done = i < s.keys.length;
        t.burns(asks ? 1 : done ? 0.4 : j > this.i || this.ride ? 0.6 : 0.12, dt);
      });
      if (s !== was && j < this.i) s.towers.forEach((t) => t.live && t.hide());
    });
    this.pool.forEach((t) => t.update(dt));
    this.threads(dt, page);
  }
  private riding(r: Ride, dt: number, page: Page) {
    r.t += dt;
    const from = this.sets[r.to - 1], next = this.sets[r.to], k = clamp(r.t / r.gp.end, 0, 1), c = r.cp.at(Math.min(r.t, next ? r.cp.end : 9)), g = r.gp.at(Math.min(r.t, next ? r.gp.end : 9));
    this.p = r.crane.at(c);
    while (from && r.n < r.hits.length && r.t >= r.hits[r.n]) {
      const t = from.towers[r.n], key = from.keys[r.n];
      t.tear(key);
      this.h.torn(t.where(key), t, key, r.n, r.n === r.hits.length - 1);
      r.n++;
      // The next of them come up while the last windows are flown through.
      if (r.n === r.hits.length - 1 + +(r.hits.length < 2) && next && !next.towers.length) this.raise(r.to, page);
    }
    // ---- The glass: it looks where the crane goes ----
    const p = r.glass.at(g), q = r.glass.at(g + 15), yaw = Math.atan2(q[0] - p[0], p[2] - q[2]), pitch = clamp(Math.atan2(q[1] - p[1], Math.hypot(q[0] - p[0], q[2] - p[2])), -0.62, 0.62), y0 = this.yaw;
    this.yaw = turned(this.yaw, yaw, 13, dt);
    this.pitch = near(this.pitch, pitch, 11, dt);
    const by = Math.atan2(Math.sin(this.yaw - y0), Math.cos(this.yaw - y0)) / Math.max(dt, 1e-3);
    this.roll = near(this.roll, clamp(by * -0.15, -0.3, 0.3), 6, dt);
    const v = clamp((r.gp.at(r.t + 0.02) - r.gp.at(r.t)) / 0.02 / 120, 0, 1), wild: Eye = { p, yaw: this.yaw, pitch: this.pitch, lx: 0, ly: 0, fov: page.fov + 6 + 15 * v, roll: this.roll };
    const u = ease(clamp(r.t / (from ? 0.34 : r.gp.end), 0, 1)), a = { ...blend(r.from, wild, u), p, roll: this.roll * u };
    if (!next) {
      // Out over the open lake the eyes go up to the sky.
      const w = ease(clamp((r.t - r.hits.at(-1)! - 0.05) / 0.5, 0, 1));
      this.pitch += (0.19 - this.pitch) * w;
      this.eye = { ...a, pitch: this.pitch, roll: a.roll! * (1 - w) };
    } else {
      const w = ease(clamp((k - (from ? 0.66 : 0.1)) / (from ? 0.34 : 0.9), 0, 1)), b = this.over(next, page);
      let c: Eye = a;
      if (from) {
        // Out at the last window, high up, the eyes are on the three that come up below.
        const m = this.in(next, 0, (this.focal(page) / this.laid(page).per) * 1.5, 13), seen: Eye = { ...a, yaw: Math.atan2(m[0] - p[0], p[2] - m[2]), pitch: Math.atan2(m[1] - p[1], Math.hypot(m[0] - p[0], m[2] - p[2])), ly: 0.12 };
        c = blend(a, seen, ease(clamp((r.t - r.hits.at(-1)! - 0.02) / 0.4, 0, 1)));
      }
      this.eye = { ...blend(c, b, w), p: from ? p : blend(c, b, w).p, roll: this.roll * (1 - w) * u };
    }
    if (from && next && this.i < r.to && r.n === r.hits.length && r.t > r.hits.at(-1)! + 0.3) {
      this.i = r.to;
      this.lean = 0;
    }
    if (r.t < r.gp.end) return;
    if (!next) return void (this.gone = true);
    this.lean = 0;
    this.ride = null;
  }
  // The thread: from the crane through every window that has been found, and on to before the next tower.
  private threads(dt: number, page: Page) {
    const T = this.thread, U = T.u, q = this.sets[this.i], r = this.ride;
    U.uPx.value.set(2 / page.W, 2 / page.H);
    U.uWide.value = 0.16;
    U.uRun.value = -1e4;
    if (r?.hits.length && r.n < r.hits.length + 1 && this.i === r.to - 1) {
      const c = r.cp.at(r.t), end = r.crane.marks[r.hits.length * 2];
      T.lay(Math.max(0, c - 1), Math.max(c + 0.5, end + 18), (s) => r.crane.at(s));
      U.uFrom.value = c + 0.8;
      U.uTail.value.set(-1e5, end + 18);
      U.uAtS.value.w = 0;
      U.uLit.value = near(U.uLit.value, c > end ? 0 : 1, 9, dt);
      this.tip = 0;
      return;
    }
    const n = q?.keys.length ?? 0;
    if (!n || r) {
      U.uLit.value = near(U.uLit.value, 0, 9, dt);
      T.group.visible = U.uLit.value > 0.02;
      return;
    }
    const f = q.towers[0], ways = q.keys.flatMap((k, i) => this.gate(q.towers[i], k)), next = q.towers[n];
    if (next) {
      // At the next of them it waits on the water at its foot: beside a window it would seem to mean that one.
      const d: P3 = [Math.sin(next.way), 0, -Math.cos(next.way)], foot = plus([next.at.x, 0, next.at.z], d, -5.5 * next.g);
      ways.push([[foot[0], 0.5 * next.g, foot[2]], d]);
    }
    const line = new Course([[this.p, [Math.sin(f.way), 0, -Math.cos(f.way)]], ...ways]);
    if (n === 1 && !this.tip) this.tip = 1;
    this.tip = near(this.tip, line.long, 11, dt);
    T.group.visible = true;
    U.uFrom.value = 1.4;
    U.uLit.value = near(U.uLit.value, 1, 16, dt);
    U.uTail.value.set(-1e5, 1e6);
    T.lay(0, Math.max(2, this.tip), (s) => line.at(s));
    U.uAtS.value.w = next ? 1.1 * next.g : 0;
  }
  hide() {
    this.pool.forEach((t) => (t.hide(), this.h.e.scene.remove(t.group)));
    this.h.e.scene.remove(this.thread.group);
  }
}
