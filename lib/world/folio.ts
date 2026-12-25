// 一指成词: the whole picture on the glass is one sheet of paper. A finger pulls it over from the side, along a crease that is
// always square to the way the finger goes, and under it lies the next country, alive already. A tap folds its four corners in
// and then its two ends, and what is left of it flies off. The crane belongs to none of the sheets: it stays above them all.
// Here is only the paper; what world is under it, and which way is right, is known elsewhere. Places are in pixels of the page.
import * as THREE from "three";
import { FULL, PAL_N } from "./glsl";
import type { Engine } from "./engine";
import type { RGB } from "./kit";
import { LIGHTS, pack } from "./light";

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const ease = (k: number) => k * k * (3 - 2 * k);

const FRAG = /* glsl */ `precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uA, uB, uInk, uFibre; uniform vec2 uS; uniform float uPx;
uniform vec3 uL[4]; uniform vec4 uUp; // creases: across them, and how far off; how high each flap stands, below 0 there is none
uniform vec3 uM[2]; uniform vec2 uUp2; // the same for what is folded once already
uniform vec4 uAt; // the sheet's size, its turn, and where its middle is
uniform vec4 uKana; // where on the flap it is written, how large, how dark
uniform vec3 uDye, uLine; uniform float uKind, uBad, uOn; uniform vec4 uBird;
const float F=900.; const vec3 SUN=vec3(-.36,-.52,.775);
float rect(vec2 p){ vec2 d=max(-p,p-uS); return max(d.x,d.y); }
// What is left lying of it is always one piece without a dent: how far out of that a place is.
float left1(vec2 p){ float d=rect(p); for(int i=0;i<4;i++) if(uUp[i]>=0.) d=max(d,dot(p,uL[i].xy)-uL[i].z); return d; }
float left2(vec2 p){ float d=left1(p); for(int i=0;i<2;i++) if(uUp2[i]>=0.) d=max(d,dot(p,uM[i].xy)-uM[i].z); return d; }
// Which place of the sheet has come to lie over p, and how far from the crease. It stands up towards the eye, so it is
// larger the farther out it is.
vec3 over(vec2 p, vec3 l, float a){ float t=l.z-dot(p,l.xy), sa=sin(a), u=t/(cos(a)+max(t,0.)*sa/F); vec2 x=vec2(-l.y,l.x); float m=dot(uS*.5,x), v=m+(dot(p,x)-m)*(1.-max(u,0.)*sa/F); return vec3(l.xy*(l.z+u)+x*v,t); }
float aa(float d){ return clamp(.5+d*uAt.x/uPx,0.,1.); }
float hair(float d, float w){ return smoothstep(w+.7,w-.5,abs(d)); }
float waves(vec2 p){ const float R=30.; float g=0.; for(int k=0;k<3;k++){ float r=floor(p.y/(R*.5))+float(k), q=mod(r,2.)*.5; vec2 c=vec2((floor(p.x/(R*2.)-q)+.5+q)*R*2.,(r+1.)*R*.5); float d=length(p-c); if(d<R) g=max(hair(mod(d+R/6.,R/3.)-R/6.,.7),hair(d-R+1.,1.1)); } return g; }
float hemp(vec2 p){ const float A=58.; vec2 q=vec2(p.x/A-p.y/(A*1.7320508),p.y/(A*.8660254)); vec2 i=floor(q), f=q-i; vec3 b=f.x+f.y<1.?vec3(f.x,f.y,1.-f.x-f.y):vec3(1.-f.x,1.-f.y,f.x+f.y-1.); float h=A*.8660254; float e=min(b.x,min(b.y,b.z))*h;
  // From the middle of each to its corners.
  vec3 w=abs(b.yzx-b.zxy)*h*.5774; float s=b.x<b.y?(b.x<b.z?w.x:w.z):(b.y<b.z?w.y:w.z); return max(hair(e,.8),hair(s,.7)); }
float rings(vec2 p){ const float R=27.; vec2 a=p-round(p/(2.*R))*2.*R, b=p-R-round((p-R)/(2.*R))*2.*R; return max(hair(length(a)-R+.5,.8),hair(length(b)-R+.5,.8)); }
vec3 back(vec2 p, float t, float a, vec2 n, float edge){
  float f=texture(uFibre,p/230.).r-.5, g=uKind<.5?waves(p):uKind<1.5?hemp(p):rings(p);
  vec3 c=mix(uDye,vec3(.78,.20,.14),uBad); c*=1.+.55*f; c=mix(c,uLine,g*(.5+.3*f));
  // The picture on the other side shows through a little.
  c*=.86+.26*dot(texture(uA,vec2(p.x/uS.x,1.-p.y/uS.y)).rgb,vec3(.34));
  // Round where it is bent, flat from there on.
  float R=5.+30.*a; vec3 m=normalize(mix(vec3(n,.12),vec3(n*sin(a),cos(a)),smoothstep(0.,1.,sqrt(clamp(t/R,0.,1.)))));
  c*=.46+.54*max(0.,dot(m,SUN))/SUN.z;
  return mix(c,vec3(.98,.95,.87)*(.75+.25*max(0.,dot(m,SUN))/SUN.z),smoothstep(2.6,1.4,edge)*.85); }
void main(){
  vec2 p0=vec2(vUv.x,1.-vUv.y)*uS; vec3 c=texture(uB,vUv).rgb; if(uOn<.5){ o=vec4(c,1.); return; }
  float cs=cos(uAt.y), sn=sin(uAt.y); vec2 q=mat2(cs,sn,-sn,cs)*(p0-uAt.zw)/uAt.x+uS*.5, sun=mat2(cs,sn,-sn,cs)*SUN.xy;
  float high=max(max(max(uUp.x,uUp.y),max(uUp.z,uUp.w)),max(uUp2.x,uUp2.y)), off=1.-uAt.x;
  high=max(high,0.);
  // What lies under it all is in its shadow, which falls away from the light.
  float s=left2(q+sun*(6.+30.*min(1.,high+off*2.))/uAt.x)*uAt.x, lies=aa(-left2(q));
  c*=1.-(.5*exp(-max(s,0.)/(7.+20.*high+30.*min(1.,off*8.)))+.16*exp(-max(s,0.)/90.))*(1.-smoothstep(.5,.96,off));
  vec3 top=texture(uA,vec2(q.x/uS.x,1.-q.y/uS.y)).rgb; top=mix(top,vec3(.98,.95,.87),smoothstep(3.2,2.,-rect(q))*smoothstep(0.,.012,off)*.9);
  float all=lies, ink=0.;
  for(int i=0;i<4;i++) if(uUp[i]>=0.){ float h=uUp[i]; vec3 r=over(q+sun*(4.+34.*h),uL[i],h); float e=max(rect(r.xy),-r.z); top*=1.-.5*exp(-max(e,0.)/(4.+26.*h));
    r=over(q,uL[i],h); e=rect(r.xy); float k=aa(-e)*aa(r.z); if(k>0.){ vec3 b=back(r.xy,r.z,h,uL[i].xy,-e); top=mix(all>0.?top:b,b,k); all=max(all,k); ink=max(ink,k); } }
  for(int i=0;i<2;i++) if(uUp2[i]>=0.){ float h=uUp2[i]; vec3 r=over(q+sun*(4.+34.*h),uM[i],h); float e=max(left1(r.xy),-r.z); top*=1.-.5*exp(-max(e,0.)/(4.+26.*h));
    r=over(q,uM[i],h); e=left1(r.xy); float k=aa(-e)*aa(r.z); if(k>0.){ vec3 b=back(r.xy+uS*.37,r.z,h,uM[i].xy,-e); top=mix(all>0.?top:b,b,k); all=max(all,k); ink=max(ink,k); } }
  if(uUp2.x>=0.&&left2(q)>0.) { float k=0.; for(int i=0;i<2;i++){ vec3 r=over(q,uM[i],uUp2[i]); k=max(k,aa(-left1(r.xy))*aa(r.z)); } all=max(lies,k); }
  if(uKana.w>0.){ vec2 k=(q-uKana.xy)/uKana.z+.5; if(k.x>0.&&k.x<1.&&k.y>0.&&k.y<1.){ float a=texture(uInk,vec2(k.x,1.-k.y)).r*uKana.w*ink; top=mix(top,vec3(1.,.97,.89)*(.7+.42*dot(top,vec3(.34))),a); } }
  // The crane over it all has its shadow on the paper.
  vec2 b=(p0-uBird.xy)/uBird.z; b=vec2(b.x*.92,(b.y+.34*abs(b.x)-.12)*2.7); top*=1.-uBird.w*exp(-dot(b,b))*vec3(.8,1.,.72);
  o=vec4(mix(c,top,all),1.); }`;

// What is over the paper is drawn by itself, on the finished picture: what the lens does to a picture is done to it at once.
const LAST = `uniform vec4 uGrade;
void main(){ bird(); vec3 x=o.rgb*uGrade.x*.62, c=clamp(x*(x*2.51+.03)/(x*(x*2.43+.59)+.14),0.,1.); float l=dot(c,vec3(.25,.6,.15)); c=mix(vec3(l),c,uGrade.y); c=mix(c,c*c*(3.-2.*c),.3); o=vec4(pow(c,vec3(1./2.2)),1.); }`;

// The back of a sheet: its colour, the colour of its lines, and which of the old patterns: waves, hemp leaves, rings.
export type Dye = { c: RGB; line: RGB; kind: 0 | 1 | 2 };
export type Way = "tap" | "left" | "up" | "right" | "down";
const TO: Record<Exclude<Way, "tap">, [number, number]> = { left: [-1, 0], up: [0, -1], right: [1, 0], down: [0, 1] };
export const angleOf = (w: Exclude<Way, "tap">) => Math.atan2(TO[w][1], TO[w][0]);

export class Folio {
  on = false;
  private a!: THREE.WebGLRenderTarget;
  private b!: THREE.WebGLRenderTarget;
  private mat: THREE.ShaderMaterial;
  // It keeps a light of its own up here, cool and clear, with a little of that of the country below.
  private light = { value: new Float32Array(PAL_N * 8) };
  private clear = new Float32Array(PAL_N * 4);
  private grade = { value: new THREE.Vector4(1, 1, 0.6, 0) };
  private made = new Map<THREE.Mesh, THREE.ShaderMaterial>();
  private ink = document.createElement("canvas");
  private tex: THREE.CanvasTexture;
  private written = "";
  private W = 1;
  private H = 1;
  // over: what stays above the paper: the crane, and its feathers.
  constructor(private e: Engine, private over: () => THREE.Mesh[]) {
    this.ink.width = this.ink.height = 256;
    pack(LIGHTS.fuyu, this.clear, 0);
    this.tex = new THREE.CanvasTexture(this.ink);
    this.tex.generateMipmaps = true;
    this.tex.minFilter = THREE.LinearMipmapLinearFilter;
    const v3 = () => new THREE.Vector3(), v4 = () => new THREE.Vector4();
    this.mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: FULL, fragmentShader: FRAG, depthTest: false, depthWrite: false,
      uniforms: {
        uA: { value: null }, uB: { value: null }, uInk: { value: this.tex }, uFibre: e.u.uPaper, uS: { value: new THREE.Vector2(1, 1) },
        uL: { value: [v3(), v3(), v3(), v3()] }, uUp: { value: new THREE.Vector4(-1, -1, -1, -1) }, uM: { value: [v3(), v3()] }, uUp2: { value: new THREE.Vector2(-1, -1) },
        uAt: { value: new THREE.Vector4(1, 0, 0, 0) }, uKana: { value: v4() }, uDye: { value: v3() }, uPx: { value: 1 }, uLine: { value: v3() }, uKind: { value: 0 }, uBad: { value: 0 }, uOn: { value: 0 }, uBird: { value: new THREE.Vector4(0, 0, 1, 0) },
      },
    });
    this.size();
  }
  private size() {
    const v = this.e.gl.getDrawingBufferSize(new THREE.Vector2());
    if (this.a?.width === v.x && this.a.height === v.y) return;
    this.a?.dispose();
    this.b?.dispose();
    const mk = () => new THREE.WebGLRenderTarget(v.x, v.y, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.a = mk();
    this.b = mk();
  }
  warm(cam: THREE.Camera) {
    this.each((m) => this.e.gl.compile(m, cam));
  }
  // Each of them in the dress it has up here.
  private each(f: (m: THREE.Mesh) => void) {
    for (const m of this.over()) {
      const was = m.material as THREE.ShaderMaterial;
      let own = this.made.get(m);
      if (!own) {
        const end = was.fragmentShader.lastIndexOf("void main()");
        own = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: was.vertexShader, fragmentShader: `${was.fragmentShader.slice(0, end)}void bird()${was.fragmentShader.slice(end + 11)}\n${LAST}`, uniforms: { ...was.uniforms, P: this.light, uGrade: this.grade } });
        this.made.set(m, own);
      }
      m.material = own;
      f(m);
      m.material = was;
    }
  }
  // From now on the picture goes through here, and the crane is laid on top of it.
  open(W: number, H: number) {
    this.on = true;
    [this.W, this.H] = [W, H];
    this.size();
    this.flat();
    this.lit(1e3, 0);
    this.e.out = () => (this.size(), this.b);
    this.e.after = () => this.draw();
    this.e.onMirror = (on) => this.show(on);
    this.show(false);
  }
  private show(on: boolean) {
    this.over().forEach((m) => (m.visible = on));
  }
  close() {
    this.on = false;
    this.e.out = this.e.after = this.e.onMirror = null;
    this.show(true);
    this.a.dispose();
    this.b.dispose();
    this.a = this.b = undefined!;
  }
  destroy() {
    this.a?.dispose();
    this.b?.dispose();
    this.tex.dispose();
    this.mat.dispose();
    this.made.forEach((m) => m.dispose());
  }
  // What is on the glass now is a sheet from here on; the next picture made is what lies under it.
  take(d: Dye) {
    [this.a, this.b] = [this.b, this.a];
    const u = this.mat.uniforms;
    u.uOn.value = 1;
    u.uDye.value.set(...d.c);
    u.uLine.value.set(...d.line);
    u.uKind.value = d.kind;
    u.uBad.value = 0;
    this.flat();
    u.uOn.value = 1;
  }
  flat() {
    const u = this.mat.uniforms;
    u.uOn.value = 0;
    u.uUp.value.set(-1, -1, -1, -1);
    u.uUp2.value.set(-1, -1);
    u.uAt.value.set(1, 0, this.W / 2, this.H / 2);
    u.uKana.value.w = 0;
  }
  write(kana: string) {
    if (kana === this.written) return;
    this.written = kana;
    const g = this.ink.getContext("2d")!, n = [...kana].length;
    g.fillStyle = "#000";
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `800 ${n > 1 ? 236 / n : 214}px "Shippori Mincho B1", "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", "Noto Serif CJK JP", serif`;
    g.fillText(kana, 128, 134);
    this.tex.needsUpdate = true;
  }
  // The finger is on it: it comes away from what is under it.
  lifted(k: number) {
    this.mat.uniforms.uAt.value.x = 1 - 0.035 * k;
  }
  bad(k: number) {
    this.mat.uniforms.uBad.value = k;
  }
  // Pulled over. to: which way, as an angle; m: how far the crease has gone, 0 to 1; up: how high the flap stands.
  pull(to: number, m: number, up: number, ink = 1) {
    const u = this.mat.uniforms, { W, H } = this, c = Math.cos(to), s = Math.sin(to), n = [-c, -s];
    const reach = (x: number, y: number) => Math.max(0, W * x) + Math.max(0, H * y), far = reach(n[0], n[1]), all = far + reach(c, s), at = far - m * all;
    u.uL.value[0].set(n[0], n[1], at);
    u.uUp.value.set(m > 0 ? up : -1, -1, -1, -1);
    // It is written at one place on the back, so it comes in with the flap and goes out with it: over the crane or beside it, never behind.
    const flap = m * all, size = Math.min(W, H) * 0.32, in1 = Math.min(flap * 0.5, size * 0.62), tall = H >= W, mx = W * (tall ? 0.8 : 0.5), my = H * (tall ? 0.39 : 0.64), off = at - in1 - (mx * n[0] + my * n[1]), big = clamp(flap * 0.86, 1, size);
    u.uKana.value.set(mx + n[0] * off, my + n[1] * off, big, ink * clamp((flap - 40) / 60, 0, 1));
  }
  static all(to: number, W: number, H: number) {
    return Math.abs(Math.cos(to)) * W + Math.abs(Math.sin(to)) * H;
  }
  // The four corners come in, then both ends, then it goes to where the crane is and is gone. k: 0 to 1.
  pack(k: number, bird: [number, number]) {
    const u = this.mat.uniforms, { W, H } = this, w = Math.min(W, H), long = Math.max(W, H), R = Math.SQRT1_2;
    const first = [0, 1, 2, 3].map((i) => ease(clamp((k - 0.035 * i) / 0.34, 0, 1))), ends = [0, 1].map((i) => ease(clamp((k - 0.4 - 0.05 * i) / 0.26, 0, 1))), go = clamp((k - 0.66) / 0.34, 0, 1);
    [[0, 0], [W, H], [W, 0], [0, H]].forEach(([x, y], i) => {
      const n: [number, number] = [(x ? 1 : -1) * R, (y ? 1 : -1) * R], far = x * n[0] + y * n[1];
      u.uL.value[i].set(n[0], n[1], far - first[i] * w * R * 0.5);
      u.uUp.value.setComponent(i, first[i] > 0.001 ? Math.sin(Math.PI * first[i]) * 0.9 : -1);
    });
    const tall = H >= W;
    [-1, 1].forEach((d, i) => {
      const n = tall ? [0, d] : [d, 0], far = d > 0 ? long : 0;
      // Both ends to the middle.
      u.uM.value[i].set(n[0], n[1], far * d - ends[i] * long * 0.25);
      u.uUp2.value.setComponent(i, ends[i] > 0.001 ? Math.sin(Math.PI * ends[i]) : -1);
    });
    const e = go * go, size = (1 - 0.035) * (1 - 0.1 * ease(clamp(k / 0.6, 0, 1))) * (1 - e) + 0.05 * e;
    u.uAt.value.set(size, e * 2.4, W / 2 + (bird[0] - W / 2) * ease(go), H / 2 + (bird[1] - H / 2) * ease(go) - Math.sin(Math.PI * go) * H * 0.05);
    u.uKana.value.w = 0;
    if (k >= 1) this.flat();
  }
  // k: how far it is out of the flight and up here.
  lit(dt: number, k: number) {
    const to = this.e.u.P.value as Float32Array, own = this.light.value, q = 1 - Math.exp(-5 * dt), w = 1 - 0.72 * k, n = PAL_N * 4;
    for (let i = 0; i < n; i++) own[i] = own[i + n] = own[i] + (this.clear[i] + (to[i] - this.clear[i]) * w - own[i]) * q;
    this.grade.value.set(own[13 * 4], own[13 * 4 + 1], 0, 0);
  }
  resize(W: number, H: number) {
    [this.W, this.H] = [W, H];
  }
  // Where the crane is, for its shadow.
  shade(x: number, y: number, size: number, k: number) {
    this.mat.uniforms.uBird.value.set(x + size * 0.16, y + size * 0.42, size, k);
  }
  private draw() {
    const { gl, cam } = this.e, u = this.mat.uniforms;
    u.uA.value = this.a.texture;
    u.uB.value = this.b.texture;
    u.uS.value.set(this.W, this.H);
    u.uPx.value = this.W / this.b.width;
    this.e.pass(this.mat, null);
    gl.clearDepth();
    this.show(true);
    this.each((m) => gl.render(m, cam));
    this.show(false);
  }
}
