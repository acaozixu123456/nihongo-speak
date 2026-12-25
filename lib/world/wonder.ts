// What the sky does for an answer: never the same thing twice running, and larger the longer the run. A flock out of
// the tower, lanterns let go from the shore, koi over the river, a tunnel of petals, falling stars, or for once
// nothing at all. Everything is worked out on the chip from when it began; here only where, and which.
import * as THREE from "three";
import { Cranes, newBird, type Bird, type Bits } from "./crane";
import type { DriftKind, Engine } from "./engine";
import { toGeo } from "./geo";
import { COMMON, DRIFT_FRAG, HAZE, PAL_N } from "./glsl";
import { Mesher, rgb, rng, STILL, type P3, type RGB } from "./kit";
import type { Band } from "./band";

export type WonderName = "flock" | "lanterns" | "koi" | "storm" | "stars" | "still" | "fire";

// What it needs of the world round it.
export type Around = {
  world: (s: number, x: number, y: number) => P3;
  bits: Bits;
  fx: (name: Parameters<Band["fx"]>[0], vol: number, o?: { rate?: number; at?: number }) => void;
  ripple: (x: number, z: number, k: number) => void;
  puff: (p: P3, v: P3, life: number, size: number) => void;
};
export type Begin = {
  s: number; // where along the way
  x: number;
  y: number;
  moon: number; // which way the light hangs, sideways for each metre on
  high: boolean; // clouds below, not water
  kind: DriftKind;
  big: number; // 0 to 1
};

// ---- Lanterns ----
const LANTERN_VERT = /* glsl */ `
in float h; in vec4 seed; uniform vec4 uGo, uHow; uniform float uAloof; out vec3 vW; out float vH; out float vA1; flat out vec4 vR;
// uGo: from where, since when, how many of them (0 to 1), how brightly; uHow: over clouds, how wide the shore is, where the next towers stand, how far they have made room
void main(){
  vR=seed; vH=h; vA1=atan(position.z,position.x); vW=vec3(0.);
  float t=uGo.y-seed.z*.9+.1; if(t<=0.||seed.w>uGo.z){ gl_Position=vec4(9.,9.,9.,1.); return; }
  float sd=seed.x<.5?-1.:1., o=fract(seed.x*2.); float s=uGo.x+26.+seed.y*seed.y*140.;
  // Most from the shore, a few set down on the water; opened first, then let go.
  float x=sd*(o<.22?2.6+o*16.:7.5+o*uHow.y); float up=max(t-.25,0.), rise=(3.4+seed.y*2.6)*(up-(1.-exp(-2.4*up))/2.4)+.1*up*up;
  float room=uHow.w*smoothstep(-70.,-55.,s-uHow.z)*smoothstep(16.,8.,s-uHow.z); x=mix(x,sd*(13.+o*8.),room*step(abs(x),13.+o*8.));
  float open=smoothstep(0.,.35,t); float z=-s-up*1.2;
  vec3 p=position*(1.05+seed.w*.75)*vec3(open,.25+.75*open,open);
  float a=sin(uT*.9+seed.y*40.)*.13; p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;
  vec3 c=vec3(x+wayX(z)+sin(uT*.5+seed.y*50.)*.5*min(up,2.),(uHow.x>.5?-3.:.25)+rise,z);
  // Seen from high up none of them comes before the glass.
  p*=mix(1.,smoothstep(24.,46.,length((viewMatrix*vec4(c,1.)).xyz)),uAloof);
  vW=c+p; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const LANTERN_FRAG = /* glsl */ `
in vec3 vW; in float vH; in float vA1; flat in vec4 vR; out vec4 o; uniform vec4 uGo; uniform float uClip;
void main(){ if(uClip>.5&&vW.y<-.02) discard; int i=-vW.z>uDoor?${PAL_N}:0; float d=distance(vW,uCam);
  // Brightest just over the flame, and darker where the paper is glued to its ribs.
  float rib=abs(fract(vA1*1.2732+.5)-.5)*2.; float r=smoothstep(.0,.16+fwidth(rib),1.-rib); float hoop=smoothstep(.0,.05,vH)*smoothstep(0.,.04,abs(vH-.52));
  float fl=.9+.1*sin(uT*9.+vR.y*60.)*sin(uT*5.3+vR.z*40.);
  vec3 hue=mix(vec3(1.,.42,.12),vec3(1.,.30,.20),step(.7,fract(vR.w*7.))); hue=mix(hue,vec3(1.,.52,.2),step(.6,fract(vR.w*13.))*.6);
  vec3 c=hue*(.42+1.5*exp(-vH*2.8))*fl*(.5+.5*r)*(.6+.4*hoop); c+=vec3(1.,.74,.36)*exp(-vH*9.)*1.5; c*=uGo.w;
  c=mix(c,hazeOf(i,normalize(vW-uCam)),airOf(i,vW,d*.7)); o=vec4(c,1.); }`;

// ---- Koi ----
const KOI_VERT = /* glsl */ `
in vec4 nor; in vec4 aux; in vec4 col; uniform mat4 uPose; uniform vec4 uSwim; out vec3 vW; out vec3 vN; out vec3 vL; out vec4 vA; out vec4 vC;
// uSwim: where in the stroke, how strong, how far it is bowed, 0
void main(){ vec3 p=position; vec3 n=nor.xyz; float z=p.z/6.5; float k=smoothstep(-1.3,1.7,z); float a=uSwim.x-z*2.1;
  if(aux.z>.02){ float w=aux.z*2.; p+=n*sin(uT*8.+p.z*1.3+p.y*1.1)*.16*w; if(abs(position.x)>1.2) p.y+=(abs(position.x)-1.2)*sin(uSwim.x*1.3)*.34; }
  float off=sin(a)*k*k*uSwim.y, sl=-cos(a)*2.1/6.5*k*k*uSwim.y; p.x+=off; n.xz=mat2(1.,-sl,sl,1.)*n.xz;
  p.y-=uSwim.z*z*z*(z>0.?1.5:.8); n.yz=mat2(1.,uSwim.z*z*.4,-uSwim.z*z*.4,1.)*n.yz;
  vL=position; vA=aux; vC=col; vec4 w=uPose*vec4(p,1.); vW=w.xyz; vN=normalize(mat3(uPose)*n); gl_Position=projectionMatrix*viewMatrix*w; }`;
const KOI_FRAG = /* glsl */ `
in vec3 vW; in vec3 vN; in vec3 vL; in vec4 vA; in vec4 vC; out vec4 o; uniform float uClip; uniform vec4 uDye; uniform vec4 uBurst, uBurstC, uStar, uStarC; uniform sampler2D uPaper;
// Scales, each lying over the one behind it: how far from the middle of the one we are on.
float scale(vec2 p){ float r0=floor((p.x-.5)/.3)+1.; for(int k=0;k<4;k++){ float r=r0+float(k), y=mod(r,2.)*.5; float d=length(vec2(p.x-r*.3,p.y-y-floor(p.y-y+.5))); if(d<.5) return d; } return .5; }
void main(){ if(uClip>.5&&vW.y<-.02) discard; int i=-vW.z>uDoor?${PAL_N}:0; vec3 v=uCam-vW; float dist=length(v); v/=dist; vec3 n=normalize(vN); if(dot(n,v)<0.) n=-n;
  bool fin=vC.a>.3&&vC.a<.8; float top=smoothstep(-.5,.15,vL.y); vec3 w=vec3(.96,.90,.80), gold=vec3(1.,.66,.20); float shine=0.; vec3 b;
  float fib=texture(uPaper,vL.zy*.24+vL.x*.1).r;
  if(!fin){
    float a=fbm(vec2(vL.z*.36+uDye.w,vL.x*.34+vL.y*.2)+3.); float e=fwidth(a)+.004; float red=smoothstep(.485-e,.485+e,a)*top;
    float q=fbm(vec2(vL.z*.62+9.-uDye.w,vL.x*.6+vL.y*.4)); float e2=fwidth(q)+.004; float ink=smoothstep(.63-e2,.63+e2,q)*top;
    b=mix(w,uDye.rgb,red); b=mix(b,vec3(.03,.03,.06),ink*.92);
    if(vL.z>-4.3){ vec2 p=vec2(vL.z*1.5,atan(vL.x,vL.y+.2)*2.7); float d=scale(p), f=fwidth(p.x)+.01; float ln=smoothstep(.36-f,.42,d)*(1.-smoothstep(.10,.30,f)); shine=ln*(.35+.65*top); b*=1.-.28*smoothstep(.1,.42,d)*(1.-smoothstep(.10,.30,f)); }
  } else { float t=vC.r; b=mix(mix(w,uDye.rgb,.75),w,smoothstep(.05,.75,t)); shine=smoothstep(.90,1.,t)*.9; }
  b*=.86+fib*.3; b=mix(b,gold,shine*.8);
  float ed; vec2 e=vA.xy*255.; if(e.x<127.){ vec2 u=e/110.; vec2 fw=fwidth(u)+1e-5; vec2 m=min(u,1.-u)/fw; ed=min(m.x,m.y);} else { vec2 u=(e-145.)/110.; float w1=1.-u.x-u.y; ed=min(min(u.x/(fwidth(u.x)+1e-5),u.y/(fwidth(u.y)+1e-5)),w1/(fwidth(w1)+1e-5)); }
  b*=1.+(1.-smoothstep(.2,1.5,ed))*.35*exp(-dist*.012);
  vec3 L=SUN(i).xyz; float nl=dot(n,L), wrap=smoothstep(-.35,1.,nl); vec3 c=b*b*(mix(AGND(i).rgb,ASKY(i).rgb,n.y*.5+.5)*1.5+KEY(i).rgb*wrap*1.3+vec3(1.,.62,.34)*.22);
  if(fin) c+=b*b*KEY(i).rgb*pow(max(dot(-v,L),0.),2.)*1.4;
  // Wet all over.
  float sp=pow(max(dot(reflect(-v,n),L),0.),22.); c+=(KEY(i).rgb+.2)*sp*(1.2+shine*3.)+gold*shine*pow(max(dot(reflect(-v,n),normalize(L+vec3(0.,.8,.6))),0.),6.)*.9;
  float fr=pow(max(1.-abs(dot(n,v)),0.),3.); c+=hazeOf(i,reflect(-v,n))*fr*.55;
  vec3 q=uStar.xyz-vW; c+=b*b*uStarC.rgb*uStar.w*1.4/(1.+dot(q,q)*.03); q=uBurst.xyz-vW; c+=b*b*uBurstC.rgb*uBurst.w/(1.+dot(q,q)*.006);
  if(vC.a>.8) c=mix(vec3(.01),vec3(1.),sp);
  o=vec4(mix(c,hazeOf(i,-v),airOf(i,vW,dist*.75)),1.); }`;

// ---- The tunnel of petals ----
const STORM_VERT = /* glsl */ `
in vec4 seed; uniform vec4 uGo, uKind; uniform float uSize; out vec2 vQ; out vec4 vC; out vec3 vW; out float vF;
// uGo: where we are, since when, how thick, how long it lasts
void main(){ vQ=position.xy; vC=vec4(0.); vW=vec3(0.); vF=1.; float t=uGo.y; if(seed.w>uGo.z||t<=0.){ gl_Position=vec4(9.,9.,9.,1.); return; }
  // Two arms wound round the way, drawn tight at first and then thrown wide.
  float q=fract(seed.x-t*(.10+.05*seed.z)), arm=seed.y<.5?0.:3.1416, k=smoothstep(0.,.8,t); float s=uGo.x-1.+q*46.;
  float th=arm+q*8.5+t*2.3+(seed.z-.5)*1.5, r=mix(1.,3.1+3.4*fract(seed.y*2.)+q*3.,k)*(1.+.12*sin(t*2.+q*20.));
  float z=-s; vec3 p=vec3(wayX(z)+cos(th)*r*1.08,5.2+sin(th)*r*1.05,z); p.y=max(p.y,.15+seed.z*.3); vW=p;
  vec4 v=viewMatrix*vec4(p,1.); float d=-v.z, sz=uSize*(.7+seed.z*.8);
  if(uKind.x<.5||(uKind.x>1.5&&uKind.x<2.5)){ float a=uT*(2.4+seed.x*3.)+seed.y*40.,e=uT*(1.9+seed.z*2.6)+seed.x*40.; float ca=cos(a),sa=sin(a),ce=cos(e),se=sin(e);
    vec3 g=vec3(position.x*sz,position.y*sz*1.25,0.); g=vec3(g.x*ca,g.y,g.x*sa); g=vec3(g.x,g.y*ce-g.z*se,g.y*se+g.z*ce); v.xyz+=g; vF=abs(ce*ca)*.6+.5; }
  else v.xy+=position.xy*sz;
  vC=vec4(1.); vC.a=smoothstep(2.4,6.,d)*smoothstep(0.,.12,q)*smoothstep(1.,.86,q)*smoothstep(0.,.3,t)*smoothstep(uGo.w,uGo.w-1.2,t); gl_Position=projectionMatrix*v; }`;

const rand = Math.random, ease = (k: number) => k * k * (3 - 2 * k);
const DYES: { c: number; at: number }[] = [{ c: 0xd8330f, at: 0 }, { c: 0xf0a020, at: 5.3 }, { c: 0x2a4fae, at: 11.7 }, { c: 0xd8330f, at: 17.9 }];

// A koi thirteen metres long, folded; its nose towards -z.
function koi(): THREE.BufferGeometry {
  const m = new Mesher(rng(8));
  m.obj(0, 0, 0, 0, STILL);
  m.foot = 0;
  m.jitter = 0;
  // z, half width, back, belly
  const sec: [number, number, number, number][] = [[-6.35, 0.42, 0.1, -0.38], [-5.8, 0.86, 0.55, -0.78], [-4.8, 1.24, 1.05, -1.12], [-3.4, 1.5, 1.45, -1.42], [-1.6, 1.56, 1.66, -1.52], [0.4, 1.34, 1.55, -1.34], [2.2, 0.98, 1.22, -0.98], [3.8, 0.62, 0.84, -0.66], [5.0, 0.36, 0.62, -0.5], [5.8, 0.2, 0.62, -0.56]];
  const ring = ([z, w, t, b]: (typeof sec)[number]): P3[] => [[0, t, z], [w * 0.56, t * 0.84, z], [w * 0.94, t * 0.34, z], [w * 0.98, b * 0.18, z], [w * 0.74, b * 0.68, z], [w * 0.3, b * 0.97, z], [-w * 0.3, b * 0.97, z], [-w * 0.74, b * 0.68, z], [-w * 0.98, b * 0.18, z], [-w * 0.94, t * 0.34, z], [-w * 0.56, t * 0.84, z]];
  const rs = sec.map(ring), N = 11;
  m.color([0, 0, 0]);
  for (let i = 0; i + 1 < rs.length; i++)
    for (let k = 0; k < N; k++) {
      const [a, b, c, d] = [rs[i][k], rs[i][(k + 1) % N], rs[i + 1][(k + 1) % N], rs[i + 1][k]];
      if ((i + k) % 2) m.tri(a, b, c).tri(a, c, d);
      else m.tri(a, b, d).tri(b, c, d);
    }
  const nose: P3 = [0, -0.16, -6.72];
  for (let k = 0; k < N; k++) (m.tri(nose, rs[0][(k + 1) % N], rs[0][k]), m.tri(rs[rs.length - 1][k], rs[rs.length - 1][(k + 1) % N], [0, 0.03, 6.1]));
  // A fin is a sheet pleated like a fan: out from a line on the body to a rounded edge.
  const fan = (a: P3, b: P3, ta: P3, tb: P3, n: number, side: P3, bulge = 0.16, notch = 0) => {
    const at = (p: P3, q: P3, k: number): P3 => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
    const row = (i: number) => {
      const k = i / n, r = at(a, b, k), t = at(ta, tb, k), out = 1 + bulge * Math.sin(Math.PI * k) - notch * Math.sin(Math.PI * k), f = (i % 2 ? 1 : -1) * 0.075;
      const tip: P3 = [r[0] + (t[0] - r[0]) * out + side[0] * f, r[1] + (t[1] - r[1]) * out + side[1] * f, r[2] + (t[2] - r[2]) * out + side[2] * f];
      return [r, at(r, tip, 0.5), tip] as P3[];
    };
    m.sway = 0.5;
    m.color([1, 1, 1], 0.5);
    for (let i = 0; i < n; i++) {
      const p = row(i), q = row(i + 1);
      m.quad(p[0], q[0], q[1], p[1], [0.02, 0.02, 0.5, 0.5]).quad(p[1], q[1], q[2], p[2], [0.5, 0.5, 1, 1]);
    }
    m.sway = 0;
  };
  fan([0, 0.6, 5.5], [0, 0.05, 5.95], [0, 3.5, 9.7], [0, 0.35, 8.7], 7, [1, 0, 0], 0.1);
  fan([0, 0.02, 5.95], [0, -0.55, 5.5], [0, -0.25, 8.6], [0, -2.9, 9.2], 7, [1, 0, 0], 0.1);
  fan([0, 1.52, -2.7], [0, 1.2, 2.1], [0, 3.3, -0.7], [0, 2.1, 3.5], 9, [1, 0, 0], 0.12);
  fan([0, -0.95, 2.6], [0, -0.7, 3.7], [0, -2.2, 3.8], [0, -1.5, 5.1], 4, [1, 0, 0]);
  for (const s of [1, -1]) {
    fan([s * 1.32, -0.62, -3.9], [s * 1.3, -0.95, -2.7], [s * 4.3, -1.5, -3.0], [s * 2.5, -1.85, -0.3], 7, [0, 1, 0], 0.2);
    fan([s * 0.86, -1.18, 0.0], [s * 0.7, -1.1, 0.9], [s * 2.3, -2.2, 1.3], [s * 1.3, -2.1, 2.5], 4, [0, 1, 0], 0.16);
    m.color([0, 0, 0], 1).push().turn(s * 0.96, 0.16, -5.45).lump(0, 0, 0, 0.17, 0.17, 0, 1).pop();
    // What hangs at the corners of its mouth.
    m.color([0.4, 0.4, 0.4], 0.5).stick([s * 0.4, -0.3, -6.25], [s * 0.85, -0.75, -6.0], 0.05, 0.035, 4).stick([s * 0.85, -0.75, -6.0], [s * 1.25, -1.3, -5.3], 0.035, 0.01, 4);
  }
  return toGeo(m.raw());
}

type Koi = { mesh: THREE.Mesh; pose: THREE.IUniform<THREE.Matrix4>; swim: THREE.IUniform<THREE.Vector4>; dye: THREE.IUniform<THREE.Vector4>; leap: { t: number; T: number; s: number; x: number; to: number; h: number; long: number; in: boolean; out: boolean; size: number; high: boolean } | null };

const FLOCK = 23;
export class Wonders {
  private lanterns: { mesh: THREE.Mesh; go: THREE.Vector4; how: THREE.Vector4 } | null = null;
  private storm: { mesh: THREE.Mesh; go: THREE.Vector4; kind: THREE.IUniform<THREE.Vector4>; tint: THREE.IUniform<THREE.Vector3>; size: THREE.IUniform<number>; amt: THREE.IUniform<number> } | null = null;
  private fish: Koi[] = [];
  private cranes: Cranes | null = null;
  private birds: { b: Bird; t: number; v: P3; at: P3; lane: P3; late: number }[] = [];
  private flown: { t: number; s: number; moon: number; eye: number } | null = null;
  constructor(private e: Engine, private round: Around) {}

  // ---- Begin ----
  flock(o: Begin) {
    if (!this.cranes) {
      const c = document.createElement("canvas"), S = 128;
      c.width = c.height = S * 2;
      const g = c.getContext("2d")!;
      [["#fffdf6", "#e2482a"], ["#fff8ea", "#e9b44c"], ["#fdf6ff", "#c9364a"], ["#fffdf6", "#e9b44c"]].forEach(([paper, band], i) => {
        const x = (i % 2) * S, y = (i >> 1) * S;
        g.fillStyle = paper;
        g.fillRect(x, y, S, S);
        g.fillStyle = band;
        g.fillRect(x, y, S, 7);
        g.fillRect(x, y + S - 7, S, 7);
      });
      const t = new THREE.CanvasTexture(c);
      this.e.scene.add((this.cranes = new Cranes(this.e, FLOCK, t, 2)).mesh);
    }
    const n = 2 * Math.round(6 + o.big * 5) + 1;
    this.flown = { t: 0, s: o.s, moon: o.moon, eye: 0 };
    this.birds = Array.from({ length: n }, (_, i) => {
      const side = i % 2 ? 1 : -1, r = Math.ceil(i / 2);
      return {
        b: newBird({ size: 0.01, cell: i % 4, beat: rand() * 6, tint: [1, 0.9, 0.7], glow: 0.2 }),
        t: 0, late: r * 0.035 + rand() * 0.12, v: [0, 0, 0], at: [side * (3.8 + rand() * 4) + o.x, rand() * 2.8 - 0.4 + o.y, 3 + rand() * 7], // up from either side of the crane, which stays free
        // Behind the first of them, in two lines.
        lane: [side * r * 2.05 + (rand() - 0.5) * 0.6, 0.9 + r * 0.34 + (rand() - 0.5) * 0.9, -r * 0.95 + (rand() - 0.5) * 0.7],
      };
    });
    this.round.fx("flap", 0.7, { rate: 1.1 });
    [0.1, 0.22, 0.36, 0.55].forEach((at, i) => this.round.fx("flap", 0.4 - i * 0.06, { rate: 1.2 + i * 0.12, at }));
  }
  letGo(o: Begin) {
    const w = (this.lanterns ??= this.makeLanterns());
    w.go.set(o.s, 0, 0.45 + o.big * 0.55, 1);
    w.how.set(o.high ? 1 : 0, o.high ? 26 : 9, 0, 0);
    w.mesh.visible = true;
  }
  over(o: Begin, n = 1) {
    while (this.fish.length < Math.max(2, n)) this.fish.push(this.makeKoi());
    const first = rand() < 0.5 ? 1 : -1, k0 = Math.floor(rand() * DYES.length);
    for (let i = 0; i < n; i++) {
      const f = this.fish[i], side = i % 2 ? -first : first, d = DYES[(k0 + i) % DYES.length], c = rgb(d.c);
      f.dye.value.set(c[0], c[1], c[2], d.at);
      f.leap = { t: -i * 0.42, T: 1.9 + i * 0.12, s: o.s + i * 9, x: side * (n > 1 ? 7.6 : 6.6), to: -side * (n > 1 ? 7.2 : 6), h: 8.6 + i * 1.6, long: 13, in: false, out: false, size: 1.05 + o.big * 0.3, high: o.high };
    }
  }
  wind(o: Begin) {
    const w = (this.storm ??= this.makeStorm());
    const [k, t, z] = ({ petal: [0, [1.2, 0.72, 0.82], 0.3], firefly: [1, [0.62, 1, 0.24], 0.5], maple: [2, [1.2, 0.2, 0.05], 0.46], snow: [3, [1, 1, 1.05], 0.13], none: [1, [0.8, 0.84, 1.3], 0.42] } as Record<DriftKind, [number, RGB, number]>)[o.kind];
    w.kind.value.set(k, 0, 0, 0);
    w.tint.value.set(...t);
    w.size.value = z;
    w.amt.value = 1;
    w.go.set(o.s, 0, 0.5 + o.big * 0.5, 3.4);
    w.mesh.visible = true;
    this.round.fx("gust", 0.7, { rate: 1.1 });
  }

  readonly aloof = { value: 0 }; // 1: the glass is high up, and has them round it
  hurry = false; // something greater is to come: under with it
  // A koi is in the air, or about to be.
  get leaps() {
    return this.fish.some((f) => f.leap);
  }
  // ---- Go on ----
  // dim: 1 while the next question stands there, and nothing else may be bright.
  step(dt: number, s: number, eye: number, tower: number | null, dim: number) {
    const w = this.lanterns, m = this.storm;
    if (w?.mesh.visible) {
      w.go.y += dt;
      w.go.w = (1 - 0.5 * dim) * (1 - ease(Math.min(1, Math.max(0, (w.go.y - 9) / 3))));
      // They keep to the shores where the next towers stand.
      if (tower !== null && w.how.z !== tower) (w.how.z = tower), (w.how.w = 0);
      w.how.w = tower === null ? Math.max(0, w.how.w - dt) : Math.min(1, w.how.w + dt * 2.2);
      if (w.go.y > 12 || s > w.go.x + 175) w.mesh.visible = false;
    }
    if (m?.mesh.visible) {
      m.go.x = s;
      m.go.y += dt * (dim > 0.5 && m.go.y > 1.5 ? 1.8 : 1);
      // It has died down before the next windows can be read.
      if (tower !== null && tower - s < 95) m.amt.value *= Math.exp(-dt * 6);
      if (m.go.y > m.go.w || m.amt.value < 0.01) m.mesh.visible = false;
    }
    // With windows ahead whoever has not come up yet stays below.
    if (tower !== null) this.fish.forEach((f) => f.leap && f.leap.t < 0 && (f.leap = null));
    this.fish.forEach((f) => this.leaping(f, dt * (this.hurry || (tower !== null && tower - s < 110) ? 1.9 : 1), s));
    this.flying(dt, s, eye);
  }
  // Everything away at once, for another page.
  clear() {
    if (this.lanterns) this.lanterns.mesh.visible = false;
    if (this.storm) this.storm.mesh.visible = false;
    this.fish.forEach((f) => ((f.leap = null), (f.mesh.visible = false)));
    this.flown = null;
    this.cranes?.draw([]);
  }

  private flying(dt: number, s: number, eye: number) {
    const f = this.flown;
    if (!f || !this.cranes) return;
    f.t += dt;
    const out: Bird[] = [];
    // The leader keeps just ahead of us, wings all about, and then runs on and up, across the light.
    f.eye = f.t < 1.6 ? eye : f.eye;
    const climb = Math.max(0, f.t - 1.15), off = 20 * (1 - Math.exp(-2.6 * f.t)) + 12 * climb * climb + 5 * climb, lead = (f.s = Math.max(f.s, s)) + off;
    for (const q of this.birds) {
      q.t = f.t - q.late;
      if (q.t <= 0) continue;
      const k = ease(Math.min(1, q.t / 0.95)), far = off;
      const ts = lead + q.lane[2], tx = q.lane[0] * (1 + climb * 0.35) + f.moon * Math.max(0, far - 13) * 1.2, ty = Math.max(eye, f.eye) + q.lane[1] + 3.4 * climb + 3.4 * climb * climb;
      const S = f.s + q.at[2] + (ts - f.s - q.at[2]) * k, x = q.at[0] + (tx - q.at[0]) * k + Math.sin(q.t * 2.2 + q.late * 60) * 0.3, y = q.at[1] + (ty - q.at[1]) * k + Math.sin(q.t * 3 + q.late * 80) * 0.22;
      const [X, Y, Z] = this.round.world(S, x, y), b = q.b, d = Math.max(dt, 1e-4);
      if (q.v[2]) {
        const vx = (X - b.x) / d, vy = (Y - b.y) / d, vz = Math.min(-1, (Z - b.z) / d);
        b.yaw += (Math.atan2(vx, -vz) * -1 - b.yaw) * Math.min(1, dt * 8);
        b.pitch += (Math.atan2(vy, -vz) - b.pitch) * Math.min(1, dt * 6);
        b.roll += (Math.max(-0.8, Math.min(0.8, -vx * 0.04)) - b.roll) * Math.min(1, dt * 6);
      }
      q.v[2] = 1;
      b.x = X;
      b.y = Y;
      b.z = Z;
      b.beat += dt * (13 - 5 * k);
      b.size = (1.1 + (q.late * 7 % 0.3)) * ease(Math.min(1, q.t / 0.25));
      b.glow = 0.5 * (1 - k) + 0.12;
      out.push(b);
    }
    this.cranes.draw(out);
    if (f.t > 5.2) {
      this.flown = null;
      this.cranes.draw([]);
    }
  }

  private leaping(f: Koi, dt: number, s: number) {
    const L = f.leap;
    if (!L) return;
    L.t += dt;
    const u = L.t / L.T, r = this.round;
    f.mesh.visible = u > 0 && u < 1;
    if (u <= 0) return;
    if (u >= 1) return void (f.leap = null);
    // It is as long as a house: it keeps so far ahead that no fin ever comes near the glass.
    L.s = Math.max(L.s, s + 23 + L.size * 7 - L.long * u);
    const low = -5.2, at = (q: number): P3 => r.world(L.s + L.long * q, L.x + (L.to - L.x) * q, low + (L.h - low) * 4 * q * (1 - q));
    const p = at(u), q = at(Math.min(1, u + 0.02)), vx = q[0] - p[0], vy = q[1] - p[1], vz = q[2] - p[2];
    const yaw = Math.atan2(-vx, -vz), pitch = Math.atan2(vy, Math.hypot(vx, vz));
    f.pose.value.makeRotationFromEuler(new THREE.Euler(pitch, yaw, Math.sin(u * 3.1416) * (L.to > L.x ? -0.5 : 0.5), "YXZ")).scale(new THREE.Vector3(L.size, L.size, L.size)).setPosition(p[0], p[1], p[2]);
    f.swim.value.set(L.t * 9.5, 0.85, 0.75 * Math.sin(u * 3.1416), 0);
    // Water where it comes out, off its tail, and where it goes in.
    const nose = p[1] + Math.sin(pitch) * 6.6 * L.size, tail = p[1] - Math.sin(pitch) * 6.6 * L.size;
    const splash = (k: number) => {
      const z = p[2], x = p[0];
      if (!L.high) r.ripple(x, z, 1.5);
      for (let i = 0; i < (L.high ? 0 : 46 * k); i++) {
        const a = rand() * 6.28, v = 3 + rand() * 6;
        r.bits.one([x + Math.cos(a) * 1.3, 0.1, z + Math.sin(a) * 1.3], [Math.cos(a) * v * 0.6, 5 + rand() * 9, Math.sin(a) * v * 0.6], [0.8, 0.9, 1], 1.1, 1.1 + rand() * 0.8, 0.13 + rand() * 0.16, 2);
      }
      for (let i = 0; i < (L.high ? 12 : 5); i++) {
        const a = rand() * 6.28, q = L.high ? 2 : 1;
        r.puff([x + Math.cos(a) * 2 * q, L.high ? -1 : 0.9, z + Math.sin(a) * 2 * q], [Math.cos(a) * 3 * q, 4 + rand() * 3, Math.sin(a) * 3 * q], L.high ? 2.2 : 0.6, (L.high ? 2.4 + rand() * 2 : 1.4 + rand() * 1.1) * q);
      }
    };
    if (!L.in && nose > 0) {
      L.in = true;
      splash(1);
      r.fx("splash", 0.8, { rate: 0.8 });
      r.fx("whoosh", 0.4, { rate: 0.7, at: 0.12 });
    }
    if (tail < 9 && tail > 0 && u < 0.6 && rand() < dt * 90) r.bits.one([p[0] - (vx * 6.5) / 0.6 + (rand() - 0.5) * 2, Math.max(0.2, tail + rand()), p[2] + (rand() - 0.5) * 3], [(rand() - 0.5) * 3, 1 + rand() * 2, (rand() - 0.5) * 3], [0.8, 0.9, 1], 0.9, 1, 0.12 + rand() * 0.12, 2);
    if (!L.out && u > 0.5 && nose < 0.4) {
      L.out = true;
      splash(1.4);
      r.fx("splash", 0.9, { rate: 0.66 });
      r.fx("boomL", 0.14, { rate: 1.3 });
    }
  }

  // ---- Made when first wanted ----
  private makeLanterns() {
    const pr: [number, number][] = [[0.4, 0], [0.56, 0.32], [0.66, 0.78], [0.64, 1.16], [0.44, 1.42], [0, 1.52]], N = 8, pos: number[] = [], h: number[] = [], ix: number[] = [];
    pr.forEach(([r, y]) => {
      for (let i = 0; i < N; i++) (pos.push(Math.cos((i / N) * 6.2832) * r, y, Math.sin((i / N) * 6.2832) * r), h.push(y / 1.52));
    });
    for (let j = 0; j + 1 < pr.length; j++) for (let i = 0; i < N; i++) ix.push(j * N + i, j * N + ((i + 1) % N), (j + 1) * N + i, (j + 1) * N + i, j * N + ((i + 1) % N), (j + 1) * N + ((i + 1) % N));
    const g = new THREE.InstancedBufferGeometry(), R = rng(21), n = 110;
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute("h", new THREE.BufferAttribute(new Float32Array(h), 1));
    g.setAttribute("seed", new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map(() => R()), 4));
    g.setIndex(ix);
    g.instanceCount = n;
    const go = new THREE.Vector4(0, 0, 0, 0), how = new THREE.Vector4(0, 0, 0, 0);
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: COMMON + LANTERN_VERT, fragmentShader: COMMON + HAZE + LANTERN_FRAG, uniforms: { ...this.e.u, uGo: { value: go }, uHow: { value: how }, uAloof: this.aloof } }));
    mesh.frustumCulled = false;
    this.e.scene.add(mesh);
    return { mesh, go, how };
  }
  private makeStorm() {
    const g = new THREE.InstancedBufferGeometry(), R = rng(22), n = 640;
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute("seed", new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map(() => R()), 4));
    g.instanceCount = n;
    const go = new THREE.Vector4(0, 0, 0, 0), kind = { value: new THREE.Vector4(0, 0, 0, 0) }, tint = { value: new THREE.Vector3() }, size = { value: 0.2 }, amt = { value: 1 };
    const mesh = new THREE.Mesh(g, this.e.glow(STORM_VERT, DRIFT_FRAG, { uGo: { value: go }, uKind: kind, uTint: tint, uSize: size, uAmt: amt }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 70;
    this.e.scene.add(mesh);
    return { mesh, go, kind, tint, size, amt };
  }
  private body: THREE.BufferGeometry | null = null;
  private makeKoi(): Koi {
    const pose = { value: new THREE.Matrix4() }, swim = { value: new THREE.Vector4(0, 0, 0, 0) }, dye = { value: new THREE.Vector4(0, 0, 0, 0) };
    const mesh = new THREE.Mesh((this.body ??= koi()), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: COMMON + KOI_VERT, fragmentShader: COMMON + HAZE + KOI_FRAG, uniforms: { ...this.e.u, uPose: pose, uSwim: swim, uDye: dye } }));
    mesh.frustumCulled = false;
    mesh.visible = false;
    this.e.scene.add(mesh);
    return { mesh, pose, swim, dye, leap: null };
  }
}
