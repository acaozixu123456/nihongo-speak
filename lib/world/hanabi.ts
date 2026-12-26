// Fireworks: every spark is worked out on the chip from where and when it was thrown, drawn as the streak it leaves.
// Round ones, weeping ones, and ones that burst into the shape of a kana.
import * as THREE from "three";
import type { Engine } from "./engine";
import { rgb, type P3, type RGB } from "./kit";

const MAX = 3200;
const VERT = /* glsl */ `
in vec4 a0; in vec4 a1; in vec4 a2; in vec4 a3; out vec2 vQ; out vec4 vC;
// a0: from, born; a1: speed, how long it lives; a2: colour, size; a3: the colour it ends in, kind (0 round, 1 weeping, 2 a sign, 3 the one going up, 4 a falling star)
vec3 way(float t){ float k=a3.w>3.5?.05:a3.w>2.5?.9:a3.w>1.5?2.7:a3.w>.5?1.25:2.0; float g=a3.w>2.5?0.:a3.w>1.5?.35:a3.w>.5?3.4:1.7; float e=(1.-exp(-k*t))/k; return a0.xyz+a1.xyz*e-vec3(0.,g*(t-e)/k*1.6,0.); }
void main(){
  float t=uT-a0.w, l=t/a1.w; vQ=position.xy; vC=vec4(0.); if(t<0.||l>=1.){ gl_Position=vec4(9.,9.,9.,1.); return; }
  float tail=a3.w>3.5?.34:a3.w>2.5?.16:a3.w>1.5?.05:a3.w>.5?.62:.26; vec4 h=viewMatrix*vec4(way(t),1.), b=viewMatrix*vec4(way(max(t-tail*min(1.,t*2.5),0.)),1.);
  vec2 d=h.xy/-h.z-b.xy/-b.z; float L=length(d); d=L>1e-5?d/L:vec2(0.,1.); vec2 s=vec2(-d.y,d.x);
  float w=a2.w*(1.-.45*l); vec4 p=position.y>0.?h:b; p.xy+=(s*position.x+d*position.y)*w;
  float f=pow(max(1.-l,0.),a3.w>.5&&a3.w<1.5?1.1:1.5)*(1.+2.6*exp(-t*9.)); float r=h11(a0.w*7.1+a1.x*3.3+a1.y*5.7);
  // While they are all still in one place, each gives only a little, or that would be a white blot.
  if(a3.w<2.5) { float q=smoothstep(.0,.42,t); f*=mix(.03,1.,q*q); }
  // Towards the end they glitter.
  f*=mix(1.,step(.45,fract(t*(7.+9.*r)+r))*1.9,smoothstep(.55,.8,l)*step(a3.w,2.5)); if(a3.w>2.5) f=1.2; if(a3.w>3.5) f=1.6*sin(3.1416*pow(l,.7));
  vC=vec4(mix(a2.rgb,a3.rgb,smoothstep(.12,.6,l))*f,1.); gl_Position=projectionMatrix*p; }`;
const FRAG = /* glsl */ `
in vec2 vQ; in vec4 vC; out vec4 o; void main(){ float x=1.-abs(vQ.x); float y=.5+.5*vQ.y; float a=x*x*(.25+1.6*x*x)*smoothstep(0.,.9,y)*smoothstep(1.,.86,y); o=vec4(vC.rgb*a,0.); }`;

const lin = (c: number, k: number): RGB => rgb(c).map((x) => x ** 2.2 * k) as RGB;
const GOLD = 0xffb648;
export const FIRE: [number, number][] = [[0x59e0d0, GOLD], [0x4fc3ff, 0xffffff], [0xff6fb0, 0xffd27a], [0x6affa8, 0xffe08a], [0xb58cff, 0xff8ac8], [GOLD, 0xff7a2e], [0xff4a34, GOLD]];

// Where the ink of a sign is, evenly picked, in a square of two about the middle.
const signs = new Map<string, [number, number][]>();
function dots(sign: string): [number, number][] {
  const was = signs.get(sign);
  if (was) return was;
  const S = 64, c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#fff";
  g.font = `800 ${S * 0.9}px "Hiragino Maru Gothic ProN","Hiragino Sans","Yu Gothic","Noto Sans JP","Noto Sans CJK JP",sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(sign, S / 2, S * 0.53);
  const d = g.getImageData(0, 0, S, S).data, on: [number, number][] = [];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (d[(y * S + x) * 4 + 3] > 130) on.push([x, y]);
  const out: [number, number][] = [];
  // The more strokes it has, the finer it is drawn.
  const fine = /[一-龯]/.test(sign) ? 1.75 : 1;
  let gap = Math.sqrt(on.length / (150 * fine));
  for (let k = 0; k < 2600 * fine && out.length < 170 * fine && on.length; k++) {
    if (k % 500 === 499) gap *= 0.8;
    const p = on[Math.floor(Math.random() * on.length)];
    if (out.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > gap)) out.push(p);
  }
  const r = out.map(([x, y]): [number, number] => [(x / S - 0.5) * 2, (0.5 - y / S) * 2]);
  signs.set(sign, r);
  return r;
}

// A kanji has more strokes than a burst has room for ink: only the middle line of each is lit, one spark after the other.
const bones = new Map<string, [number, number][]>();
function strokes(sign: string): [number, number][] {
  const was = bones.get(sign);
  if (was) return was;
  const S = 88, c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#fff";
  g.font = `400 ${S * 0.9}px "Hiragino Sans","Yu Gothic","Noto Sans JP","Noto Sans CJK JP",sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(sign, S / 2, S * 0.53);
  const d = g.getImageData(0, 0, S, S).data, on = new Uint8Array(S * S);
  for (let i = 0; i < S * S; i++) on[i] = d[i * 4 + 3] > 120 ? 1 : 0;
  // Zhang and Suen: worn away from both sides until one line is left.
  const round = [-S, 1 - S, 1, 1 + S, S, S - 1, -1, -1 - S];
  for (let more = true; more; ) {
    more = false;
    for (const half of [0, 1]) {
      const off: number[] = [];
      for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) {
        const i = y * S + x;
        if (!on[i]) continue;
        const n = round.map((k) => on[i + k]), sum = n.reduce((a, b) => a + b, 0), turns = n.filter((v, k) => !v && n[(k + 1) % 8]).length;
        if (sum < 2 || sum > 6 || turns !== 1) continue;
        if (half ? n[0] * n[2] * n[6] || n[0] * n[4] * n[6] : n[0] * n[2] * n[4] || n[2] * n[4] * n[6]) continue;
        off.push(i);
      }
      off.forEach((i) => (on[i] = 0));
      if (off.length) more = true;
    }
  }
  const line: [number, number][] = [], gap = 1.9;
  for (let i = 0; i < S * S; i++) {
    const x = i % S, y = Math.floor(i / S);
    if (on[i] && line.every(([a, b]) => Math.hypot(a - x, b - y) >= gap)) line.push([x, y]);
  }
  const r = line.map(([x, y]): [number, number] => [(x / S - 0.5) * 2, (0.5 - y / S) * 2]);
  bones.set(sign, r);
  return r;
}

export class Hanabi {
  readonly mesh: THREE.Mesh;
  private a: THREE.InstancedBufferAttribute[];
  private at = 0;
  private dirty = false;
  private last = -99;
  constructor(private e: Engine) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = [0, 1, 2, 3].map((k) => {
      const b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
      b.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(`a${k}`, b);
      return b;
    });
    for (let i = 0; i < MAX; i++) (this.a[0].setW(i, -99), this.a[1].setW(i, 1));
    g.instanceCount = MAX;
    this.mesh = new THREE.Mesh(g, e.glow(VERT, FRAG));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 51;
    this.mesh.visible = false;
  }
  private one(p: P3, v: P3, born: number, life: number, c: RGB, c2: RGB, size: number, kind: number) {
    const i = this.at++ % MAX, [a, b, d, f] = this.a;
    a.setXYZW(i, ...p, born);
    b.setXYZW(i, ...v, life);
    d.setXYZW(i, ...c, size);
    f.setXYZW(i, ...c2, kind);
    this.last = Math.max(this.last, born + life);
    this.dirty = true;
  }
  // One going up to p, r metres round when it opens, `rise` seconds from now. yaw: which way a sign faces; bare: only what it writes.
  shoot(p: P3, r: number, o: { rise?: number; hue?: number; sign?: string; bare?: boolean; weep?: boolean; yaw?: number } = {}) {
    const T = this.e.u.uT.value, rise = o.rise ?? 0.9, hue = FIRE[(o.hue ?? 0) % FIRE.length], c = lin(hue[0], 4.2), c2 = lin(hue[1], 3.0), gold = lin(GOLD, 3.6), s = r / 11;
    // The way up: it slows as it comes to the top.
    const up = (p[1] * 0.9) / (1 - Math.exp(-0.9 * rise));
    this.one([p[0], 0, p[2]], [0, up, 0], T, rise, gold, gold, 0.42 * s, 3);
    const at = T + rise;
    if (o.sign) {
      const ca = Math.cos(o.yaw ?? 0), sa = Math.sin(o.yaw ?? 0);
      const kanji = !!o.bare || /[一-龯]/.test(o.sign), k = r * (kanji ? 1 : 0.86) * 2.7;
      for (const [x, y] of (kanji ? strokes : dots)(o.sign)) this.one(p, [x * k * ca, y * k, x * k * -sa], at + Math.random() * 0.03, (kanji ? 3.3 : 2.5) + Math.random() * 0.5, c, lin(hue[0], 2.6), (o.bare ? 0.5 * Math.max(1.05, s) : kanji ? 0.42 * s : 0.62 * s), 2);
      if (o.bare) return rise;
      // And a thin ring about it.
      for (let i = 0; i < 46; i++) {
        const a = (i / 46) * 6.283, k = r * 1.42 * 2;
        this.one(p, [Math.cos(a) * k * ca, Math.sin(a) * k, Math.cos(a) * k * -sa], at, 1.5 + Math.random() * 0.4, gold, lin(0xff8a3c, 1.4), 0.34 * s, 0);
      }
      return rise;
    }
    const n = o.weep ? 130 : 190, k = o.weep ? 1.25 : 2;
    for (let i = 0; i < n; i++) {
      // Evenly over a ball.
      const h = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996, q = Math.sqrt(1 - h * h), v = r * k * (0.94 + Math.random() * 0.12);
      this.one(p, [Math.cos(a) * q * v, h * v, Math.sin(a) * q * v], at, (o.weep ? 3.3 : 2) * (0.8 + Math.random() * 0.4), o.weep ? gold : c, o.weep ? lin(0xff9a3a, 1.3) : c2, (o.weep ? 0.44 : 0.5) * s, o.weep ? 1 : 0);
      if (!o.weep && i % 3 === 0) this.one(p, [Math.cos(a) * q * v * 0.5, h * v * 0.5, Math.sin(a) * q * v * 0.5], at, 1.6 + Math.random() * 0.4, c2, c2, 0.42 * s, 0);
    }
    return rise;
  }
  // A star that falls: from p along v, for so many seconds.
  fall(p: P3, v: P3, life: number, wait = 0, size = 1) {
    this.one(p, v, this.e.u.uT.value + wait, life, [3.4, 3.6, 4.2], [1.6, 2.2, 4], size, 4);
  }
  // What is in the sky goes out.
  douse() {
    const T = this.e.u.uT.value, [a, b] = this.a;
    if (T >= this.last) return;
    for (let i = 0; i < MAX; i++) b.setW(i, a.getW(i) > T ? 1e-3 : Math.min(b.getW(i), T - a.getW(i) + 0.3));
    this.last = T + 0.3;
    this.dirty = true;
  }
  flush() {
    this.mesh.visible = this.e.u.uT.value < this.last;
    if (!this.dirty) return;
    this.dirty = false;
    this.a.forEach((b) => (b.needsUpdate = true));
  }
}
