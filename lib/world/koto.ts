// 言灵: what is said comes about. The ending of the word that has just been made does to the world what it means: 〜ない
// and all the land folds itself away; 〜て and a bridge grows on to what comes next; 〜た and the moment is a photograph
// that is left behind; 〜たい and the moon is drawn near; 〜ます and trees and houses bow; 〜ながら and the crane is two.
// It takes no time of its own: it happens on the way to the next towers and is over before they are read.
import * as THREE from "three";
import type { Bits } from "./crane";
import type { Engine } from "./engine";
import { COMMON, HAZE, PAL_N } from "./glsl";
import type { P3 } from "./kit";
import type { Band } from "./band";
import type { FormId } from "@/lib/verbs-model";

// What it needs of the world round it.
export type Round = {
  world: (s: number, x: number, y: number) => P3;
  bits: Bits;
  fx: (name: Parameters<Band["fx"]>[0], vol: number, o?: { rate?: number; at?: number }) => void;
  ripple: (x: number, z: number, k: number) => void;
};
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const ease = (k: number) => k * k * (3 - 2 * k);
// Up, held, and down again: from 0 to 1 within a, back within c after b more.
const swell = (t: number, a: number, b: number, c: number) => (t <= 0 ? 0 : t < a ? ease(t / a) : t < a + b ? 1 : t < a + b + c ? 1 - ease((t - a - b) / c) : 0);

// ---- 〜て: the bridge ----
// Planks end to end, first to one side and then to the other, as they lie over an iris pond. Each is folded back on the one
// before it and turns over to lie down as the next.
const PLANK = 2.9, PLANKS = 72;
const PLANK_VERT = /* glsl */ `
in vec3 nor; in vec4 iA; in vec4 iB; out vec3 vW; out vec3 vN; out vec3 vL; out float vG;
// iA: where it begins, and how far it has turned over (0 to 1); iB: which way it runs (x, z), how long it is, what makes it different
void main(){ vec3 p=position; vec3 n=nor; float al=p.z*iB.z; float k=iA.w, a=(1.-k)*3.0;
  // Its posts are let down once it lies.
  float post=step(position.y,-.2); p.y=mix(p.y,-.05-(-.05-p.y)*smoothstep(.75,1.,k),post); if(post>.5) al=p.z*.4;
  float c=cos(a), s=sin(a); vec2 q=vec2(al*c-(p.y+.12)*s,al*s+(p.y+.12)*c); vec2 m=vec2(n.z*c-n.y*s,n.z*s+n.y*c);
  vec3 F=vec3(iB.x,0.,iB.y), R=vec3(-F.z,0.,F.x);
  vW=iA.xyz+R*p.x+F*q.x+vec3(0.,q.y,0.); vN=normalize(R*n.x+F*m.x+vec3(0.,m.y,0.)); vL=vec3(p.x,p.y,al); vG=iB.w; if(k<=0.) vW=vec3(0.,-99.,0.);
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const PLANK_FRAG = /* glsl */ `
in vec3 vW; in vec3 vN; in vec3 vL; in float vG; out vec4 o; uniform float uClip; uniform vec4 uBurst, uBurstC, uStar, uStarC; uniform sampler2D uPaper;
void main(){ if(uClip>.5&&vW.y<-.02) discard; int i=-vW.z>uDoor?${PAL_N}:0; vec3 v=uCam-vW; float d=length(v); v/=d; vec3 n=normalize(vN); if(dot(n,v)<0.) n=-n;
  float fib=texture(uPaper,vec2(vL.x*.9+vG*3.,vL.z*.12+vG)).r, two=abs(vL.x); float seam=1.-smoothstep(.0,.03+fwidth(two),two);
  vec3 b=vec3(.72,.085,.035)*(.72+.5*fib)*(.86+.28*fract(vG*7.3)); b*=1.-.6*seam;
  // Gold on its edges, which is what is seen of it from afar.
  float ed=min(1.25-two,min(vL.z,${PLANK.toFixed(2)}-vL.z)*1.4), g=1.-smoothstep(.05,.05+max(fwidth(ed),.012)*1.5,ed); b=mix(b,vec3(1.,.62,.20),g*step(-.13,vL.y));
  if(vL.y<-.14) b=vec3(.16,.035,.03);
  vec3 L=SUN(i).xyz; float wrap=smoothstep(-.3,1.,dot(n,L)); vec3 c=b*(mix(AGND(i).rgb,ASKY(i).rgb,n.y*.5+.5)*1.25+KEY(i).rgb*wrap*1.15+LAMP(i).rgb*.16);
  c+=vec3(1.,.62,.2)*g*pow(max(dot(reflect(-v,n),L),0.),8.)*.9; c+=hazeOf(i,reflect(-v,n))*pow(max(1.-abs(dot(n,v)),0.),4.)*.3;
  vec3 q=uStar.xyz-vW; c+=b*uStarC.rgb*uStar.w*1.5/(1.+dot(q,q)*.05); q=uBurst.xyz-vW; c+=b*uBurstC.rgb*uBurst.w/(1.+dot(q,q)*.008);
  o=vec4(mix(c,hazeOf(i,-v),airOf(i,vW,d)),1.); }`;
function plank(): THREE.InstancedBufferGeometry {
  const pos: number[] = [], nor: number[] = [], ix: number[] = [];
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
    const face = (a: P3, b: P3, c: P3, d: P3, n: P3) => {
      const k = pos.length / 3;
      for (const p of [a, b, c, d]) (pos.push(...p), nor.push(...n));
      ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    face([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]);
    face([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
    face([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [-1, 0, 0]);
    face([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]);
    face([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1]);
    face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  };
  box(-1.25, 1.25, -0.13, 0, -0.03, 1.03);
  for (const x of [-0.95, 0.95]) box(x - 0.08, x + 0.08, -0.95, -0.2, 0.05, 0.45);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("nor", new THREE.BufferAttribute(new Float32Array(nor), 3));
  g.setIndex(ix);
  return g;
}

// ---- 〜た: the photograph ----
const PRINT_VERT = /* glsl */ `out vec2 vQ; uniform vec4 uFrame; uniform float uBend0, uClip; void main(){ vQ=position.xy; vec3 p=position; if(uClip>.5){ gl_Position=vec4(9.,9.,9.,1.); return; } p.xy*=1.+uFrame.xy; p.y-=uFrame.z; p.z+=uBend0*(position.x*position.x-.4)+uBend0*.6*position.y*position.y; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.); }`;
const PRINT_FRAG = /* glsl */ `
in vec2 vQ; out vec4 o; uniform sampler2D uShot; uniform vec4 uFrame, uHow; float H(vec2 p){ vec3 q=fract(p.xyx*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
// uFrame: how wide the paper is round the picture, across and up, and by how much more below; uHow: how old it is, how bright, how far it is gone, 0
void main(){ vec2 p=vQ*(1.+uFrame.xy); p.y-=uFrame.z; vec2 e=1.-abs(vec2(p.x,p.y)); vec2 fw=fwidth(p); float in1=clamp(min(e.x/fw.x,e.y/fw.y)+.5,0.,1.);
  vec3 c=texture(uShot,p*.5+.5).rgb; float l=dot(c,vec3(.25,.6,.15)); l=l/(1.+l*.35);
  // Old already: brown, its blacks gone pale, darker towards the corners.
  vec3 s=mix(vec3(.052,.030,.017),vec3(1.12,.80,.47),smoothstep(0.,1.,pow(max(l,0.),.8)*1.08)); s*=.93+.1*H(floor(p*240.)); s*=1.-.3*dot(p,p)*.5;
  c=mix(c,s,uHow.x); vec3 w=vec3(.86,.78,.64)*(.94+.06*H(floor(vQ*180.)))*uHow.y; w*=1.-.35*smoothstep(.012,.0,min(e.x,e.y)+.012);
  o=vec4(mix(w,c*mix(1.,uHow.y,uHow.x*.4),in1),1.); }`;

// ---- 〜られる: rained on ----
const RAIN_VERT = /* glsl */ `
in vec4 seed; uniform vec4 uRain; uniform vec3 uCam; out vec2 vQ; out float vA;
// uRain: how hard, how far it is blown sideways, 0, 0
void main(){ vQ=position.xy; vA=0.; if(uRain.x<=0.||seed.w>uRain.x+.05){ gl_Position=vec4(9.,9.,9.,1.); return; }
  vec3 box=vec3(26.,22.,34.); vec3 p=vec3(seed.x,seed.y-uT*(1.5+seed.w*.5),seed.z)*box; p.x+=uT*uRain.y*9.;
  vec3 c=vec3(uCam.x,uCam.y,uCam.z-box.z*.5-1.5); p=mod(p-c+box*.5,box)-box*.5+c;
  vec4 a=viewMatrix*vec4(p,1.), b=viewMatrix*vec4(p+vec3(-uRain.y*.55,1.5+seed.w,0.),1.); vec4 v=mix(a,b,position.y*.5+.5); vec2 d=normalize(b.xy-a.xy+1e-5); v.xy+=vec2(-d.y,d.x)*position.x*.011*(1.+(-v.z)*.08);
  vA=smoothstep(1.5,4.,-v.z)*smoothstep(0.,.3,uRain.x)*(p.y>0.?1.:0.); gl_Position=projectionMatrix*v; }`;
const RAIN_FRAG = /* glsl */ `in vec2 vQ; in float vA; out vec4 o; void main(){ float a=(1.-vQ.x*vQ.x)*smoothstep(1.,-.6,vQ.y)*vA*.5; o=vec4((ASKY(0).rgb*1.6+KEY(0).rgb*.7+.12)*a,a*.35); }`;
// ---- 命令: a stroke of paper lightning ----
const BOLT_VERT = /* glsl */ `in float down; in vec3 nor; uniform vec4 uAt; out float vD; out vec3 vN; out vec3 vW; void main(){ vD=down; vN=nor; vW=position*uAt.w+uAt.xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const BOLT_FRAG = /* glsl */ `in float vD; in vec3 vN; in vec3 vW; out vec4 o; uniform vec2 uRun; void main(){ if(vD>uRun.x||vD<uRun.y) discard; float k=vN.x>0.?1.:.42; float head=exp(-abs(vD-uRun.x)*14.); o=vec4(vec3(1.,.62,.20)*k*1.5+vec3(1.,.9,.7)*head*2.5,1.); }`;
function zigzag(): THREE.BufferGeometry {
  // As it hangs from the ropes of a shrine: a strip of paper cut and folded, each leaf a step lower to the other side.
  const pos: number[] = [], nor: number[] = [], down: number[] = [], N = 7;
  let x = 0;
  for (let i = 0; i < N; i++) {
    const y0 = (N - i) * 1, y1 = y0 - 1.32, s = i % 2 ? 1 : -1, w = 0.2 + 0.05 * (N - i), x1 = x + s * 0.62, z0 = s * 0.12, z1 = -s * 0.12;
    const a: P3 = [x - w, y0, z0], b: P3 = [x + w, y0, z0], c: P3 = [x1 + w * 0.9, y1, z1], d: P3 = [x1 - w * 0.9, y1, z1];
    for (const p of [a, b, c, a, c, d]) (pos.push(...p), nor.push(s, 0, 0), down.push(1 - (p[1] + 0.32) / (N + 0.32)));
    x = x1 - s * 0.16;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("nor", new THREE.BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute("down", new THREE.BufferAttribute(new Float32Array(down), 1));
  return g;
}

export type Act = FormId;
type Print = { t: number; pace: number; side: number; y: number; wet: boolean };

export class Koto {
  constructor(private e: Engine, private r: Round) {}
  private now = 0;
  private act: { name: Act; t: number; pace: number; s: number; big: number } | null = null;

  // ---- 〜ない ----
  private none = { on: false, a: -1e9, b: -1e9 }; // up to a everything has folded; up to b it stands again
  get empty() {
    return this.none.on;
  }
  // ---- 〜て ----
  private way: { s0: number; n: number; till: number; born: number[]; tick: number } | null = null;
  private planks: { mesh: THREE.Mesh; a: THREE.InstancedBufferAttribute; b: THREE.InstancedBufferAttribute } | null = null;
  // ---- 〜た ----
  private print: Print | null = null;
  private paper: { mesh: THREE.Mesh; frame: THREE.Vector4; how: THREE.Vector4; bend: { value: number }; tex: THREE.IUniform } | null = null;
  private rain: { mesh: THREE.Mesh; how: THREE.Vector4 } | null = null;
  private bolt: { mesh: THREE.Mesh; at: THREE.Vector4; run: THREE.Vector2; hit: boolean } | null = null;
  // ---- 〜ば ----
  private whatif = false;
  private mirage = 0;
  // ---- 〜ながら ----
  pair = 0; // how far they are apart, 0 to 1
  wind = 0; // 〜られる: how far the crane is thrown about
  might = 0; // 〜られる, 可能: how much greater it has grown

  clear() {
    this.act = null;
    this.none = { on: false, a: -1e9, b: -1e9 };
    this.way = null;
    this.print = null;
    this.pair = this.wind = this.might = 0;
    if (this.rain) this.rain.mesh.visible = false;
    if (this.bolt) this.bolt.mesh.visible = false;
    this.whatif = false;
    this.e.lens.other = this.mirage = 0;
    if (this.planks) this.planks.mesh.visible = false;
    if (this.paper) this.paper.mesh.visible = false;
    this.e.u.uVoid.value.set(-1e9, -1e9);
    this.e.u.uBow.value.set(0, 0, 0, 0);
    this.e.lens.moon = 0;
  }
  // Just before the window: that is the picture to be kept.
  look(name: Act) {
    if (name !== "ta" || this.looked) return;
    this.looked = true;
    this.makePaper();
    this.e.snap();
  }
  private looked = false;
  // The window has been torn: only what is to be left behind begins here, while it is still before the eyes.
  tear(name: Act, brisk: boolean) {
    this.look(name);
    this.looked = false;
    if (name !== "ta") return;
    this.print = { t: 0, pace: brisk ? 1.45 : 1, side: Math.random() < 0.5 ? -1 : 1, y: 0, wet: false };
    this.r.fx("tick", 0.5, { rate: 0.7 });
    this.r.fx("tick", 0.4, { rate: 1.1, at: 0.07 });
  }
  // Out in the open. s: where the crane is; till: up to where the way is known; big: 0 to 1.
  begin(name: Act, s: number, till: number, big: number, brisk: boolean) {
    const pace = brisk ? 1.5 : 1;
    this.act = { name, t: 0, pace, s, big };
    // What was away comes back first.
    if (this.none.on) (this.back(s), this.r.fx("unfold", 0.5, { rate: 0.8 }));
    if (name === "te") {
      this.makePlanks();
      this.way = { s0: s + 5, n: 0, till, born: [], tick: 0 };
    }
    if (name === "nai") this.r.fx("fold", 0.7, { rate: 0.62 });
    if (name === "masu") this.r.fx("unfold", 0.45, { rate: 0.7 });
    if (name === "imp") {
      this.makeBolt();
      this.bolt!.hit = false;
      const [x, , z] = this.r.world(s + (brisk ? 60 : 74), (this.e.u.P.value[16] > 0 ? -1 : 1) * 9, 0);
      this.bolt!.at.set(x, 0, z, 4.6);
      this.r.fx("crackle", 0.5, { rate: 0.8 });
    }
    if (name === "pass") (this.makeRain(), this.r.fx("splash", 0.35, { rate: 1.5 }));
    this.whatif = name === "ba";
    if (name === "ba") this.r.fx("gold", 0.18, { rate: 0.6 });
    if (name === "pot") this.r.fx("gold", 0.3, { rate: 0.8 });
  }
  // The next towers are known: the bridge goes on up to them. gap: where it must not lie.
  until(s: number) {
    if (this.way) this.way.till = s;
  }

  // Whatever comes now needs the land as it is.
  back(s: number) {
    this.whatif = false;
    if (!this.e.shot) this.print = null;
    if (this.none.on) this.none = { on: false, a: 1e9, b: s - 20 };
  }
  // s: where the crane is, sc: the glass; asked: whether the next question stands already.
  step(dt: number, s: number, sc: number, asked: boolean, cam: THREE.PerspectiveCamera) {
    this.now += dt;
    const u = this.e.u, A = this.act, t = A ? (A.t += dt) * A.pace : 0;

    // 〜ない. From where we are to the horizon it all lies down, sheet by sheet; and stays away for one question.
    const N = this.none;
    if (A?.name === "nai" && N.b < -1e8 && !N.on && N.a < -1e8) (N.on = true), (N.a = s - 30);
    if (N.on) N.a += dt * 190 * (A?.name === "nai" ? A.pace : 1);
    else if (N.b > -1e8 && (N.b += dt * 260) > s + 520) (N.a = N.b = -1e9);
    u.uVoid.value.set(N.a, N.b);

    // 〜ます: they bow as we come by. 命令: they are blown back. 〜られる: the wind goes through everything, one way.
    const B = u.uBow.value;
    if (A && (A.name === "masu" || A.name === "imp" || A.name === "pass")) {
      const k = A.name === "masu" ? swell(t, 0.25, 0.45, 0.55) : A.name === "imp" ? -0.8 * swell(t, 0.16, 0.12, 1.0) : swell(t, 0.35, 0.8, 0.6) * (0.85 + 0.15 * Math.sin(t * 9));
      B.set(A.s + 40 + t * 260, k, A.name === "pass" ? 1 : 0, 0);
    } else B.set(0, 0, 0, 0);
    // Rained on, it is thrown about.
    this.wind = A?.name === "pass" ? swell(t, 0.25, 0.7, 0.6) : 0;
    if (this.rain) {
      const k = A?.name === "pass" ? swell(t, 0.18, 1.15, 0.7) : 0, m = this.rain;
      m.mesh.visible = k > 0;
      m.how.set(k, 0.5, 0, 0);
      if (k > 0.3 && Math.random() < dt * 60) {
        const [x, , z] = this.r.world(s + 4 + Math.random() * 22, (Math.random() - 0.5) * 11, 0);
        this.r.ripple(x, z, 0.35);
      }
    }
    // Down it comes at one word.
    if (this.bolt) {
      const on = A?.name === "imp" && t < 0.85, b = this.bolt;
      b.mesh.visible = on;
      if (on) b.run.set(clamp(t / 0.11, 0, 1) * 1.02, clamp((t - 0.42) / 0.3, 0, 1) * 1.02);
      if (on && !b.hit && t > 0.1) {
        b.hit = true;
        this.r.fx("boomL", 0.5, { rate: 1.2 });
        for (let i = 0; i < 3; i++) this.r.ripple(b.at.x + (i - 1) * 1.5, b.at.z, 2.4);
        this.r.bits.burst([b.at.x, 0.4, b.at.z], 46, 13, [1, 0.84, 0.5], { life: 1.1, size: 0.22, k: 1.6, v: [0, 9, 0], kind: 1 });
      }
    }
    // 〜ば: in the water it is another country, for as long as the next question stands.
    this.mirage = clamp(this.mirage + (this.whatif ? dt / 0.75 : -dt / 0.6), 0, 1);
    this.e.lens.other = ease(this.mirage);

    // 〜たい: it is wished for, and there it is.
    this.e.lens.moon = A?.name === "tai" ? swell(t, 0.75, 0.55, 0.6) : 0;
    if (A?.name === "tai" && this.e.lens.moon > 0.1) {
      const P = u.P.value, d = [P[16], P[17], P[18]], n = dt * 150 * this.e.lens.moon;
      for (let i = 0; i < n || Math.random() < n - i; i++) {
        const [x, y, z] = this.r.world(s + 4 + Math.random() * 26, (Math.random() - 0.5) * 20, 0.4 + Math.random() * 7), v = 34 + Math.random() * 40;
        this.r.bits.one([x, y, z], [d[0] * v, d[1] * v, d[2] * v - 20], [1, 0.82, 0.55], 1, 1 + Math.random() * 0.6, 0.12 + Math.random() * 0.14, Math.random() < 0.6 ? 1 : 3);
      }
    }

    // 可能: it can, and grows with it.
    this.might = A?.name === "pot" ? swell(t, 0.4, asked ? 0.2 : 0.7, 0.55) : 0;

    // 〜ながら: one goes left, the other right, and round each other.
    this.pair = A?.name === "ren" ? swell(t, 0.45, asked ? 0.5 : 1.1, 0.6) : 0;

    this.bridge(s, sc);
    this.photo(dt * (asked ? 1.7 : 1), cam);
    if (A && t > 3.4) this.act = null;
  }

  private bridge(s: number, sc: number) {
    const w = this.way, M = this.planks;
    if (!w || !M) return;
    // It runs ahead of us, but never on into what is not known yet.
    const front = Math.min(w.till, w.s0 + (this.now - (w.born[0] ?? this.now)) * 125 + PLANK);
    if (!w.born.length) w.born.push(this.now);
    while (w.s0 + w.born.length * PLANK < front && w.born.length < 400) {
      w.born.push(Math.max(this.now, w.born[w.born.length - 1] + 0.004));
      if (this.now - w.tick > 0.07) (w.tick = this.now), this.r.fx("tick", 0.16, { rate: 0.8 + (w.born.length % 5) * 0.12 });
    }
    const first = Math.max(0, Math.floor((sc - 8 - w.s0) / PLANK)), node = (n: number) => this.r.world(w.s0 + n * PLANK, [-0.75, 0.75][n & 1], 0.42);
    let k = 0;
    for (let n = first; n < w.born.length && k < PLANKS; n++) {
      const a = node(n), b = node(n + 1), dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), on = clamp((this.now - w.born[n]) / 0.24, 0, 1);
      M.a.setXYZW(k, a[0], a[1], a[2], on <= 0 ? 0 : Math.max(0.001, 1 - (1 - on) ** 2.2));
      M.b.setXYZW(k++, dx / l, dz / l, l, (n * 0.618) % 1);
      if (on > 0.9 && n % 3 === 0 && w.born[n] + 0.24 > this.now - 0.02) this.r.ripple(b[0], b[2], 0.5);
    }
    M.a.needsUpdate = M.b.needsUpdate = true;
    (M.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = k;
    M.mesh.visible = k > 0;
    if (!k && w.born.length > 4) this.way = null;
  }
  // At first it is exactly what is seen; then it is a print, and grows old while it falls away onto the water.
  private photo(dt: number, cam: THREE.PerspectiveCamera) {
    const p = this.print, M = this.paper;
    if (!M) return;
    if (!p || !this.e.shot) return void (M.mesh.visible = false);
    const t = (p.t += dt) * p.pace, off = 3.2, h = Math.tan((cam.fov * Math.PI) / 360) * off, w = h * cam.aspect;
    M.tex.value = this.e.shot.texture;
    const a = 1 - (1 - clamp(t / 0.36, 0, 1)) ** 2.4, b = clamp((t - 0.55) / 0.75, 0, 1), fall = b * b, size = 0.94 - 0.5 * a - 0.1 * b;
    // The paper round it: outside of the picture at first.
    M.frame.set(0.06, 0.06 / Math.max(0.6, cam.aspect ** -1), 0.05, 0);
    M.how.set(ease(clamp((t - 0.05) / 0.5, 0, 1)), 1, 0, 0);
    M.bend.value = 0.05 * a * h;
    const m = M.mesh, up = 0.06 * h * a * (1 - fall), side = p.side * (0.3 * a + 0.5 * fall) * w;
    const v = new THREE.Vector3(side, up - fall * (1.4 * h), -off - 2.6 * fall).applyMatrix4(cam.matrixWorld);
    // On the water it lies flat, and is left behind.
    v.y = Math.max(v.y, 0.12);
    const q = new THREE.Quaternion().setFromRotationMatrix(cam.matrixWorld).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.25 * fall + 0.1 * a * Math.sin(t * 5), p.side * (0.12 * a + 0.3 * fall), p.side * (-0.09 * a - 0.35 * fall), "YXZ")));
    m.matrixWorld.compose(v, q, new THREE.Vector3(w * size, h * size, 1));
    m.visible = b < 1;
    if (b >= 1) this.print = null;
  }

  private makeRain() {
    if (this.rain) return;
    const g = new THREE.InstancedBufferGeometry(), n = 520, how = new THREE.Vector4();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute("seed", new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map(() => Math.random()), 4));
    g.instanceCount = n;
    const mesh = new THREE.Mesh(g, this.e.glow(RAIN_VERT, RAIN_FRAG, { uRain: { value: how } }));
    mesh.frustumCulled = mesh.visible = false;
    mesh.renderOrder = 72;
    this.e.scene.add(mesh);
    this.rain = { mesh, how };
  }
  private makeBolt() {
    if (this.bolt) return;
    const at = new THREE.Vector4(), run = new THREE.Vector2();
    const mesh = new THREE.Mesh(zigzag(), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: COMMON + BOLT_VERT, fragmentShader: COMMON + BOLT_FRAG, uniforms: { ...this.e.u, uAt: { value: at }, uRun: { value: run } } }));
    mesh.frustumCulled = mesh.visible = false;
    this.e.scene.add(mesh);
    this.bolt = { mesh, at, run, hit: false };
  }
  private makePlanks() {
    if (this.planks) return;
    const g = plank(), a = new THREE.InstancedBufferAttribute(new Float32Array(PLANKS * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(PLANKS * 4), 4);
    a.setUsage(THREE.DynamicDrawUsage);
    b.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("iA", a);
    g.setAttribute("iB", b);
    g.instanceCount = 0;
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: COMMON + PLANK_VERT, fragmentShader: COMMON + HAZE + PLANK_FRAG, uniforms: { ...this.e.u } }));
    mesh.frustumCulled = false;
    this.e.scene.add(mesh);
    this.planks = { mesh, a, b };
  }
  private makePaper() {
    if (this.paper) return;
    const frame = new THREE.Vector4(), how = new THREE.Vector4(0, 1, 0, 0), bend = { value: 0 }, tex = { value: null as THREE.Texture | null };
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 8, 8), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, vertexShader: "precision highp float;" + PRINT_VERT, fragmentShader: "precision highp float;" + PRINT_FRAG, uniforms: { uFrame: { value: frame }, uHow: { value: how }, uBend0: bend, uShot: tex, uClip: this.e.u.uClip } }));
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false;
    mesh.renderOrder = 90;
    mesh.visible = false;
    this.e.scene.add(mesh);
    this.paper = { mesh, frame, how, bend, tex };
  }
  // Drawn once beforehand, so that nothing halts when it is first wanted.
  warm(): THREE.Object3D[] {
    this.makePlanks();
    this.makePaper();
    this.makeRain();
    this.makeBolt();
    return [this.planks!.mesh, this.paper!.mesh, this.rain!.mesh, this.bolt!.mesh];
  }
}
