// 提灯. The paper lanterns over the stage, one for each way the verb can be said, with its name on it. They hang there dark,
// and each is lit by saying it.
import * as THREE from "three";
import type { Engine } from "./engine";
import type { P3 } from "./kit";

const MAX = 13, CELL = 160, SIZE = 1.02;
const VERT = /* glsl */ `
in vec3 nor; in vec3 how; in vec4 at; in vec4 st; in vec2 way; out vec3 vW, vN, vH, vL; out vec4 vS; uniform vec3 uCam;
// how: what it is (0 paper, 1 lacquer, 2 brass and thread), how far down the paper it is. at: where it hangs, how large. st: how bright, how
// much it flares up, how far it swings, which name. way: how far it has come out, how it is turned.
void main(){
  vec3 p=position*vec3(way.x,mix(.25,1.,way.x),way.x)*at.w, n=nor;
  float c=cos(way.y), s=sin(way.y); p.xz=vec2(p.x*c+p.z*s,p.z*c-p.x*s); n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s);
  c=cos(st.z); s=sin(st.z); p.xy=vec2(p.x*c-p.y*s,p.x*s+p.y*c); n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c);
  vW=p+at.xyz; vN=n; vH=how; vL=position; vS=st; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const FRAG = /* glsl */ `
in vec3 vW, vN, vH, vL; in vec4 vS; out vec4 o; uniform sampler2D uWords, uPaper; uniform float uClip;
void main(){
  if(uClip>.5&&vW.y<0.) discard;
  int i=side(vW); vec3 v=uCam-vW; float dist=length(v); v/=dist; vec3 n=normalize(vN); if(dot(n,v)<0.) n=-n;
  vec3 L=SUN(i).xyz, amb=mix(AGND(i).rgb,ASKY(i).rgb,n.y*.5+.5); vec3 c; float on=vS.x, fl=1.+.05*sin(uT*9.+vS.w*2.1)*sin(uT*5.3+vS.w);
  if(vH.x<.5){
    // Paper drawn over rings of bamboo: between two of them it curves out a little.
    float q=vH.y*10., f=fract(q)-.5, w=fwidth(q), rib=1.-smoothstep(.04,.04+w*1.6,.5-abs(f)); vec3 m=normalize(n+vec3(0.,f*.9,0.));
    float fib=texture(uPaper,vL.xy*.9+vS.w*.17).r, band=1.-smoothstep(.105,.115,vH.y)+smoothstep(.885,.895,vH.y);
    vec2 t=vec2(vL.x/.74+.5,(vH.y-.5)/.80+.5); float ink=0.;
    if(vL.z>0.&&t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.) { float k=floor(vS.w+.5), r=floor((k+.5)/4.); ink=texture(uWords,(vec2(k-r*4.,r)+t)/4.).r; }
    vec3 base=mix(vec3(.80,.77,.72)*(.8+.4*fib),vec3(.50,.10,.07),band); base=mix(base,vec3(.085,.07,.09),ink*.94); base*=1.-rib*.24;
    c=base*(amb+KEY(i).rgb*smoothstep(-.3,1.,dot(m,L)));
    // Lit from within: brightest where the flame is, and where one looks straight at the paper.
    float at=exp(-(vH.y-.56)*(vH.y-.56)*7.), face=.42+.58*abs(dot(n,v));
    vec3 g=mix(vec3(2.0,1.12,.38)*(.86+.28*fib),vec3(2.2,.22,.06),band)*(.36+.86*at)*face; g=mix(g,vec3(.07,.008,.004),ink*.985); g*=1.-rib*.30;
    c=mix(c,g*fl*(1.+vS.y*1.4),on);
  } else {
    vec3 base=vH.x<1.5?vec3(.055,.04,.05):vec3(.62,.36,.09);
    c=base*(amb+KEY(i).rgb*smoothstep(-.3,1.,dot(n,L)))+base*vec3(1.6,.8,.3)*on*.8+vec3(1.,.9,.8)*pow(max(dot(reflect(-v,n),L),0.),24.)*.25;
  }
  c=mix(c,hazeOf(i,-v),airOf(i,vW,dist));
  o=vec4(c,blurry(dist)); }`;
const HALO = /* glsl */ `in vec4 at; in vec4 st; in vec2 way; out vec2 vQ; out vec4 vS; out vec3 vW; void main(){ vQ=position.xy; vS=st; float r=at.w*(1.9+.8*st.y); vec3 p=vec3(sin(st.z)*.66,-cos(st.z)*.66,0.)*at.w+at.xyz; vW=p; vec4 q=viewMatrix*vec4(p,1.); q.xy+=position.xy*r*way.x; q.z+=.5; gl_Position=projectionMatrix*q; }`;
const GLOW = /* glsl */ `in vec2 vQ; in vec4 vS; in vec3 vW; out vec4 o; uniform float uK; void main(){ float r=length(vQ); if(r>1.) discard; float a=pow(max(1.-r,0.),2.2)*.34*uK*(.28+.72*smoothstep(.12,.42,r)); o=vec4(vec3(1.,.52,.18)*a*vS.x*(.8+1.5*vS.y+.05*sin(uT*8.+vS.w*3.)),0.); }`;

// One of them, hanging from where its cord is tied: turned on a lathe.
function lantern() {
  const pos: number[] = [], nor: number[] = [], how: number[] = [], idx: number[] = [], N = 22;
  const turn = (kind: number, rows: [number, number, number][]) => {
    const base = pos.length / 3;
    rows.forEach(([r, y, v], j) => {
      const a = rows[Math.max(0, j - 1)], b = rows[Math.min(rows.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nr = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
      for (let i = 0; i <= N; i++) {
        const u = (i / N) * Math.PI * 2;
        pos.push(Math.sin(u) * r, y, Math.cos(u) * r);
        nor.push(Math.sin(u) * nr, ny, Math.cos(u) * nr);
        how.push(kind, v, 0);
      }
      if (j) for (let i = 0; i < N; i++) {
        const p = base + j * (N + 1) + i, q = p - N - 1;
        idx.push(q, p, p + 1, q, p + 1, q + 1);
      }
    });
  };
  turn(1, [[0.012, 0, 0], [0.012, -0.12, 0]]);
  turn(1, [[0, -0.115, 0], [0.27, -0.115, 0], [0.285, -0.13, 0], [0.285, -0.18, 0], [0.26, -0.19, 0]]);
  turn(0, Array.from({ length: 17 }, (_, j) => { const v = j / 16; return [0.25 + 0.16 * Math.sin(Math.PI * (0.05 + 0.9 * v)) ** 0.62, -0.185 - 0.92 * v, v]; }));
  turn(1, [[0.26, -1.1, 0], [0.285, -1.11, 0], [0.285, -1.16, 0], [0.27, -1.175, 0], [0, -1.175, 0]]);
  turn(2, [[0, -1.17, 0], [0.05, -1.19, 0], [0.05, -1.23, 0], [0.026, -1.25, 0], [0.05, -1.3, 0], [0.062, -1.46, 0], [0, -1.46, 0]]);
  return { pos, nor, how, idx };
}
// Where n of them hang on two lines, seen from the front; the names are read as the cells of the page are.
export const LINES = [[6.9, 0.62], [5.35, 0.62]] as const; // how high a line is tied, how deep it hangs
export const HALF_LINE = 5.1;
export const lineAt = (row: number, x: number) => LINES[row][0] - LINES[row][1] * (1 - (x / HALF_LINE) ** 2);
export function seats(n: number): [number, number][] {
  const top = Math.ceil(n / 2), gap = Math.min(1.32, 8.7 / Math.max(1, top));
  return Array.from({ length: n }, (_, i) => {
    const row = i < top ? 0 : 1, of = row ? n - top : top, x = ((row ? i - top : i) - (of - 1) / 2) * gap;
    return [x, lineAt(row, x)];
  });
}

type One = { lit: number; to: number; flash: number; a: number; v: number; out: number; twist: number };
export class Chochin {
  readonly group = new THREE.Group();
  private cv = document.createElement("canvas");
  private tex: THREE.CanvasTexture;
  private at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private st = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private way = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2);
  private geo: THREE.InstancedBufferGeometry[] = [];
  private all: One[] = [];
  private names: string[] = [];
  private now = 0;
  private shine: THREE.Mesh;
  readonly k = { value: 1 }; // how much of their light is seen
  heat = 0; // how quickly one after another is said: they burn the brighter
  slack: number | null = null; // the one that gets restless while nothing is said

  constructor(private e: Engine) {
    this.cv.width = this.cv.height = CELL * 4;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.flipY = false;
    this.tex.generateMipmaps = true;
    this.tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.tex.anisotropy = 4;
    for (const a of [this.at, this.st, this.way]) a.setUsage(THREE.DynamicDrawUsage);
    const l = lantern(), g = new THREE.InstancedBufferGeometry(), h = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(l.pos, 3));
    g.setAttribute("nor", new THREE.Float32BufferAttribute(l.nor, 3));
    g.setAttribute("how", new THREE.Float32BufferAttribute(l.how, 3));
    g.setIndex(l.idx);
    h.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    h.setIndex([0, 1, 2, 0, 2, 3]);
    this.geo = [g, h];
    for (const x of this.geo) x.setAttribute("at", this.at), x.setAttribute("st", this.st), x.setAttribute("way", this.way), (x.instanceCount = 0);
    const mat = e.glow(VERT, FRAG, { uWords: { value: this.tex } }, { transparent: false, depthWrite: true, blending: THREE.NoBlending });
    const a = new THREE.Mesh(g, mat);
    this.shine = new THREE.Mesh(h, e.glow(HALO, GLOW, { uK: this.k }, { depthTest: false }));
    a.frustumCulled = this.shine.frustumCulled = false;
    this.group.add(a);
    // Their light spreads in the glass, so it comes when the night behind them has been made.
    e.after = () => {
      if (!this.group.visible || !this.group.parent?.visible || !this.share || this.k.value <= 0) return;
      e.gl.setRenderTarget(null);
      e.gl.render(this.shine, e.cam);
    };
  }
  // So many, with these names on them, all dark.
  hang(names: string[]) {
    if (names.join() === this.names.join()) return;
    this.names = names.slice(0, MAX);
    this.all = this.names.map((_, i) => ({ lit: 0, to: 0, flash: 0, a: 0, v: 0, out: -0.07 * i, twist: ((i * 37) % 11) / 11 - 0.5 }));
    const g = this.cv.getContext("2d")!;
    g.fillStyle = "#000";
    g.fillRect(0, 0, CELL * 4, CELL * 4);
    g.fillStyle = g.strokeStyle = "#fff";
    g.lineJoin = "round";
    g.textAlign = "center";
    g.textBaseline = "middle";
    this.names.forEach((n, i) => {
      // From the top down, as it is written on lanterns.
      const c = [...n], k = c.length === 1 ? 0.92 : c.length === 2 ? 0.49 : 0.37;
      g.font = `900 ${CELL * k}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Noto Serif CJK JP",serif`;
      g.lineWidth = CELL * (c.length > 2 ? 0.014 : 0.026);
      c.forEach((x, j) => {
        const at = [((i % 4) + 0.5) * CELL, (Math.floor(i / 4) + 0.5 + (j - (c.length - 1) / 2) * k) * CELL + CELL * k * 0.04] as const;
        g.fillText(x, ...at);
        g.strokeText(x, ...at);
      });
    });
    this.tex.needsUpdate = true;
  }
  get n() {
    return this.names.length;
  }
  light(i: number, on = true) {
    const o = this.all[i];
    if (!o) return;
    if (on && !o.to) (o.flash = 1), this.nudge(i, 2.6);
    o.to = on ? 1 : 0;
  }
  // How many of them burn, 0 to 1.
  get share() {
    return this.n ? this.all.reduce((k, o) => k + o.lit, 0) / this.n : 0;
  }
  lit(i: number) {
    return !!this.all[i]?.to;
  }
  nudge(i: number, k = 1) {
    const o = this.all[i];
    if (o) o.v += k * (o.a > 0 || (!o.a && i % 2) ? -1 : 1);
  }
  flare(i: number, k = 1) {
    if (this.all[i]) this.all[i].flash = Math.max(this.all[i].flash, k);
  }
  // Where the middle of one is, from where the stage stands.
  spot(i: number): P3 {
    const [x, y] = seats(this.n)[i] ?? [0, 5];
    return [x, y - 0.65 * SIZE, 0];
  }
  // Off their lines and up they go, to float in a ring over what is there, seen from where the stage stands; or back again.
  release(over: P3 | null) {
    if (over) (this.over = over), (this.free = 0.001);
    else if (this.free > 0) this.back = 0.4;
  }
  private over: P3 = [0, 0, 0];
  private free = 0;
  private back = 0;
  get aloft() {
    return this.free > 0;
  }
  step(dt: number, x: number, y: number, z: number, there: boolean) {
    this.now += dt;
    this.heat *= Math.exp(-dt * 0.22);
    const n = this.n, S = seats(n);
    this.group.visible = n > 0 && (this.free > 0 || this.all.some((o) => o.out > 0) || there);
    if (!this.group.visible) return;
    if (this.free > 0) this.free += dt;
    // They go out up there, and are hung up again.
    if (this.back > 0 && (this.back -= dt) <= 0) (this.back = this.free = 0), this.all.forEach((o, i) => (o.out = -0.05 * i));
    for (const g of this.geo) g.instanceCount = n;
    this.all.forEach((o, i) => {
      const up = this.free > 0;
      o.out = up ? (this.back > 0 ? Math.min(o.out, this.back / 0.4) : 1) : there ? Math.min(1, o.out + dt / 0.5) : Math.max(-0.07 * i, o.out - dt / 0.2);
      o.lit += (o.to - o.lit) * (1 - Math.exp(-dt * (o.to ? 14 : 5)));
      o.flash *= Math.exp(-dt * 3.2);
      // A pendulum in the wind, pushed when it is lit.
      const wind = 0.05 * Math.sin(this.now * 1.1 + S[i][0] * 0.6) + 0.03 * Math.sin(this.now * 2.3 + i), idle = this.slack === i ? 1 : 0;
      o.v += (-26 * (o.a - wind) - 1.7 * o.v + idle * 5 * Math.sin(this.now * 5.1)) * dt;
      o.a += o.v * dt;
      const k = Math.max(0, o.out), out = k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
      const t = Math.max(0, this.free - 0.08 * ((i * 5) % n)), q = 1 - (1 - Math.min(1, t / 3.6)) ** 3, r = (i * 0.618 + 0.13) % 1, e = (i / n) * 6.283 + 0.35 + 0.05 * this.free;
      // Straight up at first, then out over the island, the inner ones higher.
      const X = this.over[0] + Math.cos(e) * (6.4 + 3.4 * r), Y = this.over[1] + 5.2 * (1 - r) + 0.35 * Math.sin(this.now * 0.8 + i * 2.1), Z = this.over[2] + Math.sin(e) * (4 + 2 * r), w = q * q;
      this.at.setXYZW(i, x + S[i][0] + (X - S[i][0]) * w, y + S[i][1] + (Y - S[i][1]) * q, z + Z * w, SIZE * (1 + 0.12 * q));
      this.st.setXYZW(i, o.lit * (1 + 0.22 * this.heat - 0.5 * idle * (0.6 + 0.4 * Math.sin(this.now * 11))), o.flash, o.a, i);
      this.way.setXY(i, out, o.twist * 0.36 + 0.1 * Math.sin(this.now * 0.7 + i * 1.7));
    });
    for (const a of [this.at, this.st, this.way]) a.needsUpdate = true;
  }
  destroy() {
    this.e.after = null;
    this.tex.dispose();
    for (const g of this.geo) g.dispose();
    for (const m of [...this.group.children, this.shine]) ((m as THREE.Mesh).material as THREE.Material).dispose();
  }
}
