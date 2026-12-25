// 画龙点睛. A dragon of blank paper rises out of the water and winds in the air ahead; every right answer paints one part
// of it, and when the last of all, the eyes, are done, it is alive: it comes right over us and stays with us in the sky.
import type { Bits } from "./crane";
import type { Engine } from "./engine";
import type { P3, RGB } from "./kit";
import { PAINTS, Ryu, TAIL } from "./ryu";
import { rgb } from "./kit";

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const ease = (k: number) => k * k * (3 - 2 * k);
const near = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
const mix3 = (a: P3, b: P3, k: number): P3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
// From a to b, leaving with speed u and arriving with speed v, T seconds long.
const glide = (a: P3, u: P3, b: P3, v: P3, T: number, t: number): P3 => {
  const k = clamp(t / T, 0, 1), k2 = k * k, k3 = k2 * k;
  return [0, 1, 2].map((i) => a[i] * (2 * k3 - 3 * k2 + 1) + u[i] * T * (k3 - 2 * k2 + k) + b[i] * (3 * k2 - 2 * k3) + v[i] * T * (k3 - k2)) as P3;
};

export type Sky = {
  world: (s: number, x: number, y: number) => P3;
  bits: Bits;
  fx: (name: "roar" | "splash" | "gold" | "boomL" | "whoosh", vol: number, o?: { rate?: number; at?: number }) => void;
  ripple: (x: number, z: number, k: number) => void;
  puff: (p: P3, v: P3, life: number, size: number) => void;
};
// off; coming up; winding ahead of us; going under again; waking; straight up and away; with us, far off in the sky.
type Mode = "off" | "rise" | "coil" | "dive" | "wake" | "leave" | "far";

const SPEED = 20, RISE = 2.1, DIVE = 1.1;
// Where its head is when it winds: across, up, ahead. A figure of eight, one loop nearer than the other, so that where it
// crosses itself there are twenty metres between.
const OFF = 70, ring = (f: number, mid: number, tall: number): P3 => [mid + 16.5 * Math.sin(f), tall + 5.8 * Math.sin(2 * f + 0.35), OFF + 12 * Math.cos(f)];

export class Dragon {
  readonly r: Ryu;
  mode: Mode = "off";
  t = 0;
  tall = 20; // how high it winds, and how far to one side
  mid = 0;
  lift = 0; // over the great doors
  word: { x: number; y: number; z: number; w: number; h: number } | null = null; // what the cranes write in the sky: where its middle is, and half as wide and high
  private about: Dragon["word"] = null;
  private round = 0;
  hid = 0; // far off, it is lost in the air while another great thing is there
  private f = 0;
  private s = 0; // where it takes itself to be along the way
  private to = 0;
  private from: P3 = [0, 0, 0];
  private speed: P3 = [0, 0, 0];
  private head: P3 = [0, -30, 70];
  private wet = 0;
  private flight = 0;
  constructor(e: Engine, private sky: Sky) {
    this.r = new Ryu(e);
  }
  get here() {
    return this.mode !== "off";
  }
  // Near, and the greatest thing in the picture.
  get near() {
    return this.mode !== "off" && this.mode !== "far";
  }
  // How far along the way the middle of its rounds is.
  get at() {
    return this.s + OFF;
  }
  private place = (p: P3): P3 => this.sky.world(this.s + p[2], p[0], p[1]);
  rise(s: number, dye: number) {
    this.mode = "rise";
    this.t = 0;
    this.f = Math.random() < 0.5 ? 0 : Math.PI;
    this.s = s;
    this.to = 0;
    this.r.dye(dye);
    this.r.done.value = this.r.eye.value = 0;
    this.r.glow.value = 0.62;
    this.r.thin.value = 0.42;
    this.head = [this.mid, -26, OFF];
    this.r.lay(this.head, [0, -1, 0]);
    this.sky.fx("splash", 0.8, { rate: 0.6 });
    this.sky.fx("roar", 0.5, { rate: 1.12 });
  }
  // Painted as far as k of the whole.
  stroke(k: number) {
    this.to = Math.max(this.to, k);
  }
  // It wasn't finished: down it goes, blank as it came.
  dive() {
    if (this.mode !== "rise" && this.mode !== "coil") return;
    this.set("dive");
  }
  // Its eyes are dotted. long: it comes over us and stays; otherwise it is gone at once and leaves room for the next.
  wake(long: boolean) {
    if (!this.here) return;
    this.to = 1;
    this.set(long ? "wake" : "leave");
    this.sky.fx("gold", 0.5);
    this.sky.fx("roar", long ? 1 : 0.6, { at: long ? 0.55 : 0.2, rate: long ? 0.92 : 1.05 });
  }
  // Already awake, high up, from the beginning.
  join(s: number, dye: number, side = 1) {
    this.s = s;
    this.r.dye(dye);
    this.to = this.r.done.value = this.r.eye.value = 1;
    this.away(side);
  }
  private away(side: number) {
    this.f = side > 0 ? 0.6 : 3.7;
    this.set("far");
    this.head = this.wide(this.f);
    this.r.lay(this.head, [-side * 1, 0.1, -0.5]);
    this.r.glow.value = 0.85;
    this.r.thin.value = 0.34;
  }
  gone() {
    this.mode = "off";
    this.r.mesh.visible = false;
  }
  private set(m: Mode) {
    this.mode = m;
    this.t = 0;
    this.from = [...this.head];
  }
  private wide(f: number): P3 {
    return [44 * Math.sin(f), this.tall + 26 + this.lift + 6 * Math.sin(f * 2 + 1), 152 + 24 * Math.cos(f)];
  }
  // s: where we are; tower: where the next towers stand. Its rounds are always behind them, never before their windows.
  step(dt: number, s: number, now: number, tower: number | null = null) {
    const R = this.r;
    R.mesh.visible = this.here;
    if (!this.here) return;
    this.t += dt;
    const t = this.t, was = this.head;
    // It keeps ahead of us, but not on a string.
    const by = tower === null || this.mode === "wake" ? s : Math.max(s, tower - 42);
    this.s = near(this.s, by, this.mode === "wake" || by > this.s + 8 ? 9 : 3.2, dt);
    let h: P3 = was;
    switch (this.mode) {
      case "rise": {
        const k = ease(clamp(t / RISE, 0, 1)), w = clamp(t / RISE, 0, 1);
        this.f += (SPEED / 15) * dt * (0.4 + 0.6 * w);
        const q = ring(this.f, this.mid, this.tall);
        h = [this.mid + (q[0] - this.mid) * w * w, -26 + (q[1] + 26) * k, OFF + (q[2] - OFF) * w * w];
        if (t >= RISE) this.set("coil");
        break;
      }
      case "coil":
        this.f += (SPEED / 15) * dt;
        h = ring(this.f, this.mid, this.tall);
        break;
      case "dive": {
        const k = clamp(t / DIVE, 0, 1);
        this.f += (SPEED / 15) * dt * (1 - k);
        h = mix3(ring(this.f, this.mid, this.tall), [this.mid, -22, OFF], ease(k));
        if (k >= 1) h = [this.mid, -22 - (t - DIVE) * 75, OFF];
        if (t > 3.4) this.gone();
        break;
      }
      case "wake": {
        // A moment to see its eyes open; then down at us, over our heads and away behind.
        const A = 0.75, B = A + 1.55, C = B + 0.95;
        if (t < A) {
          // The towers are gone: down it comes to where we look.
          this.tall = near(this.tall, 23, 5, dt);
          this.f += (SPEED / 15) * dt * (1 - 0.3 * (t / A));
          h = ring(this.f, this.mid, this.tall);
          this.from = h;
          this.speed = [(h[0] - was[0]) / dt, (h[1] - was[1]) / dt, (h[2] - was[2]) / dt];
        } else if (t < B) h = glide(this.from, this.speed, [0, 17.5, 34], [0, -4, -34], B - A, t - A);
        else if (t < C) h = glide([0, 17.5, 34], [0, -4, -34], [0, 16.5, 2], [0, 3, -36], C - B, t - B);
        else h = [0, 16.5 + (t - C) * 5 + (t - C) ** 2 * 3, 2 - (t - C) * 38];
        if (t > C + 2.7) return (this.tall = 12), this.away(Math.sin(this.f) > 0 ? 1 : -1);
        break;
      }
      case "leave":
        if (t < 0.3) {
          this.f += (SPEED / 15) * dt;
          h = ring(this.f, this.mid, this.tall);
          this.from = h;
        } else {
          const q = t - 0.3, a = this.f + q * 1.5, k = Math.max(0.2, 1 - q * 0.35);
          h = [this.mid + 16.5 * Math.sin(a) * k, this.from[1] + 14 * q + 24 * q * q, OFF + 12 * Math.cos(a) * k];
        }
        if (t > 3.4) return this.gone();
        break;
      case "far": {
        const w = this.word;
        this.round = near(this.round, w ? 1 : 0, w ? 1.5 : 1, dt);
        this.f += (13 / 40 + 0.75 * this.round) * dt;
        h = this.wide(this.f);
        if (w) this.about = w;
        if (this.round > 0.002 && this.about) {
          // z tells how far beyond the crane it is; seen from the glass the ring passes under the word and over it.
          const q = this.about, c = Math.cos(this.f), z = q.z + 15 * c, up = c > 0 ? ((q.y + q.h + 3) / q.z) * z + 2.5 : ((q.y - q.h - 2) / q.z) * z - 2.5, mid = (q.y / q.z) * z;
          h = mix3(h, [q.x + (q.w + 9) * Math.sin(this.f), mid + (up - mid) * Math.abs(c) ** 0.7, z], ease(this.round));
        }
        break;
      }
    }
    this.head = h;
    R.move(dt, h, this.place);
    R.paint(this.to, dt);
    // The pupil first, in ink; then the light behind it.
    if (this.mode === "wake" || this.mode === "leave") {
      const q = this.mode === "wake" ? t / 0.55 : t / 0.2;
      R.eye.value = q < 0.62 ? 0.5 * ease(q / 0.62) : Math.min(1, 0.5 + (q - 0.62) * 1.6);
      R.glow.value = near(R.glow.value, q > 0.6 ? 1.25 : 0.62, 5, dt);
    } else if (this.mode === "far") {
      R.glow.value = near(R.glow.value, 0.85, 1, dt);
      R.thin.value = 0.34 + 9 * this.hid * this.hid;
      R.mesh.visible = this.hid < 0.97;
    }
    this.water(dt, now);
    // Sparks from its mane once it lives.
    if (R.eye.value > 0.9 && this.mode !== "far")
      for (let i = 0; i < 3; i++) {
        const p = R.at(Math.random() * 30 - 6);
        this.sky.bits.one([p[0] + (Math.random() - 0.5) * 4, p[1] + (Math.random() - 0.5) * 4, p[2]], [0, 1, 0], [1, 0.72, 0.3], 2, 0.9 + Math.random() * 0.6, 0.34, 3);
      }
  }
  // Where it goes through the face of the water.
  private water(dt: number, now: number) {
    if (this.mode === "far" || this.mode === "wake" || now < this.wet) return;
    let a = this.r.at(0);
    for (let z = 2; z < TAIL; z += 2) {
      const b = this.r.at(z);
      if (a[1] > 0 !== b[1] > 0) {
        const k = a[1] / (a[1] - b[1]), x = a[0] + (b[0] - a[0]) * k, q = a[2] + (b[2] - a[2]) * k;
        this.wet = now + 0.07;
        if (this.flight++ % 3 === 0) this.sky.ripple(x, q, 1.3);
        for (let i = 0; i < 7; i++) {
          const w = Math.random() * 6.28, r = 1.6 + Math.random() * 1.3, v = 2 + Math.random() * 4;
          this.sky.bits.one([x + Math.cos(w) * r, 0.2, q + Math.sin(w) * r], [Math.cos(w) * v, 6 + Math.random() * 9, Math.sin(w) * v], [0.72, 0.86, 1], 1.5, 1.1 + Math.random() * 0.5, 0.36, 2);
        }
        if (this.flight % 2) this.sky.puff([x + (Math.random() - 0.5) * 4, 0.6, q + (Math.random() - 0.5) * 3], [(Math.random() - 0.5) * 4, 4 + Math.random() * 3, (Math.random() - 0.5) * 4], 1.6, 3.2 + Math.random() * 2);
        return;
      }
      a = b;
    }
    void dt;
  }
}

// A drop of light on its way from a drum to the part of the dragon that it paints.
type Drop = { t: number; T: number; a: P3; up: number; d: Dragon; k: number; c: RGB; then?: () => void };
export class Chase {
  readonly two: [Dragon, Dragon];
  private drops: Drop[] = [];
  private i = 0;
  private dye = 0;
  constructor(e: Engine, private sky: Sky) {
    this.two = [new Dragon(e, sky), new Dragon(e, sky)];
    for (const d of this.two) e.scene.add(d.r.mesh);
  }
  get now() {
    return this.two[this.i];
  }
  // dye: which of the five it will be.
  start(s: number, dye: number, mid: number, tall: number) {
    this.i = this.now.mode === "off" || this.now.mode === "far" ? this.i : 1 - this.i;
    const d = this.now;
    this.dye = dye;
    d.mid = mid;
    d.tall = tall;
    d.rise(s, dye);
  }
  // Painted up to k of the whole, by light thrown from p. then: when it has landed.
  paint(p: P3, k: number, then?: () => void) {
    this.drops.push({ t: 0, T: 0.46, a: p, up: 5 + Math.random() * 4, d: this.now, k, c: rgb(PAINTS[this.dye % PAINTS.length].ink[1]), then });
  }
  hide() {
    this.drops = [];
    this.two.forEach((d) => d.gone());
  }
  step(dt: number, s: number, now: number, tower: number | null = null) {
    this.two.forEach((d) => d.step(dt, s, now, tower));
    const live: Drop[] = [];
    for (const q of this.drops) {
      const b = q.d.r.brush(q.k), was = q.t / q.T;
      q.t += dt;
      const k = clamp(q.t / q.T, 0, 1);
      // One stroke of a brush through the air: a fine line of colour that swells to where it lands, and falls to dust.
      const n = Math.ceil((k - was) * 190);
      for (let i = 1; i <= n; i++) {
        const j = was + ((k - was) * i) / n, p = mix3(q.a, b, j * j * (1.6 - 0.6 * j)), r = 0.1 + j * 0.5;
        p[1] += Math.sin(Math.PI * j) * q.up;
        this.sky.bits.one([p[0] + (Math.random() - 0.5) * r, p[1] + (Math.random() - 0.5) * r, p[2] + (Math.random() - 0.5) * r], [(Math.random() - 0.5) * 1.6, -0.6 - Math.random(), (Math.random() - 0.5) * 1.6], q.c, 1.5, 0.35 + Math.random() * 0.5, (0.1 + Math.random() * 0.12) * (1 + j), 1);
      }
      if (k < 1) {
        live.push(q);
        continue;
      }
      q.d.stroke(q.k);
      this.sky.bits.burst(b, 40, 9, q.c, { life: 0.9, size: 0.3, k: 1.6, r: 2.4 });
      this.sky.bits.burst(b, 8, 6, q.c, { life: 0.8, size: 0.4, k: 1.6, kind: 3, r: 2 });
      q.then?.();
    }
    this.drops = live;
  }
}
