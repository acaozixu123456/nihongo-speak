// The lake of the broken vessels. Each cause of mistakes is one great piece of pottery hanging over water as still as
// a mirror, each mistake some of its shards adrift in the air. The page says what was answered, and here the shards
// fly home, gold runs into the cracks, and in the end the sun comes up on a whole vessel.
import * as THREE from "three";
import type { VesselKind } from "@/content/kintsugi-roots";
import { GOLD } from "@/lib/kintsugi-model";
import { PotLight } from "@/lib/utsuwa/light";
import { Pot } from "@/lib/utsuwa/pot";
import { Cranes, CELLS, Trail, newBird, type Bird } from "./crane";
import { fuji, ridges } from "./far";
import { Flight } from "./flight";
import { rgb, type P3 } from "./kit";
import type { Country } from "./land";
import { LIGHTS, blend, type Light, type Season } from "./light";

export type Shelf = { id: string; kind: VesselKind; levels: number[]; light: Season };
type Held = Shelf & { pot: Pot; yaw: number; yawTo: number; bob: number; at: THREE.Vector3; size: number; foot: number };
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const ease = (k: number) => k * k * (3 - 2 * k);
const near = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
const SLIP = 1.6; // seconds
const FAR = 94; // the one in front never hangs further off than this
const wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

const RIDGE: Record<Season, [number, number, boolean]> = {
  haru: [0x6a5a9a, 0x7a6aa8, false], natsu: [0x1d4a58, 0x24586a, false], aki: [0x5a3a5a, 0x6a4a72, false], fuyu: [0x5a7ab0, 0x7a98c8, true],
  ten: [0x2c3276, 0x3a4288, true], tsuki: [0x2c3276, 0x3a4288, true], asa: [0x8a6aa4, 0xa07ab0, false], yoi: [0x3a3c7a, 0x4a4a8c, false], ake: [0x6a5a9a, 0x7a6aa8, false], shiro: [0x8aa0c0, 0x9ab0cc, false], shima: [0x8a6aa4, 0xa07ab0, false], hanabi: [0x2c3276, 0x3a4288, true], hiru: [0x7a9ac4, 0x8cacd0, false], yuu: [0x9a7a6a, 0xb08c74, false],
};
// The same hours as over the river, the water lying stiller.
const still = new Map<Season, Light>();
const calm = (s: Season): Light => {
  let l = still.get(s);
  if (!l) still.set(s, (l = { ...LIGHTS[s], wave: Math.min(0.3, LIGHTS[s].wave * 0.34), mirror: 0.52, haze: LIGHTS[s].haze * 0.8 }));
  return l;
};

type Visit = { t: number; in_: number; stay: number; out: number; side: number; near: number; to: number | null; done?: () => void };

export class Mending extends Flight {
  held: Held[] = [];
  private coming: Shelf[] = [];
  private turn = 0; // which one is in front, running on from one to the next
  private turnTo = 0;
  private dist = 66; // how far off the one in front hangs
  private distTo = 66;
  private high = 17;
  private highTo = 17;
  private size = 13;
  private pitch = 0.05; // how far up we look
  private pitchTo = 0.05;
  private lead = 0; // how far the crane is ahead of its usual place
  private leadTo = 0;
  private visit: Visit | null = null;
  private slip = { t: 9, fresh: false, p: new THREE.Vector3(), l: new THREE.Vector3() }; // a visit begun in the middle of another starts from where we are
  private lamp: PotLight;
  private thread: Trail;
  private f = new THREE.Vector3(0, 0, -1); // the way we look, on the flat
  private base = new THREE.Vector3(0, 5, 9);
  private jar = new THREE.Vector3(); // the middle of the vessel in front
  private hour: { a: Season; b: Season; t: number; T: number; n: number } | null = null;
  private at_: Season = "yoi";
  private porters: Cranes;
  private carry: { x: number; y: number; on: number; b: Bird }[] = [];
  private host: Cranes | null = null;
  private swarm: { t: number; birds: (Bird & { r: number; a: number; h: number; w: number; d: number })[] } | null = null;
  private stage: "home" | "sit" | "end" | "cut" = "home";
  private drag = 0;
  private aside = 0;
  private apart = 0; // the others stand back while one is being mended
  private wide = 1.26; // how far the ring goes out to the sides

  constructor(el: HTMLElement, o: { manual?: boolean; samples?: number } = {}) {
    // Over a lake the way hardly winds, so the vessel ahead stays clear of what stands at the sides.
    super(el, { ...o, bend: 0.22 });
    const e = this.e;
    this.plan = [{ from: -1e9, c: "mizu" }];
    this.place = "mizu";
    this.backs.forEach((b) => this.dropBack(b));
    this.backs = [this.back("mizu", 1)];
    this.lamp = new PotLight(e.gl, e.scene);
    this.thread = new Trail(e, 220, 0.34);
    this.thread.tint.value.set(1, 0.72, 0.3, 0);
    this.porters = new Cranes(e, 8, this.sheets.tex, CELLS);
    e.scene.add(this.thread.mesh, this.porters.mesh);
    e.onMirror = (on) => this.held.forEach((h) => h.pot.mirrored(on));
    e.setDrift("petal", 130, 0.8);
    this.hourAt("yoi");
    this.dueAt = 1e9;
    this.cruise = 5;
    this.vs = 5;
    this.front = this.frontTo = 1e6;
    this.fit2();
    addEventListener("resize", this.fit2);
  }
  override destroy() {
    removeEventListener("resize", this.fit2);
    this.held.forEach((h) => h.pot.dispose());
    this.lamp.dispose();
    super.destroy();
  }
  private fit2 = () => {
    // On a phone held upright the vessel fills the width; on its side, the height.
    const wide = this.W / this.H, tan = Math.tan((this.fov * Math.PI) / 360);
    this.size = clamp(66 * tan * Math.min(wide * 0.86, 0.5), 9, 17);
  };

  // ---- The hour ----
  private hourAt(s: Season) {
    this.at_ = s;
    this.lit = s;
    this.fade = null;
    this.hour = null;
    this.e.setLight(calm(s));
    this.lamp.set(s);
    this.ring(s);
  }
  private toHour(s: Season, T = 2.6) {
    if (s === this.at_) return;
    this.hour = { a: this.at_, b: s, t: 0, T, n: 0 };
    this.at_ = s;
    this.after(T * 0.5, () => (this.lamp.set(s), this.ring(s)));
  }
  // The mountains round the lake, in the colours of the hour.
  private ringOf: Season | null = null;
  private ring(s: Season) {
    if (this.ringOf === s) return;
    this.ringOf = s;
    this.backs.forEach((b) => this.dropBack(b));
    const g = new THREE.Group(), free: THREE.Vector4[] = [], mats: THREE.ShaderMaterial[] = [], [c0, c1, snow] = RIDGE[s];
    const put = (geo: THREE.BufferGeometry, thin: number) => {
      const f = new THREE.Vector4(0, 0, 0, 1), m = this.e.paper({ uStill: { value: 1 }, uThin: { value: thin }, uSide: { value: 1 }, uFree: { value: f } }), q = new THREE.Mesh(geo, m);
      q.frustumCulled = false;
      free.push(f);
      mats.push(m);
      g.add(q);
    };
    put((Flight.fujiG ??= fuji()), s === "asa" ? 0.3 : s === "ten" ? 0.5 : 0.36);
    put(ridges(5, rgb(c0), { r: 430, h: 62, snow }), 0.8);
    put(ridges(9, rgb(c1), { r: 640, h: 120, snow }), 0.62);
    this.e.scene.add(g);
    this.backs = [{ c: "mizu", g, free, mats }];
  }
  protected override back(c: Country, side: 1 | 2) {
    return c === "mizu" ? { c, g: new THREE.Group(), free: [new THREE.Vector4()], mats: [] } : super.back(c, side);
  }

  // ---- The vessels ----
  shelf(list: Shelf[], front: string) {
    // A mistake more or less in it: that one is made anew.
    for (const l of list) {
      const i = this.held.findIndex((h) => h.id === l.id), h = this.held[i];
      if (!h || h.levels.length === l.levels.length) continue;
      this.e.scene.remove(h.pot.group);
      h.pot.dispose();
      this.held.splice(i, 1);
      this.coming.unshift({ ...l });
    }
    const same = this.held.length + this.coming.length === list.length && list.every((l) => [...this.held, ...this.coming].some((h) => h.id === l.id));
    const at = Math.max(0, list.findIndex((l) => l.id === front));
    if (same) {
      list.forEach((l) => {
        const h = this.held.find((q) => q.id === l.id);
        if (h) (h.pot.set(l.levels), (h.levels = [...l.levels]));
      });
    } else {
      this.held.forEach((h) => (this.e.scene.remove(h.pot.group), h.pot.dispose()));
      this.held = [];
      this.order = list.map((l) => l.id);
      this.turn = this.turnTo = at;
      // The one in front first, then its neighbours: one a moment, so that nothing stands still.
      this.coming = [...list].sort((a, b) => Math.abs(this.gap(list.indexOf(a), at, list.length)) - Math.abs(this.gap(list.indexOf(b), at, list.length)));
      this.fetch();
    }
  }
  private order: string[] = [];
  private gap = (i: number, at: number, n: number) => wrap(((i - at) / n) * Math.PI * 2);
  private fetch() {
    const l = this.coming.shift();
    if (!l) return;
    const pot = new Pot(l.kind, [...l.levels]);
    pot.spread = 1.55;
    pot.open(true);
    pot.mood(l.levels.every((x) => x >= GOLD) ? "happy" : "calm");
    pot.group.rotation.order = "YXZ";
    this.held.push({ ...l, levels: [...l.levels], pot, yaw: 0, yawTo: 0, bob: Math.random() * 6, at: new THREE.Vector3(), size: 1, foot: 0 });
    this.e.scene.add(pot.group);
  }
  get front_() {
    const n = this.order.length || 1, k = ((Math.round(this.turnTo) % n) + n) % n;
    return this.held.find((h) => h.id === this.order[k]) ?? null;
  }
  get facing() {
    return this.front_?.id ?? "";
  }
  // Bring one to the front, the short way round.
  face(id: string) {
    const n = this.order.length, i = this.order.indexOf(id);
    if (i < 0 || !n) return;
    const now = ((Math.round(this.turnTo) % n) + n) % n;
    let d = i - now;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    if (!d) return;
    this.turnTo = Math.round(this.turnTo) + d;
    this.band?.fx("whoosh", 0.4, { rate: 0.7 });
  }
  swing(dx: number) {
    this.drag = clamp(this.drag - dx / (this.W * 0.62), -1.4, 1.4);
  }
  // Let go: on to the next, or back.
  swung() {
    const d = Math.abs(this.drag) > 0.16 ? Math.sign(this.drag) * Math.max(1, Math.round(Math.abs(this.drag))) : 0;
    this.turn += this.drag;
    this.turnTo = Math.round(this.turnTo) + d;
    this.drag = 0;
    if (d) this.band?.fx("whoosh", 0.3, { rate: 0.8 });
    return this.facing;
  }
  // Which vessel is under a finger.
  touchPot(px: number, py: number): string | null {
    const v = new THREE.Vector3();
    let best: string | null = null, z = 1e9;
    for (const h of this.held) {
      v.copy(h.at).project(this.e.cam);
      if (v.z > 1) continue;
      const d = h.at.distanceTo(this.e.u.uCam.value), r = (h.size * 1.05 * this.H) / 2 / Math.tan((this.e.cam.fov * Math.PI) / 360) / d;
      if (Math.hypot(((v.x + 1) / 2) * this.W - px, ((1 - v.y) / 2) * this.H - py) < r && d < z) (z = d), (best = h.id);
    }
    return best;
  }

  // ---- What the page says ----
  homeward(light: Season = "yoi") {
    this.stage = "home";
    this.hears("pond");
    this.combo = 0;
    this.dull = 0;
    this.swarm = null;
    this.birds = [];
    this.carry = [];
    this.front = this.frontTo = 1e6;
    this.cruise = 5;
    this.toHour(light);
    this.view(0);
    this.held.forEach((h) => (h.pot.mood(h.levels.every((x) => x >= GOLD) ? "happy" : "calm"), (h.pot.anger = 0), (h.pot.shine = 0)));
  }
  // How the picture is laid out: 0 the vessel large and in the middle, 1 the vessel above and the page below, 2 its face close by.
  view(k: 0 | 1 | 2) {
    const wide = this.W > this.H;
    this.distTo = [66, 74, 40][k];
    this.highTo = [16.5, 21, 12][k];
    this.pitchTo = (wide ? [0.1, 0.1, 0.1] : [0.075, 0.035, 0.09])[k];
    this.leadTo = [1, 9, 5][k];
  }
  // A sitting begins: the lake is dark paper again, and opens with every right answer.
  begin(id: string) {
    const h = this.held.find((q) => q.id === id);
    this.stage = "sit";
    this.combo = 0;
    this.lights = this.lightsAll = 0;
    this.face(id);
    this.toHour(h?.light ?? "haru", 2.4);
    this.front = this.s + 120;
    this.frontTo = this.s + 34;
    this.speedy = 70;
    this.view(1);
    if (h) {
      h.pot.anger = 0.8;
      h.pot.jolt(1.5);
      h.pot.mood("hurt");
    }
    this.band?.fx("shard", 0.6);
  }
  // Over to another vessel in the middle of a sitting, and into its hour.
  turnTowards(id: string) {
    const h = this.held.find((q) => q.id === id);
    if (!h || this.facing === id) return;
    this.face(id);
    this.toHour(h.light, 1.8);
    h.pot.anger = Math.max(h.pot.anger, 0.35);
  }
  // It throws them at us, and we go straight through.
  cutting(on: boolean) {
    this.stage = on ? "cut" : "sit";
    this.cruise = on ? 24 : 5;
    if (on) {
      this.frontTo = this.s + 1e5;
      this.speedy = 300;
      this.distTo = 84;
      this.highTo = 30;
      this.pitchTo = this.W > this.H ? 0.16 : 0.13;
      this.leadTo = 12;
    } else {
      this.front = Math.min(this.front, this.s + 260);
      this.frontTo = this.front;
      this.view(1);
    }
    const h = this.front_;
    if (h) (h.pot.mood(on ? "angry" : "calm"), (h.pot.anger = on ? 1 : 0.2));
  }
  // Where the one in front is on the page.
  get jarAt() {
    const v = this.jar.clone().project(this.e.cam);
    return { x: ((v.x + 1) / 2) * this.W, y: ((1 - v.y) / 2) * this.H };
  }
  spit() {
    this.front_?.pot.wow(0.25);
    this.front_?.pot.jolt(0.35);
    this.band?.fx("rush", 0.3, { rate: 1.3 });
  }
  cut(k: number, ok: boolean) {
    if (ok) {
      this.combo = k;
      this.setLevel(1);
      this.boost = Math.max(this.boost, 0.35);
      this.band?.pluck(k);
      const h = this.front_;
      if (h) h.pot.anger = Math.max(0, h.pot.anger - 0.07);
    } else this.no();
  }
  // Right, but nothing was mended by it: the light spreads and the vessel looks up.
  nod(o: { secs?: number } = {}): number {
    this.combo++;
    this.setLevel(1);
    this.band?.dull(false);
    this.dull = 0;
    const T = this.phrase(), h = this.front_;
    this.band?.fx("whoosh", 0.45, { rate: 1.1 });
    this.after(T, () => {
      this.boost = 0.7;
      this.widen(o.secs ?? 3);
      if (h) {
        h.pot.wow(0.8);
        this.soothe(h, 0.25);
        h.pot.shine = 0.4;
        this.after(1.2, () => (h.pot.shine = 0));
        this.blaze(h.at, 6, [1, 0.72, 0.36]);
        this.shine(h, 26);
      }
      this.band?.fx("boom", 0.34);
      this.band?.fx("gold", 0.28, { rate: 1 + Math.min(7, this.combo) * 0.05 });
    });
    return T;
  }
  private soothe(h: Held, k: number) {
    h.pot.anger = Math.max(0, h.pot.anger - k);
    h.pot.mood(h.pot.anger > 0.5 ? "hurt" : "calm");
  }
  no(o: { soft?: boolean } = {}) {
    this.combo = 0;
    this.setLevel(-1);
    this.band?.dull(true);
    this.dull = 1;
    const h = this.front_;
    if (o.soft) return void this.band?.fx("fizz", 0.4);
    this.shake = 0.6;
    this.band?.fx("thud", 0.8);
    this.band?.fx("shard", 0.45, { rate: 0.8 });
    if (h) {
      h.pot.jolt(1.3);
      h.pot.hurt(1.2);
      h.pot.anger = Math.min(1, h.pot.anger + 0.3);
    }
  }
  clear() {
    this.dull = 0;
    this.band?.dull(false);
  }
  // Said right in a new sentence: we fly up to the vessel, its shards come home and the next coat runs in.
  // Returns the seconds it takes.
  mend(m: number, to: number, o: { secs?: number; quiet?: boolean } = {}): number {
    const h = this.front_;
    if (!h) return this.nod(o);
    this.combo++;
    this.setLevel(1);
    this.band?.dull(false);
    this.dull = 0;
    const T = this.phrase(), from = h.levels[m] ?? 0, up = to > from, i = h.pot.shardsOf(m)[0] ?? 0, dir = new THREE.Vector3();
    h.pot.shard(i, dir);
    this.side = -this.side;
    // The vessel turns its broken place towards us.
    const face = Math.atan2(dir.x, dir.z);
    h.yawTo = Math.abs(dir.y) > 0.92 ? 0 : clamp(-wrap(face), -2.6, 2.6);
    const stay = up ? 1.9 : 1.1;
    this.slip.fresh = !!this.visit;
    this.visit = { t: 0, in_: T + 0.55, stay, out: 1.15, side: this.side, near: h.size * (this.W > this.H ? 2.7 : up ? 3.75 : 4.1), to: i, done: () => (h.yawTo = 0) };
    this.fly2 = { t: 0, T: T + 0.35, i, h };
    this.band?.fx("whoosh", 0.6, { rate: clamp(0.5 / T, 0.5, 1.6) });
    h.levels[m] = to;
    this.after(T, () => {
      this.boost = 0.8;
      this.widen(o.secs ?? 4);
      h.pot.wow(1.6);
      this.soothe(h, 0.4);
      this.band?.fx("boom", 0.4);
    });
    if (up)
      h.pot.mend(m, to, T + 0.45, (k, last) => {
        const p = this.shardAt(h, h.pot.shardsOf(m)[k] ?? i);
        this.blaze(p, last ? 15 : 8, to >= GOLD ? [1, 0.78, 0.34] : [1, 0.6, 0.4]);
        this.bits.burst([p.x, p.y, p.z], 34, 9, [1, 0.74, 0.32], { size: 0.5, life: 1.3, k: 2.6 });
        this.bits.burst([p.x, p.y, p.z], 14, 6, [1, 0.9, 0.7], { size: 0.8, life: 0.9, k: 3, kind: 3 });
        this.band?.fx("shard", 0.55, { rate: 1.1 + k * 0.12 });
        this.band?.pluck(k * 2 + 4);
        this.shake = Math.max(this.shake, 0.22);
        if (last) this.after(0.12, () => this.band?.fx("gold", to >= GOLD ? 0.7 : 0.4, { rate: to >= GOLD ? 1 : 1.12 }));
      });
    else this.after(T + 0.5, () => h.pot.heat(m, 1));
    return this.visit.in_ + stay + this.visit.out * 0.55;
  }
  // A mistake that was mended and has come loose again.
  loosen(m: number, to: number) {
    const h = this.front_;
    if (!h) return;
    h.levels[m] = to;
    h.pot.loosen(m, to);
  }
  private side = 1;
  private fly2: { t: number; T: number; i: number; h: Held } | null = null;
  private shardAt(h: Held, i: number) {
    return h.pot.shard(i).applyMatrix4(h.pot.body.matrixWorld);
  }
  private blaze(p: THREE.Vector3, k: number, c: P3) {
    this.e.u.uBurst.value.set(p.x, p.y - 4, p.z + 6, k);
    this.e.u.uBurstC.value.set(c[0], c[1], c[2], 0);
    this.e.ripple(p.x, p.z + 8, 1);
  }
  private shine(h: Held, n: number) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, r = h.size * (0.9 + Math.random() * 0.4);
      this.bits.burst([h.at.x + Math.cos(a) * r, h.at.y + (Math.random() - 0.4) * h.size * 1.8, h.at.z + Math.sin(a) * r * 0.6], 1, 2, [1, 0.8, 0.45], { size: 0.5, life: 1.6, k: 1.2, kind: 3, v: [0, 2, 0] });
    }
  }
  // The lake opens on ahead.
  private widen(secs: number) {
    this.speedy = 96;
    this.waveC = [1, 0.7, 0.34];
    this.frontTo = Math.max(this.frontTo, this.s + 210);
    void secs;
  }
  // Its voice while it speaks, 0 to 1.
  speak(k: number) {
    this.front_?.pot.talk(k);
  }
  mood(m: Parameters<Pot["mood"]>[0], anger = 0) {
    const h = this.front_;
    if (h) (h.pot.mood(m), (h.pot.anger = anger));
  }
  // The two that carry the cord the words hang on, given in places on the page; null: they fly off.
  bear(ends: { x: number; y: number }[] | null) {
    this.carry.forEach((c, i) => (c.on = ends?.[i] ? 1 : 0));
    ends?.forEach((q, i) => {
      const c = this.carry[i];
      if (c) (c.x = q.x), (c.y = q.y);
      else this.carry.push({ ...q, on: 1, b: newBird({ cell: i % 9, size: 0, glow: 0.2, beat: i * 1.9 }) });
    });
  }
  // Something cut or torn on the page, at that place: bits of paper in the world.
  scatter(px: number, py: number, c: P3 = [1, 0.95, 0.86], n = 22) {
    const p = this.under(px, py, 11);
    this.bits.burst([p.x, p.y, p.z], n, 4.6, c, { kind: 0, size: 0.09, life: 1.5, v: [0, 1.4, -this.vs] });
    this.bits.burst([p.x, p.y, p.z], n, 5.5, [1, 0.78, 0.4], { size: 0.12, life: 0.7, k: 3, v: [0, 0, -this.vs] });
  }
  fx(n: string, vol = 0.5, rate = 1) {
    this.band?.fx(n, vol, { rate });
  }
  private under(px: number, py: number, far: number) {
    const c = this.e.cam, v = new THREE.Vector3((px / this.W) * 2 - 1, 1 - (py / this.H) * 2, 0.5).applyMatrix4(c.projectionMatrixInverse);
    return v.multiplyScalar(far / -v.z).applyMatrix4(c.matrixWorld);
  }
  // The sun comes up, and the cranes of every sentence there is go round the vessel. Seconds until the page may speak.
  dawn(gold: boolean): number {
    const wait = this.phrase(true), h = this.front_;
    this.stage = "end";
    this.frontTo = this.s + 900;
    this.speedy = 170;
    this.waveC = [1.2, 0.8, 0.4];
    this.toHour("asa", 5.2);
    this.view(0);
    this.host ??= (() => {
      const c = new Cranes(this.e, 640, this.sheets.tex, CELLS);
      this.e.scene.add(c.mesh);
      return c;
    })();
    const used = Math.max(1, Math.min(this.cellAt, CELLS * CELLS));
    this.swarm = {
      t: 0,
      birds: Array.from({ length: 640 }, (_, i) => ({ ...newBird({ cell: i % used, size: 0, glow: 0.25, beat: Math.random() * 6, edge: 1 }), r: 1.8 + (i / 640) * 1.15 + Math.random() * 0.2, a: Math.random() * 6.283, h: (Math.random() - 0.5) * 0.5, w: 0.5 + Math.random() * 0.25, d: Math.random() * 2.4 })),
    };
    if (h) {
      h.pot.mood("happy");
      h.pot.anger = 0;
      this.after(wait, () => {
        h.pot.shine = 0.8;
        this.blaze(h.at, 18, [1, 0.8, 0.42]);
        this.shine(h, 70);
        this.band?.fx("boomL", 0.7);
        this.band?.fx("gold", gold ? 0.8 : 0.4);
        this.after(2.2, () => (h.pot.shine = 0.25));
      });
    }
    this.slip.fresh = !!this.visit;
    this.visit = { t: 0, in_: 2.4, stay: 3.2, out: 2.2, side: this.side, near: this.W > this.H ? 44 : 58, to: null };
    return 7.2;
  }

  // What is written on the page at home begins here: the crane keeps above it.
  above(px: number | null) {
    this.line = px;
  }
  private line: number | null = null;

  // ---- One moment ----
  override step(dt: number) {
    const tan = Math.tan((this.fov * Math.PI) / 360), up = this.line === null ? 0 : Math.atan((1 - ((this.line - 10) / this.H) * 2) * tan) + this.pitch;
    this.idle = this.stage === "home" && this.line !== null && this.W < this.H ? { y: clamp(4.3 + (7.6 + this.lead) * Math.tan(up) + 0.95, 2.8, 5), by: 0.25 } : { y: 3, by: 0.5 };
    if (this.hour) {
      const q = this.hour;
      q.t += dt;
      const k = Math.min(1, q.t / q.T);
      if (q.n++ % 4 === 0 || k >= 1) this.e.setLight(k >= 1 ? calm(q.b) : blend(calm(q.a), calm(q.b), ease(k)));
      if (k >= 1) this.hour = null;
    }
    if (this.coming.length && Math.floor(this.now * 9) !== Math.floor((this.now + dt) * 9)) this.fetch();
    if (this.stage === "sit") this.frontTo = Math.max(this.frontTo, this.s + 34);
    super.step(dt);
    this.porter(dt);
    this.swarming(dt);
  }
  protected override camera(dt: number, X: number, Y: number, Z: number) {
    const last = this.camP.clone();
    // Behind the crane, a little over the water, looking along the way.
    this.lead = near(this.lead, this.leadTo, 1.6, dt);
    const back = 7.6 + this.lead, sc = this.s - back, [cx, , cz] = this.world(sc, this.x * 0.3, 0), [lx, , lz] = this.world(sc + 40, 0, 0);
    this.base.set(near(this.base.x, cx, 6, dt), near(this.base.y, 4.3, 3, dt), cz);
    if (Math.abs(this.base.x - cx) > 30) this.base.x = cx;
    this.camP.copy(this.base);
    const d = new THREE.Vector3(lx - this.base.x, 0, lz - this.base.z).normalize();
    this.f.lerp(d, 1 - Math.exp(-2.4 * dt)).normalize();
    this.pitch = near(this.pitch, this.pitchTo, 2, dt);
    // Far enough off for all of it to be seen, up to the shard that hangs highest.
    const one = this.front_;
    this.dist = near(this.dist, Math.max(this.distTo, one && this.distTo > 60 ? Math.min(FAR, this.needs(one, this.size)) : 0), 2, dt);
    this.high = near(this.high, this.highTo, 2, dt);
    this.lamp.aim(this.f);
    this.hang(dt);

    const p = this.base.clone(), look = this.base.clone().addScaledVector(this.f, 40);
    look.y += Math.tan(this.pitch) * 40;
    let fov = this.fov;
    const v = this.visit;
    if (v) {
      v.t += dt;
      const a = ease(clamp(v.t / v.in_, 0, 1)), b = 1 - ease(clamp((v.t - v.in_ - v.stay) / v.out, 0, 1)), k = Math.min(a, b);
      const drift = clamp((v.t - v.in_ * 0.6) / (v.stay + v.in_), 0, 1), ang = v.side * k * (0.5 + 0.55 * drift);
      const r = this.dist + (v.near - this.dist) * k, h = this.front_, c = this.jar, s = Math.sin(ang), q = Math.cos(ang);
      p.set(c.x - (this.f.x * q - this.f.z * s) * r, this.base.y + (c.y + 5 * v.side * (0.5 - drift) - this.base.y) * k, c.z - (this.f.z * q + this.f.x * s) * r);
      // Out to the side stand trees and gates: we pass well over them.
      const off = ease(clamp((Math.abs(s) * r - 4) / 12, 0, 1));
      p.y = Math.max(2.6, p.y, p.y + (21 - p.y) * off);
      const t = v.to !== null && h ? this.shardAt(h, v.to).lerp(c, 0.45) : c;
      look.lerp(t, k);
      // As far off as what is looked at, so that the way there turns evenly.
      fov -= k * 6;
      if (v.t > v.in_ + v.stay * 0.92 && v.done) (v.done(), (v.done = undefined));
      if (v.t >= v.in_ + v.stay + v.out) this.visit = null;
    }
    const m = this.slip;
    if (m.fresh) (m.fresh = false), (m.t = 0), m.p.copy(last).sub(p), m.l.copy(this.camL).sub(look);
    if (m.t < SLIP) {
      const w = 1 - ease(m.t / SLIP);
      p.addScaledVector(m.p, w);
      look.addScaledVector(m.l, w);
      m.t += dt;
    }
    this.shake = near(this.shake, 0, 5, dt);
    const q = this.shake, t = this.now * 34;
    p.x += Math.sin(t) * q * 0.3;
    p.y += Math.cos(t * 1.3) * q * 0.28 + Math.sin(this.now * 0.6) * 0.12;
    this.camP.copy(p);
    this.camL.copy(look);
    const up = new THREE.Vector3(Math.sin(this.now * 0.4) * 0.006, 1, 0).normalize(), c = this.e.cam;
    c.matrixWorld.lookAt(p, look, up).setPosition(p);
    c.fov = near(c.fov, fov + this.boost * 4, 5, dt);
    c.updateProjectionMatrix();
    // On its side the page has the left half, and the vessel moves over.
    this.aside = near(this.aside, this.W > this.H && this.stage !== "cut" ? (this.stage === "home" ? 0.24 : v ? 0.2 : 0.46) : 0, 2.6, dt);
    if (this.aside > 0.002) {
      c.projectionMatrix.elements[8] -= this.aside;
      c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    }
    this.threading(dt);
    void [X, Y, Z];
  }
  // How far off a vessel of this size has to be to be seen whole, with some air to its sides.
  private needs(h: Held, size: number) {
    const tan = Math.tan((this.fov * Math.PI) / 360), tall = ((h.pot.highest - h.pot.lowest) * size + 2.5) / 2 / tan;
    return Math.max(tall / 0.47, (h.pot.broadest * size) / tan / Math.min(1, this.W / this.H) / 0.9);
  }
  // Where every vessel hangs: round a wide ring over the lake, the one in front nearest.
  private hang(dt: number) {
    this.apart = near(this.apart, this.stage === "home" ? 0 : 1, 1.6, dt);
    const n = Math.max(1, this.order.length), R = 62, r = new THREE.Vector3(-this.f.z, 0, this.f.x);
    if (!this.drag) this.turn = near(this.turn, this.turnTo, 3.2, dt);
    const u = new THREE.Vector3(), lifts = this.e.u.uLift.value;
    lifts.forEach((q) => (q.w = 0));
    let up = 0;
    // The ring is as wide as the one in front asks for: its neighbours come into view beside its shards, never behind them.
    const one = this.front_, side = (Math.PI * 2) / n;
    if (one && n > 3) {
      const z = this.dist + R * (1 - Math.cos(side)) * (1.5 + this.apart), edge = (one.pot.broadest * one.size * 1.08) / (this.dist - one.size * 0.6);
      const most = Math.max(...[1, -1].map((d) => this.held.find((h) => h.id === this.order[(this.order.indexOf(one.id) + d + n) % n])).map((h) => (h ? h.pot.broadest * h.size : 0)));
      this.wide = near(this.wide, clamp((edge * z + most) / (Math.sin(side) * R), 1.26 + this.apart * 0.5, 2.6), 2, dt);
    }
    for (const h of this.held) {
      const i = this.order.indexOf(h.id), a = wrap(((i - this.turn - this.drag) / n) * Math.PI * 2), front = Math.cos(a) * 0.5 + 0.5;
      const out = R * (1 - Math.cos(a)), away = this.dist + out * (1.5 + this.apart), lift = 1 - front;
      h.at.copy(this.base).addScaledVector(this.f, away).addScaledVector(r, Math.sin(a) * R * this.wide);
      h.pot.spread = 1 + 0.5 * clamp((front - 0.9) * 10, 0, 1);
      h.size = near(h.size, this.size * clamp(FAR / this.needs(h, this.size), 0.6, 1), 3, dt);
      // Never into the lake, however far its shards hang down.
      // Those to the side go over the trees and the gates, and come down only over open water.
      const over = Math.abs(Math.sin(a)) * R * this.wide, foot = 1.5 - h.pot.lowest * h.size + (front < 0.5 ? 15 : 15 * ease(clamp((over - 5) / 20, 0, 1)));
      h.foot = h.foot ? near(h.foot, foot, foot > h.foot ? 10 : 2.4, dt) : foot;
      h.at.y = Math.max(this.high + lift * (9 + 7 * Math.sin(h.bob * 5)), h.foot) + (1 + Math.sin(this.now * 0.5 + h.bob)) * 0.7;
      const g = h.pot.group;
      g.position.copy(h.at);
      g.scale.setScalar(h.size);
      h.yaw = near(h.yaw, h.yawTo, 2.6, dt);
      g.rotation.y = Math.atan2(this.base.x - h.at.x, this.base.z - h.at.z) + h.yaw + Math.sin(this.now * 0.23 + h.bob) * 0.07 + a * 0.5;
      h.pot.body.rotation.z = Math.sin(this.now * 0.41 + h.bob) * 0.03;
      h.pot.body.rotation.x = 0.06 + Math.sin(this.now * 0.33 + h.bob * 2) * 0.025;
      const d = u.copy(h.at).sub(this.camP).length(), close = this.visit && this.visit.to !== null && front > 0.98 ? clamp((h.size * 5.6 - d) / (h.size * 1.4), 0, 1) : 0;
      if (close || h.pot.way.lengthSq()) h.pot.way.copy(this.camP).sub(h.at).normalize().applyQuaternion(h.pot.body.getWorldQuaternion(new THREE.Quaternion()).invert()).multiplyScalar(close);
      h.pot.haze.set(this.lamp.haze.r, this.lamp.haze.g, this.lamp.haze.b, clamp(1 - Math.exp(-Math.max(0, d - Math.max(52, this.dist - 4)) * 0.0062), 0, 0.72 + 0.16 * clamp((0.5 - front) * 4, 0, 1)));
      h.pot.outlined(d < 95);
      h.pot.update(dt);
      g.updateMatrixWorld();
      if (front > 0.98) this.jar.copy(h.at);
      // What holds it up: the lake is drawn towards it, in rings and in drops of light that rise.
      if (front > 0.72 && up < 3) {
        const k = clamp((front - 0.72) * 6, 0, 1);
        lifts[up++].set(h.at.x, h.at.z, h.size * 0.8, k * (0.7 + 0.3 * Math.sin(this.now * 1.1 + h.bob)));
        if (Math.random() < dt * 11 * k) {
          const q = Math.random() * 6.283, w = h.size * (0.25 + Math.random() * 0.75), v = 3.2 + Math.random() * 3.4, life = (h.at.y - h.size * 0.4) / v;
          this.bits.one([h.at.x + Math.cos(q) * w, 0.2, h.at.z + Math.sin(q) * w], [this.f.x * this.vs - Math.cos(q) * w * 0.12, v, this.f.z * this.vs - Math.sin(q) * w * 0.12], [1, 0.78, 0.46], 1.5, clamp(life, 1.6, 4.5), 0.2 + Math.random() * 0.28, 3);
        }
      }
    }
  }
  // The gold that runs from the crane up to the crack.
  private threading(dt: number) {
    const y = this.fly2;
    if (!y) return void (this.thread.tint.value.w = near(this.thread.tint.value.w, 0, 2.4, dt));
    if (!y.t) this.thread.clear();
    const b = this.shardAt(y.h, y.i), n = Math.max(1, Math.ceil(dt * 240)), p = new THREE.Vector3();
    this.thread.tint.value.w = 2.2;
    for (let q = 0; q < n; q++) {
      y.t += dt / n;
      const k = clamp(y.t / y.T, 0, 1), e = k * k * (3 - 2 * k), w = Math.sin(Math.PI * e);
      p.set(this.heroB.x, this.heroB.y, this.heroB.z).lerp(b, e);
      p.x += Math.sin(e * 7.5) * w * y.h.size * 0.9 * this.side;
      p.y += Math.cos(e * 7.5) * w * y.h.size * 0.35 + w * 5;
      this.thread.add([p.x, p.y, p.z], 1);
    }
    this.bits.burst([p.x, p.y, p.z], 2, 2.4, [1, 0.76, 0.36], { size: 0.16 + clamp(y.t / y.T, 0, 1) * 0.5, life: 0.9, k: 1.8 });
    if (y.t > y.T) this.fly2 = null;
  }
  private porter(dt: number) {
    const yaw = Math.atan2(-this.f.x, -this.f.z);
    this.carry.forEach((q, i) => {
      const s = i % 2 ? 1 : -1, p = this.under(q.on ? q.x : q.x + s * 190, q.on ? q.y : q.y - 260, 9.5), b = q.b, first = b.size === 0;
      p.y += Math.sin(this.now * 1.5 + i * 2.2) * 0.05;
      const k = first ? 1e9 : 9;
      if (first) p.x += s * 5, (p.y += 3);
      b.x = near(b.x, p.x, k, dt);
      b.y = near(b.y, p.y, k, dt);
      b.z = near(b.z, p.z, first ? 1e9 : 30, dt);
      b.yaw = yaw + s * 0.5;
      b.pitch = 0.12;
      b.roll = s * -0.1;
      b.beat += dt * 7.5;
      b.size = near(b.size, 0.42, 6, dt) + (first ? 0.02 : 0);
      b.glow = 0.24;
    });
    this.carry = this.carry.filter((q) => q.on || Math.abs(q.b.y - this.camP.y) < 7);
    this.porters.draw(this.carry.map((q) => q.b));
  }
  private swarming(dt: number) {
    const S = this.swarm, h = this.front_;
    if (!S || !h) return void this.host?.draw([]);
    S.t += dt;
    for (const b of S.birds) {
      const k = ease(clamp((S.t - b.d) / 2.6, 0, 1));
      b.a += (dt * b.w * 1.5) / b.r;
      const r = b.r * h.size * (1.7 - 0.7 * k), x = Math.cos(b.a) * r, z = Math.sin(b.a) * r;
      b.x = h.at.x + x;
      b.y = h.at.y + b.h * h.size + Math.sin(b.a * 1 + 0.6) * h.size * 0.46 * b.r * 0.8 + (1 - k) * -26;
      b.z = h.at.z + z;
      if (b.y < 1.2) b.y = 1.2;
      b.yaw = Math.PI - b.a;
      b.roll = -0.35;
      b.pitch = Math.cos(b.a + 0.6) * 0.25;
      b.beat += dt * 7;
      b.size = k * 0.95;
      b.glow = 0.3;
    }
    this.host!.draw(S.birds);
  }
}
