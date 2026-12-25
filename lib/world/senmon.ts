// 千門: a way through a thousand vermilion gates that stand in a lake, one hard upon the other, as on the hill of Inari. Now
// and then one of them is shut with paper doors, and on each door is a kana. The crane goes where the finger goes; through the
// right door it tears its way, and the glass comes after it, over the water, to the next. A flame burns in every wall, lower the
// longer one waits and higher with each right door; when it is out, that was the last. Then one looks back: on the far side of
// the posts, where at Inari the givers' names are, stand the words that came slowest, and from high over the lake one sees how
// far the way behind has been lit.
import * as THREE from "three";
import type { Key, Pane } from "@/lib/verbs-model";
import type { Eye } from "./breath";
import type { Engine } from "./engine";
import { ALL } from "./forms";
import { toGeo } from "./geo";
import { PAL_N, wayD, wayX } from "./glsl";
import { PANE } from "./hall";
import { Mesher, rgb, rng, smooth, type P3 } from "./kit";
import { Rack, type Labels } from "./tower";

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
// ---- How it is built ----
const GAP = 48; // from one wall of doors to the next
const STEP = 3.7; // and from gate to gate
const EACH = Math.round(GAP / STEP);
const ROWS = 3; // after so many walls the gates leave off, and one is out on the open lake
const OPEN = 20, AFTER = 3; // so many gates are missing there, and so many stand behind the last wall before it
const LOW = 1.2, ROW = 3.36; // where the lowest doors begin, and how far one row is above the other
const HALF = 7.9; // from the middle to the posts
const POST = 0.72;
const RED = rgb(0xe45a34), DARK = rgb(0x241614), INK = rgb(0x1b1416), GOLD = rgb(0xd9a441);
// The rows of the table from the top down, as in the towers; the sound changes in a narrow column of their own beside them.
const DOORS: [Pane, x: number, w: number, row: number][] = [
  ["a", -2.35, 9.2, 4], ["i", -2.35, 9.2, 3], ["u", -2.35, 9.2, 2], ["e", -2.35, 9.2, 1], ["o", -2.35, 9.2, 0],
  ["tsu", 4.85, 4.2, 3], ["n", 4.85, 4.2, 2], ["ii", 4.85, 4.2, 1], ["ped", 4.85, 4.2, 0],
];
const TOP = LOW + 4 * ROW + PANE;
const ORDER = ALL.map((s) => s.key);
const seatOf = (k: Pane) => {
  const d = DOORS.find((q) => q[0] === k) ?? DOORS[0];
  return { x: d[1], w: d[2], y0: LOW + d[3] * ROW };
};

function gate(m: Mesher, h: number, tie: number) {
  for (const s of [1, -1]) {
    const b = s * HALF;
    m.color(RED, 0.05).lathe([[POST * 1.04, 0], [POST, h * 0.5], [POST * 0.93, h * 0.95]], 12, { x: b });
    m.color(INK).lathe([[POST * 1.24, -2.4], [POST * 1.24, 1.5], [POST * 1.12, 1.72]], 12, { x: b });
    // The wedge that holds the tie beam.
    m.color(INK).box(0.5, 0.34, 0.3, b - s * 1.02, tie + 1.02, 0);
  }
  m.color(RED, 0.05).box(HALF * 2 + 3.4, 1.02, 0.62, 0, tie, 0);
  const L = HALF * 2 + 6.4, N = 10, y = h * 0.95, bend = (u: number) => u ** 4 * 1.15;
  for (let i = 0; i < N; i++) {
    const a = -1 + (2 * i) / N, b = -1 + (2 * (i + 1)) / N, x0 = (a * L) / 2, x1 = (b * L) / 2, y0 = y + bend(a), y1 = y + bend(b);
    const lay = (lo: number, hi: number, d: number) => {
      m.quad([x0, y0 + lo, d], [x1, y1 + lo, d], [x1, y1 + hi, d], [x0, y0 + hi, d]);
      m.quad([x1, y1 + lo, -d], [x0, y0 + lo, -d], [x0, y0 + hi, -d], [x1, y1 + hi, -d]);
      m.quad([x0, y0 + lo, -d], [x1, y1 + lo, -d], [x1, y1 + lo, d], [x0, y0 + lo, d], [0.7, 0.7, 0.7, 0.7]);
      if (!i) m.quad([x0, y0 + lo, -d], [x0, y0 + lo, d], [x0, y0 + hi, d], [x0, y0 + hi, -d]);
      if (i === N - 1) m.quad([x1, y1 + lo, d], [x1, y1 + lo, -d], [x1, y1 + hi, -d], [x1, y1 + hi, d]);
    };
    m.color(RED, 0.05);
    lay(0, 0.95, 0.52);
    m.color(INK);
    lay(0.95, 1.5, 0.76);
  }
  m.color(RED, 0.05).box(0.8, h * 0.95 - tie - 1.02, 0.36, 0, tie + 1.02, 0);
}

// ---- A wall of doors ----
// It is a rack like those in the towers: the same paper, the same kana, only all in one plane and between two posts.
const MID = 2.5; // the post between the two columns
type Shut = { frame: THREE.BufferGeometry; halo: THREE.InstancedBufferGeometry; boards: Partial<Record<Pane | "crest", THREE.BufferGeometry>> };
let shut: Shut | null = null;
function walls(e: Engine): Shut {
  if (shut) return shut;
  const m = new Mesher(rng(31));
  m.obj(0, 0, 0);
  m.jitter = 0.02;
  gate(m, 22.4, TOP + 0.75);
  const L = -7.05, R = 7.05;
  m.foot = 0.1;
  for (const x of [L, MID, R]) m.color(DARK, 0.06).box(x === MID ? 0.64 : 0.44, TOP + 0.5 - 0.3, 0.42, x, 0.3, 0);
  for (let r = 0; r <= 5; r++) {
    const y = r === 5 ? TOP + 0.02 : LOW + r * ROW - 0.34;
    m.color(DARK, 0.06).box(R - L, 0.36, 0.38, 0, y, 0);
    for (const x of [L, MID, R]) m.color(GOLD, 0.24).box(x === MID ? 0.74 : 0.58, 0.5, 0.5, x, y - 0.07, 0);
  }
  // An open lattice under the lowest of them, down to the water.
  for (let i = 1; i < 15; i++) m.color(DARK, 0.04).box(0.12, 0.9, 0.14, L + (i / 15) * (R - L), 0, 0);
  for (const s of [1, -1]) m.lamp([s * 8.9, TOP - 1.4, 1.1], 1.5, 4.6, rgb(0xffb45e));
  const raw = m.raw(), boards: Shut["boards"] = {}, h = e.halos(raw.lamps.filter((l) => l.s > 0), { value: 0 });
  (h.material as THREE.Material).dispose();
  // Where nothing is to be chosen the wall is shut with a board: lacquer, with a net of gold.
  const board = (x: number, y0: number, w: number, i: number, crest = false) => {
    const b = new Mesher(rng(40 + i));
    b.obj(x, y0, i * 0.01);
    b.jitter = 0.02;
    b.foot = 0;
    b.color(rgb(crest ? 0x3a1420 : 0x7a2a1c), 0.12).box(w - 0.1, PANE, 0.16, 0, 0, 0);
    if (!crest) {
      // A shutter: upright bars before a red board, and two bands of gold across them.
      const n = 13;
      for (let q = 0; q <= n; q++) b.color(DARK, 0.05).box(0.13, PANE - 0.1, 0.12, -w / 2 + 0.16 + (q / n) * (w - 0.32), 0.05, 0.14);
      for (const y of [0.62, PANE - 0.78]) b.color(GOLD, 0.2).box(w - 0.3, 0.16, 0.08, 0, y, 0.2);
    } else {
      // The bowl that the flame stands in.
      b.color(rgb(0x8a5a2a), 0.2).lathe([[0.34, 0.16], [0.42, 0.24], [0.86, 0.5], [0.92, 0.62], [0.78, 0.62]], 12, { z: 0.24 });
    }
    return toGeo(b.raw());
  };
  for (const k of ["tsu", "n", "ii", "ped"] as const) {
    const q = seatOf(k);
    boards[k] = board(q.x, q.y0, q.w, ORDER.indexOf(k));
  }
  boards.crest = board(4.85, LOW + 4 * ROW, 4.2, 0, true);
  return (shut = { frame: toGeo(raw), halo: h.geometry as THREE.InstancedBufferGeometry, boards });
}

// Round the last of all doors, where the flame is out, its frame still smoulders.
const RIM = new THREE.BufferGeometry();
RIM.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
RIM.setIndex([0, 1, 2, 0, 2, 3]);
const RIM_VERT = /* glsl */ `
uniform vec4 uRack; uniform vec2 uTurn; uniform float uRise, uRim; out vec2 vQ; out vec3 vW;
void main(){ vec3 l=vec3(position.x*9.6,position.y*${(TOP + 3.2).toFixed(2)},.5); vQ=l.xy; l.xz=mat2(uTurn.x,-uTurn.y,uTurn.y,uTurn.x)*l.xz; vW=l+uRack.xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,step(.9,uRise)*step(.004,uRim)); }`;
const RIM_FRAG = /* glsl */ `
in vec2 vQ; in vec3 vW; out vec4 o; uniform float uRim; uniform float uClip;
void main(){ if((uClip>.5&&vW.y<0.)||uRim<.004) discard; vec2 c=vec2(0.,${((TOP + 1.1) / 2).toFixed(2)}), h=vec2(7.3,${((TOP - 0.3) / 2).toFixed(2)}), q=abs(vQ-c)-h; float d=abs(length(max(q,0.))+min(max(q.x,q.y),0.));
  float a=atan(vQ.y-c.y,vQ.x), run=vn(vec2(a*3.,uT*.7))*(.75+.25*sin(uT*2.2)); float e=smoothstep(9.6,8.4,abs(vQ.x))*smoothstep(${(TOP + 3.2).toFixed(2)},${(TOP + 2).toFixed(2)},vQ.y);
  o=vec4((vec3(1.5,.42,.08)*exp(-d*d*60.)+vec3(.9,.16,.03)*exp(-d*2.4)*.5)*(.25+1.*run)*uRim*e,0.); }`;

export class Wall extends Rack {
  private boards: Partial<Record<Pane, THREE.Mesh>> | null = null;
  private rim = { value: 0 };
  // How brightly it burns in here, from the flame; last: nothing comes after it.
  burns(fuel: number, last: boolean, dt: number) {
    const f = clamp(fuel, 0, 1);
    this.dimmed((1 - f) * 0.8);
    this.lamp.value = 0.22 + 0.78 * f;
    this.rim.value = last ? near(this.rim.value, 1, 4, dt) : 0;
  }
  dress() {
    if (this.boards) return;
    const b = walls(this.e), add = (g: THREE.BufferGeometry, mat = this.mats[0]) => {
      const q = new THREE.Mesh(g, mat);
      q.frustumCulled = false;
      this.group.add(q);
      return q;
    };
    add(b.frame);
    add(b.halo, this.glows[0]).renderOrder = 60;
    add(b.boards.crest!);
    add(RIM, this.e.glow(RIM_VERT, RIM_FRAG, { uRack: this.pos, uTurn: this.turn, uRise: this.rise, uRim: this.rim })).renderOrder = 62;
    this.boards = {};
    for (const k of ["tsu", "n", "ii", "ped"] as const) this.boards[k] = add(b.boards[k]!);
  }
  place() {
    ALL.forEach((s, i) => {
      const q = seatOf(s.key);
      this.iAt.setXYZW(i, q.x, q.y0, PANE / 2, 0.06);
      this.iSize.setXYZW(i, q.w / 2, PANE / 2, i, 0);
      this.seats[s.key] = { x: q.x, y: q.y0 + PANE / 2, z: 0.06, w: q.w, h: PANE, y0: q.y0, back: -0.4 };
    });
    this.spots.forEach((p) => p.value.set(0, 0, 0, 0));
    this.eye = EYE;
    this.size = 1;
    this.lift = 0;
    this.span = { left: -HALF, right: HALF, top: TOP + 1, win: TOP + 0.4 };
    this.iAt.needsUpdate = this.iSize.needsUpdate = true;
  }
  hang(keys: Pane[]) {
    this.keys = keys;
    for (const p of Object.values(this.parts)) p.visible = false;
    for (const [k, b] of Object.entries(this.boards ?? {})) b.visible = !keys.includes(k as Pane);
  }
  where(k: Pane): P3 {
    const q = this.seats[k], t = this.turn.value;
    return [this.at.x + q.x * t.x + q.z * t.y, q.y, this.at.z - q.x * t.y + q.z * t.x];
  }
}

// ---- The flame in it ----
const FIRE_VERT = /* glsl */ `
in vec4 iAt; out vec2 vQ; out vec3 vW; out float vSeed;
void main(){ vec3 l=vec3(4.85+position.x*2.3,${(LOW + 4 * ROW + 0.42).toFixed(2)}+position.y*4.,.34); l.xz=mat2(iAt.z,-iAt.w,iAt.w,iAt.z)*l.xz; vW=vec3(iAt.x,0.,iAt.y)+l; vQ=position.xy; vSeed=iAt.y; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const FIRE_FRAG = /* glsl */ `
in vec2 vQ; in vec3 vW; in float vSeed; out vec4 o; uniform float uFuel; uniform float uClip;
void main(){ if(uClip>.5&&vW.y<0.) discard; float f=clamp(uFuel,0.,1.2), live=smoothstep(.0,.05,f), h=mix(.2,.74,f), y=vQ.y/h; float t=uT*3.1+vSeed;
  float n=vn(vec2(vQ.x*2.1,vQ.y*3.4-t))*.62+vn(vec2(vQ.x*5.2+7.,vQ.y*7.-t*1.7))*.38; float x=vQ.x+(n-.5)*(.16+.62*y)*(.6+.4*f);
  float w=mix(.2,.5,f)*pow(max(0.,1.-y),.62)*smoothstep(-.1,.16,y)*(1.+.35*(n-.5)); float d=abs(x)/max(w,.004); float a=smoothstep(1.,.62,d)*step(y,1.);
  float core=smoothstep(.72,.1,d+y*.55); vec3 c=mix(vec3(1.35,.2,.03),vec3(1.6,.72,.14),smoothstep(.95,.3,d+y*.25)); c=mix(c,vec3(1.75,1.45,.8),core); c=mix(c*vec3(.8,.6,.75),c,smoothstep(.0,.35,f));
  float r=length(vec2(vQ.x,(vQ.y-h*.36)*1.7)); o=vec4(c*a+vec3(.95,.34,.07)*exp(-r*r*5.5)*.42*(.4+.6*f)*(.88+.12*n),0.)*live;
  // Out: only embers, breathing.
  float q=length(vec2(vQ.x*1.1,(vQ.y-.05)*3.4)); o.rgb+=(1.-live)*vec3(1.1,.2,.03)*(exp(-q*q*16.)*(.5+.7*vn(vec2(vQ.x*14.,uT*1.3)))+exp(-q*q*3.)*.16)*(.8+.2*sin(uT*2.2)); }`;
class Fires {
  readonly mesh: THREE.Mesh;
  readonly fuel = { value: 1 };
  private geo = new THREE.InstancedBufferGeometry();
  private at = new THREE.InstancedBufferAttribute(new Float32Array(3 * 4), 4);
  constructor(e: Engine) {
    this.geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.geo.setAttribute("iAt", this.at);
    this.mesh = new THREE.Mesh(this.geo, e.glow(FIRE_VERT, FIRE_FRAG, { uFuel: this.fuel }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 61;
  }
  // The walls that stand now, each turned as the way runs there.
  put(ws: [x: number, z: number, a: number][]) {
    ws.slice(0, 3).forEach(([x, z, a], i) => this.at.setXYZW(i, x, z, Math.cos(a), Math.sin(a)));
    this.geo.instanceCount = Math.min(3, ws.length);
    this.at.needsUpdate = true;
  }
}

// ---- The gates between them ----
const COMES = 50; // so much further on the next is just breaking the water when one of them stands
const GATES_VERT = /* glsl */ `
in vec3 piv; in vec4 nor; in vec4 col; in vec4 aux; in vec4 iAt; in vec3 iHow; uniform vec2 uDoorsAt; out vec3 vW; out vec3 vN; out vec4 vC; out vec4 vA; out vec3 vL; out float vK; out float vS;
// iAt: where it stands and how it is turned; iHow: how far along the way, how old, for the paint fades, and whether it is lit once one looks back from above, as far as uGold. uReach: as far as they have come up out of the water; uPulse: a wave of light that runs through them.
uniform float uReach; uniform float uGold; uniform float uBest; uniform float uFuel; uniform vec2 uEnds; uniform vec2 uPulse;
// What the paper doors throw on it: they are a wall of light, seen from here so far off and so large.
float glow(vec3 p,vec3 n,float s,float at){ vec3 d=vec3(clamp(p.x,-4.5,4.5)-p.x,clamp(p.y,3.,16.)-p.y,-(at-s)-p.z); float r=dot(d,d); return clamp(dot(n,d)/sqrt(r+.5)+.12,0.,1.)*.8/(1.+r*.012)*step(abs(at-s),90.)*mix(.3,1.,clamp(uFuel,0.,1.)); }
void main(){ vec3 l=position+vec3(piv.xy,0.); vec3 q0=l; float on=clamp((uReach-iHow.x)/${COMES.toFixed(1)},0.,1.); on=1.-(1.-on)*(1.-on)*(1.-on); l.y-=(1.-on)*30.; mat2 R=mat2(iAt.z,-iAt.w,iAt.w,iAt.z); l.xz=R*l.xz; vec3 n=nor.xyz; n.xz=R*n.xz;
  vW=vec3(iAt.x,0.,iAt.y)+l; vN=n; float pu=exp(-abs(iHow.x-uPulse.x)*.16)*uPulse.y*step(.45,col.r); vec3 old=mix(vec3(1.04,1.,.94),vec3(.94,1.14,1.32),iHow.y*iHow.y)*mix(1.03,.86,iHow.y); old*=mix(.78,1.06,smoothstep(0.,15.,position.y+piv.y)); vC=vec4(col.rgb*(col.r>.45?old:vec3(1.)),min(1.,col.a+pu)); float gd=max(iHow.z*smoothstep(uGold,uGold-14.,iHow.x),step(abs(iHow.x-uBest),1.8)*.55)*step(.45,col.r); vC=vec4(mix(vC.rgb,vec3(1.,.45,.12),gd*.76),min(1.,vC.a+gd*(.26+.62*exp(-abs(position.y+piv.y-1.5)*.15)))); vA=vec4(aux.xyz,min(1.,sqrt(aux.w*aux.w+glow(q0,nor.xyz,iHow.x,uDoorsAt.x)+glow(q0,nor.xyz,iHow.x,uDoorsAt.y)))); vL=position+piv; vK=1.; vS=999.; gl_Position=projectionMatrix*viewMatrix*vec4(vW,step(.001,on)*step(uEnds.x,iHow.x)*step(iHow.x,uEnds.y)); }`;
// What light falls between them, in bars on the water.
const BARS_VERT = /* glsl */ `
in vec4 iAt; in vec3 iHow; uniform float uReach; uniform vec2 uEnds; uniform float uGold; out vec2 vQ; out vec3 vW; out float vO; out float vG;
void main(){ vG=iHow.z*smoothstep(uGold,uGold-14.,iHow.x); int i=-iAt.y>uDoor?${PAL_N}:0; float side=SUN(i).x>0.?1.:-1.; vO=smoothstep(${(COMES * 0.7).toFixed(1)},${COMES.toFixed(1)},uReach-iHow.x)*step(uEnds.x,iHow.x)*step(iHow.x,uEnds.y); vec3 l=vec3(position.x*7.1,.05,-(position.y*.62+.19)*${STEP.toFixed(2)}+position.x*side*1.5); l.xz=mat2(iAt.z,-iAt.w,iAt.w,iAt.z)*l.xz; vW=vec3(iAt.x,0.,iAt.y)+l; vQ=vec2(position.x*side,position.y); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const BARS_FRAG = /* glsl */ `
in vec2 vQ; in vec3 vW; in float vO; in float vG; out vec4 o; uniform float uClip;
void main(){ if(uClip>.5) discard; int i=-vW.z>uDoor?${PAL_N}:0; float w1=vn(vec2(vW.x*1.1+uT*.3,vW.z*2.9-uT*.5)), w2=vn(vec2(vW.x*2.3-uT*.4,vW.z*6.5+uT*.7))*.6+vn(vec2(vW.x*4.7+uT*.5,vW.z*13.-uT*.9))*.4; float y=vQ.y+(w1-.5)*.8+(w2-.5)*.6, r=.5+.5*vQ.x;
  float e=smoothstep(0.,.34,y)*smoothstep(1.,.66,y)*smoothstep(0.,.1,vQ.y)*smoothstep(1.,.9,vQ.y); float glint=smoothstep(.46,.74,w2)*.85+.15;
  float a=e*glint*mix(.12,1.,r*r)*vO; float d=distance(vW,uCam); a*=1.-airOf(i,vW,d); vec3 c=KEY(i).rgb*.55+GLOW(i).rgb*.5+vec3(.16,.06,.02); c*=min(1.,.42/max(c.r,max(c.g,c.b))); c=mix(c,vec3(1.1,.46,.12),vG); o=vec4(c*a*.62,0.); }`;
// The words on the backs of the posts, cut into them and black; said, they are gold.
const VERSE_VERT = /* glsl */ `
in vec4 iAt; in vec4 iVerse; out vec2 vQ; out vec3 vW; flat out vec2 vH;
void main(){ float a=position.x*.98-iVerse.y*.5; vec3 l=vec3(iVerse.y*${HALF.toFixed(2)}+sin(a)*${(POST * 1.075).toFixed(3)},iVerse.z+position.y*11.,-cos(a)*${(POST * 1.075).toFixed(3)}); l.xz=mat2(iAt.z,-iAt.w,iAt.w,iAt.z)*l.xz; vW=vec3(iAt.x,0.,iAt.y)+l; vQ=vec2((iVerse.x+.5-position.x*.5)/4.,1.-position.y); vH=vec2(iVerse.w,iVerse.x); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const VERSE_FRAG = /* glsl */ `
in vec2 vQ; in vec3 vW; flat in vec2 vH; out vec4 o; uniform sampler2D uVerse; uniform float uClip;
void main(){ if((uClip>.5&&vW.y<0.)||vH.x<0.) discard; float a=texture(uVerse,vQ).r; if(a<.02) discard; int i=-vW.z>uDoor?${PAL_N}:0; float d=distance(vW,uCam); vec3 c=mix(vec3(.018,.010,.014),vec3(2.1,1.35,.42),clamp(vH.x,0.,1.))+vec3(1.6,1.3,.8)*max(vH.x-1.,0.);
  c=mix(c,hazeOf(i,normalize(vW-uCam)),airOf(i,vW,d)*.7); o=vec4(c*a,a); }`;

const MANY = 460, SEEN = 92, VERSES = 4;
class Gates {
  readonly group = new THREE.Group();
  readonly reach = { value: -1e6 };
  readonly ends = { value: new THREE.Vector2(-1e6, 1e6) }; // the first and the last: they come up ahead of the crane, not through it, and one flies out from under the last of them
  readonly gold = { value: -1e6 };
  readonly best = { value: -1e6 };
  readonly pulse = { value: new THREE.Vector2(0, 0) };
  readonly fuel = { value: 1 }; // the flame in the doors
  readonly doors = { value: new THREE.Vector2(-1e6, -1e6) }; // where the next walls stand: their light falls on what is near
  private at: THREE.InstancedBufferAttribute;
  private how: THREE.InstancedBufferAttribute;
  private geo: THREE.InstancedBufferGeometry[];
  private from = NaN;
  private many = 0;
  private cv = document.createElement("canvas");
  private tex: THREE.CanvasTexture;
  private vAt = new THREE.InstancedBufferAttribute(new Float32Array(VERSES * 4), 4);
  private vHow = new THREE.InstancedBufferAttribute(new Float32Array(VERSES * 4), 4);
  constructor(e: Engine, readonly spot: (s: number) => [x: number, z: number, a: number]) {
    const m = new Mesher(rng(32));
    m.obj(0, 0, 0);
    m.jitter = 0.03;
    gate(m, 24, 20.4);
    const one = toGeo(m.raw()), lay = (src: THREE.BufferGeometry) => {
      const g = new THREE.InstancedBufferGeometry();
      for (const [k, a] of Object.entries(src.attributes)) g.setAttribute(k, a);
      g.setIndex(src.index);
      return g;
    };
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(MANY * 4), 4);
    this.how = new THREE.InstancedBufferAttribute(new Float32Array(MANY * 3), 3);
    const bar = new THREE.BufferGeometry();
    bar.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    bar.setIndex([0, 1, 2, 0, 2, 3]);
    this.geo = [lay(one), lay(bar)];
    for (const g of this.geo) (g.setAttribute("iAt", this.at), g.setAttribute("iHow", this.how));
    const own = { uReach: this.reach, uGold: this.gold, uBest: this.best, uEnds: this.ends, uPulse: this.pulse, uDoorsAt: this.doors, uFuel: this.fuel }, wood = e.paper({ ...own });
    wood.vertexShader = wood.vertexShader.slice(0, wood.vertexShader.indexOf("in vec3 piv")) + GATES_VERT;
    const v = new THREE.InstancedBufferGeometry(), S = 6, p: number[] = [], ix: number[] = [];
    for (let i = 0; i <= S; i++) p.push(-1 + (2 * i) / S, 0, 0, -1 + (2 * i) / S, 1, 0);
    for (let i = 0; i < S; i++) ix.push(i * 2, i * 2 + 2, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 1);
    v.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3));
    v.setIndex(ix);
    v.setAttribute("iAt", this.vAt);
    v.setAttribute("iVerse", this.vHow);
    v.instanceCount = VERSES;
    this.cv.width = this.cv.height = 1024;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.flipY = false;
    this.tex.generateMipmaps = true;
    this.tex.minFilter = THREE.LinearMipmapLinearFilter;
    this.tex.anisotropy = 4;
    const add = (g: THREE.BufferGeometry, mat: THREE.Material, order = 0) => {
      const q = new THREE.Mesh(g, mat);
      q.frustumCulled = false;
      q.renderOrder = order;
      this.group.add(q);
    };
    add(this.geo[0], wood);
    add(this.geo[1], e.glow(BARS_VERT, BARS_FRAG, own), 30);
    add(v, e.glow(VERSE_VERT, VERSE_FRAG, { uVerse: { value: this.tex } }), 40);
    for (let i = 0; i < VERSES; i++) this.vHow.setW(i, -1);
  }
  // Only as many as can be seen, from a little behind the glass on; none where a wall of doors stands.
  // to: seen from above, all of them down to that one. lit: whether the stretch that ends at a wall was flown without a slip.
  // rests: where the lake lies open.
  lay(from: number, walls: number[], rests: { a: number; b: number }[], to = 0, lit: { s: number; ok: boolean }[] = []) {
    const first = Math.floor(from / STEP), many = to ? Math.min(MANY, Math.ceil((to - from) / STEP) + 1) : SEEN;
    if (first === this.from && many === this.many && !walls.length) return;
    this.from = first;
    this.many = many;
    let n = 0;
    for (let j = 0; j < many; j++) {
      const s = (first + j) * STEP;
      if (walls.some((w) => Math.abs(w - s) < STEP * 0.62) || rests.some((r) => s > r.a && s < r.b)) continue;
      const [x, z, a] = this.spot(s);
      this.at.setXYZW(n, x, z, Math.cos(a), Math.sin(a));
      this.how.setXYZ(n++, s, Math.abs(Math.sin((first + j) * 12.9898) * 43758.5453) % 1, to && (lit.find((w) => w.s >= s - 0.1) ?? lit.at(-1))?.ok ? 1 : 0);
    }
    for (const g of this.geo) g.instanceCount = n;
    this.at.needsUpdate = this.how.needsUpdate = true;
  }
  // words: one for each post, written from the top down; side: which of the two posts.
  write(words: string[], at: number[], side: number[]) {
    const g = this.cv.getContext("2d")!, C = 256;
    g.fillStyle = "#000";
    g.fillRect(0, 0, 1024, 1024);
    g.fillStyle = "#f00";
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (let i = 0; i < VERSES; i++) {
      const w = [...(words[i] ?? "")];
      this.vHow.setXYZW(i, i, side[i] ?? 1, 2.2, w.length ? 0 : -1);
      if (!w.length) continue;
      const [x, z, a] = this.spot(at[i]), fs = Math.min(150, 1000 / w.length);
      this.vAt.setXYZW(i, x, z, Math.cos(a), Math.sin(a));
      g.font = `700 ${fs}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Noto Serif CJK JP",serif`;
      // Set to the top of it; the little kana stand to the right and up, as they do in a column.
      w.forEach((t, k) => {
        const small = "っゃゅょ".includes(t);
        g.fillText(t, i * C + C / 2 + (small ? fs * 0.12 : 0), 12 + fs * (k + 0.5 - (small ? 0.12 : 0)));
      });
    }
    this.tex.needsUpdate = this.vAt.needsUpdate = this.vHow.needsUpdate = true;
  }
  lit(i: number, k: number) {
    if (this.vHow.getW(i) < 0) return;
    this.vHow.setW(i, k);
    this.vHow.needsUpdate = true;
  }
}

// ---- The way through them ----
export type Gate = { labels: Labels; keys: Pane[] };
export type Host = {
  e: Engine;
  world: (s: number, x: number, y: number) => P3;
  torn: (w: Wall, k: Pane) => void; // the crane has gone through
  struck: (w: Wall, k: Pane) => void; // and here it hasn't
  rises: (p: P3) => void; // a post comes up out of the water
  best: (p: P3) => void; // further than ever before: at either post
  runs: (p: P3) => void; // the head of the light, over the roofs
  lights: (p: P3 | null, clean: boolean) => void; // one stretch after the other is lit; null: that was all of it
  hour: (n: number) => void; // out on the open lake for the nth time, and another hour has come; 0: one looks back at it all
};
type Stand = Gate & { s: number; wall: Wall | null; key: Pane | null; torn: boolean; ok: boolean; last?: boolean };
type Page = { W: number; H: number; sheet: number; tan: number; fov: number };
const EYE = 5.8; // how high the glass is while one reads
const bump = (x: number) => (x < 0 ? smooth(-21, -2.5, x) : 1 - smooth(1, 19, x));
const soft = (x: number) => x * x * (3 - 2 * x);
// Out on the open lake one looks with other eyes each time: from the side, along all of them; from the water, up at them; from
// high above, where the stars lie in the lake; and from ahead, to see the crane come out of them and fly past.
// Where the glass is and what it looks at: along the way, aside and up. k: to which side there is more room.
type View = { c: number; a: number; b: number; k: number; u: number; s: number; x: number; y: number };
type Shot = {
  v: number; // how fast
  from: number; // so much of the way it takes to get there; 0: at once, it is another glass
  till: number; // and from here on it is on its way back
  fov: number;
  roll: number;
  eye: (q: View) => P3;
  to: (q: View) => P3;
  crane?: P3; // from the glass: how far, how far to that side, how far up. Without: on its way
};
const SHOTS: Shot[] = [
  { v: 38, from: 0.36, till: 0.56, fov: 0, roll: 0.13, eye: (q) => [q.c + 4, 31 * q.k, 3.2], to: (q) => [q.c + 60, -3 * q.k, 8.5], crane: [12.5, 1.6, -1.5] },
  { v: 33, from: 0.3, till: 0.7, fov: 12, roll: 0, eye: (q) => [q.c, -3.6 * q.k, 0.75], to: (q) => [q.c + 40, 0, 11], crane: [12, -1.8, 3.4] },
  { v: 38, from: 0.38, till: 0.58, fov: 4, roll: 0.05, eye: (q) => [q.c + 2, 13 * q.k, 44], to: (q) => [q.b + 20 - 12 * q.u, 0, 0], crane: [15, 1.4, -15] },
  {
    v: 30, from: 0, till: 0.62, fov: 0, roll: 0, eye: (q) => [q.a + 46, 11 * q.k, 2.5],
    to: (q) => {
      const w = smooth(0.12, 0.42, q.u);
      return [q.a - 6 + (q.s - q.a + 6) * w, q.x * w, 8.5 + (q.y + 2.6 - 8.5) * w];
    },
  },
];
const OUT = 34, UP = 19, ASIDE = 46, DOWN = 0.12; // so far beyond the last gate, so high and so far to the side the glass is when it looks at all of them
const near = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);

export class Senmon {
  readonly gates: Gates;
  private walls: Wall[] = [];
  private list: Stand[] = [];
  private i = 0; // the first that nothing has been chosen at
  private c: number; // the glass, along the way
  get at() {
    return this.c;
  }
  v = 0;
  private cx = 0;
  // The crane.
  s: number;
  x: number;
  y: number;
  size = 1.5;
  private knock: { t: number; k: Pane; hit: boolean } | null = null;
  private went = 0; // since it was sent off
  // Looking back: how far round the glass has turned.
  private round = 0;
  get turned() {
    return this.round > 0.12;
  }
  private back: { at: number[]; k: number; lit: number[] } | null = null;
  private aim = 0; // looking back: to which side
  private wide = 0; // out on the lake: to which side the glass swings
  // From above: how far up it is, and how far the light on the gates has run.
  private above = false;
  private high = 0;
  private flank = 1;
  private run = -1; // seconds since the light set out
  private leaving = false;
  private off = 0;
  private pulseAt = -1e6;
  private hold = 22;
  private per = 27;
  private now = 0;
  private turnTo = 0;
  gone = false; // all of it is over
  // The flame: how much of it there is, and how much of that goes each second while a door is waited at.
  readonly fires: Fires;
  fuel = 1;
  burn = 0;
  least = 0; // it doesn't sink below this
  private flare = 0;
  best = 0; // so many gates the longest way had
  eye: Eye;
  constructor(private h: Host, at: { s: number; behind: number; x: number; y: number; v: number }, eye: Eye) {
    this.gates = new Gates(h.e, (s) => {
      const [x, , z] = h.world(s, 0, 0);
      return [x, z, Math.atan(wayD(-s))];
    });
    this.c = at.s - at.behind;
    this.s = at.s;
    this.x = at.x;
    this.y = at.y;
    this.v = at.v;
    this.eye = eye;
    this.from = eye;
    this.fires = new Fires(h.e);
    this.gates.group.add(this.fires.mesh);
    h.e.scene.add(this.gates.group);
  }
  private from: Eye;
  private came = 0; // how much of the glass is ours by now
  // The next walls of doors. They stand well ahead of wherever we are.
  add(list: Gate[]) {
    for (const g of list) {
      const p = this.list.at(-1)?.s;
      let s = Math.ceil((p === undefined ? this.c + 92 : p + EACH * STEP) / STEP - 0.01) * STEP;
      if (p !== undefined && this.list.length % ROWS === 0) {
        s += OPEN * STEP;
        this.rests.push({ a: p + (AFTER + 0.5) * STEP, b: p + (AFTER + OPEN + 0.5) * STEP, seen: 0 });
      }
      this.list.push({ ...g, s, wall: null, key: null, torn: false, ok: false });
    }
  }
  // Where the lake lies open between them; seen: which of them it was, once one is out there.
  private rests: { a: number; b: number; seen: number }[] = [];
  // How many gates one is through, up to the last wall.
  get passed() {
    const x0 = this.gates.ends.value.x, c = Math.min(this.c, this.over ? this.list.at(-1)!.s : 1e9);
    const upTo = (s: number) => Math.floor(s / STEP);
    return x0 < -1e5 ? 0 : clamp(this.rests.reduce((n, r) => (c > r.a ? n - upTo(Math.min(c, r.b)) + upTo(r.a) : n), upTo(c) - upTo(x0)), 0, 9999);
  }
  over = false;
  // How far it is back to the first of them.
  get long() {
    return this.c - this.gates.ends.value.x;
  }
  beaten = false; // further than ever
  // No more of them than have been flown through.
  close() {
    this.list.splice(this.i).forEach((w) => w.wall?.hide());
    this.over = true;
    // From here on there are only as many as it takes to get out.
    this.rests = this.rests.filter((r) => r.seen);
  }
  feed(x: number) {
    this.fuel = clamp(this.fuel + x, this.least, 1);
    if (x > 0) this.flare = Math.min(1, x * 3);
  }
  get wall(): Wall | null {
    return this.list[this.i]?.wall ?? null;
  }
  get stands() {
    return this.list.length;
  }
  // The kana are large enough to be read, though we may still be on the way.
  get legible() {
    const w = this.list[this.i];
    return !!w?.wall && w.wall.up > 0.92 && !this.knock && this.round < 0.05 && this.came > 0.98 && this.hold / (w.s - this.c) > 0.55;
  }
  // And we wait before them.
  get still() {
    return this.legible && this.v < 2;
  }
  // Right: it is off at once.
  pass(k: Pane, ok: boolean) {
    const w = this.list[this.i];
    if (!w?.wall) return;
    w.key = k;
    w.ok = ok;
    w.wall.clear();
    w.wall.mark(k, 1);
    w.wall.touch(k, true);
    this.i++;
    this.went = 0;
    this.v = Math.min(92, this.v + 14);
  }
  // Wrong: it flies against the paper, and that gives, but doesn't tear.
  snag(k: Pane | null) {
    if (k) this.knock = { t: 0, k, hit: false };
  }
  // Round: on the posts there is what came slowly, left and right in turn.
  look(words: string[]) {
    const s0 = Math.ceil(Math.max(this.c + 4, (this.list.at(-1)?.s ?? this.c) + 14) / STEP) * STEP, at = words.map((_, i) => s0 + i * STEP * 3);
    this.gates.write(words, at, words.map((_, i) => (i % 2 ? -1 : 1)));
    this.back = { at, k: -1, lit: words.map(() => 0) };
  }
  // The word that is said now.
  say(k: number) {
    if (!this.back) return;
    this.back.k = k;
    // It comes in from the side first, and then it is lit.
    this.back.lit[k] = -0.3;
    this.gates.pulse.value.set(this.back.at[k], 0.12);
    this.pulseAt = -1e6;
  }
  // Out from under the last of them and up, with the eyes on where one has come from.
  rise() {
    if (this.above) return;
    this.back = null;
    this.above = true;
    this.h.hour(0);
    // Nobody sees yet what is ahead: there it ends now, and the lake lies open behind the last of them.
    const E = (this.gates.ends.value.y = Math.ceil((this.c + (this.round > 0.6 ? 9 : 40)) / STEP) * STEP);
    // On the side from where they stand widest apart: from the other the near ones would hide the rest.
    const apart = (side: number) => {
      const [x, , z] = this.h.world(E + OUT, side * ASIDE, 0), a = [0, 25, 50, 80, 120, 170].map((d) => (([gx, gz]) => Math.atan2(gx - x, gz - z))(this.gates.spot(E - d)));
      return Math.max(...a) - Math.min(...a);
    };
    this.flank = apart(-1) > apart(1) ? -1 : 1;
  }
  // From above: what is tall between the glass and them stands aside. As in uSight.
  get aside(): [number, number, number, number] | null {
    const E = this.gates.ends.value.y, z = 6 - E;
    return this.above ? [E - 6, wayX(z) + this.flank * 32, this.flank * 0.3, 20] : null;
  }
  // How far the light has come, of all of the way.
  get lit() {
    return this.run < 0 ? 0 : clamp((this.gates.gold.value - this.dawn) / (this.gates.ends.value.y + 8 - this.dawn), 0, 1);
  }
  // Where the light sets out: at the first of them that can be made out from up there.
  private get dawn() {
    const e = this.gates.ends.value;
    return Math.max(e.x, e.y - 165);
  }
  // And away over the lake.
  on() {
    this.leaving = true;
    this.back = null;
  }
  frame(p: Page) {
    const wide = p.W > p.H, top = wide ? 26 : p.sheet + 12, foot = p.H - (wide ? 20 : clamp(p.H * 0.15, 84, 118));
    this.per = Math.min((foot - top) / (TOP + 0.7), (p.W * (wide ? 0.5 : 0.76)) / (HALF * 2 - 0.9));
    this.hold = p.H / 2 / p.tan / this.per;
    // Where the horizon lies on the page, for the doors to fill the space between the sheet and the foot.
    const sea = foot - 0.2 * this.per - EYE * this.per + ((foot - top) / this.per - TOP - 0.7) * -0.5 * this.per;
    return { ly: (2 * sea) / p.H - 1, lx: wide ? 0.34 : 0 };
  }
  // hand: where the finger is, across the way and up, at the crane.
  // ready: there is a lake already for them to come up out of.
  step(dt: number, page: Page, hand: { x: number; y: number } | null, ready = true) {
    this.now += dt;
    this.went += dt;
    const { ly, lx } = this.frame(page), h = this.h, G = this.gates;
    this.came = Math.min(1, this.came + dt / 1.1);
    // ---- The walls ----
    const next0 = this.list[this.i];
    this.list.forEach((w, i) => {
      if (w.wall) {
        // Behind the glass nobody misses it; and whoever looks back sees nothing but gates.
        if (w.s < this.c - 9) (w.wall.hide(), (w.wall = null));
        return;
      }
      if (i < this.i || w.s > this.c + 190 || w.s < this.c || (this.rests.length && w.s > this.rests[0].a && G.reach.value < w.s - 14)) return;
      let r = this.walls.find((q) => !this.list.some((o) => o.wall === q));
      if (!r) (this.walls.push((r = new Wall(h.e))), h.e.scene.add(r.group));
      r.place();
      r.set(w.s, w.labels, w.keys, false, { quick: true });
      w.wall = r;
    });
    if (next0 && this.fuel <= 0) next0.last = true;
    this.list.forEach((w) => w.wall?.burns(w === next0 || w.last ? this.fires.fuel.value : 1, !!w.last, dt));
    this.walls.forEach((w) => w.update(dt));
    // ---- The glass ----
    const next = this.list[this.i], last = this.list.at(-1), B = this.back, E = G.ends.value.y;
    const open = this.rests.some((r) => !r.seen && r.a < this.c + 120) ? 1 : clamp((G.reach.value - this.c - 20) / 100, 0.16, 1); // never faster than they come up
    let to = next ? next.s - this.hold : this.c + 60, vmax = next ? 88 + Math.min(20, this.i * 2) : 46, k = 3.7;
    // Out on the open lake there is time to look: it swings out to the side, and in again before the first gate.
    const lake = this.rests.find((r) => this.c > r.a - 3 && this.c < r.b - 9), u = lake ? (this.c - lake.a + 3) / (lake.b - lake.a - 6) : 0, shot = lake ? SHOTS[this.rests.indexOf(lake) % SHOTS.length] : null;
    const other = shot && !this.back && !this.above ? soft(shot.from ? smooth(0, shot.from, u) : 1) * (1 - soft(smooth(shot.till, 1, u))) : 0;
    if (lake && shot) {
      vmax = shot.v;
      if (!this.wide) {
        const at = (s: number) => this.gates.spot(s)[0];
        this.wide = (at(lake.b) - (at(lake.a) + at(lake.b + 70)) / 2 > 0 ? 1 : -1) * (this.rests.indexOf(lake) % 2 ? -1 : 1);
      }
    } else this.wide = 0;
    if (B) (to = B.at[clamp(B.k, 0, B.at.length - 1)] + this.far(page)), (vmax = 46), (k = this.round < 1 ? 2.2 : 5);
    else if (!next && last && this.c < last.s + 30) vmax = 60;
    if (this.above) (to = E + OUT + Math.max(0, this.run) * 2.4), (vmax = 46), (k = 1.7);
    if (this.leaving) (to = this.c + 60), (vmax = 38);
    this.v = near(this.v, clamp((to - this.c) * k, 0, vmax * open), B ? (this.round < 1 ? 3.2 : 9) : this.above ? 3.4 : 9, dt);
    this.off = this.leaving && !this.round ? Math.min(1, this.off + dt / 1.5) : 0;
    const off = this.off * this.off * (3 - 2 * this.off);
    this.c += this.v * dt;
    // Through the very door that the crane has torn, up or down, and back to the middle of the way.
    let x = 0, y = EYE, dx = 0, dy = 0;
    for (const w of this.list) {
      if (!w.key || !w.wall || Math.abs(w.s - this.c) > 30) continue;
      const q = w.wall.seat(w.key), at = this.c - w.s, u = bump(at), d = (bump(at + 0.5) - bump(at - 0.5)) as number;
      x += q.x * u;
      y += (q.y - 0.35 - EYE) * u;
      dx += q.x * d;
      dy += (q.y - EYE) * d;
    }
    // Looking back it is in the middle of the way, and turns to the post that is meant.
    this.turnTo = (B && this.c > (last?.s ?? 0) + 10) || (this.above && !this.leaving) ? 1 : 0;
    this.round = clamp(this.round + (Math.sign(this.turnTo - this.round) * dt) / 1.15, Math.min(this.round, this.turnTo), Math.max(this.round, this.turnTo));
    this.aim = near(this.aim, B ? (Math.max(0, B.k) % 2 ? -6.4 : 6.4) : 0, 7, dt);
    if (this.above) this.high = clamp(this.high + (this.leaving ? -dt / 1.9 : this.c > E - 5 ? dt / 2.3 : 0), 0, 1);
    const R = soft(this.round), T = soft(this.high);
    x = x * (1 - R) + this.flank * ASIDE * T;
    y = (y * (1 - R) + 6.4 * R) * (1 - off) + (this.y + 1.7) * off;
    y += (UP - y) * T;
    // A step to the side with the crane: what is near moves before what is far, and the doors stay where they are.
    this.cx = near(this.cx, next && !R ? this.x * 0.13 : 0, 4, dt);
    const p = h.world(this.c, x + this.cx, y + Math.sin(this.now * 0.9) * 0.06), [ax, , az] = h.world(this.c + this.hold, x * 0.25, 0), [bx, , bz] = h.world(this.c - 20 - 100 * T, this.aim, 0);
    const yf = Math.atan2(ax - p[0], p[2] - az), yb = Math.atan2(bx - p[0], p[2] - bz), half = Math.atan2(Math.sin(yb - yf - Math.PI), Math.cos(yb - yf - Math.PI)) + Math.PI;
    const fast = clamp((this.v - 24) / 70, 0, 1) * (1 - T);
    const eye: Eye = { p, yaw: yf + half * R, pitch: clamp(dy * 0.34, -0.3, 0.3) * (1 - R) + 0.05 * R - DOWN * T, lx: lx * (1 - R * 0.6) * (1 - off), ly: (ly * (1 - R) + 0.2 * R) * (1 - off) * (1 - T), fov: page.fov + 17 * fast, roll: clamp(-dx * 0.16, -0.16, 0.16) * (1 - R) };
    if (this.came < 1) {
      const u = this.came * this.came * (3 - 2 * this.came), a = this.from, mixed = (q: number, r: number) => q + (r - q) * u;
      // The glass that was handed over goes on along the way with ours until it is ours.
      this.eye = { p: [mixed(a.p[0] + (p[0] - this.p0[0]), p[0]), mixed(a.p[1], p[1]), mixed(a.p[2] + (p[2] - this.p0[2]), p[2])], yaw: a.yaw + Math.atan2(Math.sin(eye.yaw - a.yaw), Math.cos(eye.yaw - a.yaw)) * u, pitch: mixed(a.pitch, eye.pitch), lx: mixed(a.lx, eye.lx), ly: mixed(a.ly, eye.ly), fov: mixed(a.fov, eye.fov), roll: eye.roll! * u };
      if (this.p0 === ZERO) (this.p0 = p), (this.eye = a);
    } else this.eye = eye;
    // ---- The crane ----
    const w = this.list.find((q) => !q.torn && q.s > this.s - 6), was = this.s;
    if (this.plain) ({ s: this.s, x: this.x, y: this.y } = this.plain);
    if (other > 0.03) hand = null; // there is nothing to steer at, and what the finger is on is another place now
    // On the line from the glass to a door it is seen before that door, however far from it it still is.
    const line = (tx: number, ty: number, s: number) => {
      const u = clamp((this.s - this.c) / Math.max(1, s - this.c), 0, 1), gx = x + this.cx;
      return [gx + (tx - gx) * u, y + (ty - y) * u];
    };
    if (this.knock && w?.wall) {
      const n = this.knock, q = w.wall.seat(n.k);
      n.t += dt;
      const on = n.t < 0.2;
      const [tx, ty] = line(q.x, q.y, w.s);
      this.x = near(this.x, tx, on ? 26 : 5, dt);
      this.y = near(this.y, ty - (on ? 0 : 1.4), on ? 26 : 5, dt);
      this.s = near(this.s, on ? w.s - 0.7 : w.s - 5.2, on ? 22 : 6, dt);
      if (!n.hit && n.t > 0.13) (n.hit = true), h.struck(w.wall, n.k);
      if (n.t > 0.62) this.knock = null;
    } else if (w?.key && w.wall) {
      const q = w.wall.seat(w.key);
      const [tx, ty] = line(q.x, q.y, w.s);
      this.x = near(this.x, tx, 27, dt);
      this.y = near(this.y, ty, 27, dt);
      const off = Math.hypot(this.x - tx, this.y - ty);
      // Never overtaken by the glass, however fast that comes on.
      if (off < 0.55 || this.went > 0.16) this.s += Math.max(this.v * 1.06, 64) * dt;
      else this.s = Math.min(w.s - 1.6, this.s + this.v * dt);
      this.s = Math.max(this.s, this.c + 9);
      if (this.s >= w.s) {
        w.torn = true;
        w.wall.tear(w.key);
        h.torn(w.wall, w.key);
        this.pulseAt = w.s;
      }
    } else {
      // Before the wall it goes where the finger is; let alone, it waits low, between the doors.
      // Let alone it is low over the water, below the doors and before them, where it covers none.
      const idle = !hand && !!w && !R && !off, lead = (17 - 4.5 * fast) * (1 - off) + 7.6 * off, low = 1, foot = (y - low) / ((0.84 - eye.ly) * Math.tan((eye.fov * Math.PI) / 360));
      const free = hand ?? (w ? { x: x + this.cx + Math.sin(this.now * 0.8) * 0.3, y: low + Math.sin(this.now * 1.7) * 0.14 } : { x: 0, y: 3.5 + Math.sin(this.now * 1.1) * 0.4 });
      const aim = Math.min(this.c + (idle ? clamp(foot, 8, 30) : lead), w ? w.s - 3.2 : 1e9);
      // It keeps its place before the glass, wherever that goes, and moves from there.
      const gx = x + this.cx - this.gx, gy = y - this.gy, q = hand ? 24 : 4.5;
      this.x = near(this.x + gx, clamp(free.x, -7.4, 7.4), q, dt);
      this.y = near(this.y + gy, clamp(free.y, 0.8, TOP + 0.6), q, dt);
      // So far before the glass, whatever that does.
      this.s = this.c + near(this.s - this.c + this.v * dt, aim - this.c, 6, dt);
    }
    // While the glass turns and rises it carries the crane with it, always at a place in the picture: beside what is looked at.
    if ((B && this.c > (last?.s ?? 0) + 10) || this.above) {
      const e = this.eye, q = h.world(this.s, this.x, this.y), sn = Math.sin(e.yaw), cs = Math.cos(e.yaw), X = q[0] - e.p[0], Z = q[2] - e.p[2];
      const o = (this.held ??= { d: Math.max(6, X * sn - Z * cs), l: X * cs + Z * sn, h: q[1] - e.p[1] });
      // Upright and wide pages differ in how far aside there still is something to be seen.
      const half = (d: number) => d * Math.tan((e.fov * Math.PI) / 360), wide = Math.min(0.62, 0.5 * (page.W / page.H)), to = this.leaving ? { d: 7.6, l: 0, h: -1.7 } : this.above ? { d: 13, l: this.beside(e) * half(13) * wide, h: -13 * Math.tan(DOWN) - 2.2 } : { d: 11, l: Math.sign(this.aim || 1) * half(11) * wide, h: -2.9 };
      const f = this.leaving ? 2.6 : 3.4;
      o.d = near(o.d, to.d, f, dt);
      o.l = near(o.l, to.l + Math.sin(this.now * 0.7) * 0.3, f, dt);
      o.h = near(o.h, to.h + Math.sin(this.now * 1.1) * 0.25, f, dt);
      const gx = e.p[0] + sn * o.d + cs * o.l, gz = e.p[2] - cs * o.d + sn * o.l;
      [this.s, this.x] = this.along(gx, gz);
      this.y = Math.max(0.8, e.p[1] + o.h);
    }
    // Out on the open lake: the other glass, and the crane at its place before it.
    this.plain = null;
    if (lake && shot && other > 0) {
      this.plain = { s: this.s, x: this.x, y: this.y };
      const q: View = { c: this.c, a: lake.a, b: lake.b, k: this.wide, u, ...this.plain }, e = this.eye, E1 = h.world(...shot.eye(q)), T1 = h.world(...shot.to(q));
      const mix = (from: number, to: number) => from + (to - from) * other, dx = T1[0] - E1[0], dz = T1[2] - E1[2], yaw = Math.atan2(dx, -dz), turn = Math.atan2(Math.sin(yaw - e.yaw), Math.cos(yaw - e.yaw));
      this.eye = {
        p: [mix(e.p[0], E1[0]), mix(e.p[1], E1[1] + Math.sin(this.now * 0.9) * 0.05), mix(e.p[2], E1[2])],
        yaw: e.yaw + turn * other,
        pitch: mix(e.pitch, Math.atan2(T1[1] - E1[1], Math.hypot(dx, dz))),
        lx: e.lx * (1 - other),
        ly: mix(e.ly, 0.06),
        fov: mix(e.fov, page.fov + shot.fov),
        roll: (e.roll ?? 0) + this.wide * shot.roll * Math.sin(2 * Math.PI * u),
      };
      if (shot.crane) {
        const [d, l, up] = shot.crane, side = l * this.wide + Math.sin(this.now * 0.8) * 0.5, sn = Math.sin(yaw), cs = Math.cos(yaw);
        const [s, x] = this.along(E1[0] + sn * d + cs * side, E1[2] - cs * d + sn * side);
        this.s = mix(this.s, s);
        this.x = mix(this.x, x);
        this.y = Math.max(0.8, mix(this.y, E1[1] + up + Math.sin(this.now * 1.5) * 0.25));
      }
    }
    this.gx = x + this.cx;
    this.gy = y;
    this.moved = (this.s - was) / Math.max(dt, 1e-4);
    this.size = near(this.size, w && !w.key && this.v < 30 && !R ? 1.7 : R > 0.5 ? 1.6 : 1.15, 6, dt);
    // ---- The gates, and the light that runs on through them ----
    const P = G.pulse.value;
    if (this.pulseAt > -1e5) {
      this.pulseAt += dt * 150;
      P.set(this.pulseAt, 0.62 * smooth(150, 30, this.pulseAt - this.c));
      if (this.pulseAt > this.c + 170) this.pulseAt = -1e6;
    } else P.y = near(P.y, 0, 2.2, dt);
    B?.lit.forEach((q, i) => {
      if (i > B.k || q === 1) return;
      B.lit[i] = q < 0 ? (q + dt >= 0 ? 1.7 : q + dt) : Math.abs(q - 1) < 0.01 ? 1 : near(q, 1, 3, dt);
      G.lit(i, Math.max(0, B.lit[i]));
    });
    const was0 = G.reach.value;
    if (ready && was0 < -1e5 && !this.leaving) {
      G.reach.value = G.ends.value.x = this.s + 15;
    }
    // The one that nobody has gone beyond yet is of gold; where a wall comes to stand, the one behind it.
    if (this.best && !this.beaten && was0 > -1e5) {
      let n = Math.round(G.ends.value.x / STEP) + this.best;
      for (const r of this.rests) if (n * STEP > r.a) n += OPEN;
      G.best.value = (n + +this.list.some((q) => Math.abs(q.s - n * STEP) < 1)) * STEP;
    }
    if (G.best.value > 0 && this.c > G.best.value - 24 && !this.beaten && !this.over) (this.beaten = true), [1, -1].forEach((q) => h.best(h.world(G.best.value, q * HALF, 9)));
    // Beyond the open lake two of them stand, to be seen from the first moment; the others come up when one is out there.
    const rest = this.rests.find((r) => !r.seen);
    if (rest && this.c > rest.a - 5) {
      rest.seen = this.rests.indexOf(rest) + 1;
      h.hour(rest.seen);
    }
    G.reach.value = ready ? Math.min(this.c + 250, rest && !rest.seen ? rest.b + COMES + STEP * 2 : 1e9, Math.max(G.reach.value, this.c - 40) + dt * 135) : -1e6;
    // Those close by are seen to come up.
    const r1 = G.reach.value;
    if (!this.leaving && was0 > -1e5) for (let j = Math.ceil(was0 / STEP); j * STEP < r1; j++) if (j % 3 === 0 && !this.rests.some((r) => j * STEP > r.a && j * STEP < r.b) && j * STEP > this.c + 4 && j * STEP < this.c + 110) for (const q of [1, -1]) h.rises(h.world(j * STEP, q * HALF, 0));
    // From above: the light runs from the first of them all the way to where one is now.
    if (this.above && this.high > 0.72 && this.run < 0) this.run = 0;
    if (this.run >= 0) {
      const x0 = this.dawn, was = Math.max(G.gold.value, x0 - 1), long = clamp((E - x0) / 90, 1.3, 1.9);
      this.run += dt;
      G.gold.value = x0 + (E + 20 - x0) * Math.min(1, this.run / long);
      if (this.run < long) h.runs(h.world(G.gold.value - 6, 0, 26));
      for (const q of this.list) if (q.s > was && q.s <= G.gold.value) h.lights(h.world(q.s, 0, 12), q.ok);
      if (this.run >= long && this.run - dt < long) h.lights(null, true);
    }
    if (this.off >= 1 && this.c > E + 4 && !this.high) this.gone = true;
    const lit = this.list.filter((q) => q.wall && !q.torn);
    G.doors.value.set(lit[0]?.s ?? -1e6, lit[1]?.s ?? -1e6);
    const shut = this.list.filter((q) => q.wall).map((q) => q.s);
    if (this.above) G.lay(Math.max(G.ends.value.x, E - (MANY - 2) * STEP), shut, this.rests, E, this.list);
    else G.lay(this.c - (R > 0 ? 190 : lake ? 120 : 26), shut, this.rests);
    // ---- The flame ----
    if (this.burn && this.legible) this.fuel = Math.max(this.least, this.fuel - this.burn * dt);
    this.flare = Math.max(0, this.flare - dt * 2.4);
    this.fires.fuel.value = near(this.fires.fuel.value, this.fuel + this.flare * 0.22, 11, dt);
    G.fuel.value = this.fires.fuel.value;
    this.fires.put(this.list.filter((q) => q.wall && q.wall.up > 0.9).map((q) => G.spot(q.s)));
  }
  moved = 0;
  private plain: { s: number; x: number; y: number } | null = null; // where the crane would be if one looked as always
  // A place in the world told by how far along the way it is, and how far aside.
  private along(gx: number, gz: number): [s: number, x: number] {
    let s = -gz, x = 0;
    for (let i = 0; i < 4; i++) {
      const [ax, , az] = this.h.world(s, 0, 0), m = wayD(-s), n = Math.hypot(1, m);
      x = (gx - ax - (gz - az) * m) / n;
      s += (-(gz - az) - (gx - ax) * m) / (n * n);
    }
    return [s, x];
  }
  private held: { d: number; l: number; h: number } | null = null; // the crane, from the glass: how far, how far to the right, how far up
  // From above it is on that side of the picture where the gates are not.
  private beside(e: Eye) {
    const [gx, gz] = this.gates.spot(this.gates.ends.value.y);
    return (gx - e.p[0]) * Math.cos(e.yaw) + (gz - e.p[2]) * Math.sin(e.yaw) > 0 ? -1 : 1;
  }
  private gx = 0;
  private gy = EYE;
  private p0: P3 = ZERO;
  // How far the glass stays from the post whose word is said, for all of the post to be in the picture.
  private far(p: Page) {
    return p.W > p.H ? 17 : 15.5;
  }
  hide() {
    this.walls.forEach((w) => w.hide());
    this.h.e.scene.remove(this.gates.group);
    this.walls.forEach((w) => this.h.e.scene.remove(w.group));
  }
}
const ZERO: P3 = [0, 0, 0];
