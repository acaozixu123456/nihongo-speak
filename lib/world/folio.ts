// 一指成词: the whole picture on the glass is one sheet of paper. A finger pulls it over from the side, along a crease that is
// always square to the way the finger goes, and under it lies the next country, alive already. Doubled over it is folded smaller
// still and flies off as a scrap. A tap folds its four corners in and then its two ends; and where a kana is taken away, the
// sheet is torn in two, from under the finger on. The cranes belong to none of the sheets:
// they stay above them all.
// Here is only the paper; what world is under it, and which way is right, is known elsewhere. Places are in pixels of the page.
import * as THREE from "three";
import { FULL, PAL_N } from "./glsl";
import type { Engine } from "./engine";
import type { RGB } from "./kit";
import { LIGHTS, pack } from "./light";

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const ease = (k: number) => k * k * (3 - 2 * k);

const FRAG = /* glsl */ `precision highp float; in vec2 vUv; out vec4 o;
uniform sampler2D uA, uB, uFibre; uniform vec2 uS; uniform float uPx;
uniform vec3 uL[4]; uniform vec4 uUp; // creases: across them, and how far off; how high each flap stands, below 0 there is none
uniform vec3 uM[2]; uniform vec2 uUp2; // the same for what is folded once already
uniform vec4 uAt; // the sheet's size, its turn, and where its middle is
uniform vec4 uRip; // how far down it is torn, how wide it gapes there, how far the halves have turned, and gone
uniform vec4 uTorn; // no two tears are one: where in the noise, how slanting, how far out of the middle; and from below, or the broad side changed
uniform vec3 uDye, uLine; uniform float uKind, uBad, uOn; uniform vec4 uBird;
const float F=900.; const vec3 SUN=vec3(-.36,-.52,.775);
float rect(vec2 p){ vec2 d=max(-p,p-uS); return max(d.x,d.y); }
// What is left lying of it is always one piece without a dent: how far out of that a place is.
float left1(vec2 p){ float d=rect(p); for(int i=0;i<4;i++) if(uUp[i]>=0.) d=max(d,dot(p,uL[i].xy)-uL[i].z); return d; }
float left2(vec2 p){ float d=left1(p); for(int i=0;i<2;i++) if(uUp2[i]>=0.) d=max(d,dot(p,uM[i].xy)-uM[i].z); return d; }
// Which place of the sheet has come to lie over p, and how far from the crease. It stands up towards the eye, so it is
// larger the farther out it is.
vec3 over(vec2 p, vec3 l, float a){ float t=l.z-dot(p,l.xy), sa=sin(a), u=t/(cos(a)+max(t,0.)*sa/F); vec2 x=vec2(-l.y,l.x); float m=dot(uS*.5,x), v=m+(dot(p,x)-m)*(1.-max(u,0.)*sa/F); return vec3(l.xy*(l.z+u)+x*v,t); }
// Where the tear runs, and what lies at a place of either half.
float h1(float n){ return fract(sin(n*91.345)*4758.545); }
float n1(float x){ float i=floor(x), f=x-i; f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f)-.5; }
float jag(float y){ float w=min(uS.x,uS.y); y+=uTorn.x; return uS.x*.5+w*(uTorn.z+uTorn.y*((y-uTorn.x)/uS.y-.5))+w*.07*n1(y/170.+3.)+26.*n1(y/71.+9.)+11.*n1(y/27.+4.)+4.6*n1(y/11.)+2.4*n1(y/4.6+7.)+1.2*n1(y/2.1+1.); }
vec2 half_(vec2 p, float d){ p-=vec2(d,.62)*uRip.w*uS.x; float a=-d*uRip.z, c=cos(a), s=sin(a); vec2 v=vec2(uS.x*.5,uS.y*1.12); p=v+mat2(c,s,-s,c)*(p-v); float o=max(0.,uRip.x-p.y); p.x-=d*uRip.y*o*(.35+.65*o/max(uRip.x,1.)); return p; }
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
  c*=1.-(.5*exp(-max(s,0.)/(7.+20.*high+30.*min(1.,off*8.)))+.16*exp(-max(s,0.)/90.))*(1.-smoothstep(.5,.96,off))*(1.-smoothstep(0.,40.,uRip.y*uRip.x));
  vec3 top=texture(uA,vec2(q.x/uS.x,1.-q.y/uS.y)).rgb; top=mix(top,vec3(.98,.95,.87),smoothstep(3.2,2.,-rect(q))*smoothstep(0.,.012,off)*.9);
  float all=lies, flap=0.;
  for(int i=0;i<4;i++) if(uUp[i]>=0.){ float h=uUp[i]; vec3 r=over(q+sun*(4.+34.*h),uL[i],h); float e=max(rect(r.xy),-r.z); top*=1.-.5*exp(-max(e,0.)/(4.+26.*h));
    r=over(q,uL[i],h); e=rect(r.xy); float k=aa(-e)*aa(r.z); if(k>0.){ vec3 b=back(r.xy,r.z,h,uL[i].xy,-e); top=mix(all>0.?top:b,b,k); all=max(all,k); flap=max(flap,k); } }
  for(int i=0;i<2;i++) if(uUp2[i]>=0.){ float h=uUp2[i]; vec3 r=over(q+sun*(4.+34.*h),uM[i],h); float e=max(left1(r.xy),-r.z); top*=1.-.5*exp(-max(e,0.)/(4.+26.*h));
    r=over(q,uM[i],h); e=left1(r.xy); float k=aa(-e)*aa(r.z); if(k>0.){ vec3 b=back(r.xy+uS*.37,r.z,h,uM[i].xy,-e); top=mix(all>0.?top:b,b,k); all=max(all,k); flap=max(flap,k); } }
  if(uUp2.x>=0.&&left2(q)>0.) { float k=0.; for(int i=0;i<2;i++){ vec3 r=over(q,uM[i],uUp2[i]); k=max(k,aa(-left1(r.xy))*aa(r.z)); } all=max(lies,k); }
  if(uRip.x>0.){
    // Torn: two halves. Along the tear the white inside of the paper shows, broad on the one half, narrow on the other.
    bool low=uTorn.w>1.5; if(low){ q.y=uS.y-q.y; sun.y=-sun.y; } float wide_=mod(uTorn.w,2.);
    all=0.; vec3 rim=mix(vec3(.98,.95,.87),vec3(.86,.22,.15),uBad*.85); float dim=0.;
    for(int i=0;i<2;i++){ float d=float(i)*2.-1.; vec2 r=half_(q,d), w=half_(q+sun*(7.+uRip.y*60.+uRip.w*70.),d);
      dim=max(dim,.5*exp(-max(max(rect(w),-d*(w.x-jag(w.y))),0.)/(6.+34.*uRip.w)));
      float e=d*(r.x-jag(r.y))+3.*smoothstep(-6.,2.,r.y-uRip.x), k=aa(min(e,-rect(r))), f=texture(uFibre,r/120.).r; if(k<=0.) continue;
      vec3 t=texture(uA,vec2(r.x/uS.x,low?r.y/uS.y:1.-r.y/uS.y)).rgb; t=mix(t,rim*(.82+.36*f),smoothstep(3.2,2.,-rect(r))*.9);
      float open_=smoothstep(0.,14.,uRip.x-r.y), wide=float(i)==wide_?2.2+3.*(n1(r.y/19.+5.)+.5)+1.6*n1(r.y/5.):6.+11.*(n1(r.y/31.)+.5)+4.*n1(r.y/9.)+2.*n1(r.y/3.);
      // The torn fibres lie thin towards the edge, and the coloured skin ends in a small step above them.
      t*=1.-.3*open_*exp(-max(e-wide,0.)/14.); vec3 core=rim*(.86+.34*(f-.5)-.16*smoothstep(wide*.55,wide,e)+.05*n1(r.y/2.+r.x*.4)); t=mix(t,core,open_*smoothstep(wide+.7,wide-.7,e));
      top=mix(all>0.?top:t,t,k); all=max(all,k); }
    c*=1.-dim;
  }
  // The crane over it all has its shadow on the back of the paper; on a picture of the sky it would be a stain.
  vec2 b=(p0-uBird.xy)/uBird.z; b=vec2(b.x*.92,(b.y+.34*abs(b.x)-.12)*2.7); top*=1.-uBird.w*flap*exp(-dot(b,b))*vec3(.8,1.,.72);
  o=vec4(mix(c,top,all),1.); }`;

// What is over the paper is drawn by itself, on the finished picture: what the lens does to a picture is done to it at once.
// Its edge is as soft as it can be: gCover is how much of a pixel it takes, and what is left on this picture is how much is seen through it.
const LAST = `uniform vec4 uGrade;
void main(){ bird(); vec3 x=o.rgb*uGrade.x*.62, c=clamp(x*(x*2.51+.03)/(x*(x*2.43+.59)+.14),0.,1.); float l=dot(c,vec3(.25,.6,.15)); c=mix(vec3(l),c,uGrade.y); c=mix(c,c*c*(3.-2.*c),.3); o=vec4(pow(c,vec3(1./2.2)),gCover); }`;

// The back of a sheet: its colour, the colour of its lines, and which of the old patterns: waves, hemp leaves, rings.
export type Dye = { c: RGB; line: RGB; kind: 0 | 1 | 2 };
export type Way = "tap" | "left" | "up" | "right" | "down" | "cut";
type Side = Exclude<Way, "tap" | "cut">;
const TO: Record<Side, [number, number]> = { left: [-1, 0], up: [0, -1], right: [1, 0], down: [0, 1] };
// So many points wide is what is left of a sheet when it turns into a crane.
export const SCRAP = 44;
export const angleOf = (w: Side) => Math.atan2(TO[w][1], TO[w][0]);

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
  // The cranes are drawn by themselves, with soft edges, and then laid on the picture; how solid the glass is stays as it was,
  // or the page behind it would shine through them.
  private c!: THREE.WebGLRenderTarget;
  private lay = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: FULL, depthTest: false, depthWrite: false, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    fragmentShader: "precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uC; void main(){ o=texture(uC,vUv); }", uniforms: { uC: { value: null } },
  });
  private W = 1;
  private H = 1;
  // over: what stays above the paper: the crane, and its feathers.
  constructor(private e: Engine, private over: () => THREE.Mesh[]) {
    pack(LIGHTS.fuyu, this.clear, 0);
    const v3 = () => new THREE.Vector3(), v4 = () => new THREE.Vector4();
    this.mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: FULL, fragmentShader: FRAG, depthTest: false, depthWrite: false,
      uniforms: {
        uA: { value: null }, uB: { value: null }, uFibre: e.u.uPaper, uS: { value: new THREE.Vector2(1, 1) },
        uL: { value: [v3(), v3(), v3(), v3()] }, uUp: { value: new THREE.Vector4(-1, -1, -1, -1) }, uM: { value: [v3(), v3()] }, uUp2: { value: new THREE.Vector2(-1, -1) },
        uAt: { value: new THREE.Vector4(1, 0, 0, 0) }, uRip: { value: v4() }, uTorn: { value: v4() }, uDye: { value: v3() }, uPx: { value: 1 }, uLine: { value: v3() }, uKind: { value: 0 }, uBad: { value: 0 }, uOn: { value: 0 }, uBird: { value: new THREE.Vector4(0, 0, 1, 0) },
      },
    });
    this.size();
  }
  private size() {
    const v = this.e.gl.getDrawingBufferSize(new THREE.Vector2());
    if (this.a?.width === v.x && this.a.height === v.y) return;
    this.a?.dispose();
    this.b?.dispose();
    this.c?.dispose();
    const mk = () => new THREE.WebGLRenderTarget(v.x, v.y, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.a = mk();
    this.b = mk();
    this.c = new THREE.WebGLRenderTarget(v.x, v.y, { samples: 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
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
        const text = was.fragmentShader.replace("if(x>prof) discard;", "gCover=clamp((prof-x)/max(fwidth(x-prof),1e-4)+.5,0.,1.); if(gCover<=0.) discard;"), end = text.lastIndexOf("void main()");
        own = new THREE.ShaderMaterial({
          glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: was.vertexShader, fragmentShader: `${text.slice(0, end)}float gCover=1.;\nvoid bird()${text.slice(end + 11)}\n${LAST}`, uniforms: { ...was.uniforms, P: this.light, uGrade: this.grade },
          alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.ZeroFactor,
        });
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
    this.c.dispose();
    this.a = this.b = this.c = undefined!;
  }
  destroy() {
    this.a?.dispose();
    this.b?.dispose();
    this.c?.dispose();
    this.lay.dispose();
    this.mat.dispose();
    this.made.forEach((m) => m.dispose());
  }
  // What is on the glass now is a sheet from here on; the next picture made is what lies under it. again: the sheet hadn't come
  // back yet when the finger was on it once more; what is on the glass is what lies under it then, and it is the same sheet still.
  take(d: Dye, again = false) {
    if (!again) [this.a, this.b] = [this.b, this.a];
    const u = this.mat.uniforms;
    u.uOn.value = 1;
    u.uDye.value.set(...d.c);
    u.uLine.value.set(...d.line);
    u.uKind.value = d.kind;
    u.uBad.value = 0;
    const r = () => Math.random() - 0.5;
    if (!again) u.uTorn.value.set(Math.random() * 4000, 0.5 * r(), 0.24 * r(), 2 + (Math.random() < 0.5 ? 1 : 0));
    this.flat();
    u.uOn.value = 1;
  }
  // It is torn from below, where the finger holds it, and slantwise up to somewhere about the middle.
  tear(x: number) {
    const u = this.mat.uniforms.uTorn.value as THREE.Vector4, { W } = this, w = Math.min(W, this.H), top = W * (0.38 + 0.2 * Math.random());
    u.y = (top - x) / w;
    u.z = (x + top - W) / (2 * w);
  }
  flat() {
    const u = this.mat.uniforms;
    u.uOn.value = 0;
    u.uUp.value.set(-1, -1, -1, -1);
    u.uUp2.value.set(-1, -1);
    u.uAt.value.set(1, 0, this.W / 2, this.H / 2);
    u.uRip.value.set(0, 0, 0, 0);
  }
  // The finger is on it: it comes away from what is under it.
  lifted(k: number) {
    this.mat.uniforms.uAt.value.x = 1 - 0.035 * k;
  }
  bad(k: number) {
    this.mat.uniforms.uBad.value = k;
  }
  // Pulled over. to: which way, as an angle; m: how far the crease has gone, 0 to 1; up: how high the flap stands.
  pull(to: number, m: number, up: number) {
    const u = this.mat.uniforms, { W, H } = this, c = Math.cos(to), s = Math.sin(to), n = [-c, -s];
    const reach = (x: number, y: number) => Math.max(0, W * x) + Math.max(0, H * y), far = reach(n[0], n[1]);
    u.uL.value[0].set(n[0], n[1], far - m * (far + reach(c, s)));
    u.uUp.value.set(m > 0 ? up : -1, -1, -1, -1);
  }
  // Turned over all the way: doubled over, both ends in if it is long still, and what is left goes on a little the way it was
  // thrown, and then to where its crane is to be. m, up: as the finger left it; k: 0 to 1.
  tuck(to: number, m: number, up: number, k: number, at: [number, number]) {
    const u = this.mat.uniforms, { W, H } = this, w = Math.min(W, H), first = 1 - (1 - clamp(k / 0.46, 0, 1)) ** 1.8, c = Math.cos(to), s = Math.sin(to), flat = Math.abs(c) > Math.abs(s);
    this.pull(to, m + (0.5 - m) * first, up * (1 - first) + 1.05 * Math.sin(Math.PI * first));
    let kw = flat ? W / 2 : W, kh = flat ? H : H / 2;
    if (Math.max(kw / kh, kh / kw) > 1.8) {
      const tall = kh > kw, long = tall ? kh : kw;
      [-1, 1].forEach((d, i) => {
        const e = ease(clamp((k - 0.38 - 0.05 * i) / 0.27, 0, 1));
        u.uM.value[i].set(tall ? 0 : d, tall ? d : 0, (d > 0 ? long : 0) - (e * long) / 3);
        u.uUp2.value.setComponent(i, e > 0.001 ? Math.sin(Math.PI * e) : -1);
      });
      if (tall) kh /= 3;
      else kw /= 3;
    }
    const go = clamp((k - 0.44) / 0.56, 0, 1), e = 1 - (1 - go) ** 2.2, near = ease(go), size = 0.965 * (1 - e) + (SCRAP / Math.sqrt(kw * kh)) * e, a = Math.sin(Math.PI * near) * (c + s) * 0.5;
    // The middle of what is left of it.
    const x = W / 2 + (flat ? (Math.sign(c) * W) / 4 : 0), y = H / 2 + (flat ? 0 : (Math.sign(s) * H) / 4), out = Math.sin(Math.PI * near) * w * 0.12, dx = size * (W / 2 - x), dy = size * (H / 2 - y);
    u.uAt.value.set(size, a, x + (at[0] - x) * near + c * out + Math.cos(a) * dx + Math.sin(a) * dy, y + (at[1] - y) * near + s * out - Math.sin(a) * dx + Math.cos(a) * dy);
    if (k >= 1) this.flat();
  }
  static all(to: number, W: number, H: number) {
    return Math.abs(Math.cos(to)) * W + Math.abs(Math.sin(to)) * H;
  }
  // The four corners come in, then both ends, and what is left of it goes to where its crane is to be. k: 0 to 1.
  pack(k: number, to: [number, number]) {
    const u = this.mat.uniforms, { W, H } = this, w = Math.min(W, H), long = Math.max(W, H), R = Math.SQRT1_2;
    const first = [0, 1, 2, 3].map((i) => ease(clamp((k - 0.03 * i) / 0.36, 0, 1))), ends = [0, 1].map((i) => ease(clamp((k - 0.36 - 0.05 * i) / 0.27, 0, 1))), go = clamp((k - 0.6) / 0.4, 0, 1);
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
    const e = 1 - (1 - go) ** 2.2, size = (1 - 0.035) * (1 - 0.1 * ease(clamp(k / 0.6, 0, 1))) * (1 - e) + ((SCRAP * Math.SQRT2) / w) * e;
    u.uAt.value.set(size, ease(go) * 0.785, W / 2 + (to[0] - W / 2) * ease(go), H / 2 + (to[1] - H / 2) * ease(go) - Math.sin(Math.PI * go) * H * 0.04);
    if (k >= 1) this.flat();
  }
  // Torn in two from below, and the halves fall away to both sides. k: 0 to 1; to 0.3 it could still be left.
  rip(k: number) {
    const { W, H } = this, a = clamp(k / 0.42, 0, 1), b = ease(clamp((k - 0.2) / 0.8, 0, 1));
    this.mat.uniforms.uRip.value.set(H * 1.25 * a, 0.03 + 0.1 * a, 0.62 * b * b, (W > H ? 0.42 : 0.78) * b * b);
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
    const was = gl.getRenderTarget(), old = gl.getClearColor(new THREE.Color()), oldA = gl.getClearAlpha();
    gl.setRenderTarget(this.c);
    gl.setClearColor(0x000000, 1);
    gl.clear();
    this.show(true);
    // One after the other from the back: the feathers never lie over the body they grow from.
    this.each((m) => (gl.clearDepth(), gl.render(m, cam)));
    gl.setRenderTarget(was);
    gl.setClearColor(old, oldA);
    this.lay.uniforms.uC.value = this.c.texture;
    this.e.pass(this.lay, null);
    this.show(false);
  }
}
