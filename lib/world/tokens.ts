// What an ending can put along the way. 〜ていません: a gate that is only half built, the rest of it a dotted line. 〜ている: paper windmills on both banks, which turn and go on turning for as long as
// the next question stands. 〜てもいい: painted doors across the river, one behind the other, and each of them slides open.
import * as THREE from "three";
import type { Engine } from "./engine";
import { COMMON, HAZE } from "./glsl";
import { toGeo } from "./geo";
import { GROW, Mesher, rgb, rng, type P3 } from "./kit";

type World = (s: number, x: number, y: number) => P3;
type Fx = (name: "tick" | "unfold" | "wood" | "gold", vol: number, o?: { rate?: number; at?: number }) => void;
const h1 = (n: number) => Math.abs(Math.sin(n * 91.7 + 1.3) * 43758.5) % 1;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const own = (e: Engine, vert: string, frag: string, u: Record<string, THREE.IUniform> = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: COMMON + vert, fragmentShader: COMMON + HAZE + frag, uniforms: { ...e.u, ...u } });
// Light on a sheet of paper that also lets some through; b: its colour, n: which way it looks.
const LIT = /* glsl */ `
uniform float uClip; uniform vec4 uBurst, uBurstC, uStar, uStarC;
vec3 lit(vec3 b, vec3 n, vec3 w, int i, float own){ vec3 v=uCam-w; float d=length(v); v/=d; if(dot(n,v)<0.) n=-n; vec3 L=SUN(i).xyz; float nl=dot(n,L);
  vec3 c=b*(mix(AGND(i).rgb,ASKY(i).rgb,n.y*.5+.5)*1.2+KEY(i).rgb*(smoothstep(-.3,1.,nl)*1.1+.5*smoothstep(0.,1.,-nl)))+b*own;
  vec3 q=uStar.xyz-w; c+=b*uStarC.rgb*uStar.w*.3/(1.+dot(q,q)*.05); q=uBurst.xyz-w; c+=b*uBurstC.rgb*uBurst.w*.3/(1.+dot(q,q)*.008);
  return mix(c,hazeOf(i,-v),airOf(i,w,d)); }`;

// ---- The windmills ----
const MILLS = 60, EVERY = 4.2, ROW = 8;
const MILL_VERT = /* glsl */ `
in vec3 nor; in vec2 part; in vec4 iA, iB; out vec3 vW, vN; out vec2 vP; flat out float vG;
// part: 0 a vane, 1 its other side, 2 the knob, 3 the stick; along the vane. iA: its foot in the water, how tall; iB: which way it looks, how big, how far it is up, what makes it different
void main(){ vec3 p=position, n=nor; vG=iB.w; vP=part; float k=iB.z;
  if(part.x<2.5){ float a=uT*(2.6+2.2*fract(vG*5.3))*(fract(vG*3.1)<.5?-1.:1.)+vG*9., c=cos(a), s=sin(a); p.xy=mat2(c,s,-s,c)*p.xy; n.xy=mat2(c,s,-s,c)*n.xy; p*=iB.y*smoothstep(.45,1.,k); p.y+=iA.w*k; }
  else { p.xz*=1.; p.y*=iA.w*k; }
  float c=cos(iB.x), s=sin(iB.x); mat2 m=mat2(c,-s,s,c); p.xz=m*p.xz; n.xz=m*n.xz;
  float lean=.05*sin(uT*1.3+vG*20.)*p.y; vW=iA.xyz+p+vec3(lean,0.,0.); vN=n; if(k<=0.) vW=vec3(0.,-99.,0.); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const MILL_FRAG = /* glsl */ `
in vec3 vW, vN; in vec2 vP; flat in float vG; out vec4 o;
${LIT}
void main(){ if(uClip>.5&&vW.y<0.) discard; int i=side(vW); float g=fract(vG*7.7);
  vec3 a=g<.34?vec3(.80,.08,.05):g<.58?vec3(.06,.14,.50):g<.8?vec3(.92,.50,.06):vec3(.90,.24,.40), w=vec3(.94,.88,.78);
  vec3 b=vP.x<.5?mix(a,a*1.25,vP.y):vP.x<1.5?mix(w,w*.82,smoothstep(.0,.5,vP.y)):vP.x<2.5?vec3(.9,.62,.2):vec3(.30,.17,.10);
  // A band of the other colour along the outer edge.
  if(vP.x<.5&&vP.y>.8&&vP.y<.9) b=w;
  o=vec4(lit(b,normalize(vN),vW,i,vP.x<2.5?.34:0.),1.); }`;
function mill(): THREE.InstancedBufferGeometry {
  const pos: number[] = [], nor: number[] = [], part: number[] = [];
  const tri = (a: P3, b: P3, c: P3, k: number, ta: number, tb: number, tc: number) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]) || 1;
    for (const [q, t] of [[a, ta], [b, tb], [c, tc]] as const) (pos.push(q[0], q[1], q[2]), nor.push(n[0] / l, n[1] / l, n[2] / l), part.push(k, t));
  };
  const at = (a: number, r: number, z: number): P3 => [Math.cos(a) * r, Math.sin(a) * r, z];
  // Eight vanes; each is a leaf whose one corner is bent back to the middle, so that it catches the wind.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, o = at(a, 0.05, 0.05), tip = at(a, 1, 0), back = at(a + 0.72, 0.74, 0.02), mid = at(a + 0.36, 0.56, 0.3);
    tri(o, tip, mid, 0, 0, 1, 0.6);
    tri(tip, back, mid, 0, 1, 0.9, 0.6);
    tri(o, mid, back, 1, 0, 0.6, 0.8);
  }
  for (let i = 0; i < 6; i++) tri([0, 0, 0.42], at((i / 6) * 6.2832, 0.13, 0.3), at(((i + 1) / 6) * 6.2832, 0.13, 0.3), 2, 0, 1, 1);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * 6.2832, b = ((i + 1) / 4) * 6.2832, r = 0.055, p = (t: number, y: number): P3 => [Math.cos(t) * r, y, Math.sin(t) * r - 0.06];
    tri(p(a, -0.4), p(b, -0.4), p(b, 1), 3, 0, 0, 1);
    tri(p(a, -0.4), p(b, 1), p(a, 1), 3, 0, 1, 1);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("nor", new THREE.BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute("part", new THREE.BufferAttribute(new Float32Array(part), 2));
  return g;
}
const many = (n: number) => {
  const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  a.setUsage(THREE.DynamicDrawUsage);
  return a;
};
export class Mills {
  readonly mesh: THREE.Mesh;
  private a = many(MILLS);
  private b = many(MILLS);
  private list: { s: number; x: number; y: number; h: number; r: number; g: number; up: number }[] = [];
  private n = 0;
  private still = false; // these stand where they were put
  private from = 0;
  private front = 0;
  private till = 0;
  private row = false; // those that stand before the next towers are there
  private going = false; // they fold away
  constructor(private e: Engine, private world: World, private fx: Fx) {
    const g = mill();
    g.setAttribute("iA", this.a);
    g.setAttribute("iB", this.b);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, own(e, MILL_VERT, MILL_FRAG));
    this.mesh.frustumCulled = this.mesh.visible = false;
    e.scene.add(this.mesh);
  }
  begin(s: number, till: number) {
    this.list = [];
    this.n = 0;
    this.from = s;
    this.front = s + 6;
    this.till = till;
    this.row = this.going = false;
  }
  // The next towers stand at s: before their feet, all across the river, is where one looks as long as they are asked. hold: from how far off.
  until(s: number, hold: number) {
    if (this.going || this.row || !this.list.length) return;
    this.row = true;
    this.till = s - hold * 0.62;
    for (let i = 0; i < ROW; i++) {
      const u = (i + 0.5) / ROW - 0.5, q = h1(i + 60);
      this.list.push({ s: s - hold * 0.4 - 4 * Math.abs(u) - q * 2.5, x: u * 18 + (u > 0 ? 0.8 : -0.8), y: 0, h: 1.5 + q * 0.8, r: 1.1 + h1(i + 70) * 0.45, g: h1(i * 3 + 5), up: -0.4 - i * 0.05 });
    }
  }
  // A few that belong to one place, and come up when the land there does.
  plant(at: { s: number; x: number; y: number; h: number; r: number; g: number }[]) {
    this.still = true;
    this.list = at.map((m) => ({ ...m, up: 0 }));
  }
  // They were flown past, and stand further on now.
  move(by: number) {
    this.list.forEach((m) => ((m.s += by), (m.up = 0)));
  }
  dispose() {
    this.e.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
  end() {
    this.going = true;
  }
  clear() {
    this.list = [];
    this.mesh.visible = false;
  }
  step(dt: number, cam: number, front = 0) {
    if (this.still) this.list.forEach((m) => front > m.s + 20 && (m.up += dt * 1.6));
    else if (this.going) this.list.forEach((m) => (m.up -= dt * 3.4));
    else {
      this.front = Math.min(this.till, this.front + dt * 240);
      for (;;) {
        const n = this.n, s = this.from + 8 + n * EVERY;
        if (s > this.front || n >= 400) break;
        this.n++;
        const q = h1(n), side = n % 2 ? 1 : -1;
        this.list.push({ s, x: side * (5.6 + q * 3.4), y: 0, h: 2.4 + h1(n + 40) * 2.6, r: 1.5 + h1(n + 11) * 0.8, g: h1(n + 7), up: 0 });
        if (n % 3 === 0) this.fx("tick", 0.2, { rate: 0.9 + (n % 7) * 0.09 });
      }
      this.list.forEach((m) => (m.up += dt * 3.2));
    }
    let k = 0;
    for (const m of this.list) {
      if (m.up <= 0 || m.s < cam + 1 || k >= MILLS) continue;
      const t = clamp(m.up), b = t - 1, up = 1 + 2.7 * b * b * b + 1.7 * b * b, [x, y, z] = this.world(m.s, m.x, m.y), [x1, , z1] = this.world(m.s + 1, m.x, 0);
      this.a.setXYZW(k, x, y, z, m.h);
      this.b.setXYZW(k++, Math.atan2(x1 - x, z - z1) * -1 - Math.sign(m.x) * 0.22, m.r, up, m.g);
    }
    this.a.needsUpdate = this.b.needsUpdate = true;
    (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = k;
    this.mesh.visible = k > 0;
  }
}

// ---- The doors ----
const PAIRS = 6, WIDE = 8, TALL = 11.5, APART = 12;
const DOOR_VERT = /* glsl */ `
in vec3 nor; in vec4 iA, iB; out vec3 vW, vN; out vec2 vQ; flat out vec2 vG;
// iA: the middle of the river there, how far they are open; iB: which way it runs (x, z), left or right, what makes it different
void main(){ vec3 F=vec3(iB.x,0.,iB.y), R=vec3(-F.z,0.,F.x); float x=(position.x+iA.w)*iB.z; vW=iA.xyz+R*x+vec3(0.,position.y,0.)+F*position.z; vN=normalize(R*nor.x*iB.z+vec3(0.,nor.y,0.)+F*nor.z); vQ=position.xy/vec2(${WIDE.toFixed(1)},${TALL.toFixed(1)}); vG=iB.zw; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const DOOR_FRAG = /* glsl */ `
in vec3 vW, vN; in vec2 vQ; flat in vec2 vG; out vec4 o;
${LIT}
void main(){ if(uClip>.5&&vW.y<0.) discard; int i=side(vW); vec2 p=vec2(vQ.x*vG.x+7.*vG.y,vQ.y*1.44), t=p*7.;
  // Squares of gold leaf, no two alike; clouds of another gold drift over them, and below there are waves.
  vec3 b=vec3(1.02,.60,.13)*(.84+.32*h21(floor(t)))*(1.-.18*smoothstep(.46,.5,max(abs(fract(t.x)-.5),abs(fract(t.y)-.5))));
  float cl=vn(p*vec2(1.6,5.)+3.)*.65+vn(p*vec2(4.,11.))*.35; b=mix(b,vec3(1.18,.86,.36),smoothstep(.52,.56,cl)); b*=1.-.45*smoothstep(.0,.03,.56-cl)*smoothstep(.09,.03,.56-cl);
  float wave=.36+.05*sin(p.x*6.+vG.y*9.)+.03*sin(p.x*15.); if(p.y<wave){ float row=floor(p.y/.075); vec2 q=vec2(fract(p.x*4.4+.5*mod(row,2.))-.5,fract(p.y/.075)); float r=length(q*vec2(1.,.62)); float ring=abs(fract(r*4.2)-.5);
    b=mix(vec3(.05,.12,.36),vec3(.20,.42,.72),smoothstep(.16,.3,ring)); b=mix(b,vec3(.95,.90,.80),smoothstep(.035,.0,wave-p.y)); }
  // The black frame, and what one takes hold of.
  vec2 e=min(vQ,1.-vQ)*vec2(${WIDE.toFixed(1)},${TALL.toFixed(1)}); float m=min(e.x,e.y); if(m<.24) b=vec3(.035,.018,.02); else if(m<.33) b=vec3(.75,.12,.06);
  float h=distance(vec2(vQ.x*${WIDE.toFixed(1)},vQ.y*${TALL.toFixed(1)}),vec2(.95,3.6)); if(h<.36) b=h<.25?vec3(.03):vec3(.85,.6,.22);
  o=vec4(lit(b,normalize(vN),vW,i,.42),1.); }`;
export class Doors {
  readonly mesh: THREE.Mesh;
  private a = many(PAIRS * 2);
  private b = many(PAIRS * 2);
  private from = 0;
  private t = -1;
  private pace = 1;
  private last = -1;
  constructor(private e: Engine, private world: World, private fx: Fx) {
    const box = new THREE.BoxGeometry(WIDE, TALL, 0.16).translate(WIDE / 2, TALL / 2 - 0.4, 0), g = new THREE.InstancedBufferGeometry();
    g.setIndex(box.index);
    g.setAttribute("position", box.getAttribute("position"));
    g.setAttribute("nor", box.getAttribute("normal"));
    g.setAttribute("iA", this.a);
    g.setAttribute("iB", this.b);
    this.mesh = new THREE.Mesh(g, own(e, DOOR_VERT, DOOR_FRAG));
    this.mesh.frustumCulled = this.mesh.visible = false;
    e.scene.add(this.mesh);
  }
  begin(s: number, pace: number) {
    this.from = s;
    this.t = 0;
    this.pace = pace;
    this.last = -1;
  }
  clear() {
    this.t = -1;
    this.mesh.visible = false;
  }
  step(dt: number, cam: number) {
    if (this.t < 0) return;
    this.t += dt * this.pace;
    let k = 0;
    for (let i = 0; i < PAIRS; i++) {
      const s = this.from + 17 + i * APART, u = clamp((this.t - 0.05 - i * 0.12) / 0.42), open = u * u * (3 - 2 * u);
      if (u > 0 && i > this.last) (this.last = i), this.fx("wood", 0.3, { rate: 0.8 + i * 0.09 }), i % 2 || this.fx("unfold", 0.25, { rate: 1 + i * 0.08 });
      if (s < cam + 0.5) continue;
      // When all are open they go down into the water.
      const sink = clamp((this.t - 1.25 - i * 0.03) / 0.5), [x, y, z] = this.world(s, 0, -13 * sink * sink), [x1, , z1] = this.world(s + 1, 0, 0), l = Math.hypot(x1 - x, z1 - z);
      if (sink >= 1) continue;
      for (const q of [-1, 1]) {
        this.a.setXYZW(k, x, y, z, open * (WIDE - 1.2 + i * 0.5));
        this.b.setXYZW(k++, (x1 - x) / l, (z1 - z) / l, q, h1(i + (q > 0 ? 9 : 0)));
      }
    }
    this.a.needsUpdate = this.b.needsUpdate = true;
    (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = k;
    this.mesh.visible = k > 0;
    if (!k) this.t = -1;
  }
}

// ---- The gate that isn't finished ----
// A great torii: one post stands and half of its beams, sawn off where the work has stopped; all that is still missing is
// drawn in the air with a dotted line. w: from post to post, h: how high.
export function undone(m: Mesher, w: number, h: number, r: number) {
  const red = rgb(0xe8401f), black = rgb(0x221a1e), raw = rgb(0xe9c48c), pole = rgb(0xc9b06a), line = rgb(0xfff6dc), t = r * 0.85, b = w / 2, L = w + r * 11, y = h * 0.92, bend = (x: number) => Math.abs((2 * x) / L) ** 4 * r * 1.5;
  m.foot = 0;
  m.color(red).lathe([[r * 1.06, 0], [r, h * 0.5], [r * 0.92, h * 0.93]], 9, { x: -b });
  m.color(black).lathe([[r * 1.22, -1.8], [r * 1.22, h * 0.09], [r * 1.05, h * 0.105]], 9, { x: -b });
  // The beams, as far as they go, and the bare wood where they end.
  const beam = (x0: number, x1: number, lo: number, hi: number, d: number, c: typeof red, up: (x: number) => number) => {
    const N = 6;
    m.color(c);
    for (let i = 0; i < N; i++) {
      const p = x0 + ((x1 - x0) * i) / N, q = x0 + ((x1 - x0) * (i + 1)) / N, u = up(p), v = up(q);
      for (const s of [d, -d]) m.quad([p, lo + u, s], [q, lo + v, s], [q, hi + v, s], [p, hi + u, s]);
      m.quad([p, hi + u, d], [q, hi + v, d], [q, hi + v, -d], [p, hi + u, -d]).quad([p, lo + u, -d], [q, lo + v, -d], [q, lo + v, d], [p, lo + u, d], [0.7, 0.7, 0.7, 0.7]);
    }
    m.quad([x0, lo + up(x0), -d], [x0, lo + up(x0), d], [x0, hi + up(x0), d], [x0, hi + up(x0), -d]);
    m.color(raw, 0.25).quad([x1, lo + up(x1), d], [x1, lo + up(x1), -d], [x1, hi + up(x1), -d], [x1, hi + up(x1), d]);
  };
  const nuki = h * 0.72, flat = () => 0, e0 = w * 0.02, e1 = -w * 0.1;
  beam(-b - r * 3.5, e0, nuki, nuki + t * 1.5, t * 0.5, red, flat);
  beam(-L / 2, e1, y, y + t * 1.5, t * 0.93, red, bend);
  beam(-L / 2, e1 - 0.5 * r, y + t * 1.5, y + t * 2.3, t * 1.29, black, bend);
  // What they stand on who build it.
  for (const [x, z] of [[-b * 0.62, 1.5], [-b * 0.62, -1.5], [e0 * 0.4, 1.5], [e0 * 0.4, -1.5]]) m.color(pole, 0.06).stick([x, -1.5, z * r], [x, h * 1.04, z * r], r * 0.14, r * 0.11, 5);
  for (const k of [0.24, 0.48, 0.66, 0.86]) for (const z of [1.5, -1.5]) m.stick([-b * 0.72, h * k, z * r], [e0 * 0.4 + b * 0.1, h * k, z * r], r * 0.1, r * 0.1, 4);
  for (const k of [0.48, 0.66]) m.color(raw, 0.08).box(b * 0.72, r * 0.16, r * 3.1, -b * 0.31, h * k + r * 0.1, 0);
  // The rest.
  const dots = (at: (k: number) => P3, long: number) => {
    const n = Math.max(3, Math.round(long / (r * 2.1)));
    for (let i = 0; i < n; i++) m.color(line, 0.84).stick(at((i + 0.18) / n), at((i + 0.74) / n), r * 0.23, r * 0.23, 4);
  };
  for (const s of [-1, 1]) dots((k) => [b + s * r, h * 0.93 * k, 0], h);
  for (const v of [nuki, nuki + t * 1.5]) dots((k) => [e0 + (b + r * 3.5 - e0) * k, v, 0], b + r * 3.5);
  for (const v of [y, y + t * 2.3]) dots((k) => [e1 + (L / 2 - e1) * k, v + bend(e1 + (L / 2 - e1) * k), 0], L / 2);
  for (const [x, v, u] of [[b + r * 3.5, nuki, t * 1.5], [L / 2, y + bend(L / 2), t * 2.3]]) dots((k) => [x, v + u * k, 0], r * 5);
}
export class Site {
  readonly mesh: THREE.Mesh;
  private off = { value: 0 };
  private front = { value: 0 };
  private s = 0;
  private t = -1;
  private struck = 0;
  constructor(private e: Engine, private fx: Fx) {
    const m = new Mesher(rng(77));
    m.obj(0, 0, 0, 0, GROW);
    undone(m, 14.5, 17, 0.92);
    this.mesh = new THREE.Mesh(toGeo(m.raw()), e.paper({ uOff: this.off, uFront: this.front }));
    this.mesh.frustumCulled = this.mesh.visible = false;
    e.scene.add(this.mesh);
  }
  begin(s: number) {
    this.s = s;
    this.off.value = -s;
    this.t = 0;
    this.struck = 0;
  }
  clear() {
    this.t = -1;
    this.mesh.visible = false;
  }
  step(dt: number, cam: number) {
    if (this.t < 0) return;
    this.t += dt;
    this.front.value = this.s + 14 + 90 * clamp(this.t / 0.34);
    if (this.struck < 3 && this.t > 0.08 + this.struck * 0.13) this.fx("wood", 0.34, { rate: 1.25 + this.struck++ * 0.12 });
    this.mesh.visible = this.s > cam - 1;
    if (!this.mesh.visible) this.t = -1;
  }
}
