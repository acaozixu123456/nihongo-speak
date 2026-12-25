// 連凧: the word that has been made flies on kites, a kite to each kana on one string, each piece of it of its own paper.
// They stand side by side across the picture, over the crane that pulls them, to be read from left to right. The paper of
// the window just gone through, whole, with its kana on it, is what the first of the new ones is made of.
import * as THREE from "three";
import type { Engine } from "./engine";
import { COMMON, HAZE, PAL_N } from "./glsl";
import type { P3, RGB } from "./kit";

export type Kana = { ch: string; part: number };
// The papers: the verb itself vermilion, then what has been put on, one after the other.
export const PAPERS: RGB[] = [[0.80, 0.10, 0.045], [0.05, 0.13, 0.52], [0.03, 0.34, 0.20], [0.33, 0.07, 0.47], [0.66, 0.05, 0.22]];
const MAX = 16, CELL = 256;
// How long the paper of a window stays over the crane, and when it is where it belongs, in seconds.
const HELD = 0.42, LAND = 0.8;
const near = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
const ease = (k: number) => k * k * (3 - 2 * k);
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

// Where the glass is and what it sees: camera's matrixWorld and projection; W, H: the page.
export type Sight = { m: ArrayLike<number>; p: ArrayLike<number>; W: number; H: number };
// from: where the string is tied; off: how far from the glass they stand; row: how far down the page, 0 to 1; tall: how
// large one may be at most, in pixels; sway: how far the wind takes them, in pixels.
export type Flying = { from: P3; off: number; row: number; tall: number; sway: number; sight: Sight };
// How large they come out for a word of n.
export const kiteSize = (n: number, W: number, tall: number) => Math.min(tall, (W * 0.9) / Math.max(1, n));

export class Kites {
  readonly mesh: THREE.Mesh;
  private geo = new THREE.InstancedBufferGeometry();
  private a: Record<"iAt" | "iR" | "iU" | "iC", THREE.InstancedBufferAttribute>;
  private last: THREE.ShaderMaterial;
  private cv = document.createElement("canvas");
  private tex: THREE.CanvasTexture;
  private word: (Kana & { born: number; turned: boolean })[] = [];
  out = 0; // how far the string is let out
  private now = 0;
  private gap = 0; // from one to the next, in pixels
  // The paper of a window: since when, from where, how large it was there, and which of the kites it becomes.
  private paper: { t: number; p: P3; size: number; at: number; n: number } | null = null;
  // Which of them is being said, counted from 0; under 0: none.
  sung = -9;
  constructor(e: Engine) {
    const W = 6, H = 4, pos: number[] = [], ix: number[] = [];
    for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) pos.push(-1 + (2 * i) / W, -1 + (2 * j) / H, 0);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) (ix.push(j * (W + 1) + i, j * (W + 1) + i + 1, (j + 1) * (W + 1) + i), ix.push(j * (W + 1) + i + 1, (j + 1) * (W + 1) + i + 1, (j + 1) * (W + 1) + i));
    this.geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
    this.geo.setIndex(ix);
    const mk = (n: string) => {
      const b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 5 * 4), 4);
      b.setUsage(THREE.DynamicDrawUsage);
      this.geo.setAttribute(n, b);
      return b;
    };
    this.a = { iAt: mk("iAt"), iR: mk("iR"), iU: mk("iU"), iC: mk("iC") };
    this.cv.width = this.cv.height = CELL * 4;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.flipY = false;
    this.tex.generateMipmaps = true;
    this.tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.tex.anisotropy = 4;
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: COMMON + VERT, fragmentShader: COMMON + HAZE + FRAG, uniforms: { ...e.u, uKana: { value: this.tex }, uOver: { value: 0 } } }));
    this.last = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, vertexShader: COMMON + VERT, fragmentShader: COMMON + HAZE + FRAG, uniforms: { ...e.u, uKana: { value: this.tex }, uOver: { value: 1 } } });
    e.over = this;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.geo.instanceCount = 0;
  }
  // In the thick of a cloud nothing is seen but the word: drawn once more, over the finished picture.
  get on() {
    return this.mesh.visible;
  }
  draw(gl: THREE.WebGLRenderer, cam: THREE.Camera, k: number) {
    const was = this.mesh.material;
    this.last.uniforms.uOver.value = Math.max(0.001, k);
    this.mesh.material = this.last;
    gl.setRenderTarget(null);
    gl.render(this.mesh, cam);
    this.mesh.material = was;
  }
  warm(gl: THREE.WebGLRenderer, cam: THREE.Camera) {
    const was = this.mesh.material;
    gl.compile(this.mesh, cam);
    this.mesh.material = this.last;
    gl.compile(this.mesh, cam);
    this.mesh.material = was;
  }
  // The paper of a window comes off whole. at: which kite of the word it is going to be; the last cell of the picture is its own.
  tear(kana: string, p: P3, size: number, at: number) {
    this.paper = { t: this.now, p, size, at, n: [...kana].length };
    this.write(kana);
  }
  // What it has in common with the word before stays where it is; the rest comes out one after the other, from left to right.
  set(word: Kana[]) {
    const w = word.slice(0, MAX - 1), P = this.paper && this.now - this.paper.t < LAND ? this.paper : null;
    let same = 0;
    while (same < w.length && this.word[same]?.ch === w[same].ch && this.word[same].part === w[same].part) same++;
    const there = P ? P.t + LAND : 0;
    this.word = w.map((k, i) => {
      if (i < same) return this.word[i];
      const turned = !!P && i >= P.at && i < P.at + P.n;
      return { ...k, turned, born: turned ? there : P && i >= P.at + P.n ? there + 0.07 * (i - P.at - P.n) : this.now + 0.06 * (i - same) };
    });
    this.write(this.kana);
  }
  private kana = "";
  private write(kana: string) {
    this.kana = kana;
    const g = this.cv.getContext("2d")!;
    g.fillStyle = "#000";
    g.fillRect(0, 0, CELL * 4, CELL * 4);
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `800 ${CELL * 0.82}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Noto Serif CJK JP",serif`;
    [...this.word.map((w) => w.ch), ...Array<string>(MAX - 1 - this.word.length).fill(""), kana].forEach((ch, i) => {
      if (!ch) return;
      g.save();
      g.translate((i % 4) * CELL + CELL / 2, Math.floor(i / 4) * CELL + CELL / 2);
      g.scale([...ch].length > 1 ? 0.58 : 1, -1);
      g.fillText(ch, 0, CELL * 0.035);
      g.restore();
    });
    this.tex.needsUpdate = true;
  }
  middle: P3 = [0, 0, 0];
  get any() {
    return this.word.length > 0;
  }
  step(dt: number, on: boolean, o: Flying) {
    this.now += dt;
    this.out = near(this.out, on && this.any ? 1 : 0, on ? 6 : 8, dt);
    if (this.paper && this.now - this.paper.t > LAND + 0.02) this.paper = null;
    const P = this.paper, t = this.now;
    this.mesh.visible = (this.any && this.out > 0.02) || !!P;
    if (!this.mesh.visible) return void (this.geo.instanceCount = 0);
    const { m, p, W, H } = o.sight, N = Math.max(1, this.word.length), big = kiteSize(N, W, o.tall);
    this.gap = this.gap && this.out > 0.05 ? near(this.gap, big, 7, dt) : big;
    const g = this.gap, px = (2 * o.off) / H / p[5]; // metres to the pixel, where they are
    const R0 = new THREE.Vector3(m[0], m[1], m[2]), U0 = new THREE.Vector3(m[4], m[5], m[6]), B0 = new THREE.Vector3(m[8], m[9], m[10]);
    // A place on the page, off metres before the glass.
    const page = (x: number, y: number, off = o.off): P3 => {
      const a = (((2 * x) / W - 1 + p[8]) / p[0]) * off, b = ((1 - (2 * y) / H + p[9]) / p[5]) * off;
      return [m[12] + R0.x * a + U0.x * b - B0.x * off, m[13] + R0.y * a + U0.y * b - B0.y * off, m[14] + R0.z * a + U0.z * b - B0.z * off];
    };
    const mix3 = (a: P3, b: P3, k: number): P3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    // They lie on a bow, and a wave runs along it.
    const seat = (i: number): P3 => {
      const c = i - (N - 1) / 2, e = c / Math.max(2.5, N / 2);
      return page(W / 2 + c * g + o.sway + Math.sin(t * 1.3 + i * 0.4) * g * 0.05, H * o.row + e * e * g * 0.34 + Math.sin(t * 2.3 - i * 0.62) * g * 0.13, o.off + Math.sin(t * 1.9 - i * 0.5) * 0.12);
    };
    let n = 0;
    const put = (q: P3, size: number, r: THREE.Vector3, kind: number, u: THREE.Vector3, cell: number, c: RGB, glow: number) => {
      this.a.iAt.setXYZW(n, q[0], q[1], q[2], size);
      this.a.iR.setXYZW(n, r.x, r.y, r.z, kind);
      this.a.iU.setXYZW(n, u.x, u.y, u.z, cell);
      this.a.iC.setXYZW(n, c[0], c[1], c[2], glow);
      n++;
    };
    const M = new THREE.Vector3(), string = (a: P3, b: P3) => {
      M.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (M.length() < 0.004) return;
      const up = M.clone().cross(B0).normalize().multiplyScalar(px * 0.8);
      put([(a[0] + b[0]) / 2 - B0.x * 0.03, (a[1] + b[1]) / 2 - B0.y * 0.03, (a[2] + b[2]) / 2 - B0.z * 0.03], 1, M.clone().multiplyScalar(0.5), 1, up, 0, [0.9, 0.8, 0.6], 0);
    };
    this.middle = seat((N - 1) / 2);
    // On its way: off the wall, before the glass through the hall, and to its place, where it turns over and is a kite.
    if (P) {
      const a = t - P.t, up = ease(clamp(a / 0.26, 0, 1)), k = ease(clamp((a - HELD) / (LAND - HELD), 0, 1)), size = g * 0.47 * px, held = o.tall * 0.86 * px;
      const q = mix3(mix3(P.p, page(W / 2, H * o.row + o.tall * 0.7), up), seat(P.at + (P.n - 1) / 2), k), s = (P.size + (held - P.size) * up) * (1 - k) + size * (P.n > 1 ? 1.4 : 1.1) * k;
      const w = Math.sin(a * 9) * 0.12 * Math.exp(-a * 1.5) * up, turn = Math.max(0.03, 1 - ease(clamp((k - 0.62) / 0.38, 0, 1)));
      put(q, s, R0.clone().multiplyScalar(Math.cos(w)).addScaledVector(U0, Math.sin(w)).multiplyScalar(turn), 3, U0.clone().multiplyScalar(Math.cos(w)).addScaledVector(R0, -Math.sin(w)), MAX - 1, [1, 1, 1], 0);
    }
    if (this.out > 0.02) {
      const shown = this.word.map((k, i) => {
        const age = (t - k.born) / 0.4, a = clamp(age, 0, 1), c = 1 + 2.2 * (a - 1) ** 3 + 1.2 * (a - 1) ** 2, q = seat(i);
        // From the crane to its place; and back to it when they are drawn in.
        return { k, i, age, q: age <= 0 ? null : mix3(o.from, k.turned ? q : mix3(o.from, q, c), this.out) };
      }).filter((x) => x.q);
      // From the crane up to the first of them it hangs through.
      if (shown.length) {
        let was = o.from;
        const to = shown[0].q!, low = Math.min(0.5, Math.hypot(to[0] - was[0], to[1] - was[1]) * 0.16);
        for (let q = 1; q <= 9; q++) {
          const k = q / 9, at = mix3(o.from, to, k);
          at[1] -= 4 * k * (1 - k) * low;
          string(was, at);
          was = at;
        }
      }
      shown.forEach(({ k, i, age, q }, x) => {
        if (x) string(shown[x - 1].q!, q!);
        const turn = k.turned ? Math.max(0.03, ease(clamp(age / 0.45, 0, 1))) : 1, sung = Math.exp(-(((i - this.sung) / 0.75) ** 2)), s = g * 0.47 * px * (k.turned ? 1 : clamp(age * 1.6, 0, 1)) * (0.25 + 0.75 * this.out) * (1 + 0.2 * sung);
        if (s < 0.004) return;
        const w = Math.sin(t * 1.9 - i * 0.8) * 0.07, r = R0.clone().multiplyScalar(Math.cos(w)).addScaledVector(U0, Math.sin(w)), u = U0.clone().multiplyScalar(Math.cos(w)).addScaledVector(R0, -Math.sin(w)), c = PAPERS[k.part % PAPERS.length], fresh = Math.max(0, 1 - age * 0.35);
        const at: P3 = [q![0] + U0.x * sung * s * 0.4, q![1] + U0.y * sung * s * 0.4, q![2] + U0.z * sung * s * 0.4];
        put(at, s, r.clone().multiplyScalar(turn), 0, u, i, c, 0.25 + fresh * 0.6 + sung * 0.8);
        put([at[0] - u.x * s * 1.1, at[1] - u.y * s * 1.1, at[2] - u.z * s * 1.1], s, r, 2, u, i, c, 0.25 + fresh * 0.4);
      });
    }
    for (const b of Object.values(this.a)) b.needsUpdate = true;
    this.geo.instanceCount = n;
  }
}

// iR.w: 0 a kite, 1 a piece of the string, 2 a tail, 3 a kana by itself.
const VERT = /* glsl */ `
in vec4 iAt; in vec4 iR; in vec4 iU; in vec4 iC; out vec2 vQ; out vec3 vW; out vec3 vN; flat out vec4 vC; flat out vec2 vK;
void main(){ vec2 q=position.xy; float k=iR.w; vec3 N=cross(normalize(iR.xyz),normalize(iU.xyz)), p=iAt.xyz; float s=iAt.w; vN=N;
  if(k<.5){ p+=iR.xyz*q.x*s*.92+iU.xyz*q.y*s*1.12+N*(1.-q.x*q.x)*s*.20; vN=normalize(N+iR.xyz*q.x*.42); }
  else if(k<1.5) p+=iR.xyz*q.x+iU.xyz*q.y;
  else if(k>2.5) p+=(iR.xyz*q.x+iU.xyz*q.y)*s;
  else { float d=.5-.5*q.y; p+=iR.xyz*(q.x*s*.13*(1.-.5*d)+sin(uT*7.+iU.w*1.7-d*4.2)*d*s*.34)-iU.xyz*d*s*1.5+N*cos(uT*6.+iU.w-d*3.5)*d*s*.3; }
  vQ=q; vW=p; vC=iC; vK=vec2(k,iU.w); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  // Before all the beams of the hall, and before the birds that pass: it is there to be read.
  gl_Position.z=k>2.5?-.92*gl_Position.w:gl_Position.z*.1-.9*gl_Position.w; }`;
const FRAG = /* glsl */ `
in vec2 vQ; in vec3 vW; in vec3 vN; flat in vec4 vC; flat in vec2 vK; out vec4 o; uniform sampler2D uKana, uPaper; uniform float uClip, uOver;
void paint(){ if(uClip>.5&&vW.y<0.) discard; int i=-vW.z>uDoor?${PAL_N}:0; vec3 v=uCam-vW; float dist=length(v); v/=dist; vec3 n=normalize(vN); if(dot(n,v)<0.) n=-n;
  vec3 L=SUN(i).xyz; float nl=dot(n,L); vec3 light=mix(AGND(i).rgb,ASKY(i).rgb,n.y*.5+.5)*1.15+KEY(i).rgb*(.35+.65*max(nl,0.)+.6*max(-nl,0.)); vec3 c, cream=vec3(.98,.90,.74);
  if(vK.x<.5){ vec2 a=abs(vQ); float ed=min(1.-a.x,1.-a.y-.13*a.x*a.x); if(ed<0.) discard; float w=fwidth(ed)+1e-4;
    vec2 u=vQ*vec2(.92,1.12)*.60+.5, cell=vec2(mod(vK.y,4.),floor(vK.y/4.)); float ink=texture(uKana,(cell+clamp(u,.01,.99))/4.).r;
    float rim=smoothstep(.055-w,.055+w,ed)*(1.-smoothstep(.115-w,.115+w,ed)), rib=max(1.-smoothstep(.0,.05,abs(vQ.x)),1.-smoothstep(.0,.06,abs(vQ.y-.42)));
    float fib=texture(uPaper,vQ*.21+vK.y*.17).r; c=vC.rgb*(.80+.42*fib)*(1.-.20*rib); c=mix(c,cream,max(rim*.85,ink)); }
  else if(vK.x>2.5){ // The middle of the window's paper, torn out round its kana, with the light of the room still in it.
    vec2 a=abs(vQ); float r=max(a.x,a.y), th=atan(vQ.y,vQ.x), ed=.90-.10*vn(vec2(th*2.6+9.,3.))-.05*vn(vec2(th*9.,1.))-mix(r,length(vQ),.35); if(ed<0.) discard;
    vec2 u=vQ*.56+.5, cell=vec2(mod(vK.y,4.),floor(vK.y/4.)); float ink=textureLod(uKana,(cell+clamp(u,.01,.99))/4.,.6).r;
    c=mix(vec3(.66,.50,.30),vec3(.80,.68,.46),1.-dot(vQ,vQ)*.5)*(.90+.2*texture(uPaper,vQ*.3).r); c=mix(c,vec3(.95,.62,.26),1.-smoothstep(0.,.07,ed)); c=mix(c,vec3(.035,.025,.03),smoothstep(.35,.6,ink)); o=vec4(c,1.); return; }
  else if(vK.x<1.5) c=cream*.8;
  else c=mix(vC.rgb,cream,step(.5,fract(vQ.y*2.2+.2)))*.92;
  // Thin paper with the light behind it, and a little of its own.
  c=c*(light*.62+vec3(.40,.37,.34)*(1.+vC.w)); c=mix(c,hazeOf(i,-v),airOf(i,vW,dist)*.5); o=vec4(c,1.); }
// Over the finished picture: through the film by themselves, as in engine.ts.
void main(){ paint(); if(uOver>0.){ vec3 x=o.rgb*.70, c=clamp(x*(x*2.51+.03)/(x*(x*2.43+.59)+.14),0.,1.); c=mix(c,c*c*(3.-2.*c),.3); o=vec4(pow(c,vec3(1./2.2)),uOver); } }`;
