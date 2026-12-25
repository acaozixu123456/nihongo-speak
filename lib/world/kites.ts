// 連凧: the word that has been made so far flies along behind the crane, a kite to each kana on one string, each piece of
// it of its own paper. It is let out once we are through a window, and drawn in again before the next ones.
import * as THREE from "three";
import type { Engine } from "./engine";
import { COMMON, HAZE, PAL_N } from "./glsl";
import type { P3, RGB } from "./kit";

export type Kana = { ch: string; part: number };
// The papers: the verb itself vermilion, then what has been put on, one after the other.
export const PAPERS: RGB[] = [[0.80, 0.10, 0.045], [0.05, 0.13, 0.52], [0.03, 0.34, 0.20], [0.33, 0.07, 0.47], [0.72, 0.36, 0.03]];
const MAX = 16, CELL = 256;
const near = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
const ease = (k: number) => k * k * (3 - 2 * k);
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export class Kites {
  readonly mesh: THREE.Mesh;
  private geo = new THREE.InstancedBufferGeometry();
  private a: Record<"iAt" | "iR" | "iU" | "iC", THREE.InstancedBufferAttribute>;
  private cv = document.createElement("canvas");
  private tex: THREE.CanvasTexture;
  private word: (Kana & { born: number })[] = [];
  private out = 0; // how far the string is let out
  private now = 0;
  private gap = 0.5;
  private torn = -9; // since when the kana of the window just gone through flies along
  constructor(e: Engine) {
    const W = 6, H = 4, pos: number[] = [], ix: number[] = [];
    for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) pos.push(-1 + (2 * i) / W, -1 + (2 * j) / H, 0);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) (ix.push(j * (W + 1) + i, j * (W + 1) + i + 1, (j + 1) * (W + 1) + i), ix.push(j * (W + 1) + i + 1, (j + 1) * (W + 1) + i + 1, (j + 1) * (W + 1) + i));
    this.geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
    this.geo.setIndex(ix);
    const mk = (n: string) => {
      const b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4 * 4), 4);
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
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: COMMON + VERT, fragmentShader: COMMON + HAZE + FRAG, uniforms: { ...e.u, uKana: { value: this.tex } } }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.geo.instanceCount = 0;
  }
  // The kana of a window, whole, while the paper round it goes to pieces: the last cell of the picture is its own.
  tear(ch: string) {
    this.torn = this.now;
    this.write([], ch);
  }
  // What stays of it stays where it is; the rest is new.
  set(word: Kana[]) {
    let k = 0;
    this.word = word.slice(0, MAX - 1).map((w, i) => {
      const was = this.word[i];
      return was && was.ch === w.ch && was.part === w.part ? was : { ...w, born: this.now + 0.12 + 0.07 * k++ };
    });
    this.write(this.word.map((w) => w.ch), this.kana);
  }
  private kana = "";
  private write(word: string[], kana: string) {
    this.kana = kana;
    const g = this.cv.getContext("2d")!;
    g.fillStyle = "#000";
    g.fillRect(0, 0, CELL * 4, CELL * 4);
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `800 ${CELL * 0.82}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Noto Serif CJK JP",serif`;
    if (!word.length) word = this.word.map((w) => w.ch);
    [...word, ...Array<string>(MAX - 1 - word.length).fill(""), kana].forEach((ch, i) => {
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
  // from: where the string is tied; first: how far from there the first of them is; head: which way it flies; eye: where it is looked at from; room: how far to the right
  // of it the picture goes there, in metres; wide: how much the wind takes it to the side, for all of it to be read.
  step(dt: number, on: boolean, o: { from: P3; first: number; head: number; eye: P3; room: number; wide: number; fast: number }) {
    this.now += dt;
    this.out = near(this.out, on && this.any ? 1 : 0, on ? 3.2 : 9, dt);
    if (on && this.out > 0.995) this.out = 1;
    const whole = this.now - this.torn, flies = !!this.kana && whole < 1.1;
    this.mesh.visible = (this.any && this.out > 0.02) || flies;
    if (!this.mesh.visible) return void (this.geo.instanceCount = 0);
    const N = Math.max(1, this.word.length), w = o.wide, t = this.now;
    this.gap = near(this.gap, clamp((o.room - o.first) / N, 0.2, 0.6), 4, dt);
    const gap = this.gap, L0 = o.first + gap * 0.5, len = (L0 + gap * N) * ease(this.out), size = gap * 0.47;
    // The string, a little at a time: away behind, more and more to the right, in a wave that runs down it.
    const ch = Math.cos(o.head), sh = Math.sin(o.head), D = 0.08, at = (l: number): P3 => {
      let x = 0, y = 0, z = 0;
      for (let q = 0; q < l; q += D) {
        const d = Math.min(D, l - q), k = clamp(q / 1.6, 0, 1), a = 0.5 + (0.62 + 0.3 * w) * k + Math.sin(q * 1.5 - t * 2.1) * 0.16, b = (0.10 * w - 0.16 * (1 - w)) * k + Math.sin(q * 1.9 - t * 2.6) * (0.2 + 0.12 * o.fast) * k;
        x += Math.sin(a) * Math.cos(b) * d;
        y += Math.sin(b) * d;
        z += Math.cos(a) * Math.cos(b) * d;
      }
      return [o.from[0] + x * ch - z * sh, o.from[1] + y, o.from[2] + x * sh + z * ch];
    };
    let n = 0;
    const put = (p: P3, size: number, r: THREE.Vector3, kind: number, u: THREE.Vector3, cell: number, c: RGB, glow: number) => {
      this.a.iAt.setXYZW(n, p[0], p[1], p[2], size);
      this.a.iR.setXYZW(n, r.x, r.y, r.z, kind);
      this.a.iU.setXYZW(n, u.x, u.y, u.z, cell);
      this.a.iC.setXYZW(n, c[0], c[1], c[2], glow);
      n++;
    };
    const R = new THREE.Vector3(), U = new THREE.Vector3(), F = new THREE.Vector3(), T = new THREE.Vector3(), M = new THREE.Vector3();
    let was = o.from;
    this.middle = at(len * 0.5);
    if (flies) {
      // Ahead of the crane and above it, and at last down to where the kites are.
      const k = ease(clamp((whole - 0.62) / 0.42, 0, 1)), s = (0.86 + 0.3 * Math.exp(-whole * 7)) * Math.min(1, whole * 14 + 0.3) * (1 - 0.74 * k);
      F.set(o.eye[0] - o.from[0], o.eye[1] - o.from[1], o.eye[2] - o.from[2]).normalize();
      R.set(F.z, 0, -F.x).normalize();
      U.crossVectors(F, R).normalize();
      const q = Math.sin(whole * 9) * 0.13 * Math.exp(-whole * 1.5), r = R.clone().multiplyScalar(Math.cos(q)).addScaledVector(U, Math.sin(q)), u = U.clone().multiplyScalar(Math.cos(q)).addScaledVector(R, -Math.sin(q));
      put([o.from[0] + 0.9 * k, o.from[1] + (0.45 + s) * (1 - k), o.from[2]], s, r, 3, u, MAX - 1, [1, 0.72, 0.26], 1 - k);
    }
    if (this.out > 0.02) this.word.forEach((k, i) => {
      const l = Math.min(len, L0 + gap * i), p = at(l), q = at(l + 0.1), age = (t - k.born) / 0.42;
      const grown = age <= 0 ? 0 : age >= 1 ? 1 : 1 - Math.pow(2, -9 * age) * Math.cos(age * 9), s = size * grown * clamp((this.out - 0.15) * 3, 0, 1);
      // Each looks at us, and leans with the string.
      F.set(o.eye[0] - p[0], o.eye[1] - p[1], o.eye[2] - p[2]).normalize();
      T.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize();
      R.set(F.z, 0, -F.x).normalize();
      R.lerp(T.addScaledVector(F, -T.dot(F) * 0.55), 0.42).normalize();
      U.crossVectors(F, R).normalize();
      F.crossVectors(R, U);
      M.set(p[0] - was[0], p[1] - was[1], p[2] - was[2]);
      const long = M.length();
      if (long > 0.01) {
        const up = new THREE.Vector3().crossVectors(new THREE.Vector3(o.eye[0] - p[0], o.eye[1] - p[1], o.eye[2] - p[2]).normalize(), M).normalize().multiplyScalar(0.011);
        put([(p[0] + was[0]) / 2 - F.x * 0.03, (p[1] + was[1]) / 2 - F.y * 0.03, (p[2] + was[2]) / 2 - F.z * 0.03], 1, M.multiplyScalar(0.5), 1, up, 0, [0.9, 0.8, 0.6], 0);
      }
      was = p;
      if (s < 0.004) return;
      const c = PAPERS[k.part % PAPERS.length], fresh = age < 0 ? 0 : Math.max(0, 1 - age * 0.35);
      put(p, s, R.clone(), 0, U.clone(), i, c, 0.25 + fresh);
      // Its tail.
      put([p[0] - U.x * s * 1.1, p[1] - U.y * s * 1.1, p[2] - U.z * s * 1.1], s, R.clone(), 2, U.clone(), i, c, 0.25 + fresh * 0.6);
    });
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
  // Before all the beams of the hall.
  if(k>2.5) gl_Position.z=-.92*gl_Position.w; }`;
const FRAG = /* glsl */ `
in vec2 vQ; in vec3 vW; in vec3 vN; flat in vec4 vC; flat in vec2 vK; out vec4 o; uniform sampler2D uKana, uPaper; uniform float uClip;
void main(){ if(uClip>.5&&vW.y<0.) discard; int i=-vW.z>uDoor?${PAL_N}:0; vec3 v=uCam-vW; float dist=length(v); v/=dist; vec3 n=normalize(vN); if(dot(n,v)<0.) n=-n;
  vec3 L=SUN(i).xyz; float nl=dot(n,L); vec3 light=mix(AGND(i).rgb,ASKY(i).rgb,n.y*.5+.5)*1.15+KEY(i).rgb*(.35+.65*max(nl,0.)+.6*max(-nl,0.)); vec3 c, cream=vec3(.98,.90,.74);
  if(vK.x<.5){ vec2 a=abs(vQ); float ed=min(1.-a.x,1.-a.y-.13*a.x*a.x); if(ed<0.) discard; float w=fwidth(ed)+1e-4;
    vec2 u=vQ*vec2(.92,1.12)*.60+.5, cell=vec2(mod(vK.y,4.),floor(vK.y/4.)); float ink=texture(uKana,(cell+clamp(u,.01,.99))/4.).r;
    float rim=smoothstep(.055-w,.055+w,ed)*(1.-smoothstep(.115-w,.115+w,ed)), rib=max(1.-smoothstep(.0,.05,abs(vQ.x)),1.-smoothstep(.0,.06,abs(vQ.y-.42)));
    float fib=texture(uPaper,vQ*.21+vK.y*.17).r; c=vC.rgb*(.80+.42*fib)*(1.-.20*rib); c=mix(c,cream,max(rim*.85,ink)); }
  else if(vK.x>2.5){ // The middle of the window's paper, torn out round its kana, with the light of the room still in it.
    vec2 a=abs(vQ); float r=max(a.x,a.y), th=atan(vQ.y,vQ.x), ed=.90-.10*vn(vec2(th*2.6+9.,3.))-.05*vn(vec2(th*9.,1.))-mix(r,length(vQ),.35); if(ed<0.) discard;
    vec2 u=vQ*.56+.5, cell=vec2(mod(vK.y,4.),floor(vK.y/4.)); float ink=textureLod(uKana,(cell+clamp(u,.01,.99))/4.,.6).r;
    c=mix(vec3(1.12,.92,.60),vec3(1.30,1.16,.86),1.-dot(vQ,vQ)*.5)*(.90+.2*texture(uPaper,vQ*.3).r); c=mix(c,vec3(1.5,1.1,.55),1.-smoothstep(0.,.07,ed)); c=mix(c,vec3(.035,.025,.03),smoothstep(.35,.6,ink)); o=vec4(c,1.); return; }
  else if(vK.x<1.5) c=cream*.8;
  else c=mix(vC.rgb,cream,step(.5,fract(vQ.y*2.2+.2)))*.92;
  // Thin paper with the light behind it, and a little of its own.
  c=c*(light*.62+vec3(.40,.37,.34)*(1.+vC.w)); c=mix(c,hazeOf(i,-v),airOf(i,vW,dist)*.5); o=vec4(c,1.); }`;
