// 蓮. Every form that was said right is a bud on the water that evening, and opens the morning after. Folded paper, all of them drawn
// at once: how far each is open is worked out where it is drawn, petal by petal.
import * as THREE from "three";
import type { Engine } from "./engine";
import { COMMON, HAZE, PAPER_FRAG } from "./glsl";
import { mix, rgb, type P3, type RGB } from "./kit";

export type Lotus = {
  x: number; z: number; size: number; yaw: number;
  open: number; // 0 a bud, 1 a bowl, 1.3 so wide that it will lose its petals next
  glow: number; // the light within
  c: RGB; // what its petals are at their tips
  up: number; // 0 under the water, 1 on its stalk
  sway: number; // it has been touched
};
export type Pad = { x: number; z: number; size: number; yaw: number; up: number; cup: number; tone: number };

const RINGS = 3, PETALS = 8, LONG = 6; // petals one within the other, in each ring, and folds along one
const HEAD = /* glsl */ `
in vec3 piv; in vec4 nor; in vec4 col; in vec4 aux; in vec4 iAt, iHow, iDye; uniform float uWind;
out vec3 vW; out vec3 vN; out vec4 vC; out vec4 vA; out vec3 vL; out float vK; out float vS;
mat2 R(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
`;
const FLOWER_VERT = /* glsl */ `${HEAD}
uniform float uGlow;
float ss(float a,float b,float x){ x=clamp((x-a)/(b-a),0.,1.); return x*x*(3.-2.*x); }
// A point of a petal: u across it, t along it. As a bud all of them bend in over the middle; open they lean back, the outer ones most.
vec3 petal(float u,float t,float w,float o){
  float k=ss(0.,1.,o*1.45-(2.-w)*.2), wide=max(o-1.,0.);
  float a0=mix(.98-.06*(2.-w), w>1.5?1.72:w>.5?1.3:.86, k)+wide*.6, a1=mix(w>1.5?-2.1:w>.5?-2.:-1.84, w>1.5?-.86:w>.5?-.74:-.5, k);
  float l=w>1.5?1.:w>.5?.99:.9, a=a0+a1*t;
  float r=.05+.022*w+l*(cos(a0)-cos(a))/a1, h=l*(sin(a)-sin(a0))/a1;
  float half_=.345*l*sqrt(t)*(1.-pow(t,3.4)), cup=mix(.6,.42,k);
  vec2 in_=vec2(-cos(a),sin(a));
  r+=in_.x*abs(u)*half_*cup; h+=in_.y*abs(u)*half_*cup;
  return vec3(u*half_,h,r);
}
void main(){
  float kind=piv.z, o=iHow.y, s=iAt.w; vec3 p, n; vec4 c=col; float lamp=0.;
  if(kind<.5){
    float w=piv.y, r1=fract(piv.x*7.31+iHow.w*3.7+w*.37)-.5;
    float oo=max(0.,o*(1.+.07*r1)), k0=ss(0.,.7,o);
    p=petal(position.x,position.y,w,oo);
    vec3 a=petal(nor.x*2.-.001,nor.y*2.,w,oo), b=petal(nor.x*2.+.06,nor.y*2.,w,oo), d=petal(nor.x*2.,nor.y*2.+.06,w,oo);
    n=normalize(cross(d-a,b-a));
    float t=position.y; vec3 tip=iDye.rgb, foot=mix(vec3(1.,.985,.93),tip,.10);
    float k=ss(.1,1.,t+.16*r1); c.rgb=mix(foot,tip,clamp(k*(w>1.5?1.1:w>.5?1.:.86),0.,1.));
    // Deep between them there is less light.
    c.rgb*=mix(w>1.5?.8:.88,1.,ss(0.,.6,t));
    // The outside of a bud is of the darker side of the sheet.
    c.a=clamp(iHow.z*mix(.74-.56*t,.62-.16*t,1.-k0)*(w>1.5?mix(.62,1.,1.-k0):1.),0.,.9); lamp=iHow.z*(.8-.55*t);
    mat2 q=R(piv.x+iHow.x+r1*.09); p.xz=q*p.xz; n.xz=q*n.xz;
  } else if(kind<1.5){
    // What stands in the middle: threads with gold ends round the box of the seeds.
    p=position; float k=ss(.35,.95,o); p.xz*=.5+.5*k; p.y*=.75+.25*k; n=normalize(nor.xyz); c.a=clamp(col.a+iHow.z*.5,0.,.9); p.xz=R(iHow.x)*p.xz; n.xz=R(iHow.x)*n.xz;
  } else {
    // The stalk, down into the water.
    p=position; p.y=mix(-1.4/s,0.,position.y); n=normalize(nor.xyz); c=col;
  }
  float sw=.05*sin(uT*.9+iAt.x*.7+iHow.w*6.)+iDye.a*.22*sin(uT*7.), lift=.52;
  p.y+=lift; vec2 lean=vec2(sw,.03*cos(uT*.7+iAt.z*.5)); float hh=max(p.y+.3,0.);
  p.xz+=lean*hh*hh*.8; p*=1.;
  vec3 w3=iAt.xyz+p*s; vW=w3; vN=n; vC=c; vA=vec4(aux.xy,.03*step(kind,.5),lamp*.8); vL=vec3(position.x*.5+piv.x,position.y,piv.y)*1.6; vK=1.; vS=1e4;
  gl_Position=projectionMatrix*viewMatrix*vec4(w3,1.);
}`;
// A leaf is a round sheet with a slit, folded from the middle out like a fan.
const PAD_VERT = /* glsl */ `${HEAD}
vec3 leaf(float a,float r,float cup,float s){
  float fold=abs(fract(a*2.228)-.5)*2.; // fourteen folds
  float wave=sin(a*3.+s*9.)*.5+sin(a*5.+s*17.)*.32;
  float y=.03*fold*r+cup*r*r*.62+.075*r*r*r*(wave*(1.+2.2*cup)+.55)+.035*pow(r,8.);
  float rr=r*(1.-.24*cup*r);
  return vec3(cos(a)*rr,y,sin(a)*rr);
}
void main(){
  float s=iAt.w, cup=iHow.z; vec3 p,n; vec4 c=col;
  if(piv.z<.5){
    p=leaf(position.x,position.y,cup,iHow.w);
    vec3 a=leaf(nor.x*8.,nor.y*2.,cup,iHow.w), b=leaf(nor.x*8.+.04,nor.y*2.,cup,iHow.w), d=leaf(nor.x*8.,nor.y*2.+.04,cup,iHow.w);
    n=normalize(cross(b-a,d-a)); if(n.y<0.) n=-n;
    c.rgb=mix(col.rgb,iDye.rgb,.62); float t=position.y; c.rgb*=1.12-.3*t*t; c.rgb+=vec3(.16,.17,.05)*smoothstep(.22,0.,t);
    if(cup>.02){ float q=.35*sin(iHow.w*40.); p.yz=R(q)*p.yz; n.yz=R(q)*n.yz; }
  } else { p=position; p.y=mix(-(iHow.y+.6)/s,.02,position.y); n=normalize(nor.xyz); if(iHow.y<.2) p*=0.; }
  p.xz=R(iHow.x)*p.xz; n.xz=R(iHow.x)*n.xz;
  float bob=.035*sin(uT*.8+iAt.x*.4+iAt.z*.3); vec2 lean=vec2(sin(uT*.75+iAt.x*.5),cos(uT*.6+iAt.z*.4))*.05*iHow.y;
  vec3 w3=iAt.xyz+vec3(0.,iHow.y+bob+.07,0.)+p*s; w3.xz+=lean*clamp((w3.y+.5),0.,3.);
  vW=w3; vN=n; vC=c; vA=vec4(aux.xy,piv.z<.5?.025:0.,0.); vL=vec3(p.x,position.y*2.,p.z)*s; vK=1.; vS=1e4;
  gl_Position=projectionMatrix*viewMatrix*vec4(w3,1.);
}`;

// Thin paper on both sides: whichever is seen is lit from where it faces, and some of the light behind it comes through.
const FRAG = PAPER_FRAG.replace("bool leaf=vA.z>.02; if(!leaf&&dot(n,v)<0.) n=-n;", "bool leaf=false; if(dot(n,v)<0.) n=-n;")
  .replace("if(leaf) c+=base*KEY(i).rgb*pow(max(dot(-v,L),0.),3.)*.9;", "c+=base*KEY(i).rgb*(pow(max(dot(-v,L),0.),3.)*.8+.62*max(dot(-n,L),0.));")
  .replace("if(!leaf) base*=1.+edge*.42;", "base*=1.+edge*.2;");

// Sheets given corner by corner, so that every fold is a sharp one.
class Sheets {
  pos: number[] = []; piv: number[] = []; nor: number[] = []; col: number[] = []; aux: number[] = [];
  private put(p: P3, q: P3, n: number[], c: number[], e: number[]) {
    this.pos.push(...p); this.piv.push(...q); this.nor.push(...n, 0); this.col.push(...c); this.aux.push(e[0], e[1], 0, 0);
  }
  // along: only the folds that run along it show, not those across.
  quad(a: P3, b: P3, c: P3, d: P3, q: P3, n: number[], k: RGB, em = 0, along = false) {
    const m = 110 / 255, e = along ? [[0, m / 2], [m, m / 2], [m, m / 2], [0, m / 2]] : [[0, 0], [m, 0], [m, m], [0, m]], v = [a, b, c, d];
    for (const i of [0, 1, 2, 0, 2, 3]) this.put(v[i], q, n, [...k, em], e[i]);
    return this;
  }
  // A thin thing from here to there.
  rod(a: P3, b: P3, r0: number, r1: number, q: P3, k: RGB, em = 0, n = 5) {
    const at = (p: P3, r: number, i: number): P3 => [p[0] + Math.cos((i / n) * 6.283) * r, p[1], p[2] + Math.sin((i / n) * 6.283) * r];
    for (let i = 0; i < n; i++) this.quad(at(a, r0, i), at(a, r0, i + 1), at(b, r1, i + 1), at(b, r1, i), q, [Math.cos(((i + 0.5) / n) * 6.283), 0.1, Math.sin(((i + 0.5) / n) * 6.283)], k, em);
    return this;
  }
  geo(max: number) {
    const g = new THREE.InstancedBufferGeometry(), a = (n: string, v: number[], k: number) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(v), k));
    a("position", this.pos, 3); a("piv", this.piv, 3); a("nor", this.nor, 4); a("col", this.col, 4); a("aux", this.aux, 4);
    for (const n of ["iAt", "iHow", "iDye"]) {
      const b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      b.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, b);
    }
    g.instanceCount = 0;
    return g;
  }
}
const GOLD = rgb(0xf8c84a), POD = rgb(0xb9cf62), STALK = rgb(0x86b46a);
function flower() {
  const s = new Sheets();
  for (let w = 0; w < RINGS; w++) for (let i = 0; i < PETALS; i++) {
    const a = ((i + w * 0.5) / PETALS) * 6.2832;
    for (let j = 0; j < LONG; j++) for (const e of [-1, 0]) {
      const t0 = j / LONG, t1 = (j + 1) / LONG;
      s.quad([e, t0, 0], [e + 1, t0, 0], [e + 1, t1, 0], [e, t1, 0], [a, w, 0], [(e + 0.5) / 2, (t0 + t1) / 4, 0], [1, 1, 1], 0, true);
    }
  }
  // The box of the seeds, flat on top, with its dots; and the threads round it.
  const n = 10, at = (r: number, y: number, i: number): P3 => [Math.cos((i / n) * 6.283) * r, y, Math.sin((i / n) * 6.283) * r];
  for (let i = 0; i < n; i++) {
    const m = ((i + 0.5) / n) * 6.283;
    s.quad(at(0.04, 0.02, i), at(0.04, 0.02, i + 1), at(0.125, 0.25, i + 1), at(0.125, 0.25, i), [0, 0, 1], [Math.cos(m), -0.3, Math.sin(m)], mix(POD, STALK, 0.25));
    s.quad(at(0.125, 0.25, i), at(0.125, 0.25, i + 1), at(0, 0.262, i + 1), at(0, 0.262, i), [0, 0, 1], [0, 1, 0], POD, 0.2);
  }
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.283 + (i % 3) * 0.05, r = 0.2 + 0.05 * (i % 3), h = 0.24 + 0.045 * ((i * 7) % 4), c = Math.cos(a), z = Math.sin(a);
    s.rod([c * 0.07, 0.03, z * 0.07], [c * r, h, z * r], 0.006, 0.006, [0, 0, 1], mix(GOLD, [1, 1, 1], 0.45), 0.1, 3);
    s.rod([c * r, h - 0.01, z * r], [c * r * 1.07, h + 0.055, z * r * 1.07], 0.017, 0.013, [0, 0, 1], GOLD, 0.3, 3);
  }
  s.rod([0, -0.07, 0], [0, 0.045, 0], 0.045, 0.115, [0, 0, 1], STALK, 0, 8);
  s.rod([0, 0, 0], [0, 1, 0], 0.036, 0.032, [0, 0, 2], STALK, 0.3, 7);
  return s;
}
function pad() {
  const s = new Sheets(), N = 28, slit = 0.09;
  for (let i = 0; i < N; i++) {
    const a0 = slit + (i / N) * (6.2832 - 2 * slit), a1 = slit + ((i + 1) / N) * (6.2832 - 2 * slit);
    for (const [r0, r1] of [[0, 0.42], [0.42, 0.78], [0.78, 1]]) s.quad([a0, r0, 0], [a1, r0, 0], [a1, r1, 0], [a0, r1, 0], [0, 0, 0], [(a0 + a1) / 16, (r0 + r1) / 4, 0], i % 2 ? [0.44, 0.66, 0.46] : [0.38, 0.6, 0.43], 0, true);
  }
  s.rod([0, 0, 0], [0, 1, 0], 0.035, 0.03, [0, 0, 1], STALK, 0, 5);
  return s;
}

export class Hasu {
  readonly group = new THREE.Group();
  readonly flowers: Lotus[] = [];
  readonly pads: Pad[] = [];
  private f: THREE.InstancedBufferGeometry;
  private p: THREE.InstancedBufferGeometry;
  private mats: THREE.ShaderMaterial[] = [];
  constructor(e: Engine, private most = 64, private wide = 220) {
    const make = (g: THREE.InstancedBufferGeometry, vert: string) => {
      const m = e.paper({});
      m.vertexShader = COMMON + vert;
      m.fragmentShader = COMMON + HAZE + FRAG;
      this.mats.push(m);
      const q = new THREE.Mesh(g, m);
      q.frustumCulled = false;
      this.group.add(q);
    };
    make((this.f = flower().geo(most)), FLOWER_VERT);
    make((this.p = pad().geo(wide)), PAD_VERT);
  }
  draw() {
    const set = (g: THREE.InstancedBufferGeometry, n: number, f: (i: number) => [number[], number[], number[]]) => {
      const [a, b, c] = ["iAt", "iHow", "iDye"].map((k) => g.getAttribute(k) as THREE.InstancedBufferAttribute);
      for (let i = 0; i < n; i++) { const [x, y, z] = f(i); (a.array as Float32Array).set(x, i * 4); (b.array as Float32Array).set(y, i * 4); (c.array as Float32Array).set(z, i * 4); }
      a.needsUpdate = b.needsUpdate = c.needsUpdate = true;
      g.instanceCount = n;
    };
    set(this.f, Math.min(this.most, this.flowers.length), (i) => { const q = this.flowers[i]; return [[q.x, -1.6 * (1 - q.up), q.z, q.size * (0.4 + 0.6 * q.up)], [q.yaw, q.open, q.glow, (i * 0.381) % 1], [...q.c, q.sway]]; });
    set(this.p, Math.min(this.wide, this.pads.length), (i) => { const q = this.pads[i]; return [[q.x, 0, q.z, q.size], [q.yaw, q.up, q.cup, (i * 0.618) % 1], [...mix(rgb(0x2f7a5e), rgb(0x8fb35a), q.tone), 0]]; });
  }
  destroy() {
    this.group.removeFromParent();
    this.f.dispose(), this.p.dispose();
    this.mats.forEach((m) => m.dispose());
  }
}

