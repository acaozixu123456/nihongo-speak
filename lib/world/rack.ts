// The rack across the river that the paper drums hang from, one for each sound; and the great painted doors
// between one season and the next.
import * as THREE from "three";
import type { Key } from "@/lib/verbs-model";
import { COMMON, DOOR_FRAG, DOOR_VERT, DRUM_FRAG, DRUM_VERT, HAZE, wayD, wayX } from "./glsl";
import type { Engine } from "./engine";
import { toGeo } from "./geo";
import { HINGE, Mesher, rgb, rng, type P3, type RGB } from "./kit";
import { chochin } from "./things";

// Where each sound hangs. The rows of a verb, あ い う え お, from left to right; the sound changes above; and low over
// the water, the long one for verbs that only drop their る. Always the same places, so the hand and eye learn them.
export const SEAT: Record<Key, { x: number; y: number; rx: number; ry: number }> = {
  a: { x: -4.44, y: 3.7, rx: 1.02, ry: 1.02 }, i: { x: -2.22, y: 3.7, rx: 1.02, ry: 1.02 }, u: { x: 0, y: 3.7, rx: 1.02, ry: 1.02 }, e: { x: 2.22, y: 3.7, rx: 1.02, ry: 1.02 }, o: { x: 4.44, y: 3.7, rx: 1.02, ry: 1.02 },
  tsu: { x: -2.75, y: 6.75, rx: 0.98, ry: 0.98 }, n: { x: 0, y: 6.75, rx: 0.98, ry: 0.98 }, ii: { x: 2.75, y: 6.75, rx: 0.98, ry: 0.98 }, ped: { x: 0, y: 1.32, rx: 2.3, ry: 0.86 },
};
export const ROWC: Record<Key, RGB> = { a: rgb(0xf2402e), i: rgb(0xf7b52c), u: rgb(0x3fc06a), e: rgb(0x3a8cf0), o: rgb(0x9a5cf0), tsu: rgb(0xe8ecf6), n: rgb(0xff7fb0), ii: rgb(0x46d6e8), ped: rgb(0xff9a5a) };
const ORDER = Object.keys(SEAT) as Key[];
const ROWS = [6.75, 3.7, 1.32].map((y) => ORDER.filter((k) => SEAT[k].y === y));
export type DrumState = 0 | 1 | 2 | 3; // calm, right, wrong, this one

export class Rack {
  readonly group = new THREE.Group();
  readonly at = new THREE.Vector3();
  s = 0; // how far along the river
  keys: Key[] = [...ORDER];
  private turn = { value: new THREE.Vector2(1, 0) };
  private pos = { value: new THREE.Vector4() };
  private dim = { value: 0 };
  private how: THREE.InstancedBufferAttribute;
  private seat: THREE.InstancedBufferAttribute;
  private tint: THREE.InstancedBufferAttribute;
  private cv = document.createElement("canvas");
  private tex: THREE.CanvasTexture;
  private frame: THREE.Mesh;
  private cords: THREE.Mesh[];
  private off = { value: 0 };
  private front = { value: 0 };
  private rise = 0;
  private fall = 0;
  private shown = ORDER.map(() => 0);
  private broken = ORDER.map(() => 0);
  private state: DrumState[] = ORDER.map(() => 0);
  live = false;
  constructor(private e: Engine) {
    const g = new THREE.InstancedBufferGeometry();
    // A drum: two faces and a hoop.
    const N = 40, p: number[] = [], ix: number[] = [];
    for (const z of [0.55, -0.55]) {
      const b = p.length / 3;
      p.push(0, 0, z * 0.7);
      for (let i = 0; i <= N; i++) p.push(Math.cos((i / N) * 6.2832), Math.sin((i / N) * 6.2832), z * 0.8);
      for (let i = 0; i < N; i++) ix.push(b, b + 1 + i, b + 2 + i);
    }
    const b = p.length / 3;
    for (let i = 0; i <= N; i++) for (const z of [1, -1]) p.push(Math.cos((i / N) * 6.2832) * 1.03, Math.sin((i / N) * 6.2832) * 1.03, z);
    for (let i = 0; i < N; i++) ix.push(b + i * 2, b + i * 2 + 1, b + i * 2 + 2, b + i * 2 + 1, b + i * 2 + 3, b + i * 2 + 2);
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3));
    g.setIndex(ix);
    const mk = (n: string) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(ORDER.length * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, a);
      return a;
    };
    this.seat = mk("iAt");
    this.how = mk("iHow");
    this.tint = mk("iTint");
    g.instanceCount = ORDER.length;
    ORDER.forEach((k, i) => {
      const s = SEAT[k];
      this.seat.setXYZW(i, s.x, s.y, s.rx, s.ry);
      this.tint.setXYZW(i, ...ROWC[k], s.rx / s.ry);
    });
    this.cv.width = this.cv.height = 1024;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.flipY = false;
    this.tex.generateMipmaps = true;
    this.tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.tex.anisotropy = 4;
    const drum = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: COMMON + DRUM_VERT, fragmentShader: COMMON + HAZE + DRUM_FRAG, uniforms: { ...e.u, uSigns: { value: this.tex }, uRack: this.pos, uTurn: this.turn, uDim: this.dim } }));
    drum.frustumCulled = false;
    // Lacquered posts and beams, the drums hanging on red cord.
    const m = new Mesher(rng(4)), black = rgb(0x33202a), gold = rgb(0xe0ac4a), cord = rgb(0xd8402c);
    m.obj(0, 0, 0, 0, HINGE);
    m.foot = 0;
    for (const s of [1, -1]) {
      m.color(black).lathe([[0.24, -26], [0.2, 8.9]], 8, { x: s * 6.15 });
      m.color(gold).lathe([[0.25, 8.85], [0.29, 9.0], [0.16, 9.2], [0.2, 9.4], [0, 9.75]], 8, { x: s * 6.15 });
      m.lathe([[0.25, 4.98], [0.25, 5.3]], 8, { x: s * 6.15 });
      chochin(m, [s * 6.85, 8.05, 0], 0.3, rgb(0xff7a40), { light: 1.3, reach: 9 });
      m.color(black).stick([s * 6.1, 8.12, 0], [s * 7.05, 8.12, 0], 0.06, 0.05, 5);
    }
    m.color(black).box(13.6, 0.26, 0.24, 0, 8.3, 0).box(12.6, 0.2, 0.2, 0, 5.05, 0);
    for (const s of [1, -1]) m.color(gold).box(0.16, 0.32, 0.3, s * 6.8, 8.27, 0);
    const built = m.raw(), paper = e.paper({ uOff: this.off, uFront: this.front, uSpan: { value: 1 } });
    // The cords of each row by themselves: a row that isn't hung leaves none dangling. The long drum hangs lowest, its
    // cords passing between the others.
    this.cords = ROWS.map((row) => {
      const c = new Mesher(rng(5));
      c.obj(0, 0, 0, 0, HINGE);
      c.foot = 0;
      for (const k of row) {
        const s = SEAT[k], ped = k === "ped", d = ped ? 1.11 : 0.34;
        for (const q of [-d, d]) c.color(cord).stick([s.x + q, s.y + s.ry * (ped ? 0.84 : 0.95), 0], [s.x + q, s.y > 5 ? 8.3 : 5.05, 0], 0.022, 0.022, 3);
      }
      const mesh = new THREE.Mesh(toGeo(c.raw()), paper);
      mesh.frustumCulled = false;
      return mesh;
    });
    this.frame = new THREE.Mesh(toGeo(built), paper);
    this.frame.frustumCulled = false;
    const halo = e.halos(built.lamps.filter((l) => l.s > 0), this.off);
    (halo.material as THREE.ShaderMaterial).uniforms.uFront = this.front;
    (halo.material as THREE.ShaderMaterial).uniforms.uSpan = { value: 1 };
    this.group.add(this.frame, ...this.cords, drum, halo);
    this.group.visible = false;
  }
  // labels: what each is, for this verb. keys: the ones hung this time.
  set(s: number, labels: Record<Key, string>, keys: Key[] = ORDER, blank = false) {
    this.s = s;
    this.live = true;
    this.hang(keys);
    this.rise = 0;
    this.fall = 0;
    const z = -s, m = wayD(z), l = 1 / Math.hypot(1, m);
    this.at.set(wayX(z), 0, z);
    this.pos.value.set(this.at.x, 0, z, 0);
    this.turn.value.set(l, m * l);
    this.off.value = z;
    this.shown.fill(0);
    this.broken.fill(0);
    this.state.fill(0);
    this.label(labels, blank);
    this.group.visible = true;
  }
  hang(keys: Key[]) {
    this.keys = keys;
    this.cords.forEach((c, i) => (c.visible = ROWS[i].some((k) => keys.includes(k))));
  }
  label(labels: Record<Key, string>, blank = false) {
    const g = this.cv.getContext("2d")!, S = 256;
    g.fillStyle = "#000";
    g.fillRect(0, 0, 1024, 1024);
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    ORDER.forEach((k, i) => {
      if (blank) return;
      const t = labels[k], x = (i % 4) * S + S / 2, y = Math.floor(i / 4) * S + S / 2;
      g.save();
      g.beginPath();
      g.rect(x - S / 2, y - S / 2, S, S);
      g.clip();
      g.translate(x, y);
      g.scale(1, -1); // the picture is laid in bottom up
      if (k === "ped") g.scale(SEAT.ped.ry / SEAT.ped.rx, 1);
      const fs = k === "ped" ? (t.length > 3 ? 150 : 172) : t.length > 1 ? 118 : 168;
      g.font = `700 ${fs}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Noto Serif CJK JP",serif`;
      g.fillText(t.replace("−る", "る"), 0, fs * 0.04);
      if (t === "−る") {
        const w = fs * 0.62;
        g.lineWidth = 15;
        g.strokeStyle = "#fff";
        g.beginPath();
        g.moveTo(-w, 6);
        g.lineTo(w, -10);
        g.stroke();
      }
      g.restore();
    });
    this.tex.needsUpdate = true;
  }
  mark(k: Key, s: DrumState) {
    this.state[ORDER.indexOf(k)] = s;
  }
  clear() {
    this.state.fill(0);
  }
  dimmed(k: number) {
    this.dim.value = k;
  }
  tear(k: Key) {
    this.broken[ORDER.indexOf(k)] = 0.001;
  }
  // The middle of a drum in the world.
  where(k: Key): P3 {
    const s = SEAT[k], t = this.turn.value;
    return [this.at.x + s.x * t.x, s.y, this.at.z - s.x * t.y];
  }
  // It folds away behind the crane.
  drop() {
    this.live = false;
    this.fall = 0.001;
  }
  hide() {
    this.group.visible = false;
    this.live = false;
  }
  update(dt: number) {
    if (!this.group.visible) return;
    this.rise = Math.min(1.6, this.rise + dt * 1.7);
    if (this.fall > 0) this.fall = Math.min(1, this.fall + dt * 3.4);
    if (this.fall >= 1) return this.hide();
    // Its own small wave: it stands up out of the water by itself, and lies down again.
    this.front.value = this.s + 1.9 * Math.min(1, this.rise) * (1 - this.fall) - 0.001;
    ORDER.forEach((k, i) => {
      const on = this.keys.includes(k) ? Math.min(1, Math.max(0, (this.rise - 0.55 - i * 0.045) * 2.6)) * (1 - this.fall) : 0;
      this.shown[i] = on;
      if (this.broken[i] > 0) this.broken[i] = Math.min(1, this.broken[i] + dt * 4);
      const e = 1 - (1 - on) ** 3, s = SEAT[k], v = on > 0.001 ? 1 : 0;
      this.seat.setXYZW(i, s.x, s.y, s.rx * v, s.ry * v);
      this.how.setXYZW(i, i, e, this.state[i], this.broken[i]);
    });
    this.how.needsUpdate = true;
    this.seat.needsUpdate = true;
  }
}

// ---- Doors ----
export const DOOR_W = 26, DOOR_H = 46;
export class Doors {
  readonly mesh: THREE.Mesh;
  readonly u = { uAtD: { value: new THREE.Vector4() }, uTurn: { value: new THREE.Vector2(1, 0) }, uOpen: { value: 0 }, uRise: { value: 1 }, uArt: { value: null as THREE.Texture | null } };
  s = 1e9;
  private cv = document.createElement("canvas");
  private tex: THREE.CanvasTexture;
  constructor(private e: Engine) {
    const g = new THREE.InstancedBufferGeometry(), box = new THREE.BoxGeometry(2, 1, 2).translate(0, 0.5, 0);
    g.setAttribute("position", box.getAttribute("position"));
    g.setIndex(box.index);
    const pan: number[] = [];
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) pan.push(s * (DOOR_W / 2 + i * DOOR_W), i, DOOR_W, DOOR_H);
    pan.push(1e-3, 99, 24 * DOOR_W, 3);
    g.setAttribute("pan", new THREE.InstancedBufferAttribute(new Float32Array(pan), 4));
    g.instanceCount = pan.length / 4;
    this.cv.width = 1024;
    this.cv.height = 1024;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.generateMipmaps = true;
    this.tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.u.uArt.value = this.tex;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: COMMON + DOOR_VERT, fragmentShader: COMMON + HAZE + DOOR_FRAG, uniforms: { ...e.u, ...this.u } }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
  // kind: what is painted on them, the season behind.
  put(s: number, art: Art) {
    this.s = s;
    const z = -s, m = wayD(z), l = 1 / Math.hypot(1, m);
    this.u.uAtD.value.set(wayX(z), -0.6, z, 0);
    this.u.uTurn.value.set(l, m * l);
    this.u.uOpen.value = 0;
    this.u.uRise.value = 0;
    paintDoor(this.cv, art);
    this.tex.needsUpdate = true;
    this.mesh.visible = true;
    this.e.u.uDoor.value = s;
  }
  // The four corners of the way through, for the sky.
  gap(): THREE.Vector3[] | null {
    const o = this.u.uOpen.value;
    if (!this.mesh.visible || o < 0.002) return null;
    const w = o * DOOR_W * 0.96, a = this.u.uAtD.value, t = this.u.uTurn.value;
    const at = (x: number, y: number) => new THREE.Vector3(a.x + x * t.x, y, a.z - x * t.y);
    return [at(-w, -14), at(w, -14), at(w, DOOR_H * this.u.uRise.value - 1), at(-w, DOOR_H * this.u.uRise.value - 1)];
  }
  hide() {
    this.mesh.visible = false;
    this.s = 1e9;
    this.e.u.uDoor.value = 1e9;
  }
}
export type Art = "natsu" | "aki" | "fuyu" | "ten" | "asa" | "haru";
// Gold leaf, and the season painted over it with a broad brush.
export function paintDoor(cv: HTMLCanvasElement, art: Art) {
  const g = cv.getContext("2d")!, S = 1024, R = rng(art.charCodeAt(0) * 31 + art.length);
  const lg = g.createLinearGradient(0, 0, 0, S);
  const dark = art === "ten";
  lg.addColorStop(0, dark ? "#1a1f5c" : "#e6bd5e");
  lg.addColorStop(1, dark ? "#4a3f9a" : "#c8923a");
  g.fillStyle = lg;
  g.fillRect(0, 0, S, S);
  // Squares of leaf, not quite even.
  for (let y = 0; y < S; y += 64)
    for (let x = 0; x < S; x += 64) {
      g.fillStyle = `rgba(${R() < 0.5 ? "255,240,180" : "120,70,20"},${R() * (dark ? 0.05 : 0.13)})`;
      g.fillRect(x, y, 64, 64);
      g.fillStyle = `rgba(90,50,10,${dark ? 0.06 : 0.12})`;
      g.fillRect(x, y, 64, 1.5);
      g.fillRect(x, y, 1.5, 64);
    }
  const limb = (x: number, y: number, a: number, l: number, w: number, d: number, tip: (x: number, y: number) => void) => {
    const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l;
    g.strokeStyle = "#2a1c1c";
    g.lineCap = "round";
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a + 0.3) * l * 0.5, y + Math.sin(a + 0.3) * l * 0.5, x1, y1);
    g.stroke();
    if (d <= 2) tip(x1, y1);
    if (d > 0) for (let k = 0; k < (d > 3 ? 3 : 2); k++) limb(x1, y1, a + (R() - 0.5) * 1.5, l * (0.62 + R() * 0.22), w * 0.62, d - 1, tip);
  };
  const cloud = (y: number, c: string) => {
    g.fillStyle = c;
    for (let k = 0; k < 5; k++) {
      const x = R() * S, w = 200 + R() * 340, h = 34 + R() * 22;
      g.beginPath();
      g.roundRect(x - w / 2, y + (R() - 0.5) * 90, w, h, h / 2);
      g.roundRect(x - w / 2 + 70, y + (R() - 0.5) * 90 + h * 0.8, w * 0.8, h, h / 2);
      g.fill();
    }
  };
  if (art === "haru" || art === "aki") {
    const cs = art === "haru" ? ["#f7b9c8", "#fbdbe2", "#ef8fa8"] : ["#c8281c", "#e2521f", "#8f1a22", "#f0962a"];
    limb(-10, 760, -0.62, 250, 58, 5, (x, y) => {
      for (let k = 0; k < 16; k++) {
        g.fillStyle = cs[Math.floor(R() * cs.length)];
        const a = R() * 6.28, r = R() * 78, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r, q = 9 + R() * 12;
        g.beginPath();
        if (art === "haru") for (let p = 0; p < 5; p++) g.arc(X + Math.cos(p * 1.257) * q * 0.55, Y + Math.sin(p * 1.257) * q * 0.55, q * 0.5, 0, 7);
        else for (let p = 0; p < 10; p++) (p ? g.lineTo : g.moveTo).call(g, X + Math.cos(p * 0.628 + a) * (p % 2 ? q * 0.4 : q * 1.35), Y + Math.sin(p * 0.628 + a) * (p % 2 ? q * 0.4 : q * 1.35));
        g.fill();
      }
    });
    cloud(860, "rgba(246,214,130,.85)");
  } else if (art === "natsu") {
    for (let k = 0; k < 9; k++) {
      const x = 40 + k * 118 + R() * 40, w = 20 + R() * 16;
      const h = g.createLinearGradient(x, 0, x + w, 0);
      h.addColorStop(0, "#2f6a48");
      h.addColorStop(0.5, "#5f9a5a");
      h.addColorStop(1, "#234f3c");
      g.fillStyle = h;
      g.fillRect(x, 0, w, S);
      g.fillStyle = "#1f4434";
      for (let y = R() * 120; y < S; y += 130 + R() * 30) g.fillRect(x - 3, y, w + 6, 6);
    }
    for (let k = 0; k < 170; k++) {
      const x = R() * S, y = R() * S * 0.85, a = 0.7 + R() * 1.7, l = 60 + R() * 70;
      g.fillStyle = ["#2c6a46", "#4a8a4c", "#1d5040"][k % 3];
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a - 0.2) * l * 0.5, y + Math.sin(a - 0.2) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.quadraticCurveTo(x + Math.cos(a + 0.2) * l * 0.5, y + Math.sin(a + 0.2) * l * 0.5, x, y);
      g.fill();
    }
    cloud(180, "rgba(246,214,130,.8)");
  } else if (art === "fuyu") {
    limb(-10, 900, -0.5, 270, 66, 5, (x, y) => {
      g.fillStyle = "#1f4a44";
      for (let k = 0; k < 40; k++) {
        const a = -Math.PI * (0.05 + (0.9 * k) / 40);
        g.strokeStyle = "#1f4a44";
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * 74, y + Math.sin(a) * 50);
        g.stroke();
      }
      g.fillStyle = "#f4f7ff";
      g.beginPath();
      g.ellipse(x, y - 40, 72, 24, 0, 0, 7);
      g.fill();
    });
    g.fillStyle = "#f7f9ff";
    for (let k = 0; k < 90; k++) (g.beginPath(), g.arc(R() * S, R() * S, 3 + R() * 8, 0, 7), g.fill());
  } else if (art === "ten") {
    g.fillStyle = "#fff";
    for (let k = 0; k < 420; k++) (g.globalAlpha = 0.3 + R() * 0.7, g.beginPath(), g.arc(R() * S, R() ** 1.3 * S, 0.8 + R() ** 6 * 6, 0, 7), g.fill());
    g.globalAlpha = 1;
    cloud(850, "rgba(214,210,255,.85)");
    cloud(930, "rgba(240,238,255,.95)");
  } else {
    const sun = g.createLinearGradient(0, 260, 0, 600);
    sun.addColorStop(0, "#fff0b8");
    sun.addColorStop(1, "#f49a4a");
    g.fillStyle = sun;
    g.beginPath();
    g.arc(S / 2, 430, 170, 0, 7);
    g.fill();
    g.fillStyle = "#2a3f7a";
    g.beginPath();
    g.moveTo(90, 860);
    g.quadraticCurveTo(400, 720, 470, 470);
    g.lineTo(554, 470);
    g.quadraticCurveTo(624, 720, 934, 860);
    g.fill();
    g.fillStyle = "#f7f4ee";
    g.beginPath();
    g.moveTo(436, 580);
    g.lineTo(470, 470);
    g.lineTo(554, 470);
    g.lineTo(588, 580);
    g.lineTo(556, 552);
    g.lineTo(534, 612);
    g.lineTo(508, 560);
    g.lineTo(478, 606);
    g.lineTo(462, 556);
    g.fill();
    cloud(880, "rgba(250,232,196,.95)");
  }
}
