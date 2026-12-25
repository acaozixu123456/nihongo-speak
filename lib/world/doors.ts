// The great painted doors between one season and the next.
import * as THREE from "three";
import { COMMON, DOOR_FRAG, DOOR_VERT, HAZE, wayD, wayX } from "./glsl";
import type { Engine } from "./engine";
import { rng } from "./kit";

export const DOOR_W = 26, DOOR_H = 34;
const CLOUDS = 20; // so high the golden clouds stand on the beam over them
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
    for (let i = -12; i < 12; i++) pan.push((i + 0.5) * DOOR_W, 50, DOOR_W, CLOUDS);
    pan.push(1e-3, 99, 24 * DOOR_W, 1.8);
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
  }
  // The four corners of the way through, for the sky.
  gap(): THREE.Vector3[] | null {
    const o = this.u.uOpen.value;
    if (!this.mesh.visible || o < 0.002) return null;
    const w = o * DOOR_W * 0.96, a = this.u.uAtD.value, t = this.u.uTurn.value;
    const at = (x: number, y: number) => new THREE.Vector3(a.x + x * t.x, y, a.z - x * t.y);
    return [at(-w, -14), at(w, -14), at(w, DOOR_H * this.u.uRise.value - 1), at(-w, DOOR_H * this.u.uRise.value - 1)];
  }
  // The light of the season behind them begins once they stand higher than the eye; before that its water would lie there
  // under these hills.
  screen(eye: number) {
    if (this.mesh.visible && DOOR_H - 56 * (1 - this.u.uRise.value) > eye + 5) this.e.u.uDoor.value = this.s;
  }
  hide() {
    this.mesh.visible = false;
    this.s = 1e9;
    this.e.u.uDoor.value = 1e9;
    this.e.u.uFlood.value = 0;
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
  for (let y = 0; y < S; y += 36)
    for (let x = 0; x < S; x += 36) {
      const a = (R() - 0.5) * 2, b = (R() - 0.5) * 2;
      g.fillStyle = `rgba(${R() < 0.5 ? "255,240,180" : "120,70,20"},${R() * (dark ? 0.04 : 0.09)})`;
      g.fillRect(x + a, y + b, 36, 36);
      // Where two of them lie one on the other there is twice the gold.
      g.fillStyle = `rgba(255,236,170,${dark ? 0.03 : 0.1})`;
      g.fillRect(x + a, y + b, 36, 2.5);
      g.fillRect(x + a, y + b, 2.5, 36);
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
    g.arc(S * 0.25, 430, 150, 0, 7);
    g.fill();
    // The sun on one of the two, and the mountain on the other.
    g.save();
    g.translate(S * 0.24, 0);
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
    g.restore();
    cloud(880, "rgba(250,232,196,.95)");
  }
}
