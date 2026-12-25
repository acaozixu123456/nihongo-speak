// 言灵: what is said comes about. The whole ending of the word that has just been made does to the world what it means: 〜ない
// and all the land folds itself away; 〜て and the crane lays a bridge on to what comes next, 〜ていません and there is half a gate;
// 〜ている and windmills turn on the banks, 〜てもいい and doors slide open;
// 〜た and the moment is a photograph that is left behind, 〜なかった and there is nothing on it; 〜たい and the moon is drawn
// near, 〜たくない and it turns away; 〜ます and trees and houses bow; 〜ながら and the crane is two.
// It takes no time of its own: it happens on the way to the next towers and is over before they are read.
import * as THREE from "three";
import type { Bits } from "./crane";
import type { Engine } from "./engine";
import { COMMON, HAZE, PAL_N } from "./glsl";
import type { P3 } from "./kit";
import type { Band } from "./band";
import { Doors, Mills, Site } from "./tokens";
import type { Omen } from "@/lib/verbs-omen";

// What it needs of the world round it.
export type Round = {
  world: (s: number, x: number, y: number) => P3;
  bits: Bits;
  fx: (name: Parameters<Band["fx"]>[0], vol: number, o?: { rate?: number; at?: number }) => void;
  ripple: (x: number, z: number, k: number) => void;
  rest: (secs: number, at: number) => void; // not a sound, for so long
};
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const ease = (k: number) => k * k * (3 - 2 * k);
const h1 = (n: number) => Math.abs(Math.sin(n * 127.1 + 3.7) * 43758.5) % 1;
// Up, held, and down again: from 0 to 1 within a, back within c after b more.
const swell = (t: number, a: number, b: number, c: number) => (t <= 0 ? 0 : t < a ? ease(t / a) : t < a + b ? 1 : t < a + b + c ? 1 - ease((t - a - b) / c) : 0);

// ---- 〜て: the bridge ----
// Planks end to end, first to one side and then to the other, as they lie over an iris pond. Each is folded back on the one
// before it and turns over to lie down as the next.
const PLANK = 2.5, PLANKS = 96;
const PLANK_VERT = /* glsl */ `
in vec3 nor; in vec4 iA; in vec4 iB; out vec3 vW; out vec3 vN; out vec3 vL; out float vG;
// iA: where it begins, and how far it has turned over (0 to 1), and from 1 to 2 how far it has tipped over and out of it; iB: which way it runs (x, z), how long it is, what makes it different
void main(){ vec3 p=position; vec3 n=nor; float al=p.z*iB.z; float k=min(iA.w,1.), a=(1.-k)*3.0-max(iA.w-1.,0.)*1.5;
  // Its posts are let down once it lies.
  float post=step(position.y,-.2); p.y=mix(p.y,-.05-(-.05-p.y)*smoothstep(.75,1.,k),post); if(post>.5) al=p.z*.4;
  float c=cos(a), s=sin(a); vec2 q=vec2(al*c-(p.y+.12)*s,al*s+(p.y+.12)*c); vec2 m=vec2(n.z*c-n.y*s,n.z*s+n.y*c);
  vec3 F=vec3(iB.x,0.,iB.y), R=vec3(-F.z,0.,F.x);
  vW=iA.xyz+R*p.x+F*q.x+vec3(0.,q.y,0.); vN=normalize(R*n.x+F*m.x+vec3(0.,m.y,0.)); vL=vec3(p.x,p.y,al); vG=iB.w; if(k<=0.) vW=vec3(0.,-99.,0.);
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const PLANK_FRAG = /* glsl */ `
in vec3 vW; in vec3 vN; in vec3 vL; in float vG; out vec4 o; uniform float uClip; uniform vec4 uBurst, uBurstC, uStar, uStarC; uniform sampler2D uPaper;
void main(){ if(uClip>.5&&vW.y<-.02) discard; int i=side(vW); vec3 v=uCam-vW; float d=length(v); v/=d; vec3 n=normalize(vN); if(dot(n,v)<0.) n=-n;
  float fib=texture(uPaper,vec2(vL.x*.9+vG*3.,vL.z*.12+vG)).r, two=abs(vL.x); float seam=1.-smoothstep(.0,.03+fwidth(two),two);
  vec3 b=vec3(.62,.095,.045)*(.70+.6*fib)*(.82+.36*fract(vG*7.3)); b*=1.-.6*seam; if(fract(vG*3.7)>.93) b*=vec3(1.5,1.6,1.4);
  // Gold on its edges, which is what is seen of it from afar.
  float ed=min(.9-two,min(vL.z,${PLANK.toFixed(2)}-vL.z)*1.4), g=1.-smoothstep(.05,.05+max(fwidth(ed),.012)*1.5,ed); b=mix(b,vec3(.72,.46,.17),g*.8*step(-.13,vL.y));
  if(vL.y<-.14) b=vec3(.16,.035,.03);
  vec3 L=SUN(i).xyz; float wrap=smoothstep(-.3,1.,dot(n,L)); vec3 c=b*(mix(AGND(i).rgb,ASKY(i).rgb,n.y*.5+.5)*1.15+KEY(i).rgb*wrap*1.1);
  c+=vec3(1.,.72,.36)*KEY(i).rgb*g*pow(max(dot(reflect(-v,n),L),0.),12.)*.8; c+=hazeOf(i,reflect(-v,n))*pow(max(1.-abs(dot(n,v)),0.),4.)*.3;
  vec3 q=uStar.xyz-vW; c+=b*uStarC.rgb*uStar.w*.22/(1.+dot(q,q)*.05); q=uBurst.xyz-vW; c+=b*uBurstC.rgb*uBurst.w*.3/(1.+dot(q,q)*.008);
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
  box(-0.9, 0.9, -0.11, 0, -0.03, 1.03);
  for (const x of [-0.66, 0.66]) box(x - 0.08, x + 0.08, -0.95, -0.2, 0.05, 0.45);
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
// uFrame: how wide the paper is round the picture, across and up, and by how much more below; uHow: how old it is, how bright, how far everything on it has paled away, 0
void main(){ vec2 p=vQ*(1.+uFrame.xy); p.y-=uFrame.z; vec2 e=1.-abs(vec2(p.x,p.y)); vec2 fw=fwidth(p); float in1=clamp(min(e.x/fw.x,e.y/fw.y)+.5,0.,1.);
  vec3 c=texture(uShot,p*.5+.5).rgb; float l=dot(c,vec3(.25,.6,.15)); l=l/(1.+l*.35);
  // Old already: brown, its blacks gone pale, darker towards the corners.
  vec3 s=mix(vec3(.052,.030,.017),vec3(1.12,.80,.47),smoothstep(0.,1.,pow(max(l,0.),.8)*1.08)); s*=.93+.1*H(floor(p*240.)); s*=1.-.3*dot(p,p)*.5;
  c=mix(c,s,uHow.x); vec3 w=vec3(.86,.78,.64)*(1.+.34*uHow.z)*(.94+.06*H(floor(vQ*180.)))*uHow.y; w*=1.-.35*smoothstep(.012,.0,min(e.x,e.y)+.012);
  // There was nothing: it goes out from the middle, and only a brown edge is left on the paper.
  if(uHow.z>0.){ float r=length(p)*.8+(H(floor(p*90.))-.5)*.16, q=smoothstep(uHow.z*1.6,uHow.z*1.6-.45,r); c=mix(c,vec3(1.12,1.0,.80)*(.95+.05*H(floor(p*150.)))*(1.-.10*dot(p,p)),q*.86);
    float cm=step(.05,e.x)*step(.05,e.y)*(step(e.x,.066)*step(e.y,.24)+step(e.y,.066)*step(e.x,.18)); c=mix(c,vec3(.34,.22,.12),min(cm,1.)*q*.8); }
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

export type Act = Omen;
type Print = { t: number; pace: number; side: number; blank: boolean };

export class Koto {
  constructor(private e: Engine, private r: Round) {}
  private now = 0;
  private wasC = 0; // where the glass was
  private act: { name: Act; t: number; pace: number; s: number; big: number; hot: boolean; done?: boolean } | null = null; // hot: begun, now that the glass is out in the open too

  // ---- 〜ない ----
  private none = { on: false, a: -1e9, b: -1e9 }; // up to a everything has folded; up to b it stands again
  get empty() {
    return this.none.on;
  }
  // ---- 〜て ----
  // front: how far it is laid. ruin: up to where it has come down again; gone: when nothing may be left of it.
  private way: { s0: number; front: number; till: number; born: number[]; x: number[]; lost: number[]; tick: number; ruin: number | null; gone: number } | null = null;
  private planks: { mesh: THREE.Mesh; a: THREE.InstancedBufferAttribute; b: THREE.InstancedBufferAttribute } | null = null;
  // ---- 〜た ----
  private print: Print | null = null;
  private paper: { mesh: THREE.Mesh; frame: THREE.Vector4; how: THREE.Vector4; bend: { value: number }; tex: THREE.IUniform } | null = null;
  private rain: { mesh: THREE.Mesh; how: THREE.Vector4 } | null = null;
  private bolt: { mesh: THREE.Mesh; at: THREE.Vector4; run: THREE.Vector2; hit: boolean } | null = null;
  // ---- 〜ば ----
  private whatif = false;
  private spread = 0;
  dip = 0; // how far the crane has come down to the water
  sit = 0; // 〜できない: whether it lies on the water and gets no further, for as long as the next question stands
  private mills: Mills | null = null; // 〜ている
  private doors: Doors | null = null; // 〜てもいい
  private site: Site | null = null; // 〜ていません
  private wasS = 0;
  // ---- 〜ながら ----
  pair = 0; // how far they are apart, 0 to 1
  wind = 0; // 〜られる: how far the crane is thrown about
  might = 0; // 可能: how much greater it has grown, or how small
  show = 0; // and how far it has come up before the glass for it
  push = 0; // 〜なければ: how hard the wind blows from behind
  nod = 0; // 〜ます: how deep it bows

  clear() {
    this.act = null;
    this.none = { on: false, a: -1e9, b: -1e9 };
    this.way = null;
    this.print = null;
    this.pair = this.wind = this.might = this.show = this.push = this.nod = this.dip = this.sit = 0;
    this.mills?.clear();
    this.doors?.clear();
    this.site?.clear();
    if (this.rain) this.rain.mesh.visible = false;
    if (this.bolt) this.bolt.mesh.visible = false;
    this.whatif = false;
    this.spread = 0;
    this.e.u.uIf.value.set(0, 0, 0, 0);
    if (this.planks) this.planks.mesh.visible = false;
    if (this.paper) this.paper.mesh.visible = false;
    this.e.u.uVoid.value.set(-1e9, -1e9);
    this.e.u.uBow.value.set(0, 0, 0, 0);
    this.e.lens.moon = 0;
  }
  // Just before the window: that is the picture to be kept.
  look(name: Act) {
    if ((name !== "ta" && name !== "never") || this.looked) return;
    this.looked = true;
    this.makePaper();
    this.e.snap();
  }
  private looked = false;
  // The window has been torn: only what is to be left behind begins here, while it is still before the eyes.
  tear(name: Act, brisk: boolean) {
    this.look(name);
    this.looked = false;
    if (name !== "ta" && name !== "never") return;
    this.print = { t: 0, pace: brisk ? 1.45 : 1, side: Math.random() < 0.5 ? -1 : 1, blank: name === "never" };
    this.r.fx("tick", 0.5, { rate: 0.7 });
    this.r.fx("tick", 0.4, { rate: 1.1, at: 0.07 });
  }
  // Out in the open. s: where the crane is; till: up to where the way is known; big: 0 to 1.
  begin(name: Act, s: number, till: number, big: number, brisk: boolean) {
    this.act = { name, t: 0, pace: brisk ? 1.5 : 1, s, big, hot: false };
    this.whatif = false;
    this.sit = 0;
    if (name !== "keep") this.mills?.end();
    // What was away comes back first.
    if (this.none.on) (this.back(s), this.r.fx("unfold", 0.5, { rate: 0.8 }));
    if (name === "keep") this.whirl.begin(s, till);
    if (name === "te" || name === "oops") {
      this.makePlanks();
      this.way = { s0: s + 5, front: s + 5, till, born: [], x: [], lost: [], tick: 0, ruin: null, gone: 0 };
    }
  }
  // It has begun: the glass is out from under the eaves.
  private burst(A: NonNullable<Koto["act"]>, s: number) {
    const { name } = A, brisk = A.pace > 1;
    A.hot = true;
    A.s = s;
    if (name === "nai" || name === "spare") {
      this.none = { on: true, a: s, b: -1e9 };
      this.r.fx("fold", 0.7, { rate: 0.62 });
      if (name === "nai") this.r.rest(brisk ? 0.35 : 0.6, brisk ? 0.5 : 0.95);
    }
    if (name === "masu" || name === "please") this.r.fx("unfold", 0.45, { rate: 0.7 });
    if (name === "mada") this.half.begin(s + (brisk ? 54 : 58));
    if (name === "may") this.slide.begin(s, A.pace);
    if (name === "must") (this.r.fx("whoosh", 0.7, { rate: 0.75 }), this.r.fx("whoosh", 0.4, { rate: 1.2, at: 0.12 }));
    if (name === "imp") {
      this.makeBolt();
      this.bolt!.hit = false;
      const [x, , z] = this.r.world(s + (brisk ? 60 : 74), (this.e.u.P.value[16] > 0 ? -1 : 1) * 9, 0);
      this.bolt!.at.set(x, 0, z, 4.6);
      this.r.fx("crackle", 0.5, { rate: 0.8 });
    }
    if (name === "pass") (this.makeRain(), this.r.fx("splash", 0.35, { rate: 1.5 }));
    if (name === "ba") (this.whatif = true), (this.spread = 0);
    if (name === "pot" || name === "unable" || name === "much") this.r.fx("gold", 0.3, { rate: 0.8 });
    if (name === "loath") this.r.fx("whoosh", 0.4, { rate: 0.6 });
  }
  // The next towers are known: the bridge goes on up to them.
  // hold: how far before them the crane will wait.
  until(s: number, hold: number) {
    this.mills?.until(s, hold);
    if (this.way) this.way.till = s;
  }

  // Whatever comes now needs the land as it is.
  back(s: number) {
    this.whatif = false;
    this.sit = 0;
    this.mills?.end();
    if (!this.e.shot) this.print = null;
    if (this.none.on) this.none = { on: false, a: 1e9, b: s - 20 };
    if (this.way && !this.way.gone) this.way.gone = this.now;
  }
  // s: where the crane is, sc: the glass; asked: whether the next question can be read already; roofed: the glass is still in the storey.
  step(dt: number, s: number, sc: number, asked: boolean, roofed: boolean, cam: THREE.PerspectiveCamera, hero: P3) {
    this.now += dt;
    const u = this.e.u, A = this.act;
    if (A && !A.hot && !roofed) this.burst(A, s);
    const t = A?.hot ? (A.t += dt) * A.pace : 0, name = A?.hot ? A.name : null;

    // 〜ない. First the lights go out, on to the horizon; then sheet by sheet it all lies down; and it stays away for one
    // question. 〜なくてもいい: it was going to, but it need not.
    // It runs away from us over the land, so that each thing is seen to go down.
    const N = this.none, fast = Math.max(0, s - this.wasS);
    this.wasS = s;
    if (N.on) N.a = Math.max(N.a + fast, name === "nai" || name === "spare" ? s - 5 + 300 * Math.min(1.4, t / 0.95) : N.a + dt * 200);
    else if (N.b > -1e8 && (N.b += dt * 260 + fast) > s + 520) (N.a = N.b = -1e9);
    if (name === "spare" && N.on && t > 0.62) (this.back(s), this.r.fx("unfold", 0.6, { rate: 1.1 }), (N.on = false));
    u.uVoid.value.set(this.none.a, this.none.b);

    // 〜ます, 〜てください: the crane bows, and all the land with it. 命令: they are blown back. 〜られる: the wind goes through
    // everything, one way; 〜なければ: from behind.
    const B = u.uBow.value, low = name === "masu" || name === "please";
    if (low || name === "imp" || name === "pass" || name === "must") {
      const k = low ? swell(t - 0.18, 0.25, 0.5, 0.55) * 1.15 : name === "imp" ? -0.8 * swell(t, 0.16, 0.12, 1.0) : swell(t, 0.3, 0.8, 0.6) * (0.85 + 0.15 * Math.sin(t * 9)) * (name === "must" ? 1.7 : 1);
      B.set(A!.s + 40 + t * 260, k, name === "pass" ? 1 : name === "must" ? 2 : 0, 0);
    } else B.set(0, 0, 0, 0);
    this.nod = low ? swell(t, 0.22, name === "please" ? 0.5 : 0.3, 0.4) : 0;
    // Whatever lies about is carried along.
    if (name === "must" && t < 1.5 && !asked) {
      const n = dt * 190 * swell(t, 0.12, 0.8, 0.5);
      for (let i = 0; i < n || Math.random() < n - i; i++) {
        const [x, y, z] = this.r.world(sc - 1 + Math.random() * 6, (Math.random() - 0.5) * 16, 0.6 + Math.random() * 9), go = (sc - this.wasC) / Math.max(dt, 1e-3) + 24 + Math.random() * 40;
        this.r.bits.one([x, y, z], [(Math.random() - 0.5) * 7, (Math.random() - 0.35) * 5, -go * 1.25], Math.random() < 0.5 ? [1, 0.93, 0.82] : [1, 0.66, 0.7], 1, (0.8 + Math.random() * 0.7) * (A!.pace > 1 ? 0.5 : 1), 0.12 + Math.random() * 0.2, Math.random() < 0.7 ? 0 : 1);
      }
    }
    // Rained on, it is thrown about.
    this.wind = name === "pass" ? swell(t, 0.25, 0.7, 0.6) : 0;
    if (this.rain) {
      const k = name === "pass" ? swell(t, 0.18, 1.15, 0.7) : 0, m = this.rain;
      m.mesh.visible = k > 0;
      m.how.set(k, 0.5, 0, 0);
      if (k > 0.3 && Math.random() < dt * 60) {
        const [x, , z] = this.r.world(s + 4 + Math.random() * 22, (Math.random() - 0.5) * 11, 0);
        this.r.ripple(x, z, 0.35);
      }
    }
    // Down it comes at one word.
    if (this.bolt) {
      const on = name === "imp" && t < 0.85, b = this.bolt;
      b.mesh.visible = on;
      if (on) b.run.set(clamp(t / 0.11, 0, 1) * 1.02, clamp((t - 0.42) / 0.3, 0, 1) * 1.02);
      if (on && !b.hit && t > 0.1) {
        b.hit = true;
        this.r.fx("boomL", 0.5, { rate: 1.2 });
        for (let i = 0; i < 3; i++) this.r.ripple(b.at.x + (i - 1) * 1.5, b.at.z, 2.4);
        this.r.bits.burst([b.at.x, 0.4, b.at.z], 46, 13, [1, 0.84, 0.5], { life: 1.1, size: 0.22, k: 1.6, v: [0, 9, 0], kind: 1 });
      }
    }
    // 〜ば: the crane touches the water, and from there, ring by ring, it is another country that is seen in it, for as long as
    // the next question stands.
    this.dip = name === "ba" ? swell(t, 0.2, 0.12, 0.5) : 0;
    const [hx, , hz] = this.r.world(s + 17, 0, 0);
    if (this.whatif && t > 0.17 && !this.spread) {
      this.spread = 0.01;
      this.r.fx("splash", 0.4, { rate: 1.3 });
      this.r.fx("gold", 0.25, { rate: 0.6 });
      this.r.ripple(hx, hz, 2.2);
    }
    if (this.spread > 0) this.spread = this.whatif ? Math.min(1, this.spread + (dt * (A?.pace ?? 1)) / 0.95) : Math.max(0, this.spread - dt / 0.6);
    const far = this.spread;
    u.uIf.value.set(hx, hz, far >= 1 ? 1e5 : 16 * far + 320 * far ** 2.3, this.whatif ? 1 - ease(clamp((far - 0.72) / 0.28, 0, 1)) : 0);

    // 〜たい: it is wished for, and there it is. 〜たくない: here it is, and it is sent away.
    this.e.lens.moon = name === "tai" ? swell(t, 0.75, 0.55, 0.6) : name === "loath" ? (t < 0.38 ? 0.8 * ease(t / 0.38) : t < 1 ? 0.8 - 1.8 * ease((t - 0.38) / 0.62) : -swell(t, 0.1, 1.7, 0.7)) : 0;
    if (name === "tai" && this.e.lens.moon > 0.1) {
      const P = u.P.value, d = [P[16], P[17], P[18]], n = dt * 150 * this.e.lens.moon;
      for (let i = 0; i < n || Math.random() < n - i; i++) {
        const [x, y, z] = this.r.world(s + 4 + Math.random() * 26, (Math.random() - 0.5) * 20, 0.4 + Math.random() * 7), v = 34 + Math.random() * 40;
        this.r.bits.one([x, y, z], [d[0] * v, d[1] * v, d[2] * v - 20], [1, 0.82, 0.55], 1, 1 + Math.random() * 0.6, 0.12 + Math.random() * 0.14, Math.random() < 0.6 ? 1 : 3);
      }
    }

    // 可能: it can, and grows with it. It cannot: it was going to, and is smaller than before. Too much of it: and it bursts.
    if (name === "unable") {
      this.might = t < 0.62 ? 0.75 * swell(t, 0.34, 0.1, 0.18) * (1 + 0.1 * Math.sin(t * 60)) : -0.4 * swell(t - 0.62, 0.14, 0.5, 0.4);
      if (t > 0.5 && !A!.done) {
        // And down on to the water with it.
        (A!.done = true), (this.sit = 1);
        this.r.fx("fizz", 0.5, { rate: 0.7 });
        this.r.fx("splash", 0.5, { rate: 1, at: 0.16 });
      }
    } else if (name === "much") {
      const top = asked ? 0.9 : 2;
      this.might = t < 0.5 ? top * ease(t / 0.5) * (1 + 0.05 * Math.sin(t * 70)) : -0.35 * swell(t - 0.5, 0.05, 0.35, 0.4);
    } else this.might = name === "pot" ? swell(t, 0.4, asked ? 0.2 : 0.7, 0.55) : 0;
    // For all to see, as long as nothing is asked yet.
    const show = asked || !(name === "pot" || name === "unable" || name === "much") ? 0 : swell(t, 0.12, name === "pot" ? 0.8 : 1.3, 0.5);
    this.show += (show - this.show) * (1 - Math.exp(-20 * dt));
    this.push = name === "must" ? swell(t, 0.22, asked ? 0.3 : 0.75, 0.6) : 0;

    // 〜ながら: one goes left, the other right, and round each other.
    this.pair = name === "ren" ? swell(t, 0.45, asked ? 0.5 : 1.1, 0.6) : 0;

    this.wasC = sc;
    this.mills?.step(dt, sc);
    this.doors?.step(dt, sc);
    this.site?.step(dt * (A?.pace ?? 1), sc);
    this.bridge(dt, s, sc, hero[0] - this.r.world(-hero[2], 0, 0)[0]);
    this.photo(dt * (asked ? 1.7 : 1), cam);
    if (A && t > 3.4) this.act = null;
  }
  // Too much, and it has burst just now: for the crane to throw off what it was made of.
  get popped() {
    const A = this.act;
    if (A?.name !== "much" || A.done || A.t * A.pace < 0.5) return false;
    return (A.done = true);
  }

  // It lays itself out before us, plank after plank turning over, as far as is known; never faster than one can look.
  private bridge(dt: number, s: number, sc: number, x: number) {
    const w = this.way, M = this.planks;
    if (!w || !M) return;
    // One that will not hold lies there already, and goes from under us.
    const A = this.act;
    if (A?.name === "oops" && w.ruin === null && A.t * A.pace > 0.35) w.ruin = s + 6;
    if (!w.gone) w.front = Math.min(w.till, w.front + dt * (A?.name === "oops" ? 210 : 118));
    while (w.s0 + (w.born.length + 1) * PLANK < w.front && w.born.length < 400) {
      // From where the crane is to the middle of the river.
      const was = w.x.at(-1) ?? clamp(x, -3, 3) * 0.8;
      w.x.push(was + clamp(-was, -0.2, 0.2));
      w.born.push(Math.max(this.now, (w.born.at(-1) ?? 0) + 0.006));
      if (this.now - w.tick > 0.07) (w.tick = this.now), this.r.fx("tick", 0.16, { rate: 0.8 + (w.born.length % 5) * 0.12 });
    }
    if (w.ruin !== null) w.ruin = Math.max(w.ruin + dt * 88, s + 6);
    const first = Math.max(0, Math.floor((sc - 8 - w.s0) / PLANK)), node = (n: number) => this.r.world(w.s0 + n * PLANK, (w.x[n] ?? w.x.at(-1) ?? 0) + [-0.55, 0.55][n & 1], 0.42);
    let k = 0, whole = 0;
    for (let n = first; n < w.born.length && k < PLANKS; n++) {
      const a = node(n), b = node(n + 1), dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), on = clamp((this.now - w.born[n]) / 0.24, 0, 1);
      let y = a[1], turn = on <= 0 ? 0 : Math.max(0.001, 1 - (1 - on) ** 2.2);
      // Down into the water with it.
      if (w.lost[n] === undefined && ((w.ruin !== null && w.s0 + n * PLANK < w.ruin) || (w.gone && this.now > w.gone + 0.012 * (n - first)))) w.lost[n] = this.now + h1(n) * 0.16;
      const f = w.lost[n] === undefined ? 0 : Math.max(0, this.now - w.lost[n]);
      if (f > 0) {
        y -= 9 * f * f;
        turn = 1 + Math.min(1, f * 1.9);
        if (y < -0.1 && y > -0.1 - 18 * f * dt * 1.01 && n % 2 === 0) {
          this.r.ripple((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, 0.8);
          this.r.bits.burst([(a[0] + b[0]) / 2, 0.15, (a[2] + b[2]) / 2], 4, 3, [0.9, 0.95, 1], { life: 0.5, size: 0.09, k: 1.4, v: [0, 5, 0], kind: 0 });
          if (this.now - w.tick > 0.09) (w.tick = this.now), this.r.fx("splash", 0.22, { rate: 0.9 + h1(n) * 0.5 });
        }
        if (y < -3) continue;
      }
      whole++;
      M.a.setXYZW(k, a[0], y, a[2], turn);
      M.b.setXYZW(k++, dx / l, dz / l, l, (n * 0.618) % 1);
      if (!f && on > 0.9 && n % 3 === 0 && w.born[n] + 0.24 > this.now - 0.02) this.r.ripple(b[0], b[2], 0.5);
    }
    M.a.needsUpdate = M.b.needsUpdate = true;
    (M.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = k;
    M.mesh.visible = k > 0;
    if (!whole && w.born.length > 4) this.way = null;
  }
  // At first it is exactly what is seen; then it is a print, and grows old while it falls away onto the water.
  private photo(dt: number, cam: THREE.PerspectiveCamera) {
    const p = this.print, M = this.paper;
    if (!M) return;
    if (!p || !this.e.shot) return void (M.mesh.visible = false);
    const t = (p.t += dt) * p.pace, off = 3.2, h = Math.tan((cam.fov * Math.PI) / 360) * off, w = h * cam.aspect;
    M.tex.value = this.e.shot.texture;
    const a = 1 - (1 - clamp(t / 0.36, 0, 1)) ** 2.4, b = clamp((t - (p.blank ? 0.95 : 0.55)) / 0.75, 0, 1), fall = b * b, size = 0.94 - (p.blank ? 0.66 : 0.5) * a - (p.blank ? 0.04 : 0.1) * b;
    // The paper round it: outside of the picture at first.
    M.frame.set(0.06, 0.06 / Math.max(0.6, cam.aspect ** -1), 0.05, 0);
    M.how.set(ease(clamp((t - 0.05) / (p.blank ? 0.3 : 0.5), 0, 1)), 1, p.blank ? clamp((t - 0.28) / 0.5, 0, 1) : 0, 0);
    M.bend.value = 0.05 * a * h;
    const m = M.mesh, up = (p.blank ? -0.3 : 0.06) * h * a * (1 - fall), side = p.side * ((p.blank ? 0.52 : 0.3) * a + 0.5 * fall) * w;
    const v = new THREE.Vector3(side, up - fall * (1.4 * h), -off - 2.6 * fall).applyMatrix4(cam.matrixWorld);
    // On the water it lies flat, and is left behind.
    v.y = Math.max(v.y, 0.12);
    const q = new THREE.Quaternion().setFromRotationMatrix(cam.matrixWorld).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.25 * fall + 0.1 * a * Math.sin(t * 5), p.side * (0.12 * a + 0.3 * fall), p.side * (-0.09 * a - 0.35 * fall), "YXZ")));
    m.matrixWorld.compose(v, q, new THREE.Vector3(w * size, h * size, 1));
    m.visible = b < 1;
    if (b >= 1) this.print = null;
  }

  private get whirl() {
    return (this.mills ??= new Mills(this.e, this.r.world, this.r.fx));
  }
  private get half() {
    return (this.site ??= new Site(this.e, this.r.fx));
  }
  private get slide() {
    return (this.doors ??= new Doors(this.e, this.r.world, this.r.fx));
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
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 8, 8), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.NoBlending, vertexShader: "precision highp float;" + PRINT_VERT, fragmentShader: "precision highp float;" + PRINT_FRAG, uniforms: { uFrame: { value: frame }, uHow: { value: how }, uBend0: bend, uShot: tex, uClip: this.e.u.uClip } }));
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
    return [this.planks!.mesh, this.paper!.mesh, this.rain!.mesh, this.bolt!.mesh, this.whirl.mesh, this.slide.mesh];
  }
}
