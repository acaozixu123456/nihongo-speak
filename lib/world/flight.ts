// One night's flight. The page says what happened (a sentence is asked, the right sound was found, a wrong one)
// and this makes it so in the world: the crane, the drums, the doors, the land that unfolds, and the music.
import * as THREE from "three";
import { audioCtx, currentAudio } from "@/lib/client/audio";
import { onSound } from "@/lib/client/player";
import { setAudioSession } from "@/lib/client/recorder";
import { rankOf, type Key, type Pane } from "@/lib/verbs-model";
import { instruments, makeBank } from "./bank";
import { Air, type Scene } from "./air";
import { Band, type Bank } from "./band";
import { Chase } from "./chase";
import { Peak } from "./climb";
import { Bits, CELLS, Cranes, Sheets, Trail, newBird, type Bird } from "./crane";
import { Engine, wayD, wayX, type DriftKind } from "./engine";
import { Clouds, Whale, fuji, ridges } from "./far";
import { toGeo } from "./geo";
import { Gunto, type Plot } from "./gunto";
import { Niwa, type Bloom } from "./niwa";
import { Tabi } from "./tabi";
import { Uta } from "./uta";
import { Hanabi } from "./hanabi";
import { ORB_FRAG, ORB_VERT, way as winding } from "./glsl";
import { Kites, type Kana } from "./kites";
import type { Omen } from "@/lib/verbs-omen";
import { Koto } from "./koto";
import { rgb, type P3, type RGB, type Raw } from "./kit";
import { Isles, kept, type Made } from "./isles";
import { KINDS, LONE, LONG, SPANS, lakeOf, lived, type Country } from "./land";
import { lightAt, type When } from "./hours";
import { blend as between, LIGHTS, moonless, turnedTo, type Light, type Season } from "./light";
import { CLOUD, LEVELS, NEEDLE, climbs, folded } from "./needle";
import { Plumes } from "./plume";
import { Boughs, grown, LEAN } from "./bough";
import { eyeOf, type Eye } from "./breath";
import { Ikki } from "./ikki";
import { Doors, type Art } from "./doors";
import { Folio, SCRAP, angleOf, type Way } from "./folio";
import { DYES, PAPERS, pageAfter, type Page } from "./pages";
import { Near, VIEWS, type View } from "./near";
import { Rack, STOREY, type High, type Labels, type StageId } from "./tower";
import { Senmon, type Gate } from "./senmon";
import { phrasesFor, type Line, type Song } from "./songs";
import { musicOn, setMusicOn } from "./music";
import { Wonders, type Begin, type WonderName } from "./wonder";
import { plumage, seedOf, tancho, washi } from "./washi";

export type Grade = "fast" | "fine" | "ok";
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const ease = (k: number) => k * k * (3 - 2 * k);
const near = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);

let bank: Promise<Bank> | null = null;
const bankFor = (ctx: BaseAudioContext) => (bank ??= makeBank(ctx).catch((e) => ((bank = null), Promise.reject(e))));

const AIR: Record<Country, [DriftKind, number, number]> = { haru: ["petal", 420, 1], natsu: ["firefly", 210, 1], aki: ["maple", 300, 1], fuyu: ["snow", 900, 0.9], ten: ["none", 0, 0], asa: ["petal", 200, 1], mizu: ["petal", 160, 1], umi: ["petal", 200, 1] };
const RIDGE: Record<Country, [number, number, boolean] | null> = { haru: [0x6a5a9a, 0x7a6aa8, false], natsu: [0x1d4a58, 0x24586a, false], aki: [0x5a3a5a, 0x6a4a72, false], fuyu: [0x5a7ab0, 0x7a98c8, true], ten: null, asa: null, mizu: null, umi: [0xa88ab4, 0xc0a2c4, false] };
// On a wide page the towers stand this far to the right of the middle, in half pages; the sheet is on the left.
const SLIDE = 0.28;
const HIGH = (c: Country) => c === "ten" || c === "asa";
// How rich the crane is after so many right in a row: 0 white paper, 3 a phoenix.
// The dragon that shows best against each season's sky.
const DYE: Record<Country, number[]> = { haru: [1, 4], natsu: [0, 2], aki: [1, 3], fuyu: [0, 2], ten: [2, 0], asa: [0], mizu: [0], umi: [0] };
// What a window tears into: the colour of the light that comes out.
const SPILL: Record<Country, RGB> = { haru: [1, 0.62, 0.5], natsu: [0.62, 1, 0.72], aki: [1, 0.6, 0.24], fuyu: [0.72, 0.88, 1], ten: [0.78, 0.76, 1], asa: [1, 0.72, 0.62], mizu: [1, 0.66, 0.5], umi: [1, 0.72, 0.62] };
// What it is white with inside the clouds.
const MIST: Partial<Record<Country, RGB>> = { haru: [0.95, 0.68, 0.78], natsu: [0.4, 0.68, 0.66], aki: [0.95, 0.66, 0.44], fuyu: [0.78, 0.88, 1] };
// The light a country is seen in.
const lightOf = (c: Country): Season => (c === "mizu" ? "yoi" : c === "umi" ? "asa" : c);
const DAWN = (c: Country) => c === "asa" || c === "umi";

type Kept = { geo: THREE.BufferGeometry; raw: Raw };
type Leaf = { i: number; c: Country; all: THREE.Object3D[]; mats: THREE.Material[]; extra: THREE.BufferGeometry[] };
// One's own water: the islands, what was said right, the hour; whether the flowers open now, and how many buds are new.
export type Own = { shores: Plot[]; blooms: Bloom[]; when: When; fresh: boolean; risen: number };
type Back = { c: Country; g: THREE.Group; free: THREE.Vector4[]; mats: THREE.ShaderMaterial[] };
// A view that is a sheet of paper: which piece of the way it is on, and how long it has been seen. Without a page it is the flight.
type Spread = { c: Country; page: Page | null; i: number; s: number; t: number; back: Back; front?: [number, number] };
type Fly = "glide" | "seek" | "hang" | "dash" | "bump";

export class Flight {
  readonly e: Engine;
  band: Band | null = null;
  protected nature: Air | null = null;
  protected outdoors: Scene | null = null; // whose water one hears when nobody plays
  combo = 0;
  lights = 0; // orbs caught
  lightsAll = 0;
  frames = { n: 0, late: 0, worst: 0 };
  // ---- where ----
  protected s = 0;
  protected x = 0;
  protected y = 3;
  protected vs = 14;
  protected vx = 0;
  protected vy = 0;
  protected want = { x: 0, y: 3 };
  protected idle = { y: 3, by: 0.5 }; // how high it glides, left to itself
  protected mode: Fly = "glide";
  protected cruise = 14;
  protected front = 1e6;
  protected frontTo = 1e6;
  protected camP = new THREE.Vector3(0, 5, 9);
  protected camL = new THREE.Vector3(0, 3, -20);
  protected shake = 0;
  protected boost = 0;
  protected spin = 0;
  protected dull = 0;
  protected hold = 42; // how far before the towers the glass waits
  protected ahead = 17; // and how far in front of the glass the crane does
  protected W = 390;
  protected H = 844;

  protected hero: Cranes;
  protected gift: Cranes;
  protected flock: Cranes;
  protected many: Cranes | null = null;
  protected sheets: Sheets;
  protected heroB = newBird({ size: 0.98, glow: 0.3 });
  protected twin = newBird();
  protected giftB = newBird({ size: 0 });
  protected birds: (Bird & { text: string; seed: number })[] = [];
  protected cellAt = 0;
  protected giftTex: THREE.CanvasTexture;
  protected heroTex: THREE.CanvasTexture;
  protected bits: Bits;
  protected trail: Trail;
  protected trailL: Trail;
  protected trailR: Trail;
  protected racks: Rack[];
  protected rack: Rack;
  protected doors: Doors;
  protected clouds: Clouds;
  protected whale: Whale;
  protected puffs: { at: THREE.InstancedBufferAttribute; how: THREE.InstancedBufferAttribute; mesh: THREE.Mesh; list: { p: P3; v: P3; t: number; life: number; size: number }[] };

  protected store = new Map<string, Promise<Kept> | Kept>();
  protected leaves = new Map<number, Leaf>();
  protected plan: { from: number; c: Country }[] = [{ from: -9, c: "haru" }];
  protected backs: Back[] = [];
  protected worker: Worker | null = null;
  protected asked = new Map<number, (r: Raw) => void>();
  protected askN = 0;
  protected place: Country = "haru";
  get here() {
    return this.going?.c ?? this.place;
  }
  protected lightA: Light = LIGHTS.yoi;
  protected fade: { from: Light; to: Light; t: number; T: number; n: number } | null = null;

  protected raf = 0;
  protected last = 0;
  protected off: () => void;
  protected dead = false;
  protected slow = 0;
  protected timers: { at: number; f: () => void }[] = [];
  now = 0;

  constructor(host: HTMLElement, o: { manual?: boolean; samples?: number; bend?: number } = {}) {
    const el = document.createElement("canvas");
    el.setAttribute("aria-hidden", "true");
    host.appendChild(el);
    this.e = new Engine(el, o.bend);
    if (o.samples !== undefined) this.e.samples = o.samples;
    const e = this.e;
    this.sheets = new Sheets(e);
    const pic = (n: number) => {
      const c = document.createElement("canvas");
      c.width = c.height = n;
      const t = new THREE.CanvasTexture(c);
      t.flipY = false;
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.anisotropy = 4;
      return t;
    };
    this.heroTex = pic(512);
    this.giftTex = pic(512);
    tancho((this.heroTex.image as HTMLCanvasElement).getContext("2d")!, 512);
    this.hero = new Cranes(e, 2, this.heroTex, 1);
    this.gift = new Cranes(e, 1, this.giftTex, 1);
    this.flock = new Cranes(e, CELLS * CELLS, this.sheets.tex, CELLS);
    this.bits = new Bits(e);
    this.trail = new Trail(e, 88, 0.07);
    this.trailL = new Trail(e, 50, 0.03);
    this.trailR = new Trail(e, 50, 0.03);
    this.racks = [new Rack(e), new Rack(e)];
    this.boughs = [new Boughs(e), new Boughs(e)];
    this.nears = [new Near(e), new Near(e)];
    this.rack = this.racks[0];
    this.doors = new Doors(e);
    this.clouds = new Clouds(e);
    this.clouds.mesh.visible = false;
    this.whale = new Whale(e);
    const N = 44, at = new Float32Array(N * 4), how = new Float32Array(N * 4);
    const pm = e.mist([...at], [...how], { value: 0 }, true), g = pm.geometry as THREE.InstancedBufferGeometry;
    this.puffs = { at: g.getAttribute("at") as THREE.InstancedBufferAttribute, how: g.getAttribute("how") as THREE.InstancedBufferAttribute, mesh: pm, list: [] };
    this.orbs = this.makeOrbs();
    e.scene.add(this.hero.mesh, this.gift.mesh, this.flock.mesh, this.bits.mesh, this.trail.mesh, this.trailL.mesh, this.trailR.mesh, this.racks[0].group, this.racks[1].group, this.boughs[0].group, this.boughs[1].group, this.nears[0].group, this.nears[1].group, this.doors.mesh, this.clouds.mesh, this.whale.mesh, pm, this.orbs.mesh);
    try {
      this.worker = new Worker(new URL("./fold.worker.ts", import.meta.url), { type: "module" });
      this.worker.onmessage = (m: MessageEvent<{ id: number; r: Raw }>) => {
        this.asked.get(m.data.id)?.(m.data.r);
        this.asked.delete(m.data.id);
      };
      this.worker.onerror = () => {
        // Folded here instead.
        const left = [...this.waiting];
        this.worker = null;
        left.forEach((f) => f());
      };
    } catch {
      this.worker = null;
    }
    e.setLight(LIGHTS.yoi);
    e.setDrift("petal", 420);
    this.backs.push(this.back("haru", 1));
    this.fit();
    addEventListener("resize", this.fit);
    this.off = onSound((on) => (this.band?.duck(on), this.nature?.duck(on)));
    document.addEventListener("visibilitychange", this.hide);
    document.addEventListener("pointerdown", this.touch);
    // Built while one still looks around, so that the first tap is heard at once.
    this.after(1.6, () => void instruments());
    if (!o.manual) this.raf = requestAnimationFrame(this.loop);
  }
  protected loop = (t: number) => {
    this.raf = requestAnimationFrame(this.loop);
    const gap = this.last ? t - this.last : 16;
    this.last = t;
    if (gap < 1000 && !document.hidden) {
      this.frames.n++;
      if (gap > 34) this.frames.late++;
      this.frames.worst = Math.max(this.frames.worst, gap);
      this.pace(gap);
    }
    for (let i = 0; i < this.hurry; i++) this.step(Math.min(0.05, gap / 1000));
    this.e.render();
  };
  // How many times as fast the world goes on: more than once when somebody taps to be done with looking.
  hurry = 1;
  // A phone that can't keep up gets a smaller picture, never a jerky one.
  protected pace(gap: number) {
    this.slow = this.slow * 0.97 + (gap > 23 ? 1 : 0) * 0.03;
    this.mean = this.mean * 0.97 + Math.min(gap, 120) * 0.03;
    if (this.slow < 0.55 || this.e.scale <= 0.5 || this.now < this.settled + 2.5) return;
    // Held at thirty a second to save the battery, a smaller picture wouldn't be a faster one: back to the full size.
    if (this.before && this.mean > this.before * 0.94 && this.mean < 36) {
      this.settled = 1e9;
      this.e.samples = 4;
      this.e.scale = 1;
    } else {
      this.before = this.mean;
      this.settled = this.now;
      this.e.scale = Math.max(0.5, this.e.scale - 0.12);
      if (this.e.scale < 0.8) this.e.samples = 0;
    }
    this.e.fit();
    this.slow = 0;
  }
  protected mean = 16;
  protected before = 0;
  protected settled = 0;
  protected fit = () => {
    this.W = innerWidth;
    this.H = innerHeight;
    this.e.size(this.W, this.H, Math.min(2, devicePixelRatio || 1));
    const wide = this.W / this.H, tan = Math.tan(((wide > 1 ? 46 : 60) * Math.PI) / 360);
    this.fov = wide > 1 ? 46 : 60;
    this.tan = tan;
    if (this.book) this.folio?.resize(this.W, this.H);
    this.frame();
  };
  protected tan = 0.577;
  // Metres to the pixel, so that the towers, roof and all, fill the page between the sheet and its foot. On its side they have the right
  // three fifths of it.
  protected frame() {
    ({ foot: this.foot, per: this.per, hold: this.hold } = this.framing(this.rack));
  }
  protected framing(r: Rack) {
    const span = r.span, wide = this.W > this.H, top = wide ? this.H * 0.18 : this.sheet + 10 + 0.08 * this.H, low = this.H - (wide ? 56 : clamp(this.H * 0.125, 70, 96)), foot = low - r.lift * this.H;
    // A roof may go up behind the sheet, a window never.
    const per = Math.min(((low - top) / span.top) * r.size * (1 - this.room * 0.2), (foot - (wide ? 52 : this.sheet + 16)) / span.win, (this.W * (wide ? 0.6 : 0.97)) / (span.right - span.left));
    return { foot, per, hold: this.H / 2 / this.tan / per };
  }
  protected per = 14; // pixels to a metre, at the towers
  protected foot = 600; // where on the page they stand
  // How far down the page the sheet with the question reaches: the drums keep clear of it.
  sheet = 0;
  protected tall = 0; // the longest there has been
  hangs = 0; // and as it is now, with what an answer adds to it
  beside = 0; // how far across it reaches, on a wide page, where it is at the left
  hung(el: HTMLElement | null) {
    this.hangs = el ? el.offsetTop + el.offsetHeight : 0;
    this.beside = el ? el.offsetLeft + el.offsetWidth : 0;
  }
  // On the page of one verb the lower part is covered: what matters is lifted into the upper.
  lift = 0;
  protected lens = { x: 0, y: 0 };
  protected room = 0;
  // through: how far the glass has gone after the crane, which takes the slide back as it goes.
  protected shift(on: boolean, dt: number, through: number | null = null) {
    // While a dragon is painted it has the sky between the sheet and the towers.
    this.room = near(this.room, this.quickly ? 1 : 0, 6, dt);
    this.frame();
    this.framed = through !== null ? Math.min(this.framed, 1 - through) : near(this.framed, on ? 1 : 0, this.quickly ? 13 : on ? (this.brisk ? 7 : 3) : 4.5, dt);
    // The glass looks level, so that what is upright stays so; the picture is slid instead, as with a view camera.
    const wide = this.W > this.H, y = ((this.foot - this.camP.y * this.per - this.H / 2) * 2) / this.H, x = wide ? SLIDE : 0;
    this.lens.x = this.framed * x;
    this.lens.y = this.framed * y;
    this.lifted = near(this.lifted, this.lift, 3, dt);
    const c = this.e.cam, e = c.projectionMatrix.elements;
    e[8] -= this.lens.x;
    e[9] += this.lens.y - this.lifted;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }
  protected boughs: Boughs[];
  protected nears: Near[];
  protected framed = 0;
  protected lifted = 0;
  protected fov = 60;
  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    removeEventListener("resize", this.fit);
    document.removeEventListener("visibilitychange", this.hide);
    document.removeEventListener("pointerdown", this.touch);
    this.off();
    this.worker?.terminate();
    this.band?.stop(0.2);
    this.nature?.stop();
    this.folio?.destroy();
    this.e.destroy();
    this.e.canvas.remove();
  }
  protected after(secs: number, f: () => void) {
    this.timers.push({ at: this.now + secs, f });
  }
  // The same for the page: by the world's own clock, which can be hurried.
  then(secs: number, f: () => void) {
    this.after(secs, f);
  }

  // ---- Sound ----
  protected song: Song | null = null;
  protected lines: Line[] = [];
  protected at = 0;
  protected quiet = false;
  protected touch = () => {
    if (this.band || this.outdoors) setTimeout(() => (!this.band || this.band.ctx !== currentAudio()) && void this.sound(), 0);
  };
  protected hide = () => {
    if (document.hidden) this.band?.music(false);
    else if (musicOn()) this.band?.music(true);
    this.outside();
    this.last = 0;
  };
  // From a tap. The phone may have thrown the old audio away while the page was hidden: a new band is hired.
  async sound(): Promise<Band | null> {
    try {
      const b = await bankFor(audioCtx());
      if (this.dead) return null;
      if (this.band && this.band.ctx === currentAudio()) return this.band;
      const old = this.band;
      this.band = new Band(audioCtx(), b);
      this.band.music(musicOn());
      this.band.hush(this.quiet);
      const was = old?.playing;
      old?.stop(0);
      if (was && this.song) {
        this.band.level = old!.level;
        this.band.start(this.song);
        this.band.run();
      }
      this.nature?.stop();
      this.nature = new Air(this.band.ctx, this.band.mouth);
      this.nature.hush(this.quiet);
      this.nature.run();
      this.outside();
      return this.band;
    } catch {
      return null;
    }
  }
  // The water is heard where there is some, and as long as there is no music.
  protected outside() {
    this.nature?.go(this.song || document.hidden || !musicOn() ? null : this.outdoors);
  }
  // The band holds its breath while somebody speaks.
  hush(on: boolean) {
    this.quiet = on;
    this.band?.hush(on);
    this.nature?.hush(on);
  }
  setMusic(on: boolean) {
    setMusicOn(on);
    this.band?.music(on);
    this.outside();
  }
  async play(song: Song, slots: number) {
    this.song = song;
    this.lines = phrasesFor(song, Math.max(2, slots));
    this.at = 0;
    // Heard with the phone's side switch on silent too, like the voices are.
    if (!this.quiet) setAudioSession("playback");
    this.outside();
    const b = await this.sound();
    if (!b || this.song !== song) return;
    b.level = this.heat = 0;
    b.dull(false);
    b.start(song);
    b.hint(this.lines[0]?.p ?? null);
    b.run();
  }
  quietDown() {
    this.song = null;
    this.band?.stop(0.8);
    this.outside();
  }
  protected hears(scene: Scene | null) {
    this.outdoors = scene;
    this.outside();
  }
  protected get clock() {
    return this.band?.ctx.currentTime ?? performance.now() / 1000;
  }
  // The next phrase of the song: seconds from now until its first beat.
  protected phrase(last = false): number {
    if (!this.band?.playing) return 0.42;
    const l = last ? this.lines[this.lines.length - 1] : this.lines[Math.min(this.at, this.lines.length - 2)];
    this.at++;
    const tears = Math.max(0.1, this.band.cue(l, this.at, last ? 0.8 : undefined, last) - this.clock);
    this.band.hint(last ? null : this.lines[Math.min(this.at, this.lines.length - 2)].p);
    return tears;
  }
  // How far the band has warmed to it: the longer the run, the more of them play. A miss sends the last two home, not everybody.
  private heat = 0;
  protected setLevel(by: number) {
    const FROM = [0, 2, 4, 7, 11], level = () => FROM.findLastIndex((n) => this.heat >= n);
    this.heat = by < 0 ? FROM[Math.max(0, level() - 2)] : this.heat + by;
    if (this.band) this.band.level = level();
  }

  // ---- Land ----
  protected waiting = new Set<() => void>();
  protected fold(c: Country, kind: number): Promise<Kept> {
    const no = c === "mizu" ? lakeOf(this.place, kind) : kind, key = this.keyOf(c, kind), was = this.store.get(key);
    if (was) return Promise.resolve(was);
    const p = new Promise<Raw>((done) => {
      const here = () => {
        this.waiting.delete(here);
        done(folded(c, no));
      };
      if (!this.worker) return here();
      const id = ++this.askN;
      this.waiting.add(here);
      this.asked.set(id, (r) => {
        this.waiting.delete(here);
        done(r);
      });
      this.worker.postMessage({ id, c, kind: no });
    }).then((raw) => {
      const k: Kept = { geo: toGeo(raw), raw };
      this.store.set(key, k);
      return k;
    });
    this.store.set(key, p);
    return p;
  }
  // Every country has a lake of its own. One sign for the number, whatever it is.
  protected keyOf(c: Country, kind: number) {
    return `${c}${(c === "mizu" ? lakeOf(this.place, kind) : kind).toString(36)}`;
  }
  // Folded beforehand, so that it is there when we arrive.
  foresee(...cs: Country[]) {
    for (const c of cs) for (let k = 0; k < KINDS; k++) void this.fold(c, k);
  }
  prepare(...cs: Country[]) {
    for (const c of cs) for (let k = 0; k < KINDS; k++) void this.fold(c, k);
    for (const c of cs) if (climbs(c)) void this.fold(c, NEEDLE);
  }
  protected countryAt(i: number): Country {
    let c = this.plan[0].c;
    for (const p of this.plan) if (i >= p.from) c = p.c;
    return c;
  }
  protected kindAt(i: number) {
    return ((i % KINDS) + KINDS) % KINDS;
  }
  protected keep() {
    if (this.book?.now.page) return this.keepPages();
    // Whoever looks back from above sees the lake all the way that was flown.
    const old = this.senmon?.over ? Math.min(6, Math.ceil(this.senmon.long / LONG)) : 0, here = Math.floor((this.s - 26) / LONG), i0 = here - old, n = (this.place === "natsu" ? 3 : 4) + old;
    for (let j = 0; j <= n; j++) {
      const i = here + (j > n - old ? n - old - j : j);
      const c = this.countryAt(i), was = this.leaves.get(i);
      if (was && was.c === c) continue;
      if (was) this.drop(was);
      if (this.leaf(i, c)) break; // one a frame
    }
    for (const l of this.leaves.values()) if ((l.i < i0 || l.i > i0 + n + 1) && !this.bound(l.i)) this.drop(l);
    this.unmirrored(this.s);
    if (this.book?.next) this.keepPages();
  }
  protected unmirrored(s: number) {
    const far = Math.floor(s / LONG) + 2;
    this.e.notMirrored = [...[...this.leaves.values()].filter((l) => l.i >= far || l.i < far - 4).flatMap((l) => l.all), ...this.boughs.map((b) => b.group), ...this.nears.filter((n) => !n.stands).map((n) => n.group)];
  }
  // One piece of the land put where it belongs, if it is folded already.
  protected leaf(i: number, c: Country): Leaf | null {
    const k = this.store.get(this.keyOf(c, this.kindAt(i)));
    if (!k || k instanceof Promise) return void this.fold(c, this.kindAt(i)), null;
    const off = { value: -i * LONG }, mat = this.e.paper({ uOff: off }), m = new THREE.Mesh(k.geo, mat);
    m.frustumCulled = false;
    const leaf: Leaf = { i, c, all: [m], mats: [mat], extra: [] };
    const lit = k.raw.lamps.filter((l) => l.s > 0);
    if (lit.length) {
      const h = this.e.halos(lit, off);
      leaf.all.push(h);
      leaf.mats.push(h.material as THREE.Material);
      leaf.extra.push(h.geometry);
    }
    if (k.raw.falls.length) {
      const f = this.e.falls(k.raw.falls, off);
      leaf.all.push(f);
      f.children.forEach((q) => (leaf.mats.push((q as THREE.Mesh).material as THREE.Material), leaf.extra.push((q as THREE.Mesh).geometry)));
    }
    leaf.all.forEach((q) => ((q.visible = !this.below), this.e.scene.add(q)));
    this.leaves.set(i, leaf);
    return leaf;
  }
  protected drop(l: Leaf) {
    l.all.forEach((q) => this.e.scene.remove(q));
    l.mats.forEach((m) => m.dispose());
    l.extra.forEach((g) => g.dispose());
    this.leaves.delete(l.i);
  }
  protected static fujiG: THREE.BufferGeometry | null = null;
  protected readonly veil = { value: 0 }; // how much of Fuji goes into the sky while towers would cut it to pieces
  // side: 1 in the season we are in, 2 seen through the doors.
  protected back(c: Country, side: 1 | 2, far: [number, number, number, number] = [330, 88, 560, 180]): Back {
    const g = new THREE.Group(), free: THREE.Vector4[] = [], mats: THREE.ShaderMaterial[] = [], r = RIDGE[c];
    const put = (geo: THREE.BufferGeometry, thin: number, veil: THREE.IUniform = { value: 0 }, moonlit = 0) => {
      const f = new THREE.Vector4(0, 0, 0, 1), m = this.e.paper({ uStill: { value: 1 }, uMoonlit: { value: moonlit }, uThin: { value: thin }, uSide: { value: side }, uVeil: veil, uFree: { value: f } }), q = new THREE.Mesh(geo, m);
      q.frustumCulled = false;
      free.push(f);
      mats.push(m);
      g.add(q);
    };
    put((Flight.fujiG ??= fuji()), DAWN(c) ? 0.3 : c === "ten" ? 0.3 : 0.36, this.veil, +!DAWN(c));
    if (r) {
      put(ridges(5, rgb(r[0]), { r: far[0], h: far[1], snow: r[2] }), 0.8);
      put(ridges(9, rgb(r[1]), { r: far[2], h: far[3], snow: r[2] }), 0.62);
    }
    if (r) {
      // Behind one's back: seen only by who turns round.
      put(ridges(23, rgb(r[1]), { r: 620, h: 120, snow: r[2], gap: 0.72, behind: true }), 0.62);
      g.children[3].visible = false;
    }
    this.e.scene.add(g);
    return { c, g, free, mats };
  }
  protected dropBack(b: Back) {
    this.e.scene.remove(b.g);
    b.mats.forEach((m) => m.dispose());
    b.g.children.slice(1).forEach((q) => (q as THREE.Mesh).geometry.dispose());
  }

  // ---- What the page asks for ----
  // The first page: gliding over the town at dusk.
  // dragons: how many were brought to life so far; the last of them flies there too.
  // own: what is on the water there, for whoever has said anything yet.
  home(known: { id: string; text: string }[], dragons = 0, own?: Own, then: (n: Niwa) => void = () => {}) {
    if (own) {
      const land = () => (this.disembark(), then(this.harbor(own, dragons)));
      this.athome = true;
      if (this.now < 0.5) return land(); // the very first thing one sees
      this.cloud.go = 1;
      this.cloud.then = land;
      return;
    }
    this.ashore();
    this.grounded();
    this.ungate();
    this.athome = true;
    this.hears("pond");
    this.toLight("yoi", 1.2);
    this.mode = "glide";
    this.cruise = 11;
    this.frontTo = this.front = 1e6;
    this.combo = 0;
    this.dress(true);
    this.dull = 0;
    this.racks.forEach((r) => r.hide());
    this.many = null;
    if (this.elsewhere("haru")) this.jump("haru");
    this.birds = [];
    known.slice(0, 9).forEach((k) => this.join(k.text, seedOf(k.id), true));
    if (dragons > 0) {
      this.chase.hide();
      this.chase.now.tall = 12;
      this.chase.now.join(this.s, dragons - 1);
    } else this.chased?.hide();
  }
  protected elsewhere = (c: Country) => this.place !== c || !!this.staging || this.countryAt(Math.floor(this.s / LONG)) !== c;
  // Straight to another country, without doors.
  protected jump(c: Country) {
    this.sweep();
    this.doors.hide();
    this.e.door = null;
    this.going = null;
    [...this.leaves.values()].forEach((l) => this.drop(l));
    this.s = Math.ceil((this.s + 10) / (LONG * KINDS)) * LONG * KINDS + 4;
    this.plan = [{ from: 0, c }];
    this.place = c;
    this.backs.forEach((b) => this.dropBack(b));
    this.backs = [this.back(c, 1)];
    this.sea();
    const [k, n, a] = AIR[c];
    this.e.setDrift(k, n, a);
    this.camP.set(this.x * 0.5, 5, 9);
    this.staging = null;
    this.painting = false;
    this.chased?.hide();
  }
  protected sea() {
    const a = HIGH(this.place) || this.below > 0, b = this.going ? HIGH(this.going.c) : a;
    this.clouds.mesh.visible = a || b;
    this.e.u.uRiver.value = a || b ? 1 : 0;
    this.e.u.uSplit.value = a === b ? 0 : b ? 1 : 2;
  }
  // round: sun or moon so far round to the right of where they stand at that hour.
  protected toLight(to: Season, T = 2.5, round = 0) {
    if (this.lit === to && this.round === round) return;
    this.lit = to;
    this.round = round;
    this.fade = { from: this.lightA, to: round ? turnedTo(LIGHTS[to], round) : LIGHTS[to], t: 0, T, n: 0 };
  }
  protected round = 0;
  protected lit: Season = "yoi";

  // Off we go: the world lies down flat ahead, blank paper again, to be opened sentence by sentence.
  start(c: Country = "haru") {
    this.ashore();
    this.grounded();
    this.ungate();
    this.hurry = 1;
    this.athome = false;
    this.posed = "";
    this.lights = this.lightsAll = 0;
    this.combo = this.whales = 0;
    this.dress(true);
    this.birds = [];
    this.chased?.hide();
    this.wonders?.clear();
    this.koto?.clear();
    this.heard.clear();
    this.made = [];
    this.sweep();
    this.due = null;
    this.gaze = 0;
    this.nears.forEach((n) => n.hide());
    this.bag.c = null;
    this.resting = false;
    this.idle = { y: 3, by: 0.5 };
    this.warm();
    if (this.elsewhere(c)) this.jump(c);
    this.toLight(lightOf(c), 2.2);
    this.front = this.s + 150;
    this.frontTo = this.s + 74;
    this.cruise = 20;
    this.mode = "glide";
    this.nextS = this.frontTo - 14;
    this.dueAt = this.now + 1.4;
  }
  protected nextS = 0;
  protected dueAt = 0;
  protected snap(s: number) {
    // Between the gates of a row of torii, and clear of bridges.
    let r = Math.round(s / 8) * 8;
    for (let k = 0; k < 6; k++) {
      const i = Math.floor(r / LONG), z = r - i * LONG, hit = SPANS[this.staging ?? this.countryAt(i)][this.kindAt(i)].some(([a, b]) => z > a - 3 && z < b + 3);
      if (!hit && z > 5.9 && z < LONG - 5.9) break;
      r += 8;
    }
    return r;
  }
  // The drums come up ahead with their sounds on them.
  // plain: as one knows them, for who is new; otherwise never twice running in the same way.
  ask(labels: Labels, o: { keys?: Pane[]; blank?: boolean; quick?: boolean; id?: string; plain?: boolean; level?: number } = {}) {
    // Asked while still in the hall below: where it is to stand is known once we are out.
    if (this.steps && o.level && this.steps.n < o.level) return void (this.onOut = () => this.ask(labels, o));
    if (this.hall && !this.steps && !this.quickly) return void ((this.posed = o.id ?? ""), (this.onOut = () => this.ask(labels, o)));
    const next = this.racks[this.rack === this.racks[0] ? 1 : 0], was = this.rack.s;
    const going = this.steps && o.level !== undefined, up = (going ? Math.min(2, o.level!) : 0) as High, plain = o.quick || o.plain, flip = !plain && Math.random() < 0.5;
    let view = going || plain ? null : this.another();
    // At that speed nothing is flown through on the way.
    for (let i = 0; i < 5 && view && this.brisk && ["bridge", "gate", "torii"].includes(view.near); i++) view = this.another();
    this.staged = going ? (["water", "peak", "front"] as const)[up] : (view?.stage ?? "front");
    this.bag.near = view?.near ?? "";
    this.faces = flip ? -1 : 1;
    next.place(this.staged, flip, o.keys, Math.random() < 0.5);
    this.rack = next;
    this.frame();
    // The next sheet may have more lines on it than this one: then the glass waits further off than it would now.
    const kept = this.sheet;
    this.sheet = this.tall = Math.max(this.tall, kept, 0.25 * this.H);
    const furthest = this.framing(next).hold;
    this.sheet = kept;
    // One after another they stand just so far apart that the glass, waiting for the answer, has left the last one behind it,
    // and also the one that stands further back, if that was it.
    const stop = this.hold - this.ahead, near = Math.max(this.s + stop + 4, was + furthest + 9, this.brisk ? this.leaving.s + furthest + 3.6 : 0), least = Math.max(this.brisk ? Math.max(near, this.s + stop + 14) : this.s + stop + 30, this.going ? this.doors.s + this.hold + 16 : 0);
    // Asked on the way down from the clouds, they stand just beyond where it comes to the river.
    const at = up ? Math.max(this.steps!.s, least) : this.landing ? this.snap(Math.max(least, this.nodes[this.nodes.length - 1].s + stop + 8)) : this.snap(o.quick ? near : clamp(this.nextS, least, Math.max(least, this.s + stop + 84)));
    this.rack.set(at, labels, o.keys, o.blank, { c: this.staging ?? this.countryAt(Math.floor(at / LONG)), quick: o.quick || this.brisk, high: up });
    this.says = labels;
    if (this.frontTo < at + 62) this.frontTo = at + 62;
    if (o.quick) this.frontTo = at + 62;
    const c = this.e.u.uClear.value[this.racks.indexOf(this.rack)];
    const mid = (this.rack.span.left + this.rack.span.right) / 2;
    this.e.u.uSight.value[this.racks.indexOf(this.rack)].set(at - this.hold, wayX(this.hold - at), (wayX(-at) + mid - wayX(this.hold - at)) / this.hold, this.hold);
    c.set(at - this.hold + LEAN - 25, at + (this.here === "natsu" ? 94 : 78), at, 0);
    if (up) {
      // So high up nothing of the land is in the way.
      if (up === 1) c.set(1e9, 1e9, 1e9, 0);
      this.e.u.uSight.value[this.racks.indexOf(this.rack)].set(-1e9, 0, 0, 1);
      this.rack.raise(up === 1 ? this.peak!.top : CLOUD - this.below, up === 2 && !this.below);
      this.nodes[this.nodes.length - 1].s = at - this.hold;
    }
    const own = this.racks.indexOf(this.rack);
    this.boughs[own].group.visible = false;
    this.nears[own].hide();
    if (view && view.near !== "trees") this.nears[own].set(view.near, this.staging ?? this.countryAt(Math.floor(at / LONG)), this.outlook(), flip, (s) => wayX(-s));
    this.bare = o.plain || view?.near === "trees";
    if (this.bare) grown(this.staging ?? this.countryAt(Math.floor(at / LONG)), this.hold, this.rack.all);
    this.nextS = at;
    if (!this.going) this.koto?.until(at - 5, this.hold);
    this.leaving.omen = undefined;
    this.mode = "seek";
    this.hall = null;
    this.posed = o.id ?? "";
    this.quickly = !!o.quick;
    this.want = { x: 0, y: 2.5 };
  }
  protected staged: StageId = "front";
  protected looked = 0;
  protected askew = 0;
  protected faint = 1; // how much of its trail is seen
  protected faces = 1; // to which side: towards the middle of the page
  // From where the next question is looked at: each country has its own places, and all have their turn before one comes again.
  protected another() {
    const c = this.staging ?? this.here, all = VIEWS[lived(c)], b = this.bag;
    if (b.c !== c || !b.left.length) {
      b.left = [...all];
      for (let i = b.left.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [b.left[i], b.left[j]] = [b.left[j], b.left[i]];
      }
      // Not with what was close by last, wherever that was.
      if (b.left[0].near === b.last) b.left.push(b.left.shift()!);
      b.c = c;
    }
    const v = b.left.shift()!;
    b.last = v.near;
    return v;
  }
  protected bag: { c: Country | null; left: (typeof VIEWS)["haru"]; last: string; near: string } = { c: null, left: [], last: "", near: "" };
  // The page as it is to be once the glass waits before the towers, and where their windows will be on it.
  protected outlook(): View {
    const r = this.rack, s0 = r.s - this.hold, mid = (r.span.left + r.span.right) / 2, wide = this.W > this.H, k = this.per * this.hold;
    const [x0, , z0] = this.world(s0, 0, 0), [tx, , tz] = this.world(r.s, mid, 0), l = Math.hypot(tx - x0, tz - z0), fx = (tx - x0) / l, fz = (tz - z0) / l;
    const at = wide ? (this.W / 2) * (1 + SLIDE) : this.W / 2, hor = this.foot - r.eye * this.per;
    const holes = r.keys.map((key) => {
      const [x, y, z] = r.where(key), per = k / ((x - x0) * fx + (z - z0) * fz);
      return { x: at + ((x - x0) * -fz + (z - z0) * fx) * per, y: hor - (y - r.eye) * per, w: (r.seat(key).w / 2) * per, h: (r.seat(key).h / 2) * per };
    });
    return { s0, x0, slope: (x0 - tx) / (z0 - tz), k, eye: r.eye, hor, top: wide ? this.H * 0.03 : this.sheet, mid: at, W: this.W, H: this.H, holes };
  }
  // Where the windows of a tower lie in the picture they are read in, for the clouds, which keep below them.
  protected sights(i: number, live: boolean) {
    const sill = this.e.u.uSill.value[i], r = this.racks[i];
    if (!live) return void (sill.w = 0);
    const hold = r === this.rack ? this.hold : this.framing(r).hold, [x0, , z0] = this.world(r.s - hold, 0, 0), eye = r.base + r.eye;
    let left = 1e9, right = -1e9, low = 1e9, back = 0;
    for (const k of r.keys) {
      const [x, y, z] = r.where(k), { w, h } = r.seat(k), f = hold / (z0 - z);
      left = Math.min(left, x0 + (x - w / 2 - x0) * f);
      right = Math.max(right, x0 + (x + w / 2 - x0) * f);
      low = Math.min(low, eye + (y - h / 2 - eye) * f);
      back = Math.max(back, 1 / f);
    }
    this.e.u.uEye.value[i].set(x0, eye, z0, hold);
    sill.set(left, right, low, back);
  }
  protected quickly = false;
  protected brisk = false; // answered at once: no time is lost on the way to the next
  protected says: Labels = {};
  label(labels: Labels, blank = false) {
    this.rack.label(labels, blank);
  }
  // Which storey is under the finger: all of it, eaves and rail too. then: where it was a moment ago, when the finger set
  // out for it; otherwise where it is now.
  pick(px: number, py: number, then = true): Pane | null {
    if (!this.rack.live || this.rack.veiled || (this.mode !== "seek" && this.mode !== "hang")) return null;
    let best: Pane | null = null, d = 1e9;
    const seen = then && this.trace.filter((t) => t.s === this.rack.s && t.at < this.now - 0.08).at(-1)?.spots;
    for (const k of this.rack.keys) {
      const { x, y, r, w } = (seen && seen.get(k)) || this.spot(k);
      const e = Math.max(Math.abs(px - x) / (w + r * 0.9 + 6), Math.abs(py - y) / (r * 1.62));
      if (e < d) (d = e), (best = k);
    }
    return d < 1.12 ? best : null;
  }
  // Where a window is on the screen: for the hand that points at it, and for what flies out of it. r, w: half its height
  // and half its width.
  spot(k: Pane): Spot {
    const [X, Y, Z] = this.rack.where(k), v = new THREE.Vector3(X, Y, Z), far = -v.clone().applyMatrix4(this.e.cam.matrixWorldInverse).z;
    v.project(this.e.cam);
    const per = this.H / 2 / Math.tan((this.e.cam.fov * Math.PI) / 360) / Math.max(1, far);
    return { x: ((v.x + 1) / 2) * this.W, y: ((1 - v.y) / 2) * this.H, r: (this.rack.seat(k).h / 2) * per, w: (this.rack.seat(k).w / 2) * per };
  }
  protected trace: { at: number; s: number; spots: Map<Pane, Spot> }[] = [];
  protected remember() {
    if (!this.rack.live || (this.mode !== "seek" && this.mode !== "hang")) return void (this.trace.length = 0);
    this.trace.push({ at: this.now, s: this.rack.s, spots: new Map(this.rack.keys.map((k) => [k, this.spot(k)])) });
    while (this.trace[0].at < this.now - 0.2) this.trace.shift();
  }
  // The drums hang still in front of the crane.
  get hanging() {
    if (this.senmon) return this.senmon.still;
    if (this.ikki) return this.ikki.still;
    return this.rack.live && this.mode === "hang";
  }
  // The towers are up and near enough to be read.
  // Boughs come out to either side when the glass has arrived: on the way there they would pass before the windows. In
  // the quick rounds one has answered before they have opened.
  protected bare = false;
  protected leafing() {
    const at = this.rack.s, s = at - this.hold;
    if (!this.bare || this.quickly || !(this.mode === "seek" || this.mode === "hang") || s - (this.s - this.behind) > 2.2) return;
    this.bare = false;
    // They frame what is looked at, so they stand by the line of sight, wherever the river turns in between.
    const turn = (wayX(-s) - wayX(-at)) / this.hold;
    this.boughs[this.racks.indexOf(this.rack)].set(this.staging ?? this.countryAt(Math.floor(at / LONG)), s + LEAN, wayX(-s) - turn * LEAN - wayX(-s - LEAN), turn, this.hold, this.rack.all);
  }
  // Whether a window is still behind the sheet, on the way there.
  protected get tucked() {
    if (this.W > this.H || this.rack.s - this.hold - this.s + this.behind < 0.5) return false;
    const q = new THREE.Vector3();
    return this.rack.keys.some((k) => {
      const [x, y, z] = this.rack.where(k);
      return (1 - q.set(x, y + this.rack.seat(k).h / 2, z).project(this.e.cam).y) * this.H < 2 * this.sheet;
    });
  }
  get legible() {
    if (this.senmon) return this.senmon.legible;
    if (this.ikki) return this.ikki.legible;
    if (this.going || !this.rack.live || this.rack.veiled || this.wonders?.leaps || this.e.lens.fade > 0.25 || (this.mode !== "seek" && this.mode !== "hang")) return false;
    // What stands in the water itself is still before the windows from further away.
    const n = this.nears.at(this.racks.indexOf(this.rack));
    if (n?.stands && n.group.visible && this.rack.s - this.hold - this.s + this.behind > 1.2) return false;
    // Nor is anything asked through the back door of the storey one comes out of.
    if (this.brisk && this.s - this.behind < Math.min(this.leaving.s + 3, this.rack.s - this.hold - 0.3)) return false;
    if (this.tucked) return false;
    // Nor while a dragon is on its way out of the picture.
    if (!this.painting && this.chased?.two.some((d) => d.r.mesh.visible && d.hid < 0.75)) return false;
    return this.mode === "hang" || (this.rack.up > 0.9 && this.hold / (this.rack.s - this.s + this.behind) > (this.quickly ? 0.55 : 0.66));
  }
  // Soon it will be: time for the sheet to come down.
  get nearly() {
    if (this.legible) return true;
    if (this.senmon || this.ikki || this.steps || !this.rack.live || this.rack.veiled || this.wonders?.leaps || this.e.lens.fade > 0.25 || (this.hall && !this.quickly)) return false;
    return this.brisk || this.mode === "hang" || (this.mode === "seek" && this.hold / (this.rack.s - this.s + this.behind) > 0.42);
  }
  // Which question the towers ahead are for.
  posed = "";
  // This one: it glows.
  show(k: Key) {
    this.rack.mark(k, 3);
  }
  // From the storey the verb is at in the dictionary up or down to the one it is wanted at, storey by storey. Seconds.
  stairs(k: Key): number {
    const way: Key[] = ["a", "i", "u", "e", "o"], to = way.indexOf(k), step = 0.34;
    const path: Key[] = to < 0 ? ["u", k] : to < 2 ? way.slice(to, 3).reverse() : way.slice(2, to + 1), r = this.rack;
    path.forEach((p, i) =>
      this.after(i * step, () => {
        if (r !== this.rack || !this.ready || (this.mode !== "hang" && this.mode !== "seek" && this.mode !== "bump")) return;
        // The one that was touched stays red.
        if (i && !r.red(path[i - 1])) r.mark(path[i - 1], 0);
        if (i === path.length - 1 || !r.red(p)) r.mark(p, i === path.length - 1 ? 3 : 4);
        this.band?.stair(STOREY[p]);
      }),
    );
    return (path.length - 1) * step;
  }
  get ready() {
    return this.rack.live && this.mode !== "dash";
  }

  protected dash: { t: number; T: number; s0: number; c0: number; x0: number; y0: number; key: Pane; o: RightOpts; bump: boolean; done: boolean } | null = null;
  // Right: straight through the paper. Returns the seconds until it tears.
  right(key: Key, o: RightOpts): number {
    this.combo = o.fixed ? (this.safe ? this.combo : 0) : this.combo + 1;
    this.setLevel(o.fixed ? 0 : 1);
    this.after(0.3, () => this.dress());
    this.band?.dull(false);
    this.dull = 0;
    this.racks.forEach((r) => r !== this.rack || (r.clear(), r.mark(key, 1), r.dimmed(0), r.touch(key, true)));
    const seat = this.rack.seat(key), far = this.rack.s - seat.z - this.s, beat = this.band?.spb ?? 0.55;
    this.brisk = !!o.swift;
    let T = this.quickly ? 0.22 : this.brisk ? 0.3 : this.phrase();
    const v = this.quickly ? 150 : this.brisk ? 110 : 84;
    while (T < Math.max(0.22, far / v)) T += this.quickly || this.brisk ? 0.03 : beat / 2;
    this.dash = { t: 0, T, s0: this.s, c0: this.s - this.behind, x0: this.x, y0: this.y, key, o, bump: false, done: false };
    this.mode = "dash";
    this.hoop = { s: this.rack.s - seat.back + 1, x: seat.x, y: seat.y, w: 0, past: false, from: this.quickly ? undefined : { x: this.camP.x, y: this.camP.y } };
    // Nothing is flown through but the window: what stands on the way there, or behind it, folds down before we come.
    const at = this.rack.s, w = 6.5;
    if (this.e.u.uWay.value.x !== at - this.hold - 4) this.e.u.uOpen.value = 0;
    this.e.u.uWay.value.set(at - this.hold - 4, at + 48, Math.min(0, seat.x) - w, Math.max(0, seat.x) + w);
    this.opening = !this.quickly && !this.steps?.n;
    this.boughs[this.racks.indexOf(this.rack)].part();
    if (this.quickly) this.band?.fx("rush", 0.5);
    else this.band?.fx("whoosh", 0.55, { rate: clamp(0.55 / T, 0.6, 1.9) });
    return T;
  }
  protected opening = false;
  // Wrong: the paper of that drum doesn't give. other: it belongs to another verb, and all its tower goes down.
  wrong(key: Pane | null, good: Key[], other = false) {
    if (!this.safe) this.combo = 0;
    this.setLevel(this.safe ? 0 : -1);
    this.dress();
    this.band?.dull(true);
    this.dull = 1;
    this.rack.clear();
    if (key) {
      // What was said may be on a drum that wasn't hung.
      if (!this.rack.keys.includes(key)) this.rack.hang([...this.rack.keys, key]);
      // Red the moment it is touched; the crane finds out a little later.
      this.rack.mark(key, 2);
      this.dash = { t: 0, T: Math.max(0.28, (this.rack.s - this.s) / 110), s0: this.s, c0: this.s - this.behind, x0: this.x, y0: this.y, key, o: { grade: "ok" }, bump: true, done: false };
      this.mode = "dash";
      this.band?.fx("rush", 0.4);
      if (other) this.after(this.dash.T + 0.12, () => this.sink());
      // The rule on the sheet comes first, and two seconds to find the window oneself.
      this.after(this.dash.T + 2, () => this.shown(good));
    } else {
      this.band?.fx("fizz", 0.4);
      if (this.quickly) this.shown(good);
      else this.after(0.5, () => this.shown(good));
    }
  }
  // The light goes from the storey the verb was at to the one it belongs at: the rule as a way through the tower.
  protected shown(good: Key[]) {
    if (this.mode === "dash" || !this.rack.live) return;
    if (this.quickly || !good[0]) good.forEach((k) => this.rack.mark(k, 3));
    else this.stairs(good[0]);
  }
  protected sink() {
    const p = this.rack.sink();
    if (!p) return;
    this.band?.fx("splash", 0.7, { rate: 0.7 });
    this.band?.fx("boomL", 0.4, { rate: 0.8 });
    this.shake = 0.45;
    for (let i = 0; i < 9; i++)
      this.after(i * 0.13, () => {
        const a = Math.random() * 6.28, r = 3 + Math.random() * 3.4, x = p[0] + Math.cos(a) * r, z = p[2] - 4 + Math.sin(a) * r;
        this.e.ripple(x, z, 1.3);
        this.puff([x, 0.4, z], [Math.cos(a) * 4, 2.6 + Math.random() * 3, Math.sin(a) * 4], 1.5, 2.6 + Math.random() * 1.6);
        this.bits.burst([x, 0.3, z], 12, 5, [0.72, 0.84, 1], { life: 1, size: 0.2, k: 1.4, v: [0, 6, 0], kind: 2 });
      });
  }
  again(k: Pane) {
    this.band?.fx("thud", 0.5);
    this.rack.mark(k, 2);
    this.after(0.3, () => this.rack.live && this.rack.mark(k, 0));
  }
  // The voice was heard and is being weighed: every drum waits, the crane gathers itself.
  weigh(on: boolean) {
    this.weighing = on;
    this.rack.dimmed(on ? 0.45 : 0);
  }
  protected weighing = false;
  // The sentence just said, folded into one more crane. secs: about how long until the next is asked.
  said(text: string, seed: number, secs: number) {
    this.dueAt = this.now + secs;
    // Its verb flies behind us on kites already: they are what is folded, when they are drawn in.
    if (this.letOut || this.word.length) return void ((this.letOut = false), (this.furl = { text, seed, out: false }));
    const g = (this.giftTex.image as HTMLCanvasElement).getContext("2d")!;
    washi(g, 512, seed, text);
    this.giftTex.needsUpdate = true;
    this.giftT = 0;
    this.giftOf = { text, seed };
    this.after(1.1, () => this.band?.fx("fold", 0.75, { rate: 1.08 }));
  }
  // A crane of the flock under the finger comes and opens itself. What is written in it.
  open(px: number, py: number): string | null {
    const v = new THREE.Vector3();
    let best = -1, d = 58;
    this.birds.forEach((b, i) => {
      v.set(b.x, b.y, b.z).project(this.e.cam);
      if (v.z > 1) return;
      const e = Math.hypot(((v.x + 1) / 2) * this.W - px, ((1 - v.y) / 2) * this.H - py);
      if (e < d) (d = e), (best = i);
    });
    if (best < 0 || (this.giftT >= 0 && this.giftT < 2.2)) return null;
    const [b] = this.birds.splice(best, 1);
    this.said(b.text, b.seed, 3);
    return b.text;
  }
  // One more of them, without all that.
  follow(text: string, seed: number) {
    this.join(text, seed, true);
  }
  protected giftT = -1;
  protected giftOf = { text: "", seed: 0 };
  protected join(text: string, seed: number, at = false) {
    const cell = this.cellAt++ % (CELLS * CELLS);
    this.sheets.put(cell, seed, text);
    const b = { ...newBird({ cell, size: 0.52, glow: 0.12, beat: Math.random() * 6 }), text, seed };
    const z = -this.s;
    Object.assign(b, at ? { x: wayX(z) + (Math.random() - 0.5) * 8, y: 3 + Math.random() * 3, z: z - 6 - Math.random() * 8 } : { x: this.giftB.x, y: this.giftB.y, z: this.giftB.z, size: this.giftB.size });
    this.birds.push(b);
    if (this.birds.length > CELLS * CELLS) this.birds.shift();
  }

  // ---- The doors ----
  // soon: whoever waits for it hears of it as soon as they open, and may ask through them.
  protected going: { c: Country; done: () => void; open: boolean; soon: boolean } | null = null;
  get between() {
    return !!this.going;
  }
  door(c: Country, soon = false): Promise<void> {
    if (c === this.place) return Promise.resolve();
    this.staging = null;
    this.prepare(c);
    this.fade = null;
    const i = Math.ceil((this.s + 92) / LONG);
    this.plan.push({ from: i, c });
    this.racks.forEach((r) => r.live && r.drop());
    this.e.setLight(this.lightA, LIGHTS[lightOf(c)]);
    this.lit = lightOf(c);
    this.round = 0;
    this.doors.put(i * LONG, (c === "umi" ? "asa" : c) as Art);
    if (c === "umi") {
      this.isles?.destroy();
      this.isles = new Isles(this.e, kept(this.made), i * LONG + 56, (s, x, y) => this.world(s, x, y));
    }
    this.frontTo = i * LONG - 2;
    this.front = Math.min(this.front, this.frontTo);
    this.backs.push(this.back(c, 2));
    this.mode = "glide";
    this.cruise = clamp((i * LONG - this.s) / 2.7, 34, 60);
    this.want = { x: 0, y: 4 };
    this.orbsTo(i * LONG - 12);
    this.band?.fx("thud", 0.8, { rate: 0.5 });
    return new Promise((done) => {
      this.going = { c, done, open: false, soon };
      this.sea();
    });
  }
  protected doorway(dt: number) {
    const g = this.going, d = this.doors, U = d.u;
    if (!g) return;
    U.uRise.value = Math.min(1, U.uRise.value + dt * 1.05);
    d.screen(this.camP.y);
    const left = d.s - this.s, camS = -this.camP.z;
    if (!g.open && left < 74 && U.uRise.value >= 0.96) {
      g.open = true;
      this.band?.fx("gold", 0.5);
      this.band?.fx("slide", 0.9);
      this.band?.fx("unfold", 0.4, { at: this.clock + 0.5, rate: 0.8 });
      this.band?.drum("taikoL", 0.7);
      this.frontTo = d.s + 170;
      this.speedy = 150;
      this.boost = 0.55;
      if (g.soon) g.done();
    }
    if (g.open) U.uOpen.value = near(U.uOpen.value, 1, 2.6, dt);
    this.e.u.uFlood.value = g.open ? near(this.e.u.uFlood.value, d.s - camS + 6, 1.7, dt) : 0;
    this.e.door = d.gap();
    if (camS > d.s + 1.5) {
      // Through: this is the season we are in now.
      this.e.setLight((this.lightA = LIGHTS[lightOf(g.c)]));
      this.e.door = null;
      d.hide();
      this.going = null;
      this.place = g.c;
      this.plan = this.plan.slice(-1);
      this.plan[0].from = Math.min(this.plan[0].from, Math.floor(this.s / LONG));
      const [a, b] = this.backs.splice(0, 2);
      this.dropBack(a);
      b.mats.forEach((m) => (m.uniforms.uSide.value = 1));
      this.backs = [b];
      this.sea();
      const [k, n, amt] = AIR[g.c];
      this.e.setDrift(k, n, amt);
      if (this.mode === "glide") {
        this.nextS = Math.max(this.nextS, this.s + 66);
        this.dueAt = this.now + 0.3;
      }
      this.cruise = 24;
      // The old season is let go.
      for (const key of [...this.store.keys()]) {
        const q = this.store.get(key)!;
        if (!key.startsWith(g.c) && !(q instanceof Promise)) {
          const c = key.slice(0, -1) as Country;
          if (this.seen.has(c) || c === "mizu") (q.geo.dispose(), this.store.delete(key));
          else continue;
        }
      }
      this.seen.add(g.c);
      g.done();
    }
  }
  protected seen = new Set<Country>(["haru"]);

  // ---- Lights to catch on the way ----
  protected orbs: { mesh: THREE.Mesh; at: THREE.InstancedBufferAttribute; list: { s: number; x: number; y: number; got: number }[] };
  protected makeOrbs() {
    const N = 40, g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
    at.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("at", at);
    g.instanceCount = 0;
    const mesh = new THREE.Mesh(g, this.e.glow(ORB_VERT, ORB_FRAG));
    mesh.frustumCulled = false;
    mesh.renderOrder = 73;
    return { mesh, at, list: [] as { s: number; x: number; y: number; got: number }[] };
  }
  protected weave = 0;
  protected orbsTo(end: number) {
    const from = this.s + 24, n = Math.min(13, Math.floor((end - from) / 5.2));
    if (n < 3) return;
    const a = this.weave++ * 2.4, w = this.W > this.H ? 3.6 : 2.3;
    for (let i = 0; i < n; i++) this.orbs.list.push({ s: from + i * 5.2, x: Math.sin(a + i * 0.46) * w, y: 2.9 + Math.sin(a * 1.7 + i * 0.33) * 1.5 + this.air(from + i * 5.2), got: 0 });
    this.lightsAll += n;
  }
  protected catching(dt: number) {
    const L = this.orbs.list;
    for (const o of L) {
      if (o.got > 0) {
        o.got += dt * 5;
        continue;
      }
      const d = o.s - this.s;
      if (d > 5 || d < -2) continue;
      const r = Math.hypot(o.x - this.x, o.y - this.y);
      if (r < 2.4) {
        // Drawn in when it is close.
        const k = Math.min(1, dt * 9 * (1 - r / 3));
        o.x += (this.x - o.x) * k;
        o.y += (this.y - o.y) * k;
      }
      if (Math.abs(d) < 1.6 && r < 1.35) {
        o.got = 0.01;
        this.lights++;
        this.band?.pluck(this.run++);
        this.bits.burst(this.world(o.s, o.x, o.y), 9, 3.4, [1, 0.78, 0.36], { life: 0.5, size: 0.13, k: 2.4, v: [0, 0, -this.vs * 0.7] });
      }
      if (d < -1.5 && !o.got) this.run = 0;
    }
    this.orbs.list = L.filter((o) => o.s > this.s - 8 && o.got < 1);
    const g = this.orbs.mesh.geometry as THREE.InstancedBufferGeometry;
    this.orbs.list.slice(0, 40).forEach((o, i) => {
      const [X, Y, Z] = this.world(o.s, o.x, o.y);
      this.orbs.at.setXYZW(i, X, Y, Z, (o.got ? 1 - o.got : 1) * clamp((this.front - o.s) * 0.06, 0, 1));
    });
    this.orbs.at.needsUpdate = true;
    g.instanceCount = Math.min(40, this.orbs.list.length);
  }
  protected run = 0;
  // A finger moving on the glass moves the crane as far.
  steer(dx: number, dy: number) {
    if (this.mode !== "glide") return;
    const k = (2 * 8 * Math.tan((this.fov * Math.PI) / 360)) / this.H;
    this.want.x = clamp(this.want.x + dx * k * 1.25, -4.6, 4.6);
    this.want.y = clamp(this.want.y - dy * k * 1.25, 0.9, 6.4);
  }

  // Something is asked and the towers for it stand ahead.
  protected get asking() {
    return this.rack.live && this.rack.s > this.s && !this.quickly && this.mode !== "dash";
  }
  // One at a time: whether something as long as a house is in the air already.
  protected get great() {
    return !!this.leap || !!this.wonders?.leaps || !!this.chased?.now.near;
  }
  // ---- The whale ----
  protected leap: { t: number; T: number; s: number; side: number; big: number; on?: number; mid?: number } | null = null;
  // big: 0 its back only, 1 out of the clouds, 2 right over us, 3 all of it, from one side of the sky to the other.
  // It is seen once in a flight, and at its end: what comes every time is no wonder.
  protected whales = 0;
  whaleUp(big: 0 | 1 | 2 | 3 | 4, side = 1) {
    // Not on the way to the doors: it would swim through the paper.
    // Nor when the next towers stand already: they are what is to be looked at.
    if (this.going || this.painting || this.great || (big < 2 && this.asking)) return;
    if (big !== 2 && this.whales++) return;
    this.leap = { t: 0, T: [5.6, 5.6, 7.4, 6.6, 5.2][big], s: this.s + [62, 62, 74, 124, 152][big], side, big };
    this.whale.lit.value = [0.35, 0.7, 1.05, 0.8, 1][big];
    this.after(0.8, () => (this.band?.fx("whale", 0.8), this.band?.fx("boomL", 0.36, { rate: 0.7 })));
  }
  protected whaling(dt: number) {
    const L = this.leap, w = this.whale;
    w.mesh.visible = !!L;
    if (!L) return void (this.clouds.hole.value.w = near(this.clouds.hole.value.w, 0, 2, dt));
    // With doors ahead it goes under sooner, and well before them; and when something is asked.
    L.t += dt * (this.going ? 1.9 : this.asking ? 2.2 : 1);
    const u = L.t / L.T;
    if (u >= 1) return void (this.leap = null);
    // 4: far enough off to be seen whole, from one side of the picture to the other.
    const over = L.big === 2, far = L.big === 4, across = L.big === 3 || far, h = [13, 24, 44, 33, 25][L.big], out = this.W > this.H ? 30 : 21, base = across ? -22 : -26, reach = far ? 42 : 39;
    const high = (q: number) => base + (h - base) * Math.sin(Math.PI * Math.min(1, q)) ** 0.9, y = high(u), on = L.on ?? (over ? 27 : across ? 25 : 30), side = across ? (reach * 2) / L.T : on;
    // However fast we come, it keeps its own length away: we never swim through it.
    L.s = Math.max(L.s + dt * on, this.s + (over ? 46 : far ? 142 : 60));
    if (this.going) L.s = Math.min(L.s, Math.max(this.doors.s - 44, L.s - dt * on * 2));
    // Far off it swims across what is being looked at, wherever the way bends to.
    if (far) {
      const to = this.camP.x + clamp((this.camL.x - this.camP.x) / Math.max(1, this.camP.z - this.camL.z), -1.2, 1.2) * (L.s + this.camP.z);
      L.mid = L.mid === undefined ? to : near(L.mid, to, 5, dt);
    }
    const s = L.s, z = -s, x = (L.mid ?? wayX(z)) + L.side * (over ? 15 - 26 * u : across ? reach * (1 - 2 * u) : out - 9 * u);
    const pitch = Math.atan2(high(u + 0.02) - y, side * L.T * 0.02) * (across ? 0.55 : 0.82);
    w.pose.value.makeRotationFromEuler(new THREE.Euler(pitch, L.side * (over ? 0.42 : across ? 1.2 : 0.16), -L.side * Math.sin(Math.PI * u) * (across ? 0.24 : 0.5), "YXZ")).setPosition(x, y, z);
    w.swim.value.set(this.now * 2.1, 1, 1);
    const hole = this.clouds.hole.value;
    hole.set(x, z + Math.sign(0.5 - u) * -6, 24, near(hole.w, y > -14 && y < 6 && (!far || u < 0.5) ? 11 : 0, 3, dt));
    // Cloud thrown up where it breaks through.
    if (y > -16 && y < 10 && Math.random() < dt * 34) {
      const a = Math.random() * 6.28, r = 7 + Math.random() * 12;
      this.puff([x + Math.cos(a) * r, -3 + Math.random() * 3, z + Math.sin(a) * r], [Math.cos(a) * 7, 7 + Math.random() * 9, Math.sin(a) * 7], 2.6, 7 + Math.random() * 7);
      this.bits.burst([x + Math.cos(a) * r * 0.6, 2, z + Math.sin(a) * r * 0.6], 5, 9, [0.7, 0.8, 1], { life: 2.4, size: 0.5, k: 1.6, v: [0, 10, -10], kind: 3 });
    }
  }
  protected puff(p: P3, v: P3, life: number, size: number) {
    if (this.puffs.list.length < 44) this.puffs.list.push({ p, v, t: 0, life, size });
  }
  protected puffing(dt: number) {
    const { list, at, how, mesh } = this.puffs;
    this.puffs.list = list.filter((q) => (q.t += dt) < q.life);
    this.puffs.list.forEach((q, i) => {
      const k = q.t / q.life;
      q.p = [q.p[0] + q.v[0] * dt, q.p[1] + q.v[1] * dt, q.p[2] + q.v[2] * dt];
      q.v = [q.v[0] * (1 - dt), q.v[1] - 7 * dt, q.v[2] * (1 - dt)];
      at.setXYZW(i, ...q.p, q.size * (0.6 + k));
      how.setXYZW(i, 0.75 * Math.min(1, k * 8) * (1 - k), (i * 0.37) % 1, 0, 0);
    });
    at.needsUpdate = how.needsUpdate = true;
    (mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = this.puffs.list.length;
  }

  // ---- The end of the night: a thousand cranes write the word on the morning ----
  protected sign: { t: number; up: number; to: P3[]; half: [w: number, h: number]; birds: (Bird & { d: number; p0: P3; f: P3 })[] } | null = null;
  finale(word: string): number {
    const wait = this.phrase(true), far = this.isles && Math.max(0, (this.isles.last - 16 - this.s) / SLOW);
    if (far !== null) {
      this.mode = "glide";
      this.cruise = SLOW;
      this.want = { x: 0, y: 2.6 };
      this.after(far, () => {
        this.write(word);
        this.band?.fx("boomL", 0.6);
        // What was painted tonight comes down to it; if nothing was, something swims by.
        if (!this.chased?.two.some((d) => d.here)) this.whaleUp(2, -1);
      });
      return far + 7.1;
    }
    this.mode = "glide";
    this.cruise = 15;
    this.want = { x: 0, y: 2.6 };
    this.frontTo = this.s + 900;
    // One great thing at a time: with a dragon there it goes round the word, and otherwise the whale comes up.
    if (!this.chased?.two.some((d) => d.here)) this.whaleUp(2, -1);
    this.after(0.1, () => this.write(word));
    this.after(Math.min(wait, 2.6), () => this.band?.fx("boomL", 0.6));
    return 7.4;
  }
  protected write(word: string) {
    const S = 220, c = document.createElement("canvas");
    const n0 = [...word].length;
    c.width = S * n0;
    c.height = S;
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.fillStyle = "#fff";
    g.font = `900 ${S * 0.92}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Noto Serif CJK JP",serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    [...word].forEach((w, i) => g.fillText(w, S * (i + 0.5), S * 0.53));
    const d = g.getImageData(0, 0, c.width, S).data, pts: [number, number][] = [];
    for (let y = 0; y < S; y += 2) for (let x = 0; x < c.width; x += 2) if (d[(y * c.width + x) * 4 + 3] > 120) pts.push([x / S - n0 / 2, 0.5 - y / S]);
    // Spread evenly: each new one as far from the others as can be found in a few tries.
    const N = 1000, out: [number, number][] = [], cell = new Map<string, [number, number][]>(), q = Math.sqrt(pts.length / N) * (2 / S);
    const key = (a: number, b: number) => `${Math.floor(a / q)},${Math.floor(b / q)}`;
    for (let i = 0; i < N * 14 && out.length < N && pts.length; i++) {
      const p = pts[Math.floor(Math.random() * pts.length)], [a, b] = [Math.floor(p[0] / q), Math.floor(p[1] / q)];
      let ok = true;
      for (let u = -1; u <= 1 && ok; u++) for (let v = -1; v <= 1 && ok; v++) for (const o of cell.get(`${a + u},${b + v}`) ?? []) if (Math.hypot(o[0] - p[0], o[1] - p[1]) < q * 0.86) ok = false;
      if (!ok && i < N * 12) continue;
      out.push(p);
      const k = key(...p);
      cell.set(k, [...(cell.get(k) ?? []), p]);
    }
    const wide = Math.min(30, 2 * 58 * Math.tan((this.fov * Math.PI) / 360) * (this.W / this.H) * 0.8), size = Math.min(26, wide / n0);
    const to: P3[] = out.map(([x, y]) => [x * size, 28 + y * size, -58]);
    this.many = new Cranes(this.e, N, this.sheets.tex, CELLS);
    this.e.scene.add(this.many.mesh);
    const used = Math.max(1, Math.min(this.cellAt, CELLS * CELLS));
    this.sign = {
      t: 0, up: 0, to, half: [(size * n0) / 2, size / 2],
      birds: to.map((t, i) => {
        const a = Math.random() * 6.28, r = 26 + Math.random() * 60;
        return { ...newBird({ cell: i % used, size: size * 0.031, glow: 0.3, beat: Math.random() * 6, edge: 2 }), d: Math.random() * 1.5 + Math.abs(t[0]) * 0.02, p0: [Math.cos(a) * r, -14 + Math.random() * 50, 20 - Math.random() * 130] as P3, f: [(Math.random() - 0.5) * 60, 18 + Math.random() * 34, -90 - Math.random() * 90] as P3 };
      }),
    };
    this.band?.fx("gold", 0.6);
    this.boost = 0.4;
    // Told once it can be read.
    this.after(2.5, () => this.told?.(null));
  }
  // Somebody tells the words of the ending: the one on a banner as one comes to it, and with null the one the cranes write.
  told: ((src: string | null) => void) | null = null;
  // What will be told then.
  get words(): string[] {
    return kept(this.made).map((m) => m.src);
  }
  protected signing(dt: number) {
    const S = this.sign;
    if (!S || !this.many) return;
    S.t += dt * 1.3;
    S.up = ease(clamp(S.t / 1.6, 0, 1)) * (1 - ease(clamp((S.t - 9.6) / 2.4, 0, 1)));
    // Straight ahead, wherever the river turns.
    const X = this.camP.x, Z = this.camP.z, dx = this.camL.x - X, dz = this.camL.z - Z, dl = Math.hypot(dx, dz), ca = -dz / dl, sa = dx / dl;
    for (let i = 0; i < S.birds.length; i++) {
      const b = S.birds[i], t = S.to[i], k = ease(clamp((S.t - b.d) / 2.5, 0, 1)), o = ease(clamp((S.t - 8.4 - b.d * 0.7) / 3.4, 0, 1));
      const sw = (1 - k) * 5, w = Math.sin(this.now * 1.3 + i) * 0.1;
      const px = b.p0[0] + (t[0] - b.p0[0]) * k + Math.sin(k * 5 + i) * sw + (b.f[0] - t[0]) * o * o, py = b.p0[1] + (t[1] - b.p0[1]) * k + Math.cos(k * 4 + i * 1.7) * sw * 0.6 + w + (b.f[1] - t[1]) * o, pz = b.p0[2] + (t[2] - b.p0[2]) * k + (b.f[2] - t[2]) * o;
      const nx = X + px * ca - pz * sa, ny = py, nz = Z + px * sa + pz * ca;
      const vx = nx - b.x, vy = ny - b.y;
      b.yaw = near(b.yaw, clamp(-vx * 1.4, -1.2, 1.2) + (k > 0.98 && o < 0.01 ? 0.5 : 0), 5, dt);
      b.pitch = near(b.pitch, clamp(vy * 1.2, -0.7, 0.8) + (k > 0.98 && o < 0.01 ? 0.5 : 0), 5, dt);
      b.roll = clamp(vx * 0.8, -0.8, 0.8);
      b.x = nx;
      b.y = ny;
      b.z = nz;
      b.beat += dt * (k > 0.98 && o < 0.01 ? 5 : 12);
    }
    this.many.draw(S.birds);
    // The dragon goes round what they write: before it below, and behind it above.
    const far = 58 - Z - this.s, half = S.half;
    this.chased?.two.forEach((d) => (d.word = S.t < 8.6 ? { x: X + 58 * sa - wayX(-this.s - far), y: 28, z: far, w: half[0], h: half[1] } : null));
    if (S.t > 13) {
      this.e.scene.remove(this.many.mesh);
      this.many = null;
      this.sign = null;
    }
  }
  // ---- What the words of this flight have made ----
  protected isles: Isles | null = null;
  // The country the flight ends in: the open lake, if there is something to stand in it.
  get morning(): Country {
    return kept(this.made).length > 2 ? "umi" : "asa";
  }
  protected sweep() {
    this.isles?.destroy();
    this.isles = null;
  }
  // The word on the banner at that place of the page, if there is one: it is told again, and lights up.
  heed(px: number, py: number): string | null {
    const l = this.isles;
    if (!l) return null;
    let best = -1, d = Math.max(56, this.W * 0.13);
    l.list.forEach((_, i) => {
      const [s, x, y] = l.banner(i), p = new THREE.Vector3(...this.world(s, x, y)), off = -this.camP.z;
      if (s < off + 6 || s > off + 170) return;
      const q = p.clone().applyMatrix4(this.e.cam.matrixWorldInverse).applyMatrix4(this.e.cam.projectionMatrix), top = new THREE.Vector3(p.x, p.y / 0.55, p.z).applyMatrix4(this.e.cam.matrixWorldInverse).applyMatrix4(this.e.cam.projectionMatrix);
      const X = ((q.x + 1) / 2) * this.W, Y = ((1 - q.y) / 2) * this.H, half = Math.abs(top.y - q.y) * 0.25 * this.H, gap = Math.hypot(px - X, Math.max(0, Math.abs(py - Y) - half));
      if (gap < d) (d = gap), (best = i);
    });
    if (best < 0) return null;
    const k = l.list[best], [s, x, y] = l.banner(best), p = this.world(s, x, y);
    k.lit.value = 1;
    this.bits.burst(p, 60, 9, [1, 0.78, 0.8], { kind: 0, size: 0.32, life: 1.8, r: 2.2, v: [0, 3, 0] });
    this.bits.burst(p, 24, 7, [1, 0.8, 0.4], { kind: 3, size: 0.24, life: 1.4, r: 1.6, v: [0, 2, 0] });
    this.band?.fx("gold", 0.5, { rate: 1 + best * 0.08 });
    return k.what.src;
  }
  // For what comes after: calm air, the flock all round.
  // On an upright page it flies above the card then: the glass goes down behind it and bows, and the horizon rises.
  protected resting = false;
  protected rested = 0;
  rest() {
    this.resting = true;
    this.idle = { y: 4.6, by: 0.3 };
    this.mode = "glide";
    this.cruise = 11;
    this.frontTo = this.s + 1e5;
    this.speedy = 400;
  }

  // ---- Volley ----
  // A dragon of blank paper comes up ahead; k: which of its colours.
  protected dragons = 0;
  protected painting = false;
  dragon(k = 0) {
    const of = DYE[this.here];
    this.dragons = k;
    this.painting = true;
    this.lake(true);
    const c = this.camP, l = this.camL, far = this.s + 70 + c.z;
    this.chase.start(this.s, of[k % of.length], c.x + ((l.x - c.x) * far) / Math.max(1, c.z - l.z) - wayX(-this.s - 70), this.W > this.H ? 17.5 : 22);
  }
  // It winds where the sky is free in the picture: between the sheet and the roofs, or on a wide page to their left.
  protected skyward(dt: number) {
    const d = this.chase.now;
    if (!this.painting || !d.near || this.mode === "dash") return;
    const c = this.camP, l = this.camL, wide = this.W > this.H, far = Math.max(40, d.at + c.z), z = c.z - far, ahead = c.x + ((l.x - c.x) * far) / Math.max(1, c.z - l.z) - wayX(z);
    // Between the towers there is nothing else to be seen: it comes down before our eyes.
    if (!this.rack.live) return void ((d.mid = near(d.mid, ahead, 4, dt)), (d.tall = near(d.tall, 17, 4, dt)));
    const per = (this.per * this.hold) / far, eye = this.rack.eye, y = wide ? this.H * 0.4 : (this.sheet + this.foot - this.rack.span.top * this.per) / 2 + 4;
    d.tall = near(d.tall, eye + (this.foot - eye * this.per - y) / per, 5, dt);
    d.mid = near(d.mid, ahead + (wide ? ((0.25 - 0.5 - SLIDE / 2) * this.W) / per : 0), 3, dt);
  }
  // Time is up: under it goes, unfinished.
  dragonGoes() {
    this.painting = false;
    this.chased?.now.dive();
    this.racks.forEach((r) => r.live && r.drop());
    this.mode = "glide";
    this.cruise = 20;
    this.dueAt = this.now + 3.6;
    this.want = { x: 0, y: 2.6 };
    this.after(2.1, () => this.lake(false));
  }
  // The whole country lies down flat, and a lake opens in its place, with room in the air for a dragon; or the other
  // way about. Above the clouds there is room as it is.
  protected staging: Country | null = null;
  lake(on: boolean) {
    const to = on ? "mizu" : this.place;
    if (HIGH(this.place) || this.going || (this.staging ?? this.countryAt(Math.floor(this.s / LONG))) === to) return;
    this.prepare(to);
    this.staging = to;
    this.band?.fx("unfold", 0.5, { rate: 1.25 });
  }
  // Whether there is a lake to be had here.
  get lakeside() {
    return !HIGH(this.place) && !this.going && !this.steps;
  }
  protected restage() {
    const to = this.staging;
    if (!to) return;
    this.frontTo = this.s - 96;
    this.front = Math.min(this.front, this.s + 240);
    if (this.front > this.s - 88) return;
    this.staging = null;
    this.plan = [{ from: -9, c: to }];
    this.front = this.s - 40;
    this.frontTo = this.resting ? 1e6 : this.s + 130;
    this.speedy = 135;
    this.nextS = Math.max(this.nextS, this.s + 66);
  }
  get chase(): Chase {
    return (this.chased ??= new Chase(this.e, {
      world: (s, x, y) => this.world(s, x, y),
      bits: this.bits,
      fx: (name, vol, o) => this.band?.fx(name, vol, { rate: o?.rate, at: this.clock + (o?.at ?? 0) }),
      ripple: (x, z, k) => this.e.ripple(x, z, k),
      puff: (p, v, life, size) => this.puff(p, v, life, size),
    }));
  }
  protected chased: Chase | null = null;
  // ---- What the sky does for an answer ----
  protected wonders: Wonders | null = null;
  // What the ending of the word does to the world.
  protected lower = 0;
  protected sat = 0; // how far it is down on the water
  protected lapped = 0;
  protected koto: Koto | null = null;
  protected get spell() {
    return (this.koto ??= new Koto(this.e, {
      world: (s, x, y) => this.world(s, x, y),
      bits: this.bits,
      fx: (n, vol, o) => this.band?.fx(n, vol, { rate: o?.rate, at: this.clock + (o?.at ?? 0) }),
      ripple: (x, z, k) => this.e.ripple(x, z, k),
      rest: (secs, at) => this.band?.rest(secs, this.clock + at),
    }));
  }
  protected due: { name?: WonderName; big: number; grand: boolean; tenth: boolean } | null = null;
  protected calm = 0;
  // Koi are for open water: not among the gates in the wood, and above the clouds there is the whale.
  protected get fishy() {
    return this.place !== "natsu" && !HIGH(this.place);
  }
  // Where one can come up, leap and go under with nothing across the river; or nowhere before the next towers.
  protected pool(long: number): number | null {
    for (let s = this.s + 58; s <= this.s + 78; s += 2) {
      let clear = true;
      for (let q = s - 11; clear && q < s + 24 + long; q += 3) {
        const i = Math.floor(q / LONG), z = q - i * LONG;
        clear = !SPANS[this.staging ?? this.countryAt(i)][this.kindAt(i)].some(([a, b]) => z > a - 2 && z < b + 2);
      }
      if (clear) return s;
    }
    return null;
  }
  protected wonder(name: WonderName, big: number, grand = false) {
    const w = (this.wonders ??= new Wonders(this.e, {
      world: (s, x, y) => this.world(s, x, y),
      bits: this.bits,
      fx: (n, vol, o) => this.band?.fx(n, vol, { rate: o?.rate, at: this.clock + (o?.at ?? 0) }),
      ripple: (x, z, k) => this.e.ripple(x, z, k),
      puff: (p, v, life, size) => this.puff(p, v, life, size),
    }));
    const [a, , c] = this.lightA.sun, o: Begin = { s: this.s, x: this.x, y: this.y, moon: clamp(a / -c, -0.3, 0.3), high: HIGH(this.place), kind: AIR[this.here][0], big };
    const pool = this.fishy && !this.great ? this.pool(grand ? 9 : 0) : null;
    if (name === "koi" && pool === null && !grand) name = "flock";
    if (name === "flock") w.flock(o);
    if (name === "lanterns") w.letGo(o);
    if (name === "storm") w.wind(o);
    if (name === "koi" && !grand && pool !== null) w.over({ ...o, s: pool }, 1);
    if (name === "stars") this.meteors(grand ? 16 : 5 + Math.round(big * 5));
    if (name === "still") this.lull();
    // A run of five, or of ten: more than one of them at once.
    if (!grand) return;
    if (this.combo % 10 === 0) (w.letGo({ ...o, big: 1 }), w.flock({ ...o, big: 1 }));
    else if (HIGH(this.place) && !this.whales) {
      // Close by, and gone under before the next towers.
      const was = this.leap;
      this.whaleUp(1, this.lightA.sun[0] > 0 ? -1 : 1);
      if (this.leap && this.leap !== was) (this.leap.on = 8), (this.leap.T = 4.2);
    } else if (pool !== null) w.over({ ...o, s: pool, big: 1 }, 2);
    else w.flock({ ...o, big: 1 });
    [0.2, 0.5, 0.8, 1.1].forEach((t, i) => this.after(t, () => !this.asking && this.shell({ x: (this.lightA.sun[0] > 0 ? -1 : 1) * [18, 7, 26, 13][i], weep: i > 1, r: 12 + i })));
  }
  // For once nothing at all: low over the water, a ring where each wing dips, one star.
  protected lull() {
    this.calm = 1;
    this.boost = 0;
    this.want = { x: 0, y: 1.9 };
    this.steered = this.now - 0.6;
    for (let i = 0; i < 7; i++)
      this.after(0.35 + i * 0.26, () => {
        const [x, , z] = this.world(this.s + 1, this.x + (i % 2 ? 1.1 : -1.1), 0);
        this.e.ripple(x, z, 0.9);
        this.band?.fx("tick", 0.12, { rate: 1.5 + i * 0.12 });
      });
    this.after(0.9, () => this.meteors(1));
  }
  protected meteors(n: number) {
    const h = (this.hanabi ??= this.fireworks()), side = this.lightA.sun[0] > 0 ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const [x, , z] = this.world(this.s + 300, 0, 0), a = side * (0.05 + Math.random() * 0.5), v = 230 + Math.random() * 90;
      h.fall([x + side * (20 - Math.random() * 130), 95 + Math.random() * 70, z - Math.random() * 60], [side * v * Math.cos(0.42 + a * 0.2), -v * Math.sin(0.42), 0], 0.6 + Math.random() * 0.4, i * 0.17 + Math.random() * 0.2, 0.6 + Math.random() * 0.9);
    }
    this.band?.fx("gold", 0.2, { rate: 1.5 });
  }
  // What an answer throws into the sky: light for the dragon, or a wonder of its own.
  protected reward(key: Key, o: RightOpts, p: P3) {
    if (o.stroke) {
      const last = o.stroke >= 1;
      this.chase.paint(p, o.stroke, () => {
        this.band?.fx("gold", 0.22, { rate: 0.9 + 0.5 * (o.stroke ?? 0) });
        if (last) this.awake(!o.more);
      });
    } else if (this.steps) {
      // The way up is the reward.
      if (o.fixed) this.steps.clean = false;
    } else if (!this.quickly && !this.brisk) {
      const grand = !o.fixed && this.combo > 0 && this.combo % 5 === 0;
      if (o.fixed) return;
      const big = o.grade === "fast" ? 0.85 : o.grade === "fine" ? 0.5 : 0.2, tenth = grand && this.combo % 10 === 0, name: WonderName | undefined = tenth ? (this.combo % 20 ? "koi" : "stars") : o.omen && SPELL[o.omen];
      // Every fifth is saluted; at every tenth the sky itself does something, and then it does only that.
      if (name || grand) this.due = { name, big, grand, tenth };
    }
  }
  // Its eyes are open.
  protected awake(long: boolean) {
    this.chase.now.wake(long);
    this.boost = 0.7;
    this.shake = 0.4;
    if (!long) {
      this.after(0.2, () => this.shell({ r: 11 }));
      return void this.after(0.35, () => this.painting && this.dragon(this.dragons + 1));
    }
    this.painting = false;
    this.rack.drop();
    this.racks.forEach((r) => r.live && r.drop());
    this.mode = "glide";
    this.quickly = false;
    this.cruise = 20;
    this.frontTo = this.s + 200;
    this.speedy = 70;
    this.nextS = this.s + 160;
    this.dueAt = this.now + 7;
    this.after(3.9, () => this.lake(false));
    this.want = { x: 0, y: 2.4 };
    this.steered = this.now + 1;
    this.gaze = 1;
    this.after(3.5, () => (this.gaze = 0));
    this.after(2.5, () => ((this.shake = 0.9), (this.boost = 0.5), this.band?.fx("whoosh", 0.8, { rate: 0.6 })));
    [0.9, 1.3, 1.8, 2.5, 3.1, 3.7, 4.2].forEach((t, i) => this.after(t, () => this.shell({ x: [-17, 16, -7, 18, -19, 6, 0][i], r: [12, 13, 11, 12, 15, 12, 17][i], weep: i === 4 || i === 6 })));
  }
  protected gaze = 0;
  protected gazeNow = 0;
  // A firework over the land ahead.
  protected hues = 0;
  protected shell(o: { x?: number; y?: number; r?: number; sign?: string; weep?: boolean; at?: number; rise?: number } = {}) {
    const h = (this.hanabi ??= this.fireworks()), far = o.at !== undefined ? o.at - this.s : 150 + Math.random() * 14, x = o.x ?? (this.lightA.sun[0] > 0 ? -1 : 1) * (15 + Math.random() * 9), y = (o.y ?? (o.weep ? 34 : 25)) + Math.random() * 6;
    const p = this.world(this.s + far, x, y), rise = h.shoot(p, o.r ?? 9, { ...o, hue: this.hues++, yaw: Math.atan(wayD(-this.s - far * 0.5)) });
    this.band?.fx("hyu", 0.26, { rate: 0.94 + Math.random() * 0.2 });
    this.band?.fx("boomL", 0.26, { at: this.clock + rise + 0.24, rate: 1.05 + Math.random() * 0.2 });
    this.band?.fx("crackle", 0.18, { at: this.clock + rise + 0.8 });
  }
  protected hanabi: Hanabi | null = null;
  protected fireworks() {
    const h = new Hanabi(this.e);
    this.e.scene.add(h.mesh);
    return h;
  }
  // The crane puts on what it has earned, or loses it.
  rank = 0;
  protected plumes: Plumes | null = null;
  protected dress(still = false) {
    const k = rankOf(this.combo), was = this.rank;
    if (k === was) return;
    this.rank = k;
    plumage((this.heroTex.image as HTMLCanvasElement).getContext("2d")!, 512, k);
    this.heroTex.needsUpdate = true;
    if (!this.plumes) this.e.scene.add((this.plumes = new Plumes(this.e)).mesh);
    this.plumes.rank = k;
    if (still) return;
    const h = this.heroB, p: P3 = [h.x, h.y + 0.3, h.z];
    if (k > was) {
      this.boost = Math.max(this.boost, 0.5 + k * 0.2);
      this.band?.fx("gold", 0.3 + k * 0.08, { rate: 0.9 + k * 0.12 });
      this.bits.burst(p, 26 + k * 22, 5 + k, [1, 0.72, 0.26], { life: 1, size: 0.2, k: 2.6, kind: 3, v: [0, 1, -this.vs * 0.9] });
      this.bits.burst(p, 20 + k * 14, 4, [1, 0.36, 0.1], { life: 0.9, size: 0.16, k: 2.4, v: [0, 1.5, -this.vs * 0.9] });
    }
    // When it loses them they fold back into it, and nothing is left lying about: there is a rule to be read.
  }
  protected feathers(dt: number) {
    if (this.led === null) this.heroB.size = near(this.heroB.size, 0.98 + this.rank * 0.05, 3, dt);
    this.tails(dt);
  }
  // They hang from wherever it is.
  protected tails(dt: number) {
    const P = this.plumes, b = this.heroB;
    if (!P) return;
    P.waits = this.mode === "seek" || this.mode === "hang";
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(b.pitch, b.yaw, b.roll, "YXZ")), v = new THREE.Vector3();
    const root = (p: P3): P3 => (v.set(p[0], p[1], p[2]).multiplyScalar(b.size).applyMatrix4(m), [v.x + b.x, v.y + b.y, v.z + b.z]);
    P.step(dt, this.now, root, b.size);
    if (this.rank > 2 && Math.random() < dt * 26) this.bits.one([b.x + (Math.random() - 0.5) * 1.6, b.y + Math.random() * 0.5, b.z + 0.5], [(Math.random() - 0.5) * 0.8, 0.5, -this.vs * 0.55], [1, 0.5, 0.14], 2.2, 0.9 + Math.random() * 0.6, 0.12, 1);
  }
  // Everything that may be wanted in a hurry is made ready beforehand, so that nothing stutters when it comes.
  protected warmed = false;
  protected warm() {
    if (this.warmed) return;
    this.warmed = true;
    this.hanabi ??= this.fireworks();
    if (!this.plumes) this.e.scene.add((this.plumes = new Plumes(this.e)).mesh);
    for (const m of [this.chase.now.r.mesh, this.hanabi.mesh, this.plumes.mesh, ...this.spell.warm()]) this.e.gl.compile(m, this.e.cam);
  }
  // Each answer one note higher.
  pluck(k: number) {
    this.band?.pluck(k);
  }
  // safe: a miss in it costs nothing of the run so far.
  protected safe = false;
  rush(on: boolean, safe = false) {
    this.onOut = null;
    this.band?.rush(on);
    this.quickly = on;
    this.safe = on && safe;
  }

  protected world(s: number, x: number, y: number): P3 {
    const z = -s, m = wayD(z), l = 1 / Math.hypot(1, m);
    return [wayX(z) + x * l, y + this.alt(s), z - x * m * l];
  }
  protected speedy = 95;

  protected still = 0;
  // How much higher than usual the way is here: out of the window of a high storey it comes down in one long sweep.
  protected perch = { s: 0, y: 0, long: 1 };
  protected air(s: number) {
    const h = this.perch;
    const i = this.isles;
    return h.y * (1 - ease(clamp((s - h.s) / h.long, 0, 1))) + (i && !this.resting ? 5.5 * ease(clamp((s - i.first + 44) / 50, 0, 1)) * (1 - ease(clamp((s - i.last + 34) / 44, 0, 1))) : 0);
  }
  protected hall: { s: number; x: number; y: number } | null = null; // inside a storey: straight on until this far

  // ---- 登天: one word that grows, each step of it asked higher up: the river, a mountain, and from then on the clouds ----
  // n: how many of them are answered, of how many. s: where the next towers stand. clean: nothing missed so far.
  protected steps: { n: number; of: number; s: number; clean: boolean } | null = null;
  protected nodes: { s: number; y: number }[] = []; // how high the way goes from here to there; heights are otherwise counted from it
  protected below = 0; // how much of that is under the clouds: above them they are the ground, and nothing else is drawn
  protected altWas = 0;
  protected eyed = 0; // how much the mountain is looked at
  protected swept = 0;
  protected peak: Peak | null = null;
  protected alt(s: number) {
    const n = this.nodes;
    if (!n.length) return 0;
    const i = n.findIndex((q) => s < q.s);
    if (i === 0) return n[0].y - this.below;
    if (i < 0) return n[n.length - 1].y - this.below;
    const a = n[i - 1], b = n[i];
    return a.y + (b.y - a.y) * ease((s - a.s) / (b.s - a.s)) - this.below;
  }
  // Whether a mountain can come up here: there is one to each season.
  get climbable() {
    return climbs(this.here);
  }
  get climbing() {
    return !!this.steps;
  }
  // Everything is answered: along above the clouds, and down.
  protected get topped() {
    return !!this.steps && this.steps.n >= this.steps.of;
  }
  // Through them, on the way down to the river: what comes next can be asked.
  // Head first already.
  get diving() {
    return this.topped && this.nodes.length > 2 && this.s > this.nodes[this.nodes.length - 2].s;
  }
  get landing() {
    return this.topped && !this.below;
  }
  climb(of = 3) {
    this.grounded();
    this.steps = { n: 0, of, s: 0, clean: true };
    if (!this.peak) this.e.scene.add((this.peak = new Peak(this.e)).group);
    const c = this.here, k = this.peak;
    // What is drawn for the first time up there is made ready now, while nothing moves fast.
    this.after(0.5, () => this.steps && this.rack.build(c, 1));
    this.after(1.1, () => this.steps && this.rack.build(c, 2));
    void this.fold(c, NEEDLE).then(({ geo, raw }) => {
      if (this.dead || !this.steps || this.steps.n || this.here !== c) return;
      k.dress(geo, raw);
      for (const o of [k.group, this.clouds.mesh, this.whale.mesh]) this.e.gl.compile(o, this.e.cam);
    });
  }
  protected grounded() {
    this.unbind();
    if (this.steps) this.tow([]);
    this.linger(false);
    this.steps = null;
    this.onOut = null;
    this.shot = false;
    this.glade = 0;
    this.nodes = [];
    this.altWas = 0;
    this.peak?.hide();
    this.e.u.uPeak.value.w = 0;
    this.e.lens.fade = 0;
    this.clouds.shut.value = 1e9;
    this.clouds.wool.value = 0;
    if (!this.below) return;
    this.below = 0;
    this.sea();
    this.leaves.forEach((l) => l.all.forEach((q) => (q.visible = true)));
  }
  // Out of a hall, and on to the next: the mountain, the clouds, and down again.
  protected onOut: (() => void) | null = null;
  protected onward() {
    const c = this.steps!, h = this.leaving.s, N = this.nodes, n = c.n++, from = h + 3;
    this.dueAt = this.now + 99;
    if (n === 0) {
      c.s = h + 142;
      N.push({ s: from, y: 0 }, { s: c.s - 50, y: LEVELS[1] });
      const k = this.store.get(`${this.here}${NEEDLE}`);
      if (k && !(k instanceof Promise)) this.peak!.set(k.geo, k.raw, c.s);
      // The whole land opens to where it meets the sky.
      this.frontTo = 1e6;
      this.speedy = 240;
      this.band?.fx("boomL", 0.6, { rate: 0.6 });
      this.band?.fx("unfold", 0.6, { rate: 0.8 });
      this.shake = 0.6;
      for (let i = 0; i < 16; i++)
        this.after(i * 0.07, () => {
          const a = Math.random() * 6.28, r = 17 + Math.random() * 8, [x, , z] = this.world(c.s, 0, 0), X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r;
          this.e.ripple(X, Z, 1.6);
          this.puff([X, 0.5, Z], [Math.sin(a) * 7, 6 + Math.random() * 7, Math.cos(a) * 7], 1.9, 5 + Math.random() * 3);
        });
    } else if (n + 1 < c.of && n > 1) {
      // Over a swell of them to the next.
      c.s = h + 128;
      N.push({ s: from, y: CLOUD }, { s: from + (c.s - 45 - from) / 2, y: CLOUD + 8 }, { s: c.s - 45, y: CLOUD });
    } else if (n === 1) {
      c.s = h + 152;
      N.push({ s: from, y: LEVELS[1] }, { s: c.s - 45, y: CLOUD });
      this.band?.fx("unfold", 0.5, { rate: 1.2 });
    } else {
      // Up once more; along above it all, if there is something to be seen; and head first through the clouds to the river.
      const top = h + 74, off = top + 104;
      let to = off + 188;
      for (let k = 0; k < 14 && !this.riverFree(to - 60, to + 10); k++) to += 7;
      N.push({ s: from, y: CLOUD }, { s: top, y: CLOUD + 30 }, { s: off, y: CLOUD + 28 }, { s: to, y: 0 });
      if (c.clean && !this.whales) this.after(0.5, () => this.steps && this.whaleUp(4, this.lightA.sun[0] > 0 ? -1 : 1));
      else this.after(0.6, () => this.steps && this.meteors(12));
      this.clouds.shut.value = h + 96;
      this.glade = to - 20;
      this.after(0.9, () => this.band?.fx("whoosh", 0.6, { rate: 0.5 }));
    }
    this.band?.fx("whoosh", 0.5, { rate: 0.7 });
    const f = this.onOut;
    this.onOut = null;
    f?.();
  }
  // Enough seen up there: down at once, or as soon as it is up.
  dive() {
    const N = this.nodes, k = N.length;
    this.linger(false);
    if (!this.topped || !this.below || this.hall || k < 3) return;
    const from = Math.max(this.s + 2, N[k - 3].s);
    if (from > N[k - 2].s - 3) return;
    const y = this.alt(from) + this.below;
    let to = from + 178;
    for (let q = 0; q < 14 && !this.riverFree(to - 60, to + 10); q++) to += 7;
    N.splice(k - 2, 2, { s: from, y }, { s: to, y: 0 });
    this.glade = to - 20;
    this.stow();
    this.boost = Math.max(this.boost, 0.6);
    this.band?.fx("whoosh", 0.6, { rate: 0.6 });
  }
  // Nothing across the river between here and there.
  protected riverFree(a: number, b: number) {
    for (let q = a; q < b; q += 3) {
      const i = Math.floor(q / LONG), z = q - i * LONG;
      if (SPANS[this.staging ?? this.countryAt(i)][this.kindAt(i)].some(([p, r]) => z > p - 2 && z < r + 2)) return false;
    }
    return true;
  }
  // In the thick of the clouds, where nothing can be seen: what was the sky is the ground now, or the other way about.
  protected cross(up: boolean) {
    const by = up ? -CLOUD : CLOUD;
    this.below -= by;
    this.altWas += by;
    this.birds.forEach((b) => (b.y += by));
    for (const t of [this.trail, this.trailL, this.trailR, this.bits]) t.lift(by);
    this.e.u.uBurst.value.y += by;
    this.leaves.forEach((l) => l.all.forEach((q) => (q.visible = !up)));
    this.sea();
    this.peak!.hide();
    this.e.u.uPeak.value.w = 0;
    this.racks.forEach((r) => (r === this.rack && r.live && up ? r.raise(CLOUD - this.below) : r.hide()));
    if (!up) (this.leap = null), (this.sacred = 0);
    this.band?.fx(up ? "gold" : "whoosh", up ? 0.4 : 0.5, { rate: up ? 0.8 : 0.6 });
    // Cloud torn along; above, to both sides only, for the windows to be seen.
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * 6.28, d = 6 + Math.random() * 34, q = up ? Math.sign(Math.cos(a)) * (8 + Math.random() * 10) : Math.cos(a) * (4 + Math.random() * 11), [x, , z] = this.world(this.s + d, q, 0);
      this.puff([x, up ? -2 + Math.random() * 4 : CLOUD - 8 + Math.random() * 6, z], [Math.sign(q) * 5, up ? 4 + Math.random() * 6 : -4 - Math.random() * 6, -10], (up ? 0.8 : 1.3) + Math.random() * 0.7, 4 + Math.random() * 4);
    }
  }
  protected shot = false; // through the clouds on the way down
  protected glade = 0; // where the glass comes down to the river: gates and strings of lanterns stay folded there
  protected ascend(dt: number) {
    this.rising(dt);
    if (!this.glade || this.below) return;
    if (-this.camP.z > this.glade + 22) this.glade = 0;
    if (!this.steps || this.topped) this.e.u.uPeak.value.set(this.glade, 12, 20, this.glade ? 1 : 0);
  }
  protected rising(dt: number) {
    const c = this.steps;
    if (!c) return;
    const by = this.alt(this.s) - this.altWas;
    this.altWas += by;
    this.birds.forEach((b) => (b.y += by));
    this.peak!.step(dt);
    // It goes into them with a splash.
    if (this.topped && this.below && by < 0 && this.alt(this.s) + this.y < 3 && !this.shot) {
      this.shot = true;
      const [x, , z] = this.world(this.s, this.x, 0);
      this.band?.fx("unfold", 0.5, { rate: 1.5 });
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * 6.283, k = i % 2 ? 1 : 0.55;
        this.puff([x + Math.cos(a) * 3 * k, 1.5, z + Math.sin(a) * 3 * k], [Math.cos(a) * 17 * k, 13 - 5 * k, Math.sin(a) * 17 * k - 14], 1, 3.4 + (i % 3));
      }
    }
    // As long as there is something to be done up there, where it dives from keeps its distance.
    const N = this.nodes, k = N.length;
    if (this.lingering && this.topped && this.below && k > 3) {
      const by = this.s + 90 - N[k - 2].s;
      if (by > 0 && this.s > N[k - 3].s) (N[k - 2].s += by), (N[k - 1].s += by);
    }
    this.clouds.wool.value = near(this.clouds.wool.value, this.topped ? 1 : 0, 2.4, dt);
    if (this.peak!.group.visible) {
      this.e.u.uPeak.value.set(this.peak!.s, 40, 34, Math.min(1, this.peak!.up * 3));
      if (c.n === 1 && this.rack.live && this.rack.s === this.peak!.s) this.rack.raise(this.peak!.top);
      if (this.front > this.s + 700) this.front = this.frontTo;
    }
    // Down again: as it was, with the land open a good way ahead.
    if (this.topped && this.s > this.nodes[this.nodes.length - 1].s + 4) {
      const g = this.glade;
      this.grounded();
      this.glade = g;
      this.front = this.frontTo = this.s + 460;
      this.nextS = this.s + 80;
      this.dueAt = this.now + 0.7;
    }
  }

  // What the word has become so far, on kites over the crane: from the next window on. at: which of them the paper of that
  // window is going to be.
  tow(word: Kana[], at = 0) {
    this.kitted();
    this.word = word;
    this.wordAt = at;
    if (!word.length) this.kites?.set([]);
  }
  // Something else begins: these are drawn in, and stay away until there is another word.
  stow() {
    this.stowed = this.word;
  }
  protected stowed: Kana[] | null = null;
  // Made ready before they are wanted.
  kitted() {
    if (this.kites) return;
    const k = (this.kites = new Kites(this.e));
    this.e.scene.add(k.mesh);
    k.warm(this.e.gl, this.e.cam);
  }
  // Another word at once, while they are out; and which kana of it is being said.
  retow(word: Kana[]) {
    this.kites?.set(word);
  }
  sing(i: number) {
    if (this.kites) this.kites.sung = i;
  }
  // ---- 剪线: up there the word is cut shorter again, a piece at a time, by a finger across its string ----
  // on: the flight goes on above the clouds until dive() is called; beads: the places to cut at are shown.
  linger(on: boolean, beads = false) {
    this.lingering = on;
    if (!this.kites) return;
    this.kites.beads = beads ? 1 : 0;
    if (!beads) this.kites.notch = -1;
  }
  protected lingering = false;
  // Which place a finger crosses that went from a to b, 1 being the first between two kites; null: none.
  slit(a: [number, number], b: [number, number]): number | null {
    return this.kites?.crossed(a, b) ?? null;
  }
  blade(x: number, y: number) {
    this.kites?.blade(x, y);
  }
  // Where that place is on the page.
  gapAt(i: number): [number, number] {
    return this.kites?.between(i) ?? [this.W / 2, this.H / 3];
  }
  notch(i: number) {
    if (this.kites) this.kites.notch = i;
  }
  // fast: answered at once, which gives more light.
  snip(at: number, word: Kana[], fast = false, last = false) {
    const K = this.kites;
    if (!K) return;
    const [x, y] = K.between(at), p = this.onGlass(x, y, 6);
    K.cut(at, word);
    this.bits.burst(p, fast ? 60 : 26, fast ? 4.6 : 3.4, [1, 0.84, 0.46], { life: fast ? 0.95 : 0.7, size: 0.05, k: 2.4, r: 0.1, v: [0, 0.4, -this.vs] });
    this.bits.burst(p, fast ? 16 : 9, 1.8, [1, 0.95, 0.85], { life: 0.6, size: 0.09, k: 2, r: 0.1, kind: 3, v: [0, 0.6, -this.vs] });
    this.band?.fx("tear", 0.8, { rate: 1.25 });
    this.band?.fx("gold", 0.36, { rate: last ? 1.26 : 1.06 });
    this.band?.fx("whoosh", 0.45, { rate: 1.35 });
    // Lighter by that much, it goes up with a turn.
    this.spin = 5.4;
    this.boost = Math.max(this.boost, last ? 0.8 : 0.4);
    if (last) this.meteors(9);
  }
  // The finger against the string, before it gives; null: off it again.
  press(q: number | null, dx = 0, dy = 0) {
    if (q === null) this.kites?.press(null);
    else this.kites?.press(q, dx, dy);
  }
  // on: they turn over, and all look the same: what belongs together has to be read.
  alike(on: boolean) {
    this.kites?.bare(on);
    this.band?.fx("fold", 0.4, { rate: 1.2 });
  }
  // The last kana, which was open, is in: it turns over.
  fill(word: Kana[]) {
    const K = this.kites;
    if (!K) return;
    const [x, y] = K.seat(word.length - 1);
    K.cut(word.length, word);
    this.bits.burst(this.onGlass(x, y, 6), 18, 2.6, [1, 0.84, 0.46], { life: 0.7, size: 0.05, k: 2.4, r: 0.1, v: [0, 0.4, -this.vs] });
    this.band?.fx("gold", 0.36, { rate: 1.18 });
    this.boost = Math.max(this.boost, 0.35);
  }
  // Where the i-th of them hangs on the page, and how large it is.
  seatAt(i: number): [number, number] {
    return this.kites?.seat(i) ?? [this.W / 2, this.H / 3];
  }
  strain(at: number) {
    this.kites?.strain(at);
    this.band?.fx("fizz", 0.35, { rate: 1.3 });
    this.shake = Math.max(this.shake, 0.18);
  }
  // A place on the page, so far before the glass.
  protected onGlass(x: number, y: number, off: number): P3 {
    const v = new THREE.Vector3(((2 * x) / this.W - 1) * off / this.e.cam.projectionMatrix.elements[0], ((1 - (2 * y) / this.H) * off) / this.e.cam.projectionMatrix.elements[5], -off).applyMatrix4(this.e.cam.matrixWorld);
    return [v.x, v.y, v.z];
  }
  // The same with the picture slid as the lens slides it.
  protected onPage(x: number, y: number, off: number): P3 {
    const e = this.e.cam.projectionMatrix.elements;
    return this.onGlass(x + (e[8] * this.W) / 2, y - (e[9] * this.H) / 2, off);
  }
  protected wordAt = 0;
  protected kites: Kites | null = null;
  protected word: Kana[] = [];
  protected letOut = false; // they are out, and what they come from isn't known yet
  protected furl: { text: string; seed: number; out: boolean } | null = null; // the sentence that they come from
  protected inset = 0; // the page's left that they keep clear of
  protected leftward = 0; // how far the crane keeps to the left, for there to be room for them
  protected towing(dt: number, X: number, Y: number, Z: number) {
    const K = this.kites, top = this.topped, end = this.nodes[this.nodes.length - 1]?.s ?? 0;
    const on = !!K?.any && this.word !== this.stowed && !this.hall && !this.quickly && !this.going && (!!this.steps || !this.brisk) && (this.mode === "glide" || (this.mode === "seek" && !!this.steps && this.rack.s - this.s > this.hold + 22)) && !(this.landing && end - this.s < 70);
    this.leftward = near(this.leftward, on ? (top ? 0.2 : 0.3) : 0, on ? 1.6 : 3, dt);
    if (!K) return;
    if (this.furl && on) this.furl.out = true;
    if (this.furl?.out && !on) {
      // Into one more crane, which joins the others.
      const [x, y, z] = K.middle, { text, seed } = this.furl;
      this.furl = null;
      Object.assign(this.giftB, { x, y, z, size: 0.62 });
      this.join(text, seed);
      this.bits.burst([x, y, z], 14, 2.6, [1, 0.8, 0.42], { life: 0.9, size: 0.12, k: 2.2, r: 0.7, v: [0, 0.6, -this.vs] });
      this.band?.fx("fold", 0.5, { rate: 1.08 });
    }
    // Its sentence is over: it doesn't come out again beside another.
    if (!on && !this.steps && !this.hall && this.mode !== "dash" && K.any && K.out < 0.03) K.set([]);
    // Under the sheet, over the crane; up there alone in the sky.
    const { matrixWorld, projectionMatrix } = this.e.cam, { W, H } = this, tall = Math.min(W, H) * (top ? 0.17 : 0.13), under = (this.hangs + tall * 1.05) / H;
    this.inset = near(this.inset, W > H ? (this.hangs ? this.beside : this.inset) : 0, K.out < 0.05 ? 60 : 4, dt);
    K.step(dt, on, { from: [X, Y + 0.1, Z + 0.1], off: 6.4, left: this.inset, row: top ? Math.max(0.33, under) : W > H ? 0.4 : Math.max(0.3, under), tall, sway: Math.sin(this.now * 0.7) * 3, sight: { m: matrixWorld.elements, p: projectionMatrix.elements, W, H } });
  }

  // ---- 一气呵成: three towers side by side, a tap in each, and then all of them in one breath ----
  protected ikki: Ikki | null = null;
  protected worth: RightOpts | null = null; // what the word was worth that is flown now
  // words: what the five windows of each tower say, for every word.
  trio(words: Labels[][], id: string) {
    const u = this.e.u;
    this.unstring();
    this.hanabi?.douse();
    this.posed = id;
    this.racks.forEach((r) => r.live && r.drop());
    this.nears.forEach((n) => n.hide());
    this.boughs.forEach((b) => (b.group.visible = false));
    this.hall = this.onOut = null;
    this.bare = this.quickly = false;
    this.bag.near = "";
    // Whatever floats or grows there makes room for them.
    u.uWay.value.set(this.s - 90, 1e6, -24, 46);
    u.uOpen.value = 0;
    this.opening = true;
    this.ikki = new Ikki(
      {
        e: this.e,
        world: (s, x, y) => this.world(s, x, y),
        c: this.place,
        rises: (p) => this.e.ripple(p[0], p[2], 1),
        torn: (p, r, k, i, last) => {
          this.spray(r, k, last ? 1.2 : 0.9);
          this.shake = last ? 0.34 : 0.2;
          this.boost = last ? 1.1 : 0.8;
          this.spin = i % 2 ? -6.283 : 6.283;
          this.band?.drum("taikoL", 0.5 + i * 0.16);
          this.band?.fx("tear", 0.8, { rate: 1 + i * 0.08 });
          this.band?.stair(i * 2 + 1);
          if (last && this.worth) this.flown(p);
        },
      },
      words,
      this.s - this.behind + 74,
      eyeOf(this.e.cam, this.lens.x, this.lens.y),
      [this.heroB.x, this.heroB.y, this.heroB.z],
    );
    this.band?.fx("boomL", 0.45, { rate: 0.7 });
    this.band?.fx("unfold", 0.5, { rate: 0.8 });
  }
  // Right: the thread goes in at that window, and on to the next tower.
  string(k: Pane, n: number) {
    const g = this.ikki, r = g?.rack;
    if (!g || !r) return;
    g.pass(k);
    this.band?.dull(false);
    this.dull = 0;
    this.band?.pluck(n * 2 + 1);
    this.band?.fx("whoosh", 0.4, { rate: 1.25 });
    const p = r.where(k);
    this.bits.burst([p[0], p[1], p[2] + 0.6], 12, 6 * r.g, [1, 0.78, 0.36], { life: 0.7, size: 0.16 * r.g, k: 2.4, kind: 3 });
  }
  // Wrong: the thread doesn't go in there.
  snag(k: Pane | null, good: Pane, first: boolean) {
    const r = this.ikki?.rack;
    if (!r) return;
    this.band?.fx("thud", 0.55);
    this.shake = Math.max(this.shake, 0.3);
    if (first) r.clear();
    if (k) r.mark(k, 2);
    if (!first) return this.after(0.3, () => r.live && k && r.mark(k, 0));
    this.combo = 0;
    this.setLevel(-1);
    this.dress();
    this.band?.dull(true);
    this.dull = 1;
    this.after(k ? 1.5 : 0.1, () => this.ikki?.rack === r && r.mark(good, 3));
  }
  // All of it, in time with the music. Seconds until each of the windows bursts.
  breathe(o: RightOpts, last: boolean): number[] {
    const g = this.ikki!, beat = clamp((this.band?.spb ?? 0.55) * 0.8, 0.4, 0.48);
    this.combo = o.fixed ? 0 : this.combo + 1;
    this.setLevel(o.fixed ? 0 : 1);
    this.dress();
    this.worth = o;
    this.band?.fx("rush", 0.6);
    const hits = g.fly(this.pageNow, 0.42, beat);
    // Out at the last of all the windows, over the open lake, the sky goes off.
    if (last) for (const [i, x] of [-19, 17, -3].entries()) this.after(Math.max(0, hits.at(-1)! - 0.55 + i * 0.2), () => this.shell({ x, r: 15 + i * 3, at: g.beyond + 50, y: 27 + i * 6, rise: 0.7 }));
    return hits;
  }
  protected flown(p: P3) {
    const o = this.worth!, big = o.fixed ? 0.45 : o.grade === "fast" ? 1.25 : 0.95, c = SPILL[this.here];
    this.worth = null;
    this.bits.burst(p, Math.round(60 * big), 16, [1, 0.6, 0.24], { size: 0.26, life: 1.3, k: 2.2, r: 4, v: [0, 1, -30] });
    this.bits.burst(p, Math.round(30 * big), 10, c, { size: 0.24, life: 1.5, k: 2, kind: 3, r: 4, v: [0, 2, -34] });
    this.band?.fx(big > 1 ? "boomL" : "boom", 0.3 + big * 0.22, { rate: 1.1 });
    if (o.grade === "fast" && !o.fixed) this.band?.fx("gold", 0.3);
  }
  protected get pageNow() {
    return { W: this.W, H: this.H, sheet: this.sheet, tan: this.tan, fov: this.fov, slide: SLIDE };
  }
  // Where along the way and how far aside a place is.
  protected placed(p: P3): [s: number, x: number] {
    let s = -p[2], x = 0;
    for (let i = 0; i < 4; i++) {
      const [ax, , az] = this.world(s, 0, 0), m = wayD(-s), n = Math.hypot(1, m);
      x = (p[0] - ax - (p[2] - az) * m) / n;
      s += (-(p[2] - az) - (p[0] - ax) * m) / (n * n);
    }
    return [s, x];
  }
  protected breathing(dt: number) {
    const g = this.ikki!, was = this.s;
    g.step(dt, this.pageNow, !this.staging);
    [this.s, this.x] = this.placed(g.p);
    this.y = g.p[1];
    this.vs = clamp((this.s - was) / Math.max(dt, 1e-4), 0, 130);
    this.rack = g.rack ?? this.racks[0];
    this.mode = "seek";
    if (!this.staging) this.frontTo = Math.max(this.frontTo, this.s + 330);
    this.speedy = 260;
    if (!g.gone) return;
    // Out: from here on the glass is again what goes after the crane.
    const e = g.eye, d = 24;
    this.camP.set(...e.p);
    this.camL.set(e.p[0] + Math.sin(e.yaw) * d, e.p[1] + Math.tan(e.pitch) * d, e.p[2] - Math.cos(e.yaw) * d);
    this.framed = 0;
    this.behind = this.s + e.p[2];
    this.unstring();
    this.e.u.uWay.value.y = this.s + 10;
    this.mode = "glide";
    this.want = { x: 0, y: 3.4 };
    this.outAt = this.now;
    this.nextS = this.s + 96;
    this.frontTo = Math.max(this.frontTo, this.s + 240);
    this.dueAt = this.now + 3;
  }
  protected unstring() {
    this.ikki?.hide();
    if (this.ikki) this.rack = this.racks[0];
    this.ikki = this.worth = null;
  }
  // Paper and sparks out of a window, all round.
  protected spray(r: Rack, key: Pane, k: number) {
    const p = r.where(key), R = r.seat(key).w * 0.42, c = SPILL[this.here];
    for (let i = 0, N = Math.round(34 * k); i < N; i++) {
      const a = Math.random() * 6.283, q = 0.5 + Math.random() * 0.7, v = 7 + Math.random() * 11;
      this.bits.one([p[0] + Math.cos(a) * R * q, p[1] + Math.sin(a) * 1.3 * q, p[2] + 0.2], [Math.cos(a) * v, Math.sin(a) * v + 1.5, -20 - Math.random() * 40], [1, 0.93, 0.8], 1, 1 + Math.random(), 0.12 + Math.random() * 0.14, 0);
    }
    this.bits.burst(p, Math.round(20 * k), 11, [1, 0.6, 0.24], { size: 0.16, life: 1, k: 2.6, r: R, v: [0, 1, -30] });
    this.e.u.uBurst.value.set(p[0], p[1], p[2] + 1.5, 0.8 * k);
    this.e.u.uBurstC.value.set(c[0] ** 1.6 + 0.2, c[1] ** 1.6 + 0.1, c[2] ** 1.6, 0);
  }
  protected lookAs(o: Eye, dt: number) {
    const d = 24, c = this.e.cam, dir = new THREE.Vector3(Math.sin(o.yaw) * Math.cos(o.pitch), Math.sin(o.pitch), -Math.cos(o.yaw) * Math.cos(o.pitch)), p = new THREE.Vector3(...o.p);
    this.shake = near(this.shake, 0, 5, dt);
    const q = this.shake, t = this.now * 34;
    this.camP.copy(p);
    this.camL.copy(p).addScaledVector(dir, d);
    p.x += Math.sin(t) * q * 0.22;
    p.y += Math.cos(t * 1.3) * q * 0.2;
    c.matrixWorld.copy(new THREE.Matrix4().lookAt(p, p.clone().add(dir), new THREE.Vector3(Math.cos(o.yaw) * Math.sin(o.roll ?? 0), Math.cos(o.roll ?? 0), Math.sin(o.yaw) * Math.sin(o.roll ?? 0)))).setPosition(p);
    c.fov = o.fov;
    c.updateProjectionMatrix();
    this.room = near(this.room, 0, 6, dt);
    this.frame();
    this.lens.x = o.lx;
    this.lens.y = o.ly;
    const e = c.projectionMatrix.elements;
    e[8] -= o.lx;
    e[9] += o.ly;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }

  // ---- 千門: through a thousand gates that stand in the lake, the crane where the finger is ----
  protected senmon: Senmon | null = null;
  protected finger: { x: number; y: number } | null = null;
  // The next walls of doors, the nearest first.
  gates(list: Gate[], id: string) {
    this.posed = id;
    if (!this.senmon) {
      const u = this.e.u;
      this.racks.forEach((r) => r.live && r.drop());
      this.nears.forEach((n) => n.hide());
      this.boughs.forEach((b) => (b.group.visible = false));
      this.hanabi?.douse();
      this.hall = this.onOut = this.finger = null;
      this.bare = this.quickly = false;
      this.bag.near = "";
      // Whatever floats or grows there makes room for them.
      u.uWay.value.set(this.s - 90, 1e6, -13.5, 13.5);
      u.uOpen.value = 0;
      this.opening = true;
      this.senmon = new Senmon(
        {
          e: this.e,
          world: (s, x, y) => this.world(s, x, y),
          torn: (w, k) => {
            this.spray(w, k, 1);
            this.boost = 0.85;
            this.shake = Math.max(this.shake, 0.2);
            this.band?.fx("tear", 0.75, { rate: 1.05 + Math.random() * 0.12 });
            this.band?.drum("taikoL", 0.55);
          },
          rises: (p) => {
            this.e.ripple(p[0], p[2], 1);
            this.bits.burst([p[0], 0.3, p[2] + 0.8], 9, 4, [0.95, 0.82, 0.95], { life: 0.9, size: 0.3, k: 1.4, v: [0, 9, 0], kind: 2 });
          },
          best: (p) => {
            this.shake = Math.max(this.shake, 0.25);
            this.boost = 1;
            this.band?.fx("boomL", 0.35, { rate: 1.1 });
            this.band?.fx("gold", 0.25);
            this.bits.burst(p, 26, 8, [1, 0.8, 0.36], { life: 1.1, size: 0.26, k: 1.8, v: [0, 5, 0] });
          },
          runs: (p) => {
            const far = Math.max(1, Math.hypot(p[0] - this.camP.x, p[2] - this.camP.z) / 60);
            this.bits.burst(p, 7, 5, [1, 0.76, 0.34], { life: 0.9, size: 0.42 * far, k: 1.6 });
          },
          lights: (p, clean) => {
            if (!p) return void (this.band?.fx("boomL", 0.6, { rate: 0.9 }), this.band?.fx("gold", 0.45, { rate: 0.8 }));
            clean && this.band?.pluck(++this.lamps);
          },
          hour: (n) => {
            // From one stretch of gates to the next a night goes by, from the blue hour to the sunrise; and looking back, the morning comes, white, behind them all.
            if (n) {
              this.hours = n;
              if (n % 6 === 1) [-20, 18].forEach((x, i) => this.after(i * 0.25, () => this.shell({ x, r: 13, rise: 0.6 })));
              if (n % 6 === 3) this.meteors(5);
              return this.toLight((["yoi", "tsuki", "ten", "ake", "asa", lightOf(this.place)] as const)[(n - 1) % 6], 1.7);
            }
            const [x1, , z1] = this.world(this.s, 0, 0), [x2, , z2] = this.world(this.s - 60, 0, 0);
            this.toLight("shiro", 2, Math.atan2(x2 - x1, z1 - z2));
          },
          struck: (w, k) => {
            const p = w.where(k);
            this.shake = 0.45;
            this.spin = p[0] < this.camP.x ? -5.4 : 5.4;
            this.band?.fx("thud", 0.8);
            this.band?.fx("fizz", 0.35);
            this.bits.burst([p[0], p[1], p[2] + 0.4], 8, 4, [0.9, 0.84, 0.76], { kind: 0, size: 0.12, life: 0.7 });
          },
        },
        { s: this.s, behind: this.s + this.camP.z, x: this.x, y: this.y, v: this.vs },
        eyeOf(this.e.cam, this.lens.x, this.lens.y),
      );
    }
    if (!this.senmon.stands) this.lamps = this.hours = this.ticked = 0;
    if (!this.senmon.stands) (this.band?.fx("boomL", 0.5, { rate: 0.66 }), this.band?.fx("unfold", 0.5, { rate: 0.8 }));
    this.senmon.add(list);
  }
  get gated() {
    return !!this.senmon;
  }
  // Where the finger is on the page; null: it was lifted.
  guide(x: number | null, y = 0) {
    this.finger = x === null ? null : { x, y };
  }
  // Right: the crane is through that door before the finger is off it, and the glass goes after it.
  dart(k: Key, n: number, clean: boolean) {
    const g = this.senmon;
    if (!g) return;
    g.pass(k, clean);
    if (clean) this.combo++;
    this.setLevel(clean ? 1 : 0);
    this.dress();
    this.band?.dull(false);
    this.dull = 0;
    this.boost = Math.max(this.boost, 0.4);
    this.band?.pluck(n);
    this.band?.fx("whoosh", 0.45, { rate: 1.3 });
  }
  // Wrong: the paper doesn't give. A while later the right one lights up.
  rebuff(k: Pane | null, good: Key, first: boolean) {
    const g = this.senmon, w = g?.wall;
    if (!g || !w) return;
    g.snag(k);
    if (first) w.clear();
    if (k) w.mark(k, 2);
    if (!first) return this.after(0.5, () => w.live && k && w.mark(k, 0));
    this.combo = 0;
    this.setLevel(-1);
    this.dress();
    this.band?.dull(true);
    this.dull = 1;
    this.after(k ? 1.5 : 0.1, () => this.senmon?.wall === w && w.mark(good, 3));
  }
  // The one to go through, before anything is asked of it: the very first of them.
  hint(k: Key) {
    this.senmon?.wall?.mark(k, 3);
  }
  // Round, to see what stands on the backs of the posts; then on, to more of them or out.
  lookBack(words: string[]) {
    this.senmon?.look(words);
    this.band?.fx("whoosh", 0.4, { rate: 0.8 });
  }
  carve(i: number) {
    this.senmon?.say(i);
    this.band?.fx("gold", 0.24, { rate: 1 + i * 0.05 });
  }
  // That was the last of them.
  shutGates() {
    this.senmon?.close();
  }
  // Out and up, to see how far it was.
  riseUp() {
    this.senmon?.rise();
    this.band?.fx("whoosh", 0.5, { rate: 0.62 });
  }
  moveOn() {
    this.senmon?.on();
    this.band?.fx("whoosh", 0.4, { rate: 0.8 });
  }
  // The flame in the doors. secs: how long a full one lasts while one waits before them; 0: it is still.
  burn(secs: number, least = 0) {
    if (this.senmon) (this.senmon.burn = secs && 1 / secs), (this.senmon.least = least);
  }
  feed(x: number) {
    this.senmon?.feed(x);
  }
  get flame() {
    return this.senmon?.fuel ?? 1;
  }
  // So many gates the longest way had until now; so many is one through; and how much of that has been lit again.
  far(best: number) {
    if (this.senmon) this.senmon.best = best;
  }
  get passed() {
    return this.senmon?.passed ?? 0;
  }
  get beaten() {
    return !!this.senmon?.beaten;
  }
  get relit() {
    return this.senmon?.lit ?? 0;
  }
  protected lamps = 0;
  protected hours = 0; // so many lakes lie behind one
  protected ticked = 0; // and so many gates have been heard
  // Left in the middle of it.
  protected ungate() {
    if (this.ikki) (this.opening = false), (this.e.u.uOpen.value = 0);
    this.unstring();
    this.senmon?.hide();
    if (this.senmon) (this.opening = false), (this.e.u.uOpen.value = 0), (this.rack = this.racks[0]);
    this.senmon = null;
  }
  protected gating(dt: number) {
    const g = this.senmon!, f = this.finger, m = wayD(-g.s), P = f && this.onPage(f.x, f.y, Math.max(4, g.s - g.at));
    g.step(dt, { W: this.W, H: this.H, sheet: this.sheet, tan: this.tan, fov: this.fov }, P && { x: (P[0] - wayX(-g.s)) * Math.hypot(1, m), y: P[1] }, !this.staging);
    this.s = g.s;
    this.x = g.x;
    this.y = g.y;
    // Gate after gate goes by, like a stick along a fence.
    if (g.passed > this.ticked) this.band?.fx("tick", 0.07, { rate: 1.1 + clamp(g.v / 160, 0, 0.6) + (g.passed % 2) * 0.12 });
    this.ticked = g.passed;
    this.vs = clamp(g.moved, 0, 120);
    this.rack = g.wall ?? this.racks[0];
    this.mode = "seek";
    if (!this.staging) this.frontTo = Math.max(this.frontTo, g.at + 280);
    this.speedy = 260;
    if (!g.gone) return;
    // Out: from here on the glass is again what goes after the crane.
    const e = g.eye, d = 24;
    this.camP.set(...e.p);
    this.camL.set(e.p[0] + Math.sin(e.yaw) * d, e.p[1] + Math.tan(e.pitch) * d, e.p[2] - Math.cos(e.yaw) * d);
    this.framed = 0;
    this.behind = this.s - g.at;
    this.senmon = null;
    this.finger = null;
    g.hide();
    this.e.u.uWay.value.y = this.s + 10;
    this.mode = "glide";
    this.want = { x: this.x, y: 3.4 };
    this.nextS = this.s + 96;
    this.frontTo = Math.max(this.frontTo, this.s + 240);
    this.dueAt = this.now + 3;
    this.lake(false);
  }

  // ---- 一指成词: what is to be seen is a sheet of paper, and under it lies another country ----
  // The first sheet is the flight as it is, and so is the last; those between are views of their own, far apart along the way.
  // The crane is on none of them: it is always at the same place before the glass.
  protected folio: Folio | null = null;
  protected mates: Cranes | null = null;
  protected book: {
    now: Spread; next: Spread | null; left: number; done: Country[]; seed: number; home: Country;
    held: boolean; // the finger is on it: what is under it is alive already
    way: number; m: number; up: number; heard: number; // as far as it is pulled over
    turn: { way: Way; t: number; T: number; how: "over" | "back" | "no"; a: [number, number, number]; m: number; up: number; nip: number } | null;
    pose: number; to: number; at: [number, number]; lean: [number, number]; roll: number; hidden: THREE.Object3D[]; leaving: boolean;
    nip: number; // the finger is on what takes a kana away: so far it is torn already
    flew: { t: number; from: [number, number]; to?: [number, number]; b: Bird }[]; cheer: number; // every sheet turned over flies along as a crane
    rest: boolean; // nothing lies at the foot of the page now
  } | null = null;
  // Open at the view we have now. n: how many sheets there will be; in the end we are in the country that we came from.
  bind(n: number, seed = 0) {
    if (!this.folio) {
      // One plain sheet for each country's paper.
      const cells = 3, d = new Uint8Array(cells * cells * 4).fill(255);
      PAPERS.forEach((c, i) => DYES[lived(c)].c.forEach((x, k) => (d[i * 4 + k] = x * 255)));
      const tex = new THREE.DataTexture(d, cells, cells, THREE.RGBAFormat);
      tex.needsUpdate = true;
      this.mates = new Cranes(this.e, 12, tex, cells);
      this.mates.mesh.visible = false;
      this.e.scene.add(this.mates.mesh);
      this.folio = new Folio(this.e, () => [this.mates!.mesh, ...(this.plumes ? [this.plumes.mesh] : []), this.hero.mesh]);
      this.folio.warm(this.e.cam);
    }
    this.wonders?.clear();
    this.due = null;
    this.tow([]);
    this.mode = "glide";
    this.quickly = false;
    this.onOut = null;
    this.book = {
      now: { c: this.place, page: null, i: 0, s: this.s, t: 0, back: this.backs[0] }, next: null, left: n, done: [this.place], seed, home: this.place, held: false, way: 0, m: 0, up: 0, heard: 0, turn: null,
      pose: 0, to: 1, at: [this.W / 2, this.H / 2], lean: [0, 0], roll: 0, hidden: [], leaving: false, nip: 0, flew: [], cheer: 9, rest: false,
    };
    this.trails(false);
    this.folio.open(this.W, this.H);
    this.lay();
  }
  // What it leaves behind it in the air belongs to where it flies, not to where it is shown.
  protected trails(on: boolean) {
    [this.trail, this.trailL, this.trailR].forEach((t) => ((t.mesh.visible = on), t.clear()));
  }
  protected folded(c: Country) {
    return Array.from({ length: KINDS }, (_, k) => this.store.get(`${c}${k}`)).every((k) => k && !(k instanceof Promise));
  }
  // Three countries at least are there to be seen.
  get foldable() {
    return !this.going && !this.steps && (["haru", "natsu", "aki", "fuyu", "ten", "asa"] as Country[]).filter((c) => this.folded(c)).length > 2;
  }
  protected spot0(): [number, number] {
    const wide = this.W > this.H, [x, y] = this.book?.now.page?.bird ?? [0, 0];
    return [this.W * (wide ? 0.6 + x * 0.5 : 0.5 + x), (wide ? this.H * 0.36 : (Math.max(this.sheet, this.hangs, 0.24 * this.H) + this.H * (this.book?.rest ? 0.84 : 0.6)) / 2) + (y + (wide ? 0.05 : 0.095)) * this.H];
  }
  // What comes under the one we see: the next view, and after the last of them the way home.
  protected lay() {
    const b = this.book!, page = b.left > 0 ? pageAfter(b.done, (c) => this.folded(c), b.seed) : null, c = page?.c ?? b.home, kind = page?.kind ?? 0;
    let i = Math.floor(Math.max(b.now.s, this.s) / LONG) + 6;
    while (this.kindAt(i) !== kind) i++;
    b.left--;
    b.done.push(c);
    const back = this.back(c, 1);
    back.g.visible = false;
    this.backs.push(back);
    b.next = { c, page, i, s: i * LONG + (page?.at ?? 6), t: 0, back };
  }
  protected bound(i: number) {
    const b = this.book;
    return !!b && [b.now, b.next].some((p) => p && p.i && i >= p.i - 1 && i <= p.i + 3);
  }
  protected keepPages() {
    const b = this.book!;
    for (const p of [b.now, b.next])
      for (let i = p?.i ?? 0; p?.i && i <= p.i + 3; i++) {
        if (this.leaves.has(i)) continue;
        const l = this.leaf(i, p.c);
        if (!l) continue;
        // Sent to the chip beforehand, so that nothing stutters when it is seen.
        if (p !== b.now) (this.e.send(l.all), l.all.forEach((q) => (q.visible = false)));
        return;
      }
    if (!b.now.page) return;
    for (const l of this.leaves.values()) if (!this.bound(l.i) && !(b.next?.i === 0)) this.drop(l);
    this.unmirrored(this.s);
  }
  // All that is under this one is there.
  get turnable() {
    const b = this.book;
    return !!b?.next && !b.leaving && [0, 1, 2].every((k) => this.leaves.has(b.next!.i + k));
  }
  // The other of the two is the one that is alive.
  protected swap() {
    const b = this.book!, to = b.next!, was = b.now;
    was.s = this.s;
    b.now = to;
    b.next = was;
    const first = !was.page && !was.i, back = !to.page && !to.i;
    if (first) {
      // All that belongs to the flight stays with it.
      const mine = new Set<THREE.Object3D>([...this.e.own, this.bits.mesh, this.puffs.mesh, this.clouds.mesh, this.hero.mesh, ...[...this.leaves.values()].flatMap((l) => l.all), ...this.backs.map((q) => q.g)]);
      b.hidden = this.e.scene.children.filter((q) => q.visible && !mine.has(q));
      b.hidden.forEach((q) => (q.visible = false));
      was.front = [this.front, this.frontTo];
      this.e.u.uClear.value.forEach((c) => (c.w = 0));
      this.e.u.uOpen.value = 0;
    }
    if (back) {
      b.hidden.forEach((q) => (q.visible = true));
      b.hidden = [];
      [this.front, this.frontTo] = to.front!;
    } else this.front = this.frontTo = 1e6;
    if (!to.page && to.i) {
      // Home again: whoever flies along is there already.
      this.racks.forEach((r) => r.hide());
      this.birds.forEach((q) => Object.assign(q, { x: wayX(-to.s) + (Math.random() - 0.5) * 8, y: 3 + Math.random() * 3, z: -to.s - 6 - Math.random() * 8 }));
      this.x = 0;
      this.y = 3;
      this.vs = this.cruise = 20;
      this.want = { x: 0, y: 3 };
    }
    for (const l of this.leaves.values()) {
      const on = to.i ? l.i >= to.i - 1 && l.i <= to.i + 3 : !was.i || l.i < was.i - 1 || l.i > was.i + 3;
      l.all.forEach((q) => (q.visible = on));
    }
    was.back.g.visible = false;
    to.back.g.visible = true;
    this.place = to.c;
    this.s = to.s;
    this.plan = [{ from: -9, c: to.c }];
    this.sacred = HIGH(to.c) ? 1 : 0;
    // Its tower stands free of the clouds that come before it.
    this.e.u.uClear.value[3].set(-1e6, -1e6, to.page ? to.i * LONG + LONE[to.page.kind][1] : 0, to.page && HIGH(to.c) ? 1 : 0);
    this.veil.value = 0;
    this.fade = null;
    this.round = 0;
    this.lit = to.page?.light ?? lightOf(to.c);
    // On a page the light comes from where the page has it, wherever the way is just turning to.
    this.e.setLight((this.lightA = to.page ? turnedTo(to.page.light || !LIGHTS[this.lit].moon ? LIGHTS[this.lit] : moonless(this.lit), this.heading(to) + (to.page.sun ?? 0)) : LIGHTS[this.lit]));
    this.sea();
    const [k, n, a] = AIR[to.c];
    this.e.setDrift(k, n, a);
    this.unmirrored(this.s);
    this.e.lens.fade = 0;
  }
  // The finger is down: it comes away from what lies under it. False while there is nothing there yet.
  grab(): boolean {
    const b = this.book;
    if (!b || b.leaving) return false;
    const again = !!b.turn && b.turn.how !== "over";
    if (b.turn) this.turned();
    if (!this.turnable || b.leaving) return false;
    this.folio!.take(DYES[lived(b.now.c)], again);
    this.swap();
    b.held = true;
    b.m = b.up = b.heard = b.nip = 0;
    this.band?.fx("crease", 0.34, { rate: 1.2 });
    return true;
  }
  // Pulled along: x and y from where the finger came down.
  tug(x: number, y: number) {
    const b = this.book;
    if (!b?.held || b.turn) return;
    const r = Math.max(0, Math.hypot(x, y) - 7), way = Math.atan2(y, x);
    if (r > 0) b.way = b.m > 0.01 ? b.way + Math.atan2(Math.sin(way - b.way), Math.cos(way - b.way)) * 0.5 : way;
    b.m = Math.min(0.46, (r * 1.15) / Folio.all(b.way, this.W, this.H));
    b.up = 0.3 + Math.min(0.5, r / 260);
    b.lean = [clamp(x * 0.16, -26, 26), clamp(y * 0.16, -26, 26)];
    // It rustles as far as it is pulled, and only then.
    const gone = Math.abs(b.m - b.heard);
    if (gone > 0.018) {
      this.band?.fx("crease", clamp(0.12 + gone * 5, 0, 0.45), { rate: 0.82 + b.m * 0.9 + Math.random() * 0.16, pan: clamp(x / 300, -0.6, 0.6) });
      b.heard = b.m;
    }
  }
  // Held where a kana is taken away: it begins to tear.
  pinch(on: boolean, x = this.W / 2) {
    const b = this.book;
    if (!b?.held || b.turn || on === b.nip > 0) return;
    b.nip = on ? 0.01 : 0;
    b.m = 0;
    if (on) (this.folio!.tear(x), this.band?.fx("tear", 0.3, { rate: 1.5, len: 0.09 }));
  }
  // A word is whole: those that fly along are glad of it.
  cheer() {
    if (this.book) (this.book.cheer = 0), (this.book.rest = true);
  }
  // On with it: what the hand needs is there again, and the crane makes room for it.
  resume() {
    if (this.book) this.book.rest = false;
  }
  // how: over it goes; back, as it was; no: it doesn't go over there, and one sees that. Seconds until it lies still.
  // clean: found at once; x: where it is torn from, if no finger is on it.
  flip(way: Way, how: "over" | "back" | "no", clean = true, x = this.W / 2): number {
    const b = this.book;
    if (!b || (!b.held && !this.grab())) return 0;
    const home = !b.now.page, T = how === "back" ? 0.24 : how === "no" ? 0.72 : home ? 1.05 : way === "tap" ? 0.56 : way === "cut" ? 0.52 : 0.54;
    if (how !== "back" && !home) {
      const by = how === "over" && clean ? 1 : how === "no" && !this.safe ? -1 : 0;
      this.combo = by < 0 ? 0 : this.combo + by;
      this.setLevel(by);
      this.dress(true);
    }
    const side = way !== "tap" && way !== "cut", d = side ? [Math.cos(angleOf(way)), Math.sin(angleOf(way))] : [0, -1];
    if (side && b.m < 0.01) b.way = angleOf(way);
    if (way === "cut" && !b.nip) this.folio!.tear(x);
    b.held = false;
    b.turn = { way, t: 0, T, how, a: [0, 0, 0], m: b.m, up: b.up, nip: b.nip };
    b.nip = 0;
    if (how === "over") {
      const at = this.clock;
      if (way === "tap") (this.band?.fx("fold", 0.6, { rate: home ? 1.05 : 1.7 }), this.band?.fx("whoosh", 0.36, { at: at + T * 0.55, rate: 1.9 }));
      else if (way === "cut") (this.band?.fx("tear", 0.75, { rate: 0.86 }), this.band?.fx("whoosh", 0.3, { at: at + 0.12, rate: 1.7 }));
      else this.band?.fx("page", 0.7, { rate: 0.335 / (T * 0.86) });
      // And one hears where one is.
      if (!home) this.band?.fx(b.now.c, 0.42, { at: at + T * 0.7 });
      b.lean = [d[0] * 46, d[1] * 34];
      b.roll = way === "left" ? 6.283 : way === "right" ? -6.283 : 0;
      this.boost = Math.max(this.boost, 0.6);
      // What was a country is a sheet of paper, and then a crane.
      if (!home) {
        const { W, H } = this, cell = PAPERS.indexOf(b.next!.c), to = this.berth(b.flew.length);
        b.flew.push({ t: -T * (way === "cut" ? 0.6 : 1), from: way === "cut" ? [to[0] < W / 2 ? -30 : W + 30, to[1] + H * 0.06] : to, b: newBird({ cell, size: 0, fold: 0, glow: 0.35, beat: Math.random() * 6 }) });
      }
    } else if (how === "no") this.after(0.16, () => ((this.shake = 0.3), this.band?.fx("thud", 0.6)));
    return T;
  }
  // Where the crane of the i-th sheet flies: they go before us to both sides, the later ones farther off; or in one long
  // line to the side where there is room.
  protected berth(i: number): [number, number] {
    const side = i % 2 ? -1 : 1, k = Math.floor(i / 2), u = Math.min(this.W, this.H) / 420, [x, y] = this.spot0(), off = x - this.W * (this.W > this.H ? 0.6 : 0.5);
    if (Math.abs(off) > 30 * u) return [x - Math.sign(off) * (90 + i * 23) * u, y - (12 + i * 9 + (i % 2) * 7) * u];
    return [x + side * (96 + k * 25 - (k === 3 ? 18 : 0)) * u, y - (16 + k * 27) * u];
  }
  protected along(dt: number) {
    const b = this.book!, cam = this.e.cam, m = cam.matrixWorld.elements, yaw = Math.atan2(m[8], m[10]), tilt = Math.asin(clamp(-m[9], -1, 1)), gone = b.leaving ? 1 - b.pose : 0;
    const per = (D: number) => this.H / 2 / Math.tan((cam.fov * Math.PI) / 360) / D, was = this.spot0();
    b.cheer += dt;
    b.flew.forEach((f, i) => {
      f.t += dt;
      const q = f.b, k = ease(clamp(f.t / 1.05, 0, 1)), to = (f.to = this.berth(i).map((v, j) => near(f.to?.[j] ?? v, v, 3.2, dt)) as [number, number]), glad = clamp((b.cheer - i * 0.05) / 0.95, 0, 1), a = ease(glad) * Math.PI * 2, r = 26 * Math.sin(Math.PI * glad), D = 7.4 + (4.6 + Math.floor(i / 2) * 1.5) * k + 120 * gone ** 3;
      const x = f.from[0] + (to[0] - f.from[0]) * k + (Math.sin(this.now * 0.8 + i) * 5 + (b.at[0] - was[0]) * 0.35) * k + Math.sin(a) * r, y = f.from[1] + (to[1] - f.from[1]) * k + Math.sin(this.now * 1.3 + i * 1.7) * 4 * k - Math.sin(Math.PI * k) * 30 - (1 - Math.cos(a)) * r - gone * 60;
      [q.x, q.y, q.z] = this.onPage(x, y, D);
      q.fold = ease(clamp((f.t - 0.04) / 0.6, 0, 1));
      const flat = 1 - q.fold;
      q.size = f.t < 0 ? 0 : (SCRAP / Math.SQRT2 / per(7.4)) * (1 + 0.1 * k);
      q.yaw = yaw + Math.sin(this.now * 0.6 + i * 2) * 0.16;
      // A sheet is seen from its face, a crane from behind.
      q.pitch = 0.34 + tilt + (1.571 - 0.34) * flat;
      q.roll = Math.sin(this.now * 0.9 + i * 1.3) * 0.16 + (glad < 1 ? Math.sin(a) * 0.5 : 0);
      q.beat += dt * (7.5 + (glad < 1 ? 7 : 0));
    });
    this.mates!.draw(b.flew.map((f) => f.b));
  }
  // The last of them: folded up, and under it lies the country that we came from. Seconds; 0 while it isn't there yet.
  packUp(): number {
    const b = this.book;
    if (!b || b.turn) return 0;
    if (b.next?.page) {
      // One was left out: it is the way home that lies under this one now.
      const { back } = b.next;
      this.backs = this.backs.filter((q) => q !== back);
      this.dropBack(back);
      b.next = null;
      b.left = 0;
      this.lay();
    }
    return this.flip("tap", "over");
  }
  // It lies still again.
  protected turned() {
    const b = this.book!, over = b.turn!.how === "over";
    b.turn = null;
    b.m = b.up = 0;
    b.lean = [0, 0];
    this.folio!.flat();
    if (!over) return this.swap();
    // What was turned over is gone for good.
    const was = b.next!;
    this.backs = this.backs.filter((q) => q !== was.back);
    this.dropBack(was.back);
    b.next = null;
    this.boost = Math.max(this.boost, 0.45);
    if (b.now.page) this.lay();
    else this.landed();
  }
  // Home: the crane goes back to where it flies, and the glass after it.
  protected landed() {
    const b = this.book!;
    b.leaving = true;
    b.to = 0;
    b.hidden.forEach((q) => (q.visible = true));
    this.trails(false);
    this.front = this.s + 150;
    this.frontTo = this.s + 74;
    this.nextS = this.frontTo - 14;
    this.dueAt = this.now + 1.4;
  }
  protected unbind() {
    const b = this.book;
    if (!b) return;
    this.book = null;
    b.hidden.forEach((q) => (q.visible = true));
    // Only what was still to be turned to goes: the way may be on to the next gate already, and what stands behind that stays.
    const left = b.next?.back;
    if (left) {
      this.backs = this.backs.filter((q) => q !== left);
      this.dropBack(left);
    }
    b.now.back.g.visible = true;
    this.trails(true);
    if (this.plumes) this.plumes.wind = [0, 3.4];
    this.mates?.draw([]);
    this.folio?.close();
    // What isn't flown over now is let go: it is much to keep.
    const used = new Set([...this.leaves.values()].map((l) => l.c));
    if (this.going) used.add(this.going.c);
    for (const [key, q] of this.store) if (!(q instanceof Promise) && key.slice(0, -1) !== b.home && !used.has(key.slice(0, -1) as Country)) (q.geo.dispose(), this.store.delete(key));
  }
  // The crane before the glass, and the sheet as far as it has got. at: where it would be in the flight.
  protected afloat(dt: number, real: P3 | null) {
    const b = this.book!, F = this.folio!, h = this.heroB, q = b.turn, cam = this.e.cam;
    b.pose = b.to > b.pose ? Math.min(1, b.pose + dt / 0.7) : Math.max(0, b.pose - dt / 0.9);
    if (b.leaving && b.pose <= 0) return this.unbind();
    const [hx, hy] = this.spot0(), k = real ? ease(b.pose) : 1, l = b.lean;
    b.at = [near(b.at[0], hx + l[0] + Math.sin(this.now * 0.9) * 5, 7, dt), near(b.at[1], hy + l[1] + Math.sin(this.now * 1.6) * 4, 7, dt)];
    if (!b.held && !q) b.lean = [0, 0];
    const roll = b.roll;
    b.roll = near(b.roll, 0, 4.4, dt);
    const P = Math.asin(clamp(-cam.matrixWorld.elements[9], -1, 1)), D = 7.4, g = this.onPage(b.at[0], b.at[1], D), m = cam.matrixWorld.elements, yaw = Math.atan2(m[8], m[10]), dx = (b.at[0] - hx) / 40;
    const was = { ...h };
    if (real) [0, 1, 2].forEach((i) => (g[i] = real[i] + (g[i] - real[i]) * k));
    [h.x, h.y, h.z] = g;
    const turn = (a: number, c: number) => a + Math.atan2(Math.sin(c - a), Math.cos(c - a)) * k;
    h.yaw = turn(was.yaw, yaw - dx * 0.5 + Math.sin(this.now * 0.7) * 0.12);
    h.pitch = was.pitch + (0.42 + P - (b.at[1] - hy) * 0.006 - was.pitch) * k;
    h.roll = was.roll + (-dx * 0.55 + roll - was.roll) * k;
    h.size = was.size + (0.98 - was.size) * k;
    // The air comes from where it looks to.
    if (this.plumes) this.plumes.wind = real && k < 1 ? [0, 3.4] : [m[8] * 18, m[10] * 18];
    this.feathers(dt);
    if (this.plumes) this.plumes.mesh.visible = false;
    this.along(dt);
    this.hero.draw([h]);
    if (real) Object.assign(h, { ...was, size: was.size, beat: h.beat, glow: h.glow });
    const per = this.H / 2 / Math.tan((cam.fov * Math.PI) / 360) / D;
    F.lit(dt, k);
    F.shade(b.at[0], b.at[1], per * 1.15, 0.3 * k);
    // The sheet.
    if (b.held && !q) {
      F.lifted(1);
      if (b.nip) (F.pull(b.way, 0, 0), F.rip((b.nip = near(b.nip, 0.13, 12, dt))));
      else (F.rip(0), F.pull(b.way, b.m, b.up));
    }
    if (!q) return;
    q.t += dt;
    const u = clamp(q.t / q.T, 0, 1);
    if (q.way === "cut") {
      const go = q.how === "over" ? q.nip + (1 - q.nip) * (0.35 * u + 0.65 * u * u) : q.how === "no" ? Math.max(q.nip * (1 - u), 0.27 * Math.sin(Math.PI * Math.min(1, u * 1.1)) ** 0.7) : q.nip * (1 - u);
      F.lifted(q.how === "over" ? 1 : 1 - ease(clamp((u - 0.5) * 2, 0, 1)));
      F.rip(go);
      if (q.how === "no") F.bad(clamp(u * 6, 0, 1));
    } else if (q.way === "tap" || (q.m < 0.004 && q.how === "back")) {
      if (q.how === "over") F.pack(u, b.now.page ? this.berth(b.flew.length - 1) : b.at);
      else if (q.how === "no") (F.pack(0.17 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.8, b.at), F.bad(clamp(u * 6, 0, 1)));
      else F.lifted(1 - u);
    } else {
      const to = angleOf(q.way), way = b.way + Math.atan2(Math.sin(to - b.way), Math.cos(to - b.way)) * ease(clamp(u * 2.4, 0, 1));
      if (q.how === "over") F.tuck(way, q.m, q.up, u, this.berth(b.flew.length - 1));
      else {
        // As far as it goes, held for a moment, and back, a little too far at first.
        const far = q.how === "no" ? Math.max(q.m, 0.3) : q.m, a = q.how === "no" ? ease(clamp(u / 0.26, 0, 1)) : 1, z = q.how === "no" ? ease(clamp((u - 0.5) / 0.5, 0, 1)) : ease(u);
        F.pull(way, (q.m + (far - q.m) * a) * (1 - z), Math.max(0.05, (q.up || 0.4) * (1 - z)));
        if (q.how === "no") F.bad(clamp(u * 7, 0, 1));
      }
      if (q.how !== "over") F.lifted(1 - ease(clamp((u - 0.5) * 2, 0, 1)));
    }
    if (u >= 1) this.turned();
  }
  // Which way the river runs where a page is looked at from.
  protected heading(p: Spread): number {
    const s = p.i * LONG + (p.page?.at ?? 0), [x1, , z1] = this.world(s, 0, 0), [x2, , z2] = this.world(s + 20, 0, 0);
    return Math.atan2(x2 - x1, z1 - z2);
  }
  // A page that is only looked at: the glass comes a little nearer and then hardly moves.
  protected reading(dt: number) {
    const b = this.book!, p = b.now, v = p.page!, e = this.e, u = e.u, wide = this.W > this.H;
    p.t += dt;
    const s0 = p.i * LONG + v.at, s = (this.s = s0 - 7 * Math.exp(-p.t * 2.1) + 3.4 * (1 - Math.exp(-p.t * 0.12)));
    const [x, , z] = this.world(s, 0, 0), l = b.lean;
    u.uFront.value = 1e6;
    u.uHush.value = near(u.uHush.value, 0, 2, dt);
    u.uStar.value.w = u.uWake.value.w = 0;
    this.shake = near(this.shake, 0, 5, dt);
    // Slid down a little: what is worth seeing lies between the card and the hand.
    this.lookAs({ p: [x + Math.sin(this.now * 0.31) * 0.35 + l[0] * 0.012, v.y + Math.sin(this.now * 0.43) * 0.12, z], yaw: this.heading(p) + v.turn + l[0] * 0.0009, pitch: v.pitch - l[1] * 0.0009, lx: 0, ly: wide ? 0.1 : 0.19, fov: wide ? 48 : 62 }, dt);
    this.boost = near(this.boost, 0, 1.25, dt);
    if (HIGH(v.c)) {
      // No cloud comes through the walls of the tower.
      const [tx, ts] = LONE[v.kind], z1 = -p.i * LONG - ts;
      this.clouds.hole.value.set(wayX(z1) + tx, z1, 6.5, -4.5);
    }
    const h = this.heroB;
    h.beat += dt * (6.4 + this.boost * 5);
    h.glow = near(h.glow, 0.22 + this.boost * 0.9 + this.loud * 0.6, 8, dt);
    this.bits.flush();
    this.puffing(dt);
    this.settle(p.back);
    this.dullNow = near(this.dullNow, 0, 4, dt);
    e.lens.dull = 0;
    e.lens.boost = near(e.lens.boost, 0, 9, dt);
    this.afloat(dt, null);
    e.tick(dt);
  }
  // ---- 群島 ----
  // The sea with an island for every verb. While one is there nothing of the way is seen, and all of it is as it was afterwards.
  gunto: Gunto | null = null;
  protected shore: Back | null = null;
  protected ashoreAs: { hid: THREE.Object3D[]; bend: number; lit: Season; round: number; back: (() => void)[]; drift: Country } | null = null;
  // Through a cloud, and out over the sea. then: once one is there.
  sail(plots: Plot[], then: (g: Gunto) => void = () => {}) {
    if (this.gunto && this.cloud.go >= 0 && !this.cloud.then) return void (this.gunto.keep(plots), then(this.gunto));
    this.cloud.go = 1;
    this.cloud.then = () => then(this.landfall(plots));
  }
  protected cloud: { k: number; go: 1 | 0 | -1; then: (() => void) | null } = { k: 0, go: 0, then: null };
  protected clouding(dt: number) {
    const c = this.cloud;
    if (!c.go) return;
    c.k = clamp(c.k + (c.go > 0 ? dt / 0.34 : -dt / 1.1), 0, 1);
    if (c.go > 0 && c.k >= 1) {
      c.go = -1;
      const f = c.then;
      c.then = null;
      f?.();
    } else if (c.go < 0 && c.k <= 0) c.go = 0;
    this.e.lens.fade = ease(c.k);
    this.e.lens.fadeC.setRGB(1, 0.9, 0.86);
  }
  protected landfall(plots: Plot[]): Gunto {
    if (this.gunto) return this.gunto.keep(plots);
    this.offshore();
    this.hears("sea");
    this.toLight("shima", 0.01);
    return (this.gunto = new Gunto(this.e, plots, this.heroTex, this.bits, (name, k, rate, wait = 0) => this.band?.fx(name, k, { rate, at: this.clock + wait })));
  }
  // One's own water, by the light of this hour; fresh: the flowers of the last time are still buds, and open now.
  niwa: Niwa | null = null;
  protected harbor({ shores, blooms, when, fresh, risen }: Own, dragons: number): Niwa {
    this.gunto?.destroy();
    this.gunto = null;
    this.niwa?.destroy();
    this.offshore();
    this.hears("pond");
    const light = lightAt(when);
    this.toLight(light, 0.01);
    return (this.niwa = new Niwa(this.e, this.bits, shores, blooms, this.heroTex, (name, k, rate, wait = 0) => this.band?.fx(name, k, { rate, at: this.clock + wait }), (midi, vol) => this.band?.twang(midi, vol), { fresh, risen, light, dragons }));
  }
  // Whatever belongs to the way is put aside, and there is nothing but water.
  protected offshore() {
    this.niwa?.destroy();
    this.niwa = null;
    if (this.ashoreAs) return;
    const e = this.e, u = e.u, own = new Set(e.own), hid = e.scene.children.filter((o) => !own.has(o) && o.visible), back: (() => void)[] = [];
    hid.forEach((o) => (o.visible = false));
    // What bends the way, or folds away what stands on it, has nothing to do there.
    for (const v of [u.uVoid, u.uBow, u.uIf, u.uPeak, u.uWay] as { value: THREE.Vector4 }[]) {
      const was = v.value.clone();
      back.push(() => v.value.copy(was));
    }
    u.uVoid.value.set(-1e9, -1e9);
    u.uBow.value.set(0, 0, 0, 0);
    u.uIf.value.set(0, 0, 0, 0);
    u.uPeak.value.w = 0;
    for (const c of [...u.uClear.value, ...u.uLift.value]) {
      const w = c.w;
      c.w = 0;
      back.push(() => (c.w = w));
    }
    for (const v of [u.uOpen, u.uHush, u.uRiver, u.uSplit, u.uDoor, u.uFront] as { value: number }[]) {
      const was = v.value;
      if (v !== u.uDoor && v !== u.uFront) v.value = 0;
      else v.value = 1e9;
      back.push(() => (v.value = was));
    }
    this.ashoreAs = { hid, bend: winding.bend, lit: this.lit, round: this.round, back, drift: this.place };
    winding.bend = u.uBend.value = 0;
    e.setDrift("petal", 160, 0.8);
    this.shore = this.back("umi", 1, [560, 46, 900, 104]);
    e.lens.boost = e.lens.dull = e.lens.moon = 0;
  }
  // Every lantern of an island burns. How long the feast is comes back.
  gala(forms: Parameters<Gunto["gala"]>[0], sign: string, brief = false): number {
    if (!this.gunto) return 0;
    this.toLight("hanabi", 1.5);
    return this.gunto.gala(forms, sign, brief);
  }
  // For the lanterns: a string, or a drum.
  twang(midi: number, vol = 0.5) {
    this.band?.twang(midi, vol);
  }
  beat(name: "boom" | "wood" | "clang" | "fizz" | "gold" | "gust", vol = 0.4, rate = 1, wait = 0) {
    this.band?.fx(name, vol, { rate, at: this.clock + wait });
  }
  galaOver() {
    if (!this.gunto) return;
    this.gunto.still();
    this.toLight("shima", 1.4);
  }
  ashore() {
    const a = this.ashoreAs;
    this.cloud.then = null;
    if (this.cloud.go > 0) this.cloud.go = -1;
    this.hears(null);
    if (!a) return;
    // The cloud thins out again on this side.
    Object.assign(this.cloud, { k: 1, go: -1 });
    this.disembark();
    this.gunto?.destroy();
    this.niwa?.destroy();
    this.niwa = null;
    if (this.shore) this.dropBack(this.shore);
    this.gunto = this.ashoreAs = this.shore = null;
    winding.bend = this.e.u.uBend.value = a.bend;
    a.hid.forEach((o) => (o.visible = true));
    a.back.forEach((f) => f());
    this.toLight(a.lit, 0.01, a.round);
    const [k, n, m] = AIR[a.drift];
    this.e.setDrift(k, n, m);
    this.steered = this.now;
  }
  // Away from the sea of all of them, along a way of a few.
  tabi: Tabi | null = null;
  embark(plots: Plot[], seed = Math.floor(Math.random() * 60)): Tabi {
    this.disembark();
    this.gunto!.group.visible = false;
    const uta = new Uta(() => this.band, seed);
    return (this.tabi = new Tabi(this.e, this.bits, plots, this.heroTex, {
      fx: (name, k, rate, wait = 0) => this.band?.fx(name, k, { rate, at: this.clock + wait }),
      twang: (midi, vol) => uta.pluck(midi, vol),
      light: (to, T) => this.toLight(to, T),
    }, uta));
  }
  // Through a cloud, wherever one is, and out to its first pier; and back over the sea of all of them.
  voyage(all: Plot[], way: Plot[], then: (t: Tabi) => void) {
    this.cloud.go = 1;
    this.cloud.then = () => (this.landfall(all), then(this.embark(way)));
  }
  recall() {
    if (!this.tabi) return;
    this.cloud.go = 1;
    this.cloud.then = () => this.disembark();
  }
  disembark() {
    if (!this.tabi) return;
    this.tabi.destroy();
    this.tabi = null;
    this.e.lens.fade = 0;
    if (this.gunto) (this.gunto.group.visible = true), this.toLight("shima", 0.01);
  }
  protected charting(dt: number) {
    if (this.tabi) this.tabi.step(dt);
    else (this.niwa ?? this.gunto!).step(dt);
    // The water is too rough for Fuji: only its snow would be seen in it, as a fan of pale stripes.
    this.e.notMirrored.push(this.shore!.g.children[0]);
    this.windy(dt);
    // Fuji and the coast stay as far off as they are.
    const f = this.shore!.free, m = this.e.cam.matrixWorld.elements, x = m[12], z = m[14];
    f[0].set(x * 0.97 + 150, -16, z - 1980, 1);
    f[1].set(x * 0.9, -4, z, 1);
    f[2].set(x * 0.95, -4, z, 1);
    this.bits.flush();
    this.clouding(dt);
    this.e.tick(dt);
  }
  // The faster one is carried along, the more wind in one's ears; what sings by itself is heard above the sea.
  protected blown = { x: 0, y: 0, z: 0, k: 0, sung: false };
  protected windy(dt: number) {
    const b = this.blown, m = this.e.cam.matrixWorld.elements, v = Math.hypot(m[12] - b.x, m[13] - b.y, m[14] - b.z) / Math.max(dt, 1e-3), sung = (this.tabi?.uta.beat ?? null) !== null;
    Object.assign(b, { x: m[12], y: m[13], z: m[14] });
    if (v < 220) this.nature?.fly((b.k = near(b.k, this.tabi ? clamp((v - 5) / 45, 0, 1) : 0, 2.5, dt)));
    if (sung !== b.sung) this.nature?.duck((b.sung = sung));
  }
  protected settle(b: Back) {
    b.g.children[0] && (b.g.children[0].visible = this.sacred > 0.01);
    const zc = this.camP.z, xc = this.camP.x;
    const by = this.book?.now.page ? this.heading(this.book.now) + (this.book.now.page.sun ?? 0) : 0, fx = DAWN(b.c) ? 170 : -150, fz = DAWN(b.c) ? 1150 : 1280;
    b.free[0].set(xc * 0.9 + fx * Math.cos(by) + fz * Math.sin(by), (DAWN(b.c) ? -10 : b.c === "ten" ? -34 : -22) - this.below - 330 * (1 - ease(this.sacred)) - (this.lit === "tsuki" ? 900 : 0), zc - fz * Math.cos(by) + fx * Math.sin(by), 1);
    if (b.free[1]) (b.free[1].set(xc * 0.75, -this.below, zc, 1), b.free[2].set(xc * 0.9, -this.below, zc, 1));
    if (b.free[3]) (b.free[3].set(xc * 0.9, -this.below, zc, 1), (b.g.children[3].visible = !!this.senmon?.turned));
  }

  // ---- One moment ----
  step(real: number) {
    // The blow of going through is felt because the world holds still for it.
    const dt = this.still > 0 ? real * 0.06 : real;
    this.still -= real;
    this.now += dt;
    const due = this.timers.filter((t) => t.at <= this.now);
    this.timers = this.timers.filter((t) => t.at > this.now);
    due.forEach((t) => t.f());
    const e = this.e, u = e.u;
    // Light from one hour to the next.
    if (this.fade) {
      const f = this.fade;
      f.t += dt;
      const k = Math.min(1, f.t / f.T);
      if (f.n++ % 5 === 0 || k >= 1) e.setLight((this.lightA = k >= 1 ? f.to : between(f.from, f.to, ease(k))));
      if (k >= 1) this.fade = null;
    }
    if (this.ashoreAs) return this.charting(dt);
    this.keep();
    if (this.book?.now.page) return this.reading(dt);

    // The crane.
    const px = this.x, py = this.y;
    let v = this.cruise;
    if (this.senmon) this.gating(dt);
    else if (this.ikki) this.breathing(dt);
    else if (this.mode === "glide") {
      if (!this.going && this.frontTo < 1e5 && this.now > this.dueAt + 0.4) {
        // Nothing asked yet: the land goes on opening, a little at a time.
        this.nextS = Math.max(this.nextS, this.s + 76);
        this.frontTo = Math.max(this.frontTo, this.nextS + 14);
        v = 17;
        this.speedy = 60;
      } else if (!this.going && this.nextS > this.s) {
        // So as to be near the next drums when they are due.
        const left = this.nextS - 54 - this.s, t = Math.max(0.35, this.dueAt - this.now);
        if (this.frontTo < 1e5) v = clamp(left / t, 7, 46);
      }
      // Over what the words have made, one after the other as they unfold.
      if (this.isles && !this.going && !this.resting) {
        v = SLOW;
        this.frontTo = Math.max(this.frontTo, this.s + 98);
        this.speedy = 90;
        // Down the middle, so that nothing flies before a word on either side; a little away from the one that is next.
        const next = this.isles.list.find((l) => l.s > this.s + 4);
        this.want.x = next ? -next.side * 0.45 : 0;
        this.steered = this.now;
      }
      if (this.steps?.n) {
        const end = this.nodes[this.nodes.length - 1].s, tilt = (this.alt(this.s + 6) - this.alt(this.s - 6)) / 12;
        // Up it goes to where the next towers are to be; down it gathers speed.
        v = !this.topped ? clamp((end + 8 - this.s) * 1.9, 4, 84) : clamp((this.lingering ? 32 : 52) - 42 * tilt, 26, 104);
      }
      const free = this.now - this.steered > 2.2;
      if (free && !this.going) this.want.y = near(this.want.y, this.idle.y + Math.sin(this.now * 0.5) * this.idle.by, 0.5, dt);
      if (free) this.want.x = near(this.want.x, this.going ? 0 : this.leftward * (this.W > this.H ? -4 : -3.1) + (this.steps ? 0 : Math.sin(this.now * 0.33) * 1.1 * (1 - this.leftward)), this.steps || this.leftward > 0.3 ? 1.6 : 0.5, dt);
      const h = this.hall;
      if (h) {
        this.s += this.vs * dt;
        this.x = h.x;
        this.y = h.y - 0.12;
        if (this.s > h.s) this.out();
      } else {
        this.vs = near(this.vs, v, 1.8, dt);
        this.s += this.vs * dt;
        this.x = near(this.x, this.want.x, 3.4, dt);
        // Out of a window high up it glides down, and doesn't drop out of the picture.
        this.y = near(this.y, this.want.y + this.air(this.s), 1.4 + 3.6 * ease(clamp((this.now - this.outAt) / 1.1, 0, 1)), dt);
      }
    } else if (this.mode === "seek" || this.mode === "hang") {
      // Where a gate has to be reached before the windows are free, it goes there faster.
      const soon = !!this.going || ["bridge", "gate", "torii"].includes(this.bag.near);
      const left = this.rack.s - this.hold + this.ahead - this.s;
      this.vs = near(this.vs, clamp(left * (this.quickly ? 9 : this.brisk ? 4.4 : soon ? 3.4 : 2.1), -7, this.quickly ? 150 : this.brisk ? 104 : this.landing ? 92 : this.steps ? 78 : soon ? 66 : 50), this.quickly ? 24 : this.brisk ? 11 : soon ? 9 : 6, dt);
      this.s += this.vs * dt;
      if (left < 1.2) this.mode = "hang";
      this.want = { x: Math.sin(this.now * 0.8) * 0.35 - this.leftward * 3 + this.faces * ({ ridge: 1.1, boat: -0.8 }[this.bag.near] ?? 0), y: this.sill - (this.quickly ? 0.3 : 0) + Math.sin(this.now * 1.25) * 0.2 + (this.weighing ? 0.5 : 0) };
      this.x = near(this.x, this.want.x, this.quickly ? 9 : 3, dt);
      this.y = near(this.y, this.want.y, this.quickly ? 9 : 5, dt);
    } else if (this.mode === "dash" && this.dash) this.dashing(dt);
    else if (this.mode === "bump") {
      const left = this.rack.s - this.hold + this.ahead - this.s;
      this.vs = near(this.vs, left * 3, 7, dt);
      this.s += this.vs * dt;
      this.x = near(this.x, 0, 4, dt);
      this.y = near(this.y, this.sill, 4.6, dt);
      if (Math.abs(left) < 0.5) this.mode = "hang";
    }
    // Out of a window high up it comes down with the glass, and never leaves the picture below.
    const off = this.s + this.camP.z;
    if ((this.mode === "glide" || this.mode === "seek") && !this.hall && !this.quickly && !this.steps && !this.senmon && !this.ikki && !this.athome && off > 2) {
      const mid = this.camP.y + ((this.camL.y - this.camP.y) * off) / Math.max(1, this.camP.z - this.camL.z), high = off * Math.tan((this.e.cam.fov * Math.PI) / 360);
      this.y = Math.max(this.y, Math.min(py, mid - high * (0.52 - 0.12 * (this.koto?.pair ?? 0))));
    }
    this.vx = near(this.vx, (this.x - px) / Math.max(dt, 1e-4), 10, dt);
    this.vy = near(this.vy, (this.y - py) / Math.max(dt, 1e-4), 10, dt);

    // The page opens ahead of us.
    this.restage();
    const was = this.front;
    if (this.front < this.frontTo) this.front = Math.min(this.frontTo, this.front + dt * this.speedy);
    else this.front = Math.max(this.frontTo, this.front - dt * (this.staging ? 290 : 220));
    u.uFront.value = this.front + 26;
    const moving = this.front > was + 0.2 && this.front < 1e5 ? 1 : 0;
    this.wave = near(this.wave, moving, moving ? 14 : 2.5, dt);
    const wc = this.waveC;
    u.uWave.value.set(wc[0] * this.wave * 1.6, wc[1] * this.wave * 1.6, wc[2] * this.wave * 1.6);

    // Its place in the world.
    const lead = !!this.ikki, [X, Y, Z] = this.ikki?.p ?? this.world(this.s, this.x, this.y), h = this.heroB, head = Math.atan(wayD(Z));
    const vx = (X - h.x) / Math.max(dt, 1e-4), vy = (Y - h.y) / Math.max(dt, 1e-4), vz = (Z - h.z) / Math.max(dt, 1e-4);
    this.spin = near(this.spin, 0, 2.6, dt);
    const fast = clamp((this.vs - 24) / 50, 0, 1);
    const stands = this.mode === "hang" || this.mode === "seek";
    h.x = X;
    h.y = Y;
    h.z = Z;
    // While it waits it is what the eye rests on after the windows, so it comes a little nearer.
    if (this.senmon) h.size = this.senmon.size;
    else if (!lead) h.size = near(h.size, stands ? (this.quickly ? 1.36 : 2.5) : 0.98, stands ? 2 : 6, dt);
    // Waiting it stands a little askew, so that its head and its neck are seen.
    this.askew = near(this.askew, stands && !this.quickly && !lead ? this.faces * 0.5 : 0, stands ? 2.2 : 7, dt);
    h.yaw = head * 1 - clamp(this.vx * 0.05, -0.6, 0.6) + this.askew;
    h.pitch = clamp(this.vy * 0.07, -0.5, 0.6) + (this.mode === "hang" ? 0.16 : 0) - fast * 0.1 + (this.steps ? Math.atan((this.alt(this.s + 2) - this.alt(this.s - 2)) / 4) * 0.9 : 0);
    // Among the gates the glass goes along with it, and it is never seen edge on.
    const gale = this.koto?.wind ?? 0;
    h.roll = (this.senmon ? clamp(-this.vx * 0.05, -0.55, 0.55) : clamp(-this.vx * 0.13, -1.1, 1.1)) + this.spin + gale * 1.3 * Math.sin(this.now * 7.3);
    if (gale > 0) (h.x += gale * 1.6 * Math.sin(this.now * 5.1)), (h.y += gale * 0.6 * Math.sin(this.now * 6.7));
    if (lead) {
      // It looks where it flies, and leans into its turns.
      const flies = this.ikki!.flying, on = clamp((Math.hypot(vx, vy, vz) - 3) / 14, 0, 1), yaw = Math.atan2(-vx, -vz), was = this.led ?? head, by = Math.atan2(Math.sin(yaw - was), Math.cos(yaw - was)) * on;
      this.led = was + by * Math.min(1, dt * 16) + (1 - on) * Math.atan2(Math.sin(head - was), Math.cos(head - was)) * Math.min(1, dt * 6);
      this.leant = near(this.leant, clamp((by * Math.min(1, dt * 16)) / Math.max(dt, 1e-4) * 0.32, -1.15, 1.15) * on, 7, dt);
      h.yaw = this.led;
      h.pitch = Math.atan2(vy, Math.hypot(vx, vz)) * on * 0.85 + (1 - on) * 0.16;
      h.roll = this.leant + this.spin;
      h.size = near(h.size, flies ? 1.1 : 1.35, flies ? 6 : 4, dt);
    } else (this.led = null), (this.leant = 0);
    h.beat += dt * (lead && this.ikki!.flying ? 4 : this.mode === "hang" ? 5.4 : this.mode === "dash" ? 3 : 6.6 + clamp(this.vy, 0, 6) - fast * 3);
    h.glow = near(h.glow, 0.22 + this.boost * 0.9 + (this.weighing ? 0.3 + 0.2 * Math.sin(this.now * 9) : 0) + this.loud * 0.6, 8, dt);
    if (!this.book && this.led === null) h.size = near(h.size, 0.98 + this.rank * 0.05, 3, dt);
    // Past the islands it keeps under their banners.
    this.lower = near(this.lower, this.isles && !this.going && !this.resting && !this.sign ? 1 : 0, 1.6, dt);
    if (this.lower > 0.002) h.y = Math.max(0.9, h.y - 1.9 * this.lower);
    const might = this.koto?.might ?? 0, own = h.size;
    if (this.koto) {
      const { nod, dip } = this.koto;
      h.pitch -= 0.95 * nod;
      h.y += (Math.max(0.35, h.y - 0.7) - h.y) * nod;
      // Down on to the water, ahead of the glass, where it is seen to touch it.
      h.y += (0.3 - h.y) * dip;
      h.z -= 17 * dip;
      h.x += (this.world(-h.z, 0, 0)[0] - h.x) * dip;
      // It cannot: it lies on the water, under the windows, until the next answer lifts it up again.
      this.sat = near(this.sat, this.koto.sit && this.mode !== "dash" ? 1 : 0, this.mode === "dash" ? 16 : 6, dt);
      if (this.sat > 0.004) {
        // So far ahead of the glass that it is seen there, low in the picture.
        let far = Math.max(4, this.camP.z - Z), deep = 60;
        const v = new THREE.Vector3();
        for (let i = 0; i < 9; i++) {
          const mid = (far + deep) / 2;
          if (v.set(this.camP.x, 0, this.camP.z - mid).applyMatrix4(e.cam.matrixWorldInverse).applyMatrix4(e.cam.projectionMatrix).y < (stands ? -0.8 : -0.5)) far = mid;
          else deep = mid;
        }
        h.z += (this.camP.z - far - h.z) * this.sat;
        h.x += (this.world(-h.z, 0, 0)[0] - h.x) * this.sat;
        // And as large as makes it plain what has happened to it: near a quarter of the picture, however far off.
        h.size += ((0.14 * Math.min(this.W, this.H) * 2 * Math.tan((e.cam.fov * Math.PI) / 360) * far) / this.H - h.size) * this.sat;
        h.y += (0.12 + 0.2 * h.size + 0.05 * Math.sin(this.now * 1.7) - h.y) * this.sat;
        h.pitch -= h.pitch * this.sat;
        h.roll += (0.07 * Math.sin(this.now * 1.3) - h.roll) * this.sat;
        // Its wings are half folded.
        h.beat += (Math.round(h.beat / 6.2832) * 6.2832 + 0.5 - h.beat) * this.sat * this.sat;
        if (this.sat > 0.7 && this.now > this.lapped) (this.lapped = this.now + 0.62), this.e.ripple(h.x, h.z, 0.55);
      }
      if (this.koto.popped) {
        this.bits.burst([h.x, h.y, h.z], 70, 17, [1, 0.94, 0.84], { kind: 0, size: 0.3, life: 0.5, r: 1.2, v: [0, -5, -this.vs * 0.35] });
        this.bits.burst([h.x, h.y, h.z], 30, 12, [1, 0.6, 0.24], { kind: 1, size: 0.2, life: 0.55, k: 2, r: 0.8, v: [0, -5, -this.vs * 0.35] });
        this.band?.fx("boom", 0.4, { rate: 1.5 });
        this.band?.fx("tear", 0.6, { rate: 1.3 });
      }
    }
    const show = this.koto?.show ?? 0;
    if (show > 0.01) {
      // Up before the glass, in the middle, for all to see.
      const off = Math.max(1, this.camP.z - Z), k = off / Math.max(1, this.camP.z - this.camL.z);
      const up = show;
      h.x += (this.camP.x + (this.camL.x - this.camP.x) * k - h.x) * up * 0.85;
      h.y += (this.camP.y + (this.camL.y - this.camP.y) * k - 0.4 - h.y) * up * 0.8;
      h.pitch += 0.35 * up * Math.sign(might);
    }
    if (might) h.size *= might > 0 ? 1 + 1.1 * might : 1 + might;
    const two = this.koto?.pair ?? 0;
    if (two > 0.01) {
      // Two at once, each on its own way round the other.
      const a = this.now * 3.1, r = 1.35 * two;
      Object.assign(this.twin, h, { x: X - Math.cos(a) * r, y: Y - Math.sin(a) * r * 0.55, roll: h.roll + 0.5 * two * Math.sin(a), beat: h.beat + 1.7, tint: [0.7, 0.86, 1] as RGB });
      h.x = X + Math.cos(a) * r;
      h.y = Y + Math.sin(a) * r * 0.55;
      h.roll -= 0.5 * two * Math.sin(a);
      this.hero.draw([h, this.twin]);
    } else this.hero.draw([h]);
    if (!this.book) this.tails(dt);
    h.size = own;
    u.uStar.value.set(X, Y + 0.2, Z, 0.55 + this.boost * 1.6 + this.loud);
    u.uStarC.value.set(1, 0.74, 0.42, 0);
    u.uWake.value.set(X, Z, 0, clamp(1.35 - Y * 0.3, 0, 1) * clamp(this.vs / 14, 0, 1));
    this.boost = near(this.boost, 0, 1.25, dt);
    this.trail.wide = near(this.trail.wide, 0.1, 6, dt);
    // Before windows it would be one more line.
    this.faint = near(this.faint, stands && !this.quickly && !lead ? 0.12 : 1, 4, dt);
    this.trail.tint.value.set(1, 0.72, 0.36, this.faint * (lead ? (this.ikki!.flying ? 0.9 : 0.1) : (0.12 + fast * 0.8 + this.boost * 1.4 + Math.min(0.5, this.combo * 0.05)) * (this.senmon ? 0.06 + 0.94 * clamp((this.vs - 8) / 40, 0, 1) : stands && this.quickly ? 0.3 : 1 - this.leftward * 0.75)));
    // On the water it draws its line there.
    const wet = Math.max(this.sat, this.koto?.dip ?? 0);
    this.trail.add([X + (h.x - X) * wet, Y + (h.y - Y) * Math.max(wet, this.lower) - 0.02, Z + (h.z - Z) * wet + 0.62], 1);
    const tip = Math.sin(h.beat) * 0.5, cr = Math.cos(h.roll), sr = Math.sin(h.roll);
    for (const [t, k] of [[this.trailL, -1], [this.trailR, 1]] as const) {
      t.tint.value.set(0.8, 0.86, 1, lead || this.hall || this.senmon ? 0 : this.faint * (fast * 0.55 + Math.min(0.3, Math.abs(this.vx) * 0.05)));
      // Not while it rolls over: they would be bent wire.
      t.add([X + k * 0.98 * cr, Y + 0.18 + tip * 0.6 + k * 0.98 * sr, Z + 0.1], clamp(1 - Math.abs(this.spin) * 1.4, 0, 1));
    }

    this.ascend(dt);
    this.doorway(dt);
    this.leafing();
    if (this.beneath && (-this.camP.z > this.leaving.s + 3.4 || this.now > this.outAt + 1.5)) {
      this.beneath = false;
      this.racks.forEach((r) => r.s < this.s && r.live && r.drop());
    }
    this.racks.forEach((r, i) => {
      r.update(dt);
      this.boughs[i]?.step(this.s - this.behind, dt);
      if (r === this.rack && this.nears[i]) this.nears[i].left = Math.max(r.s - this.hold - this.s + this.behind, Math.abs(this.camP.y - r.eye) * 3, (1 - this.framed) * 40);
      this.nears[i]?.step(-this.camP.z, dt);
      // What spans the way, or stands where a tower comes up, folds down to make room for it.
      const c = u.uClear.value[i], from = i ? null : this.senmon?.aside;
      if (from) return void (c.set(this.s - 1, this.s + 1, -1e9, 1), u.uSight.value[0].set(...from));
      c.w = r.live ? Math.min(1, c.w + dt * (this.brisk ? 6 : 2.4)) : this.s > c.y || this.s < c.x - 60 ? 0 : c.w;
      if (i < 4 && (!r.live || this.clouds.mesh.visible)) this.sights(i, r.live);
    });
    if (this.opening) u.uOpen.value = Math.min(1, u.uOpen.value + dt * 3.2);
    if (this.opening && this.s > u.uWay.value.y + 30) (this.opening = false), (u.uOpen.value = 0);
    u.uHush.value = near(u.uHush.value, this.racks.some((r, i) => r.live && u.uClear.value[i].w > 0.4 && r.s > this.s) ? 1 : 0, 2.2, dt);
    this.catching(dt);
    this.gifting(dt);
    this.flocking(dt);
    this.whaling(dt);
    this.calm = near(this.calm, 0, 0.55, dt);
    if (this.wonders) {
      this.wonders.hurry = this.painting;
      this.wonders.aloof.value = near(this.wonders.aloof.value, this.ikki || this.senmon ? 1 : 0, 6, dt);
    }
    if (this.isles) {
      this.isles.cut.value = Math.max(12, 7.1 / Math.tan((e.cam.fov * Math.PI) / 360) / e.cam.aspect);
      // Each word is told when its banner is large enough to be read.
      const near = this.resting || this.going ? null : this.isles.list.find((l) => !l.said && l.s < this.s + 38);
      if (near) (near.said = true), (near.lit.value = 1), this.told?.(near.what.src);
    }
    this.isles?.step(dt, -this.camP.z, this.front + 26, this.resting, (i) => {
      // Each of them comes up with a note of its own, higher and higher.
      this.band?.fx("unfold", 0.4, { rate: 0.95 + i * 0.05 });
      this.band?.fx("gold", 0.3, { rate: 0.75 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][i % 8] / 12), at: this.clock + 0.12 });
    });
    this.wonders?.step(dt, this.s, this.camP.y, this.rack.live && this.rack.s > this.s ? this.rack.s : null, this.mode === "glide" || this.mode === "dash" ? 0 : 1);
    if (this.chased) {
      this.skyward(dt);
      // It flies up out of the picture for the doors, and for the whale or a koi.
      const other = this.going || (this.isles && !this.sign && !this.resting) || this.leap || this.wonders?.leaps || this.topped, asks = this.mode === "seek" || this.mode === "hang";
      this.chased.two.forEach((d) => ((d.lift = near(d.lift, other || (asks && !this.painting) ? 30 : HIGH(this.place) ? 6 : 0, asks && !this.painting ? 2.4 : 1.4, dt)), (d.hid = near(d.hid, other || (asks && !this.painting) ? 1 : 0, other ? 5 : asks && !this.painting ? 4.5 : 1.6, dt))));
      this.chased.step(dt, this.s, this.now, this.rack.live && this.rack.s > this.s ? this.rack.s : null);
    }
    this.hanabi?.flush();
    this.puffing(dt);
    this.signing(dt);
    this.camera(dt, X, Y, Z);
    if (this.koto) {
      if (this.steps || this.ikki || this.senmon || this.going || this.athome || this.quickly) this.koto.back(this.s);
      this.koto.step(dt, this.s, -this.camP.z, stands && this.rack.s - this.s < this.hold + 34, this.beneath && this.now < this.outAt + 1.5, this.e.cam, [this.heroB.x, this.heroB.y, this.heroB.z]);
    }
    this.towing(dt, X, Y, Z);
    if (this.book) this.afloat(dt, [X, Y, Z]);
    this.remember();
    this.bits.flush();
    // Fuji is kept for where it means something: the first page, and above the clouds, which one has to climb for.
    const seen = this.athome || HIGH(this.place) || this.place === "umi" ? 1 : 0;
    this.sacred = this.below > 0 ? 1 : near(this.sacred, seen, 1.3, dt);
    this.backs.forEach((b) => this.settle(b));
    this.veiling(dt);
    this.dullNow = near(this.dullNow, this.dull, 4, dt);
    e.lens.dull = this.dullNow * 0.55;
    e.lens.boost = near(e.lens.boost, Math.min(1, fast * 0.8 + this.boost * 0.7 + (this.koto?.push ?? 0) * 0.8), 9, dt);
    this.clouding(dt);
    e.tick(dt);
  }
  protected athome = true;
  protected sacred = 1; // how far Fuji has come up behind the ridges
  protected dullNow = 0;
  protected led: number | null = null; // which way the crane looks while it draws the line, and how it leans
  protected leant = 0;
  protected wave = 0;
  protected waveC: RGB = [1, 0.62, 0.25];
  protected steered = -9;
  loud = 0; // the voice, 0 to 1
  touched() {
    this.steered = this.now;
  }

  protected dashing(dt: number) {
    const d = this.dash!, r = this.rack, seat = r.seat(d.key);
    d.t += dt;
    const k = Math.min(1, d.t / d.T), sE = r.s - seat.z - (d.bump ? 1.1 : 0);
    // Slow to leave, then all at once; up or down to the storey first, and level well before the paper.
    const a = k * k * (0.55 + 0.45 * k), q = ease(Math.min(1, k * 1.3));
    const s = d.s0 + (sE - d.s0) * a;
    this.vs = clamp((s - this.s) / Math.max(dt, 1e-4), 0, 120);
    this.s = s;
    let tx = seat.x, ty = seat.y - 0.12;
    const h = this.hoop;
    if (h?.from && !d.bump) {
      // On the line from the glass to the window, where nothing that stands close by can hide it.
      const u = clamp((s - d.c0) / Math.max(1, h.s - d.c0), 0, 1), [wx] = this.world(h.s, h.x, 0);
      tx = h.from.x + (wx - h.from.x) * u - wayX(-s);
      ty = h.from.y + (ty - h.from.y) * u;
    }
    this.x = d.x0 + (tx - d.x0) * q;
    this.y = d.y0 + (ty - d.y0) * q;
    if (!d.bump && d.o.grade === "fast" && k < 0.9) this.spin = k * 6.283 * (seat.x < 0 ? 1 : -1) - (k > 0.89 ? 6.283 : 0);
    if (k > 0.7 && !d.bump && d.o.omen && !this.quickly && !this.steps && !d.o.stroke) this.spell.look(d.o.omen);
    if (k < 1) return;
    const p = r.where(d.key);
    this.dash = null;
    this.want = { x: clamp(seat.x, -2.6, 2.6), y: 3.4 };
    if (d.bump) {
      r.mark(d.key, 2);
      this.mode = "bump";
      this.vs = -16;
      this.spin = seat.x < 0 ? -5.4 : 5.4;
      this.shake = 0.5;
      this.bits.burst([p[0], p[1], p[2] + 0.4], 8, 4, [0.9, 0.84, 0.76], { kind: 0, size: 0.12, life: 0.7 });
      this.band?.fx("thud", 0.8);
      this.band?.fx("fizz", 0.35);
      return;
    }
    this.through(r, d.key, d.o);
  }
  // Through the paper and into the hall.
  protected through(r: Rack, key: Pane, o: RightOpts) {
    const seat = r.seat(key), p = r.where(key), c = SPILL[this.here], g = o.grade, big = o.fixed ? 0.45 : g === "fast" ? 1.25 : g === "fine" ? 0.95 : 0.7;
    r.tear(key);
    if (this.word.length && key !== "ped") this.kites?.tear(this.says[key] ?? "", p, 1.36, this.wordAt);
    this.spin = 0;
    this.mode = "glide";
    this.vs = this.quickly ? 90 : this.brisk ? 58 : 31;
    if (!this.quickly) this.still = 0.045 + big * 0.02;
    this.hall = { s: r.s - seat.back + 0.9, x: seat.x, y: seat.y };
    this.perch = { s: this.hall.s + 6, y: seat.y - 3.4, long: this.quickly ? 34 : this.place === "natsu" ? 24 + seat.y * 1.35 : 34 + seat.y * 2.6 };
    this.boost = big * 0.7;
    this.shake = 0.3 * big;
    const lc: RGB = [c[0] ** 1.6, c[1] ** 1.6, c[2] ** 1.6];
    this.waveC = [0.5 + lc[0] * 0.9, 0.34 + lc[1] * 0.7, 0.16 + lc[2] * 0.7];
    this.e.u.uBurst.value.set(p[0], p[1], p[2] + 1.5, (this.place === "natsu" ? 0.75 : 0.9) * big);
    this.e.u.uBurstC.value.set(lc[0] + 0.2, lc[1] + 0.1, lc[2], 0);
    const n = this.quickly ? 0.55 : 1, R = seat.w * 0.42, on = -Math.min(58, this.vs) * 1.5;
    // Paper outwards, all round, so that what flies on in the middle is seen. With the next question close behind it is soon gone:
    // nothing flies before windows that are to be read.
    const hold = this.brisk ? 0.42 : 1;
    for (let i = 0, N = Math.round(64 * n); i < N; i++) {
      const a = Math.random() * 6.283, q = 0.5 + Math.random() * 0.7, big2 = i % 4 === 0, v = 7 + Math.random() * 11;
      this.bits.one([p[0] + Math.cos(a) * R * q, p[1] + Math.sin(a) * 1.3 * q, p[2] + 0.2], [Math.cos(a) * v, Math.sin(a) * v + 1.5, big2 ? 6 : on * (0.15 + Math.random() * 0.55)], big2 ? [1, 0.86, 0.66] : [1, 0.93, 0.8], 1, (1.4 + Math.random() * 1.2) * hold, big2 ? 0.3 : 0.12 + Math.random() * 0.14, 0);
    }
    // Few sparks as a rule; a shower of them only for a run of five.
    const many = !this.quickly && this.combo > 0 && this.combo % 5 === 0 ? 1 : 0.36;
    this.bits.burst(p, Math.round(60 * big * n * many), 14 * big, [1, 0.6, 0.24], { size: 0.16, life: 1.2, k: 2.6, r: R, v: [0, 1, -20] });
    this.bits.burst(p, Math.round(30 * big * n * many), 8, [1, 0.72, 0.3], { size: 0.18, life: 1.5, k: 2.2, kind: 3, r: R, v: [0, 2, -26] });
    this.reward(key as Key, o, p);
    const b = this.band;
    b?.fx(big > 1 ? "boomL" : "boom", 0.3 + big * 0.22, { rate: 1.15 - big * 0.14, pan: seat.x * 0.06 });
    b?.fx("tear", 0.8, { rate: 0.92 + Math.random() * 0.16, pan: seat.x * 0.08 });
    if (g === "fast" && !o.fixed) b?.fx("gold", 0.3, { rate: 1 + Math.min(7, this.combo) * 0.05 });
    if (!this.quickly) b?.climb(STOREY[key as Key]);
    this.leaving = { big, secs: o.secs ?? 3.5, s: this.hall.s, omen: this.quickly || this.steps || o.stroke ? undefined : o.omen };
    if (this.leaving.omen) (this.heard.add(this.leaving.omen), this.spell.tear(this.leaving.omen, this.brisk));
    if (this.leaving.omen && o.word) this.made.push({ ...o.word, omen: this.leaving.omen });
  }
  // What has been meant on this flight already.
  protected made: Made[] = [];
  protected heard = new Set<Omen>();
  unheard(o: Omen): boolean {
    return !this.heard.has(o);
  }
  protected leaving: { big: number; secs: number; s: number; omen?: Omen } = { big: 1, secs: 3.5, s: 0 };
  // Out at the back of the storey: the air again, and the land beyond opens as far as will be flown until the next is asked.
  protected outAt = -9;
  protected beneath = false; // the glass is still beneath the eaves: what folds itself away now would come down before it
  protected out() {
    const { big, secs } = this.leaving, h = this.hall!;
    this.hall = null;
    this.outAt = this.now;
    this.vs = this.quickly ? 62 : this.brisk ? 74 : 44 + big * 14;
    this.boost = big;
    this.beneath = true;
    const p = this.world(h.s, h.x, h.y);
    this.bits.burst(p, Math.round(26 * big), 6, [1, 0.94, 0.84], { kind: 0, size: 0.17, life: this.brisk ? 0.7 : 2, r: 1.6, v: [0, 1, -34] });
    this.bits.burst(p, Math.round(10 * big), 9, SPILL[this.here], { size: 0.15, life: 1.2, k: 2, kind: 3, r: 1.4, v: [0, 1, -36] });
    if (this.quickly) return;
    if (this.word.length) (this.kites?.set(this.word), (this.letOut = !this.steps && !this.furl));
    this.word = [];
    if (this.steps) return this.onward();
    const due = this.due;
    if (due && !this.brisk) {
      if (due.name) this.wonder(due.name, due.big, !!due.tenth);
      if (due.grand && !due.tenth) [0.2, 0.7, 1.1].forEach((t, i) => this.after(t, () => this.shell({ r: 10 + i })));
    }
    this.due = null;
    if (this.leaving.omen === "ba" && !this.fade && !this.going) {
      this.e.setLight(this.lightA, LIGHTS[IFS[this.here]]);
      this.e.u.uIfL.value.set(...(TURNS[IFS[this.here]] ?? [0, 0, 0, 0]));
    }
    if (this.leaving.omen && !due?.tenth) this.spell.begin(this.leaving.omen, this.s, this.s + (this.brisk ? 40 : 110), Math.min(1, big), this.brisk);
    this.band?.fx("whoosh", 0.4, { rate: this.brisk ? 1.2 : 0.8 });
    this.band?.fx("unfold", 0.62);
    if (big > 0.8) this.band?.fx("crackle", 0.3);
    const reach = this.brisk ? 118 : clamp(26 * secs + 84, 130, 220);
    this.speedy = 78 + big * 40;
    this.frontTo = Math.max(this.frontTo, this.rack.s + reach);
    this.nextS = this.brisk ? this.s : this.rack.s + reach - 14;
    this.dueAt = this.now + secs;
    if (!this.brisk) this.orbsTo(this.nextS - 60);
    const f = this.onOut;
    this.onOut = null;
    f?.();
  }

  protected giftLow = 0;
  protected gifting(dt: number) {
    const b = this.giftB;
    if (this.giftT < 0) return void this.gift.draw([]);
    this.giftT += dt;
    const t = this.giftT, z = -this.s;
    // Held up to be read, then folded, then away to join the others.
    const show = ease(clamp(t / 0.35, 0, 1)), fold = clamp((t - 1.15) / 1.0, 0, 1), go = ease(clamp((t - 1.95) / 0.5, 0, 1));
    // Before the next towers it keeps low beside the crane, out of the way of their windows.
    this.giftLow = near(this.giftLow, this.mode === "hang" || (this.mode === "seek" && this.rack.s - this.s < 90) ? 1 : 0, 5, dt);
    const low = this.giftLow, wide = this.W > this.H, [X, , Z] = this.world(-z + 0.6 + go * 5 * (1 - low), this.x * 0.5 + (wide ? 2.6 : 1.9 * ease(fold)) * (1 - low) + 1.7 * low, 0); // a bird by now, it leaves the crane its place
    // All of it in the picture, however the glass swings.
    const off = Math.max(1, this.camP.z - Z), mid = this.camP.x + ((this.camL.x - this.camP.x) * off) / Math.max(1, this.camP.z - this.camL.z), room = Math.max(0, off * Math.tan((this.e.cam.fov * Math.PI) / 360) * this.e.cam.aspect - 1.05);
    b.x = clamp(X, mid - room, mid + room);
    b.y = near(b.y, (this.camP.y + 0.25 + go * 0.5) * (1 - low) + (this.sill - 0.3) * low, 14, dt);
    if (t < 0.05) b.y = this.y;
    b.z = Z;
    b.fold = ease(fold);
    // Flat against the glass with its writing upright; as it folds it turns over once and is a bird.
    const e = 1 - ease(clamp(fold * 1.15, 0, 1));
    b.pitch = -1.5708 * e;
    b.yaw = (1 - e) * Math.PI * 2;
    b.roll = 0;
    b.back = 0;
    b.beat += dt * 9 * go;
    b.glow = 0.5 + 0.5 * Math.sin(Math.PI * fold);
    b.size = show * (1.5 - 0.62 * ease(fold) - go * 0.36);
    if (fold > 0 && fold < 1 && Math.random() < dt * 40) this.bits.burst([b.x, b.y, b.z], 1, 1.4, [1, 0.8, 0.42], { life: 0.7, size: 0.1, k: 2.4, r: 0.8, v: [0, 0, -this.vs] });
    this.gift.draw([b]);
    if (t > 2.45) {
      this.join(this.giftOf.text, this.giftOf.seed);
      this.giftT = -1;
      this.gift.draw([]);
    }
  }

  protected flocking(dt: number) {
    // While a question stands they sit low to both sides of the crane, a little nearer than it: never before a window.
    // After a slip they draw off to the sides and hardly move.
    const hang = this.mode !== "glide", hush = hang ? this.dullNow : 0, sill = this.sill - 0.25 * hush, eye = this.rack.eye, wide = this.W > this.H ? 1.7 : 1;
    this.birds.forEach((b, i) => {
      // Two long strands to the left and the right, the further off the higher: an avenue, with the way free between them for
      // the crane and what is ahead. While we wait they settle low, to the sides.
      const side = i % 2 ? 1 : -1, r = Math.floor(i / 2), a = this.now * 0.42 + i * 2.4;
      const tx = hang ? side * (1.5 + hush * 0.55 + (r % 4) * 0.5 + Math.sin(a) * 0.12) * wide : side * (3.1 + r * 0.72 + Math.sin(a) * 0.35) * wide + this.x * 0.25;
      const ds = hang ? 0.4 - r * 0.55 : 4.6 + r * 2.3 + Math.sin(a * 0.7) * 0.6;
      const ty = hang ? Math.min(sill - 0.35, eye - ((eye + 1.9 + this.rack.lift * 45) * (this.ahead + ds)) / this.hold) - (r % 3) * 0.2 + Math.sin(a * 1.3) * 0.08 : 2.3 + r * 0.5 + Math.sin(a * 1.1) * 0.35 + this.y * 0.12;
      // Seen from ahead they fly on beyond the crane.
      const back = this.senmon?.turned ? 1 : 0, [X, Y, Z] = this.senmon && !back ? this.world(this.s - 1.6 - r * 1.5, clamp(this.x + side * (2.1 + r * 0.8 + Math.sin(a) * 0.2), -6.4, 6.4), 0.55 + (r % 3) * 0.16 + Math.sin(a * 1.3) * 0.12) : back ? this.world(this.s - 2.2 - r * 1.1, clamp(this.x - side * (1.6 + (r % 3) * 0.5), -6, 6), 1.2 + (r % 3) * 0.55 + Math.sin(a) * 0.3) : this.world(this.s + ds, hang ? clamp(tx, -5, 5) : tx, Math.max(0.6, ty));
      const k = (hang ? 5 : 2.2) + (i % 4) * 0.35, bx = b.x, by = b.y;
      b.x = near(b.x, X, k, dt);
      // Whoever is nearer to us than the crane keeps out of its way.
      const h = this.heroB, off = b.x - this.camP.x - ((h.x - this.camP.x) * (this.camP.z - b.z)) / Math.max(1, this.camP.z - h.z);
      if (!hang && b.z > h.z + 0.3 && Math.abs(off) < 1.7) b.x += Math.sign(off || side) * (1.7 - Math.abs(off)) * Math.min(1, dt * 9);
      b.y = near(b.y, Y, k, dt);
      b.z = near(b.z, Z, 9, dt);
      // Never falls behind the glass.
      if (!this.senmon && b.z > this.camP.z + 1) b.z = this.camP.z + 1;
      const vx = (b.x - bx) / Math.max(dt, 1e-4), vy = (b.y - by) / Math.max(dt, 1e-4), side2 = wayD(b.z) * -this.vs;
      b.yaw = near(b.yaw, clamp(-(vx - side2) * 0.06, -0.8, 0.8) + Math.atan(wayD(b.z)), 5, dt);
      b.roll = near(b.roll, clamp(-(vx - side2) * 0.12, -0.9, 0.9), 5, dt);
      b.pitch = near(b.pitch, clamp(vy * 0.1, -0.5, 0.5), 5, dt);
      b.beat += dt * (6.2 + (i % 5) * 0.5) * (1 - 0.6 * hush);
      b.size = near(b.size, hang ? 0.5 : 0.42, 2, dt);
      // Past the glass on the way there and back, and never into it.
      if (this.senmon) b.size = Math.min(b.size, 0.5 * clamp((Math.hypot(b.x - this.camP.x, b.z - this.camP.z) - 2.4) / 3, 0, 1));
      b.glow = 0.12 + this.boost * 0.35;
    });
    // Among the gates only a few of them, in two strands behind it: it is the one that is looked at.
    this.flock.draw(this.sign || this.ikki ? [] : this.senmon ? this.birds.slice(0, 5) : this.birds);
  }

  // How high the crane waits: below the windows, however high the glass hangs, and clear of a roof or a rail that is close by.
  protected get sill() {
    const eye = this.rack.eye, over = { ridge: 0.75, boat: 0.4 }[this.bag.near] ?? 0;
    return Math.max(1.15, Math.min(eye - 3.4, eye - ((eye + 1.9 + this.rack.lift * 45) * this.ahead) / this.hold)) + over;
  }
  // Standing clear beside the towers Fuji is the best of the picture; behind them, or seen in the gap, it only breaks it up.
  protected veiling(dt: number) {
    const b = this.backs.find((q) => q.c === this.here) ?? this.backs[0], r = this.rack;
    let k = 0;
    if (b && r.live && r.s > this.s) {
      const eye = this.e.cam.matrixWorld.elements, dir = (x: number, z: number) => Math.atan2(x - eye[12], eye[14] - z), f = b.free[0];
      const at = dir(f.x, f.z), wide = 0.155, [lx, , z] = this.world(r.s, r.span.left, 0), [rx] = this.world(r.s, r.span.right, 0);
      const cut = Math.min(at + wide, dir(rx, z)) - Math.max(at - wide, dir(lx, z));
      k = clamp((cut / (2 * wide) - 0.2) / 0.2, 0, 1);
    }
    this.veil.value = near(this.veil.value, k, 2.6, dt);
  }

  protected behind = 7.6; // how far behind the crane the glass is
  protected hoop: { s: number; x: number; y: number; w: number; past: boolean; from?: { x: number; y: number } } | null = null;
  protected camera(dt: number, X: number, Y: number, Z: number) {
    const own = this.senmon?.eye ?? this.ikki?.eye;
    if (own) return this.lookAs(own, dt);
    const hang = this.mode === "seek" || this.mode === "hang" || this.mode === "bump" || (this.mode === "dash" && !!this.dash);
    // Behind and a little above; while the towers are ahead, well back and squarely before them.
    // Right: the glass holds still for a moment, so that the window just touched is seen to answer, and only then goes after
    // the crane. Wrong: it stays where it is.
    const flown = this.mode === "dash" && !!this.dash && !this.dash.bump, rush = !!this.steps?.n && this.mode === "seek" && this.rack.s - this.hold - this.s + this.behind > 30, stand = hang && !flown && !rush, after = this.hoop?.w ?? 0, air = this.hall ? this.hall.y - 3.4 : this.air(this.s);
    if (flown) this.behind = this.s - this.dash!.c0 - (this.s - 7.6 - this.dash!.c0) * after;
    else this.behind = near(this.behind, stand ? this.ahead : 7.6 + this.boost * 1.6, stand ? (this.quickly ? 12 : 2.2) : this.quickly ? 8 : 5, dt);
    // Turned back by a wall, it goes there and back alone: what was touched stays before the eyes.
    const back = this.mode === "bump" || !!this.dash?.bump, sc = back ? Math.min(this.s - this.ahead, this.rack.s - this.hold) : this.s - this.behind, zc = -sc, level = hang && !rush, side = level ? this.x * 0.12 : this.x * 0.5;
    const [cx, , cz] = this.world(sc, side, 0), low = level ? 0 : ease(clamp(this.calm * 1.6, 0, 1)), R = (this.rested = near(this.rested, this.resting && this.W < this.H ? 1 : 0, 1.4, dt)), yT = level ? this.rack.eye : rush ? this.y + 0.5 : (clamp(this.y + 1.7, 2.8, 7.1 + air) - 1.35 * low) * (1 - R) + (this.y - 0.75) * R;
    const k = 9;
    this.camP.x = near(this.camP.x, cx, k, dt);
    this.camP.y = near(this.camP.y, yT, stand && this.quickly ? 20 : rush ? 6 : 3.6, dt);
    this.camP.z = cz;
    if (Math.abs(this.camP.x - cx) > 30) this.camP.x = cx;
    this.gazeNow = near(this.gazeNow, this.gaze, 1.8, dt);
    const ahead = 24, [ax, , az] = this.world(sc + ahead, this.x * 0.34, 0);
    // At the middle of what stands there, wherever the river turns.
    const [tx, , tz] = this.world(this.rack.s, (this.rack.span.left + this.rack.span.right) / 2, 0), tk = ahead / Math.max(1, cz - tz), lx = level ? cx + (tx - cx) * tk : ax, lz = level ? cz - ahead : az;
    const ly = level ? this.camP.y : air * 0.62 + clamp((this.y - air) * 0.45 + 2.1 + (this.sign ? 8.4 * this.sign.up : 0) + (this.leap ? [0, 2.4, 2.4, 1.6, 0][this.leap.big] : 0) + this.gazeNow * 7.2 + low * 2.2, 1.8, 15) * (1 - R) - 1.6 * R;
    this.camL.x = near(this.camL.x, lx, k, dt);
    this.camL.y = near(this.camL.y, ly, stand && this.quickly ? 20 : level ? 5 : 2.8, dt);
    this.camL.z = lz;
    if (Math.abs(this.camL.x - lx) > 30) this.camL.x = lx;
    // On a right answer we go through the same ring as the crane does, slowly past what is close by.
    // On the line there are more towers than two, and nothing stands close by.
    const close = this.nears.at(this.racks.indexOf(this.rack));
    const h = this.hoop;
    if (h) {
      h.w = h.past ? Math.max(0, h.w - dt * (this.quickly ? 16 : 2.3)) : Math.min(1, Math.max(h.w, ease(clamp(((this.dash ? this.dash.t / this.dash.T : 1) - 0.2) / 0.72, 0, 1)) ** (close?.group.visible ? 1.4 : 1)));
      if (sc > h.s + 0.8) h.past = true;
      const w = h.past ? ease(h.w) : h.w, [hx] = this.world(sc, h.x, 0), [gx] = this.world(sc + ahead, h.x * 0.75, 0);
      if (h.from && !h.past && this.dash) {
        // Along the very line on which the window is seen: whatever stands close by and leaves it free is flown past, never into.
        const u = clamp((sc - this.dash.c0) / Math.max(1, h.s - this.dash.c0), 0, 1), [tx] = this.world(h.s, h.x, 0);
        this.camP.x = h.from.x + (tx - h.from.x) * u;
        this.camP.y = h.from.y + (h.y + 0.16 - h.from.y) * u;
      } else {
        this.camP.x += (hx - this.camP.x) * w;
        this.camP.y += (h.y + 0.16 - this.camP.y) * w;
      }
      this.camL.x += (gx - this.camL.x) * w;
      this.camL.y += (h.y - this.camL.y) * w;
      if (h.past && h.w <= 0) this.hoop = null;
    }
    // Wherever it swings out to, it never leaves the picture.
    const far = Math.max(1, this.camP.z - Z), room = far * Math.tan((this.e.cam.fov * Math.PI) / 360) * this.e.cam.aspect * (0.76 - (this.topped ? 0.6 : 0.28) * (this.kites?.out ?? 0)), over = X - this.camP.x - ((this.camL.x - this.camP.x) * far) / Math.max(1, this.camP.z - this.camL.z);
    if (Math.abs(over) > room) {
      const h = this.hoop, by = (over - Math.sign(over) * room) * (h && !h.past ? 1 - h.w : 1);
      // On its way to a window it keeps to its line and only turns after the crane.
      if (h?.from && !h.past) this.camL.x += (by * Math.max(1, this.camP.z - this.camL.z)) / far;
      else {
        this.camP.x += by;
        this.camL.x += by;
      }
    }
    this.shake = near(this.shake, 0, 5, dt);
    const q = this.shake, t = this.now * 34, p = new THREE.Vector3(this.camP.x + Math.sin(t) * q * 0.22, this.camP.y + Math.cos(t * 1.3) * q * 0.2, this.camP.z), at = this.camL.clone();
    // Everything so far was counted from the way, which may climb.
    if (this.steps) {
      const y = p.y + this.alt(sc + this.behind * 0.7 * this.swept), up = !this.below && y > CLOUD - 3, down = this.below > 0 && y < -3, c = MIST[this.here];
      if (up || down) this.cross(up);
      // While it climbs the glass climbs with the crane, and not after it.
      this.swept = near(this.swept, rush ? (this.steps.n === 1 ? 1 : 0.3) : 0, rush ? 6 : 2.2, dt);
      const v = p.y + this.alt(sc + this.behind * 0.7 * this.swept);
      p.y = v;
      // On the way up to the mountain it is the mountain that is looked at.
      this.eyed = near(this.eyed, rush && this.steps.n === 1 ? 1 : 0, rush ? 5 : 2.4, dt);
      const along = at.y + this.alt(sc + ahead), top = v + ((this.rack.base + 7 - v) * ahead) / Math.max(ahead, this.rack.s - sc);
      at.y = along + (top - along) * this.eyed - (rush && this.steps.n === 2 ? 3 : 0) * this.swept;
      const off = this.topped && this.s < this.nodes[this.nodes.length - 2].s; // on the way up to where it dives from
      // Shut for as short a time as it takes to change what is below for what is above.
      this.e.lens.fade = this.below ? (off ? 0 : 1 - ease(clamp(this.topped ? (v - 4) / 9 : (v + 3) / 6, 0, 1))) : ease(clamp((v - CLOUD + 9) / 6, 0, 1));
      if (c) this.e.lens.fadeC.setRGB(...c);
    }
    // While the word is up there the crane keeps under it, and the glass looks up that far.
    const out = stand ? 0 : (this.kites?.out ?? 0);
    if (out > 0.01) {
      const row = this.topped ? (this.W > this.H ? 0.72 : 0.67) : this.W > this.H ? 0.64 : 0.6, dz = Math.max(1, p.z - Z), along = Math.max(1, p.z - at.z);
      const want = Math.atan2(Y - p.y, dz) + Math.atan((row - 0.5) * 2 * Math.tan((this.e.cam.fov * Math.PI) / 360));
      at.y += Math.max(0, Math.tan(Math.min(1.2, want)) - (at.y - p.y) / along) * along * out;
    }
    const tilt = stand ? 0.025 : flown ? 0.06 : 0.12, up = new THREE.Vector3(clamp(this.vx * 0.012, -tilt, tilt) + Math.sin(this.now * 0.4) * 0.006, 1, 0).normalize();
    const m = new THREE.Matrix4().lookAt(p, at, up);
    this.e.cam.matrixWorld.copy(m).setPosition(p);
    const f = this.fov + clamp((this.vs - 22) / 60, 0, 1) * 13 + this.boost * 5 + (this.koto?.push ?? 0) * 26;
    this.e.cam.fov = near(this.e.cam.fov, stand ? this.fov : f, stand && this.quickly ? 13 : 5, dt);
    this.e.cam.updateProjectionMatrix();
    this.shift(stand, dt, flown ? after : null);
    // The sheet has more on it than before, or less: what stands close by moves with the towers.
    const look = this.per * 7 + this.foot + this.W * 3;
    if (hang && !flown && close?.group.visible && Math.abs(look - this.looked) > 0.5) {
      this.looked = look;
      close.fit(this.outlook());
    }
    if (this.mode === "seek") close?.ride(this.camP.x, this.camP.y, sc, (this.camL.x - this.camP.x) / Math.min(-1, this.camL.z - this.camP.z));
    else close?.alight(flown);
  }

  // For the tests: what is going on.
  get state() {
    return { mode: this.mode, s: this.s, x: this.x, y: this.y, vs: this.vs, rack: this.rack.live ? this.rack.s : null, front: this.front, place: this.place, birds: this.birds.length, going: !!this.going, scale: this.e.scale };
  }
}
type Spot = { x: number; y: number; r: number; w: number };
// stroke: how much of the dragon is painted with this answer; more: another dragon comes after it.
// What the sky adds to what an ending does: 〜よう and they all come along, 〜させる and the fish are made to leap.
const SLOW = 15.5; // how fast one flies past what the words have made
const SPELL: Partial<Record<Omen, WonderName>> = { vol: "flock", caus: "koi", dic: "lanterns" };
// 〜ば: which country the water shows.
const TURNS: Partial<Record<Season, [number, number, number, number]>> = { fuyu: [1.5, 1.6, 1.75, 1], aki: [1.5, 0.5, 0.1, 0.55], natsu: [0.2, 0.75, 0.26, 0.6], haru: [1.6, 0.72, 0.95, 0.85] }; // and what its leaves are like, and how much of the ground they cover
const IFS: Record<Country, Season> = { haru: "fuyu", natsu: "aki", aki: "natsu", fuyu: "haru", ten: "ake", asa: "yoi", mizu: "asa", umi: "yoi" };
export type RightOpts = { grade: Grade; fixed?: boolean; secs?: number; stroke?: number; more?: boolean; swift?: boolean; omen?: Omen; word?: Omit<Made, "omen"> }; // swift: straight on to the next, which stands close behind
