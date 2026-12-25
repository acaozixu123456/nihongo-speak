// The towers a verb is answered with. 五段 means five steps, and so its five rows live in a tower of five storeys, か at the
// top and こ at the bottom, as the kana stand in a column of the table; the sound changes っ ん い live in a tower of
// three, on a stone foot; and verbs that only drop their る go through the gate in that foot. Whoever is right flies in at
// that storey's paper window, down the hall behind it and out at the back.
import * as THREE from "three";
import type { Key, Pane } from "@/lib/verbs-model";
import { DEEP, COMMON, HAZE, NOD, TOWER_VERT, WINDOW_FRAG, WINDOW_VERT, wayD, wayX } from "./glsl";
import type { Engine } from "./engine";
import { ALL, FIVE, GATE, paneW, PARTS, THREE_, type Made, type Storey } from "./forms";
import { toGeo } from "./geo";
import { FUNE, FUNE_AT_DAWN } from "./fune";
import { KAKE } from "./kake";
import { KEEP } from "./keep";
import { YAGURA } from "./yagura";
import { PANE, SILL, styleOf, WALL, type High } from "./hall";
import { Mesher, rng, type P3 } from "./kit";
import type { Country } from "./land";

export type { High };
// A window: where its middle is, how far in front of the middle of the rack, how wide and high; and its storey.
export type Seat = { x: number; y: number; z: number; w: number; h: number; y0: number; back: number }; // back: where its hall ends
const ORDER: Pane[] = ALL.map((s) => s.key);
export const STOREY: Record<Key, number> = { o: 0, e: 1, u: 2, i: 3, a: 4, ii: 1, n: 2, tsu: 3, ped: 0 }; // counted from the ground
// How they stand this time: the middle of the high one, of the gate by itself, of the tower of three and of the second
// high one, to the side and towards the glass; how high the glass hangs before them; how far they are turned; how large they are in the picture, 1
// being all of them between the sheet and the ground, and how far up the page the ground is moved for them.
type Spot2 = readonly [x: number, z: number];
type Stage = { high: Spot2; low: Spot2; small: Spot2; twin: Spot2; eye: number; turn: number; size: number; up: number };
export const STAGES = {
  front: { high: [4.3, 1], low: [-7.1, 0], small: [-10.1, -11], twin: [-9.6, -16], eye: 7, turn: 0, size: 1, up: 0 },
  // From just over the water, the low one near and before the other: their roofs go up behind the sheet.
  water: { high: [4.4, -2], low: [-6.3, 5], small: [-10.6, -13], twin: [-10, -18], eye: 2.6, turn: 0, size: 1.2, up: 0 },
  // From up in the air, the low one behind: the river lies below, and they stand in it.
  air: { high: [4.1, 1], low: [-7.6, -7], small: [-11.6, -12], twin: [-10.4, -17], eye: 16, turn: -0.1, size: 0.9, up: 0.06 },
  // Round a bend: one sees their sides.
  bend: { high: [4.6, -4], low: [-6.6, 2], small: [-7.4, -15], twin: [-6.6, -20], eye: 6, turn: 0.3, size: 0.95, up: 0.01 },
  // Low, from under a bridge.
  under: { high: [4.2, -3], low: [-6.5, 4], small: [-10.2, -13], twin: [-9.8, -18], eye: 2.5, turn: 0, size: 0.98, up: 0 },
  // Through a gate that stands a little askew.
  through: { high: [4.2, 0], low: [-7, 1], small: [-10.2, -12], twin: [-9.6, -17], eye: 5.4, turn: -0.16, size: 0.9, up: 0.01 },
  // Sitting in a boat.
  aboard: { high: [4.4, -2], low: [-6.8, 3], small: [-9.4, -14], twin: [-8.6, -19], eye: 4.4, turn: 0.16, size: 0.93, up: 0.03 },
  // Over a roof.
  above: { high: [4.2, 2], low: [-7.4, -8], small: [-11.4, -12], twin: [-10.4, -17], eye: 11.5, turn: -0.12, size: 0.86, up: 0.12 },
  // Round a corner, the lantern of a gate overhead.
  corner: { high: [4.8, -2], low: [-6.4, 0], small: [-7.6, -15], twin: [-6.8, -20], eye: 6.2, turn: 0.34, size: 0.93, up: 0.01 },
  // Among what grows in the water.
  shallows: { high: [4.3, -2], low: [-6.6, 5], small: [-10.4, -13], twin: [-9.8, -18], eye: 1.7, turn: -0.06, size: 1.08, up: 0.02 },
  // On the top of a mountain, seen from a little higher: the land lies far below. Not for the river.
  peak: { high: [3.4, 0], low: [-6.6, -4], small: [-8.8, -5], twin: [-8.6, -4], eye: 13, turn: -0.08, size: 0.94, up: 0.1 },
} satisfies Record<string, Stage>;
export type StageId = keyof typeof STAGES;
const HOLD = 41; // about how far off the glass waits
const BLACK: Key[] = ["tsu", "n", "ii"];
export type Labels = Partial<Record<Pane, string>>;
const KEYS: Pane[] = [...FIVE, ...THREE_, GATE].map((s) => s.key);
export type PaneState = 0 | 1 | 2 | 3 | 4; // calm, right, wrong, this one, look here

type Part = Made | "second";
// How each country builds; where it says nothing it is a pagoda.
const BUILDS: Partial<Record<Country, typeof PARTS>> = { natsu: YAGURA, aki: KAKE, fuyu: KEEP, ten: FUNE, asa: FUNE_AT_DAWN };
type Built = { geo: Record<Made, THREE.BufferGeometry>; halo: Record<Made, THREE.InstancedBufferGeometry> };
const SHOWN: [Part, Made, 0 | 1 | 2][] = [["five", "five", 0], ["three", "three", 1], ["gate", "gate", 1], ["plain", "plain", 1], ["cap", "cap", 1], ["second", "five", 2]];
const KEPT = new Map<string, Built>();
export class Rack {
  readonly group = new THREE.Group();
  readonly at = new THREE.Vector3();
  s = 0; // how far along the river its middle is
  keys: Pane[] = [...ORDER];
  live = false;
  protected turn = { value: new THREE.Vector2(1, 0) };
  protected pos = { value: new THREE.Vector4() }; // w: how much taller than it was built
  private dim = { value: 0 };
  protected lamp = { value: 1 }; // how brightly the lamps on it burn
  protected rise = { value: 0 };
  // Of every storey: how brightly lit, how red, how green, how much it shakes.
  private floors = { value: ORDER.map(() => new THREE.Vector4(1, 0, 0, 0)) };
  private how: THREE.InstancedBufferAttribute;
  private cv = document.createElement("canvas");
  private tex: THREE.CanvasTexture;
  // Of the high tower, the low one, and the second high one.
  protected mats: THREE.ShaderMaterial[];
  protected glows: THREE.ShaderMaterial[];
  protected spots = [0, 0, ORDER.indexOf("xo")].map((first) => ({ value: new THREE.Vector4(0, 0, first, 0) }));
  protected iAt: THREE.InstancedBufferAttribute;
  protected iSize: THREE.InstancedBufferAttribute;
  protected seats = {} as Record<Pane, Seat>;
  eye = 7;
  size = 1;
  lift = 0;
  base = 0; // how high the ground is that they stand on
  veiled = false; // there, but not to be seen yet
  protected slim = 1; // narrower than it was built: what is written on it is not
  span = { left: -12.4, right: 11, top: 26.6, win: 22 }; // how much of the picture they need, in metres where the rack stands; win: up to the top of the highest window
  protected parts = {} as Record<Part, THREE.Group>;
  private of = "";
  protected nod = { value: 0 };
  // As it comes up it bows, and then raises its head.
  polite = false;
  private stood = 0;
  private fall = 0;
  private sunk = 0; // the second high one, on its way down
  private quick = 1;
  private broken = ORDER.map(() => 0);
  private state: PaneState[] = ORDER.map(() => 0);
  private hot = ORDER.map(() => 0); // just touched
  private only = false; // the touched one alone keeps its light
  constructor(protected e: Engine) {
    this.cv.width = this.cv.height = 1024;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.flipY = false;
    this.tex.generateMipmaps = true;
    this.tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.tex.anisotropy = 4;
    const own = { uRack: this.pos, uTurn: this.turn, uRise: this.rise, uNod: this.nod, uFloor: this.floors, uLamp: this.lamp };
    this.mats = this.spots.map((uAt) => {
      const m = e.paper({ ...own, uAt });
      m.vertexShader = COMMON + TOWER_VERT;
      return m;
    });
    this.glows = this.spots.map((uAt) => e.glow(TOWER_HALO, HALO_IN, { ...own, uAt }));
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const mk = (n: string, f: (s: Storey, i: number) => number[]) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(ALL.flatMap(f)), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, a);
      return a;
    };
    this.iAt = mk("iAt", (s) => [s.cx, s.y0, SILL + PANE / 2, s.w / 2 + (s.key === "ped" ? 0.3 : 0.02)]);
    this.iSize = mk("iSize", (s, i) => [paneW(s) / 2, PANE / 2, i, 0]);
    this.how = mk("iHow", () => [0, 0, 0, 0]);
    const panes = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: COMMON + WINDOW_VERT, fragmentShader: COMMON + HAZE + WINDOW_FRAG, uniforms: { ...e.u, ...own, uSigns: { value: this.tex }, uDim: this.dim } }));
    panes.frustumCulled = false;
    for (const [p] of SHOWN) this.group.add((this.parts[p] = new THREE.Group()));
    this.place("front", false);
    this.group.add(panes);
    this.group.visible = false;
  }
  // Built the first time it is wanted; both towers' halves share it.
  dress(c: Country, high: High = 0) {
    if (this.of === c + high) return;
    this.of = c + high;
    const b = this.build(c, high);
    for (const [p, made, n] of SHOWN) {
      const a = new THREE.Mesh(b.geo[made], this.mats[n]), h = new THREE.Mesh(b.halo[made], this.glows[n]);
      h.renderOrder = 60;
      a.frustumCulled = h.frustumCulled = false;
      this.parts[p].clear();
      this.parts[p].add(a, h);
    }
  }
  build(c: Country, high: High): Built {
    let b = KEPT.get(c + high);
    if (!b) {
      b = { geo: {}, halo: {} } as Built;
      for (const p of Object.keys(PARTS) as Made[]) {
        const m = new Mesher(rng(17));
        ((!high && BUILDS[c]) || PARTS)[p](m, styleOf(c, high));
        const raw = m.raw();
        b.geo[p] = toGeo(raw);
        const lit = raw.lamps.filter((l) => l.s > 0), h = this.e.halos(lit, { value: 0 });
        (h.material as THREE.Material).dispose();
        b.halo[p] = h.geometry as THREE.InstancedBufferGeometry;
      }
      KEPT.set(c + high, b);
    }
    return b;
  }
  // Which of them stand where, for the windows there are this time. flip: as in a mirror. swap: the two high ones change
  // places. Before set, since how far off the glass waits hangs on it.
  place(id: StageId, flip: boolean, keys: Pane[] = KEYS, swap = false) {
    const g: Stage = STAGES[id], f = flip ? -1 : 1, mid = -1.5, at = ([x, z]: Spot2): [number, number] => [flip ? 2 * mid - x : x, z];
    const five = keys.includes("a"), other = keys.includes("xa"), two = five && other;
    // Two real towers never stand shoulder to shoulder: the smaller of them far behind, with sky between.
    const high = at(g.high), twin = at(g.twin), low = (five || other) && BLACK.some((k) => keys.includes(k)) ? at(g.small) : at(g.low);
    const spots = [two && swap ? twin : high, low, two ? (swap ? high : twin) : high], base = [FIVE[0].cx, GATE.cx, FIVE[0].cx];
    spots.forEach(([x, z], i) => this.spots[i].value.set(x - base[i], z, this.spots[i].value.z, 0));
    this.phi = g.turn * f;
    this.eye = g.eye;
    this.size = g.size;
    this.lift = g.up;
    const far = HOLD / g.size, c = Math.cos(this.phi), n = Math.sin(this.phi), span = { left: 1e9, right: -1e9, top: 0, win: 0 };
    ALL.forEach((s, i) => {
      const [x, z] = spots[i < 5 ? 0 : i < 9 ? 1 : 2], q = z + s.w / 2;
      this.iAt.setX(i, x);
      this.iSize.setW(i, z);
      this.seats[s.key] = { x: x * c + z * n, y: s.y0 + SILL + PANE / 2, z: q * c - x * n, w: paneW(s), h: PANE, y0: s.y0, back: (z - s.w / 2) * c - x * n };
      if (!keys.includes(s.key)) return;
      const near = z * c - x * n, k = far / (far - near), half = (s.w / 2 + 2) * k, m = (x * c + z * n) * k;
      span.left = Math.min(span.left, m - half);
      span.right = Math.max(span.right, m + half);
      span.top = Math.max(span.top, g.eye + (s.y0 + WALL + 1.6 - g.eye) * k);
      span.win = Math.max(span.win, g.eye + ((s.y0 + SILL + PANE + 0.4 - g.eye) * far) / (far - near - s.w / 2));
    });
    // Alone, it leaves room beside it for the land.
    if (!keys.some((k) => (five || other ? k === "ped" || BLACK.includes(k as Key) || two : false))) flip ? (span.right = 9.4) : (span.left = -12.4);
    this.span = span;
    this.iAt.needsUpdate = this.iSize.needsUpdate = true;
  }
  private phi = 0;
  // The windows that can be asked for here.
  get all(): Seat[] {
    return ORDER.filter((k) => (k[0] === "x" ? this.keys.includes(k) : true)).map((k) => this.seats[k]);
  }
  seat(k: Pane): Seat {
    return this.seats[k];
  }
  // labels: what each is, for this verb. keys: the windows there are this time.
  set(s: number, labels: Labels, keys: Pane[] = KEYS, blank = false, o: { c?: Country; quick?: boolean; high?: High } = {}) {
    this.dress(o.c ?? "haru", o.high);
    this.s = s;
    this.live = true;
    this.hang(keys);
    this.rise.value = 0;
    this.quick = o.quick ? 3.3 : 1;
    this.fall = this.sunk = 0;
    this.polite = false;
    this.stood = 0;
    const z = -s, a = Math.atan(wayD(z)) + this.phi;
    this.at.set(wayX(z), 0, z);
    this.base = 0;
    this.veiled = false;
    this.pos.value.set(this.at.x, 0, z, 0);
    this.turn.value.set(Math.cos(a), Math.sin(a));
    this.broken.fill(0);
    this.state.fill(0);
    this.hot.fill(0);
    this.only = false;
    this.floors.value.forEach((f) => f.set(1, 0, 0, 0));
    this.label(labels, blank);
    this.group.visible = true;
  }
  hang(keys: Pane[]) {
    this.keys = keys;
    this.parts.five.visible = keys.includes("a");
    this.parts.second.visible = keys.includes("xa");
    const b = BLACK.some((k) => keys.includes(k)), p = keys.includes("ped");
    this.parts.three.visible = b;
    this.parts.gate.visible = p;
    this.parts.plain.visible = b && !p;
    this.parts.cap.visible = p && !b;
  }
  // The second high one was built for another verb: it goes down where it stands.
  sink(): P3 | null {
    if (!this.keys.includes("xa") || this.sunk) return null;
    const p = this.where("xo");
    this.keys = this.keys.filter((k) => k[0] !== "x");
    this.sunk = 0.001;
    return p;
  }
  label(labels: Labels, blank = false) {
    const g = this.cv.getContext("2d")!, S = 256;
    g.fillStyle = "#000";
    g.fillRect(0, 0, 1024, 1024);
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    ORDER.forEach((k, i) => {
      if (blank) return;
      const t = labels[k] ?? "", x = (i % 4) * S + S / 2, y = Math.floor(i / 4) * S + S / 2;
      g.save();
      g.beginPath();
      g.rect(x - S / 2, y - S / 2, S, S);
      g.clip();
      g.translate(x, y);
      // What goes is written pale, and struck through in red, which is the second colour of the picture.
      const cut = t[0] === "−", w1 = cut ? t.slice(1) : t, two = w1.length > 1, fs = (two ? 156 : 226) * (this.slim < 1 ? 0.88 : 1);
      g.scale((two ? 0.8 : 1) / Math.max(0.8, this.slim), -1); // the picture is laid in bottom up; two kana stand side by side, a little narrower
      g.font = `700 ${fs}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Noto Serif CJK JP",serif`;
      g.fillStyle = cut ? "#e40000" : "#f00";
      g.fillText(w1, 0, fs * 0.04);
      if (cut) {
        const w = fs * 0.46;
        g.globalCompositeOperation = "lighter";
        g.lineCap = "round";
        g.lineWidth = 21;
        g.strokeStyle = "#0f0";
        g.beginPath();
        g.moveTo(-w, w * 0.92);
        g.lineTo(w, -w * 0.92);
        g.stroke();
      }
      g.restore();
    });
    this.tex.needsUpdate = true;
  }
  mark(k: Pane, s: PaneState) {
    const i = ORDER.indexOf(k);
    // Red from the first picture on, and not lit up before.
    if (s === 2) (this.floors.value[i].y = this.floors.value[i].w = 1), (this.hot[i] = 0);
    this.state[i] = s;
  }
  red(k: Pane) {
    return this.state[ORDER.indexOf(k)] === 2;
  }
  clear() {
    this.state.fill(0);
    this.only = false;
  }
  // Under the finger, at once: the paper is pressed in and flares up. alone: the rest of the tower goes dark for it.
  touch(k: Pane, alone = false) {
    this.hot[ORDER.indexOf(k)] = 1;
    this.only = alone;
    if (alone) ORDER.forEach((o, i) => o !== k && (this.floors.value[i].x *= 0.6));
  }
  dimmed(k: number) {
    this.dim.value = k;
  }
  tear(k: Pane) {
    this.broken[ORDER.indexOf(k)] = 0.001;
  }
  // A new sheet in it, still lit.
  mend(k: Pane) {
    this.broken[ORDER.indexOf(k)] = 0;
    this.only = false;
  }
  // The middle of a window in the world.
  where(k: Pane): P3 {
    const i = ORDER.indexOf(k), x = this.iAt.getX(i), z = this.iSize.getW(i) + ALL[i].w / 2, t = this.turn.value;
    return [this.at.x + x * t.x + z * t.y, this.base + this.seats[k].y, this.at.z - x * t.y + z * t.x];
  }
  // The ground under them is so high now. veiled: out of sight until said otherwise; then all of them stands at once.
  raise(base: number, veiled = false) {
    if (this.veiled && !veiled) this.rise.value = 1;
    this.base = this.pos.value.y = base;
    this.veiled = veiled;
    this.group.visible = !veiled;
  }
  // It folds itself away.
  drop() {
    this.live = false;
    this.fall = Math.max(this.fall, 0.001);
  }
  hide() {
    this.group.visible = this.veiled = false;
    this.live = false;
  }
  get up() {
    return this.rise.value;
  }
  update(dt: number) {
    if (!this.group.visible) return;
    if (this.fall > 0) {
      this.fall = Math.min(1, this.fall + dt * 2.6);
      this.rise.value = Math.min(this.rise.value, 1 - this.fall);
      if (this.fall >= 1) return this.hide();
    } else this.rise.value = Math.min(1, this.rise.value + dt * 0.85 * this.quick);
    this.stood += dt * (this.quick > 1 ? 2 : 1);
    const u = Math.min(1, Math.max(0, (this.stood - 0.7) / 0.65));
    this.nod.value = this.polite && !this.fall ? 1.15 * (1 - u * u * (3 - 2 * u)) : 0;
    if (this.sunk > 0 && this.sunk < 1) {
      this.sunk = Math.min(1, this.sunk + dt / 1.5);
      this.spots[2].value.w = this.sunk ** 2.2 * DEEP;
      if (this.sunk >= 1) this.parts.second.visible = false;
    }
    ORDER.forEach((k, i) => {
      if (this.broken[i] > 0) this.broken[i] = Math.min(1, this.broken[i] + dt * 4.5);
      const st = this.state[i], f = this.floors.value[i], to = (v: number, w: number, q = 7) => w + (v - w) * Math.exp(-q * dt);
      f.x = to(f.x, st === 1 ? 2 : st === 2 ? 0.3 : st === 3 ? 1.5 : st === 4 ? 2.1 : this.only ? 0.32 : 1 - this.dim.value * 0.6);
      this.hot[i] = Math.max(0, this.hot[i] - dt * 3.4);
      f.y = to(f.y, st === 2 ? 1 : 0);
      f.z = to(f.z, st === 3 ? 1 : 0);
      const down = k[0] === "x" && this.sunk > 0 && this.sunk < 1;
      f.w = down ? 0.55 : to(f.w, 0, 5);
      if (down) f.x *= 1 - dt * 3;
      this.how.setXYZW(i, i, down ? 1 + this.sunk ** 2.2 : this.keys.includes(k) ? 1 : 0, this.hot[i], this.broken[i]);
    });
    this.how.needsUpdate = true;
  }
}
const TOWER_HALO = /* glsl */ `
in vec4 at; in vec4 tint; uniform vec3 uCam; uniform vec4 uRack, uAt; uniform vec2 uTurn; uniform float uRise, uLamp, uNod; out vec2 vQ; out vec3 vC; out vec3 vW;
void main(){ vec3 l=at.xyz; l.xz+=uAt.xy; ${NOD("uAt.y")} l.xz=mat2(uTurn.x,-uTurn.y,uTurn.y,uTurn.x)*l.xz; l.y*=1.+uRack.w; vec3 q=l+uRack.xyz; q.y-=uAt.w; float on=smoothstep(.75,1.,uRise*1.9-at.y*.034); vQ=position.xy; vW=q;
  vC=tint.rgb*on*uLamp*(.92+.08*sin(uT*6.+at.x*4.+at.y)); vec4 v=viewMatrix*vec4(q,1.); float d=-v.z; v.xy+=position.xy*at.w*(1.+uRack.w)*(1.+d*.006)*step(.01,on); v.z+=.4; gl_Position=projectionMatrix*v; vC*=smoothstep(1.5,7.,d); }`;
const HALO_IN = /* glsl */ `
in vec2 vQ; in vec3 vC; in vec3 vW; out vec4 o; uniform float uClip;
void main(){ if(uClip>.5&&vW.y<0.) discard; float r=length(vQ); if(r>1.) discard; float a=pow(max(1.-r,0.),2.6)*.5+pow(max(1.-r*3.2,0.),2.)*.7; int i=-vW.z>uDoor?15:0; float d=distance(vW,uCam); a*=1.-airOf(i,vW,d)*.75; o=vec4(vC*a*AIR(i).z,0.); }`;
