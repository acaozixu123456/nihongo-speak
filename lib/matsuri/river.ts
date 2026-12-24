// The night river: sky, hills, the town with its lit windows, the water that mirrors all of it, and the
// fireworks over it. One WebGL2 picture in the manner of a 新版画 print, redrawn every frame.
//   pass 1  everything above the water line, with light brighter than white kept
//   pass 2  that light, blurred, for the glow
//   pass 3  the screen: the picture, its reflection broken by ripples, glow, paper grain
import { buffer, canvasTexture, freeTarget, program, rng, target, vao, type GL, type Prog, type Target } from "./gl";
import { paintTown, type Town } from "./town";
import { SHELLS, type Layer, type Shell } from "./shells";

const NOISE = `
float h1(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s; }
`;
const FULL = `out vec2 uv; void main(){ uv = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(uv*2.-1.,0,1); }`;

const FLASH = `
uniform vec4 fl[4]; uniform vec3 fc[4];
vec3 flash(vec2 p, float r){ vec3 s=vec3(0); for(int i=0;i<4;i++){ vec2 d=p-fl[i].xy; s += fc[i]*fl[i].w/(1.+dot(d,d)*r); } return s; }
`;

const SKY = `
in vec2 uv; out vec4 o;
uniform float A,H,T,cam,night,snow; uniform vec3 s0,s1,s2,s3,m0,m1; uniform vec4 moon;
${NOISE}${FLASH}
float ridge(float x, float s, float a, float seed){ return a*(.72*vn(vec2(x*s+seed,1.7))+.22*vn(vec2(x*s*2.7+seed,4.1))+.06*vn(vec2(x*s*9.3+seed,8.3))); }
void main(){
  vec2 p = vec2(uv.x*A, uv.y); float v = clamp((p.y-H)/(1.-H),0.,1.);
  vec3 c = mix(s3,s2,smoothstep(0.,.26,v)); c = mix(c,s1,smoothstep(.2,.58,v)); c = mix(c,s0,smoothstep(.5,.98,v));
  // the darker band a printer wipes along the top edge
  c *= 1.-.3*smoothstep(.8,1.02,v+.03*vn(vec2(p.x*5.,3.)));
  vec3 f = flash(p,16.);
  // moon
  vec2 md = p-moon.xy; float r = length(md); float R = moon.z;
  float disc = smoothstep(R,R-.0022,r);
  float lit = smoothstep(-.10,.10, sign(moon.w)*md.x/R - (1.-2.*abs(moon.w))*sqrt(max(0.,1.-md.y*md.y/(R*R))));
  c += vec3(1.,.93,.78)*(.20*exp(-r*11.)+.11*exp(-r*3.4))*(.35+.65*night)*(.25+.75*abs(moon.w));
  c = mix(c, vec3(1.18,1.1,.94)*(1.-.10*vn(md*70.)), disc*max(lit,.0)*(.55+.45*night));
  // stars
  vec2 g = p*vec2(46.); vec2 id=floor(g); float h=h1(id); vec2 sp=fract(g)-.5-(vec2(h1(id+3.1),h1(id+7.7))-.5)*.7;
  float tw=.6+.4*sin(T*(1.+h*3.)+h*40.);
  c += vec3(.95,.97,1.)*step(.80,h)*smoothstep(.055+.05*h1(id+1.),.0,length(sp))*night*tw*smoothstep(.22,.6,v)*(1.-disc)*1.1;
  // long flat clouds, lit from within by whatever bursts
  float n = fbm(vec2(p.x*2.1+T*.010-cam*.12, p.y*9.5)); float n2 = fbm(vec2(p.x*3.7-T*.006, p.y*17.+9.));
  float cl = smoothstep(.50,.74,n*.72+n2*.36)*smoothstep(.02,.22,v)*(1.-smoothstep(.55,.95,v));
  vec3 cc = mix(s2,s3,.55)*1.06;
  c = mix(c, cc, cl*.42); c += f*(.045+.20*cl);
  // Fuji far away
  float fx = p.x-A*.70+cam*.05; float fh = .158*(1.-H)/.6; float slope = fh*exp(-abs(fx)*5.2)*1.24-.018; float flat_ = min(slope, fh+.004*sin(fx*260.));
  float fy = p.y-H; float fuji = smoothstep(.0016,-.0016,fy-flat_);
  float cap = smoothstep(fh*.50,fh*.53,fy+(vn(vec2(fx*70.,2.))-.5)*fh*.42+(vn(vec2(fx*210.,5.))-.5)*fh*.16-(1.-snow)*fh*.18);
  float side=smoothstep(-.02,.05,fx+(vn(vec2(fx*60.,fy*50.))-.5)*.05); vec3 fj = mix(mix(m0*1.05,m1,side*.6), vec3(.95,.97,1.)*mix(vec3(1.),s2*1.2,.35+.35*side), cap); fj = mix(fj, s3, smoothstep(.085,.0,fy)*.85);
  c = mix(c, fj + f*.05, fuji*.94);
  // two ranges of hills, mist lying between them
  float r1 = .026+ridge(p.x+cam*.10,2.1,.050,3.); float a1 = smoothstep(.0014,-.0014,fy-r1);
  vec3 h1c = mix(m0, s3, smoothstep(r1*.9,0.,fy)*.75); h1c = mix(h1c, vec3(.9,.94,1.)*s2*1.5, snow*.35*smoothstep(.45,.7,vn(p*vec2(60.,90.)))); c = mix(c, h1c+f*.05, a1);
  float r2 = .014+ridge(p.x+cam*.18+4.,2.9,.050,11.); float a2 = smoothstep(.0014,-.0014,fy-r2);
  vec3 h2c = mix(m1, s3*.92, smoothstep(r2*.9,0.,fy)*.62); c = mix(c, h2c+f*.06, a2);
  o = vec4(c,1);
}`;

const TOWN_VS = `
uniform vec4 box; uniform float A; uniform float flip; out vec2 t; out vec2 p;
void main(){ vec2 q=vec2(gl_VertexID&1, gl_VertexID>>1); t=vec2(flip>.5?1.-q.x:q.x,q.y); p=box.xy+q*box.zw; gl_Position=vec4(p.x/A*2.-1., p.y*2.-1.,0,1); }`;
const TOWN_FS = `
in vec2 t; in vec2 p; out vec4 o; uniform sampler2D tex; uniform vec3 amb,s3; uniform float H;
${FLASH}
void main(){ vec4 c=texture(tex,t); if(c.a<.004) discard; vec3 k=c.rgb/c.a; float y=p.y-H;
  vec3 l=amb*(.86+.35*smoothstep(0.,.12,y)); vec3 f=flash(p,9.);
  vec3 col=k*l+k*f*.34; col=mix(col,s3*.8,(.30*smoothstep(.16,.02,y))*smoothstep(.02,.09,y));
  o=vec4(col*c.a,c.a); }`;

const LIGHT_VS = `
uniform vec4 box; uniform float A,T,flip; in vec4 r; in vec3 s; out vec2 q; out vec2 hs; out float lv; out float kind; out vec2 cell;
void main(){ vec2 c=vec2(gl_VertexID&1, gl_VertexID>>1)*2.-1.; float g=.020; hs=r.zw*box.zw*.5; q=c*(hs+g);
  vec2 ct=box.xy+vec2(flip>.5?1.-r.x-r.z:r.x,r.y)*box.zw+vec2(r.z,0.)*box.zw*.5; kind=s.x; cell=vec2(s.z*17.,s.z*5.);
  float sway=kind>.5?sin(T*1.6+s.z*30.)*.0016:0.; lv=s.y*(.92+.08*sin(T*(1.3+s.z*2.)+s.z*50.));
  vec2 p=ct+q+vec2(sway,0.); gl_Position=vec4(p.x/A*2.-1.,p.y*2.-1.,0,1); }`;
const LIGHT_FS = `
in vec2 q; in vec2 hs; in float lv; in float kind; in vec2 cell; out vec4 o;
void main(){ vec2 d=abs(q)-hs; float o1=length(max(d,0.)); float in_=smoothstep(.0009,-.0009,max(d.x,d.y));
  vec3 warm=kind>.5?vec3(1.,.42,.20):mix(vec3(1.,.70,.33),vec3(1.,.82,.52),fract(cell.x)); float body;
  if(kind>.5){ float e=length(q/hs); body=smoothstep(1.,.72,e)*(1.15-.5*e); } else { vec2 g=abs(fract((q/hs*.5+.5)*vec2(3.,3.))-.5); body=in_*(.55+.45*step(.07,min(.5-g.x,.5-g.y)))*(.80-.22*q.y/hs.y); }
  float glow=(exp(-o1*130.)*.075+exp(-o1*330.)*.06)*(1.-in_*.7)*(kind>.5?1.5:1.); o=vec4(warm*(body*(kind>.5?1.5:.66)+glow)*lv,0.); }`;

// Every spark is a short ribbon following its own path; the path is worked out here from its age.
const SPARK_VS = `
in vec2 k; in vec4 dir; in vec3 rnd; uniform vec2 O,px; uniform float A,R,t,kd,g,trail,life,wide,hold; uniform vec2 drift; out float ks; out float along; out float age; out vec3 rn;
vec2 at(float x){ x=max(x,0.); float e=1.-exp(-kd*x*dir.w); vec2 q=dir.xy*R*e/(1.-dir.z*e*.22); q.y-=g*(x-(1.-exp(-kd*x))/kd); return O+q+drift*x; }
void main(){ float L=life*(.72+.38*rnd.x); age=t/L; float tl=trail*(.75+.5*rnd.y); float a=t-k.x*min(tl,t);
  vec2 p=at(a), b=at(a-.012); vec2 d=(p-b)*px; float len=length(d); vec2 n=len>1e-4?vec2(-d.y,d.x)/len:vec2(1,0); vec2 tn=len>1e-4?d/len:vec2(0,1);
  float w=wide*mix(1.,.34,k.x)*(age>1.?0.:1.); vec2 off=(n*k.y*w + (k.x<.001?tn*w*.9:vec2(0)))/px; ks=k.y; along=k.x; rn=rnd; p+=off; gl_Position=vec4(p.x/A*2.-1.,p.y*2.-1.,0,1); }`;
const SPARK_FS = `
in float ks; in float along; in float age; in vec3 rn; out vec4 o; uniform vec3 c0,c1,c2; uniform float t,tw,mid,power;
void main(){ vec3 c=mix(c0,c1,smoothstep(.0,.16,age)); c=mix(c,c2,smoothstep(mid,mid+.18,age+along*.25)); float x=1.-ks*ks;
  float fade=(1.-smoothstep(.58,1.,age))*mix(1.,.0,along*along)*mix(1.,.45,along); float hot=exp(-along*9.)*(1.-smoothstep(.3,.9,age));
  float tk=mix(1.,.35+1.3*step(.45,fract(sin(floor(t*19.+rn.y*31.)*12.9+rn.z*78.2)*43758.5)),tw*smoothstep(.35,.7,age));
  o=vec4((c+vec3(1.,.93,.8)*hot*.8)*x*fade*tk*power,0.); }`;

const DOT_VS = `
in vec4 a; in vec4 b; uniform float A,ps; out vec4 c; void main(){ c=b; gl_Position=vec4(a.x/A*2.-1.,a.y*2.-1.,0,1); gl_PointSize=a.z*ps; }`;
const DOT_FS = `
in vec4 c; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; float g=c.a>.5?smoothstep(1.,.2,d):exp(-d*d*4.5)-.011; o=vec4(c.rgb*max(g,0.),0.); }`;
const FLAKE_FS = `
in vec4 c; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; float g=smoothstep(1.,.35,d)*c.a; o=vec4(c.rgb*g,g); }`;

const DOWN = `in vec2 uv; out vec4 o; uniform sampler2D tex; uniform vec2 px; uniform float cut;
void main(){ vec3 c=vec3(0); for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)*2.-1.; vec3 s=min(texture(tex,uv+d*px).rgb,vec3(6.)); float l=max(s.r,max(s.g,s.b)); c+=s*smoothstep(cut,cut+.7,l); } o=vec4(c*.25,1); }`;
const BLUR = `in vec2 uv; out vec4 o; uniform sampler2D tex; uniform vec2 d;
void main(){ vec3 c=texture(tex,uv).rgb*.227; c+=(texture(tex,uv+d*1.385).rgb+texture(tex,uv-d*1.385).rgb)*.316; c+=(texture(tex,uv+d*3.231).rgb+texture(tex,uv-d*3.231).rgb)*.0703; o=vec4(c,1); }`;

const FINAL = `
in vec2 uv; out vec4 o; uniform sampler2D tex,g1,g2; uniform float A,H,T,glow,night,shade; uniform vec3 w0,w1,s3; uniform vec4 moon; uniform vec2 res;
${NOISE}${FLASH}
vec3 tone(vec3 c){ float m=max(c.r,max(c.g,c.b)); vec3 k=1.-exp(-c*1.15); return mix(c,k,smoothstep(.55,1.5,m)); }
void main(){ vec2 p=vec2(uv.x*A,uv.y); vec3 c;
  if(uv.y>=H){ c=texture(tex,uv).rgb+(texture(g1,uv).rgb*.75+texture(g2,uv).rgb*.85)*glow; }
  else { float d=(H-uv.y)/H; float z=1./(d+.055); // the nearer the water, the longer its ripples
    float n1=vn(vec2(p.x*(2.2+z*.9)+T*.07,z*13.+T*.5)), n2=vn(vec2(p.x*(3.+z*1.6)+7.,z*37.-T*.7)), n3=vn(vec2(p.x*(1.4+z*.5)+T*.1,z*92.+T*.9));
    float wob=(n1-.5)*.55+(n2-.5)*.75+(n3-.5)*.85; float amp=.006+.045*d; vec2 q=vec2(uv.x+wob*amp/A, H+(H-uv.y)*.98+(n2-.5)*(.008+.03*d));
    vec3 r=vec3(0); float sm=.010+.085*d; float jt=h1(gl_FragCoord.xy)-.5; for(int i=0;i<6;i++){ float k=(float(i)+jt-2.)/6.; vec2 s=q+vec2((n3-.5)*k*amp*1.6/A,k*sm); s.y=max(s.y,H+.001); r+=min(texture(tex,s).rgb,vec3(2.6)); } r/=6.; r*=.80+.40*smoothstep(.25,.75,n2);
    vec3 glo=(texture(g1,q).rgb*.7+texture(g2,q).rgb*1.1)*glow;
    vec3 base=mix(w1,w0,smoothstep(0.,.75,d)); float fr=mix(.80,.50,smoothstep(0.,.9,d)); c=mix(base,r,fr)*mix(vec3(.93,.97,1.),vec3(.80,.90,1.),d)+glo*.8;
    // lines of light and dark a carver leaves for ripples
    float ln=vn(vec2(p.x*(2.6+z*.8)+T*.05,z*34.+n1*2.-T*.35)); float up=smoothstep(.70,.80,ln), dn=smoothstep(.30,.20,ln); c+=mix(s3,vec3(1.),.25)*up*(.035+.06*d)*(1.+0.*night); c*=1.-dn*.13;
    float mg=exp(-pow((p.x-moon.x+wob*.05)/(.020+.10*d),2.)); c+=vec3(1.,.93,.78)*mg*smoothstep(.55,.8,n2)*.34*night*(1.-d*.7)*abs(moon.w); c+=flash(vec2(p.x,2.*H-p.y),12.)*(.05+.10*up); }
  c=tone(c); c*=1.-shade*smoothstep(H+.06,H-.22,uv.y);
  vec2 fp=uv*res; float grain=vn(fp*.55)*.5+vn(fp*vec2(.03,.9))*.5; c*=.972+.056*grain; vec2 e=uv-.5; c*=1.-.22*dot(e,e)*1.6;
  o=vec4(c,1); }`;

type V3 = [number, number, number];
const hex = (s: string): V3 => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255) as V3;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// The light at sunset, in the blue hour and at night. day: for the hub before noon.
type Hue = { s0: V3; s1: V3; s2: V3; s3: V3; m0: V3; m1: V3; w0: V3; w1: V3; amb: V3; night: number; lamps: number };
const hue = (s0: string, s1: string, s2: string, s3: string, m0: string, m1: string, w0: string, w1: string, amb: V3, night: number, lamps: number): Hue =>
  ({ s0: hex(s0), s1: hex(s1), s2: hex(s2), s3: hex(s3), m0: hex(m0), m1: hex(m1), w0: hex(w0), w1: hex(w1), amb, night, lamps });
const HUES: Hue[] = [
  hue("#5f8fc0", "#8fb7d8", "#c5dbe6", "#f3e9d6", "#7f9bb5", "#5f7f98", "#3f6f96", "#8fb3c6", [1.02, 0.99, 0.95], 0, 0),
  hue("#4a6aa3", "#a58fb4", "#eba890", "#ffdca8", "#8a7fa3", "#5d6088", "#34507f", "#c79a98", [1.0, 0.84, 0.78], 0.05, 0.55),
  hue("#152f66", "#2d5796", "#6f8fbd", "#e0b9ad", "#40588f", "#2f4577", "#12284f", "#5f7fae", [0.66, 0.68, 0.9], 0.55, 1),
  hue("#0c1c44", "#143065", "#24508c", "#5686b4", "#1f3b6e", "#182e5a", "#0a1a3c", "#2b5688", [0.46, 0.54, 0.82], 1, 1),
];

type Live = { shell: Shell; x: number; y: number; at: number; scale: number; tint?: V3[]; icon?: { vao: WebGLVertexArrayObject; n: number }; lit?: boolean };
type Rocket = { x0: number; y0: number; x: number; y: number; t0: number; t1: number; c: V3; slow?: boolean };
type Dot = { x: number; y: number; vx: number; vy: number; g: number; s: number; born: number; life: number; c: V3; drag: number };

export type River = ReturnType<typeof makeRiver>;

const TRAIL = 14; // points along each ribbon

export function makeRiver(canvas: HTMLCanvasElement, opt: { snow?: number; moon?: number; maxDpr?: number } = {}) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: false })! as GL;
  if (!gl) throw new Error("webgl2");
  gl.getExtension("EXT_color_buffer_half_float");
  gl.getExtension("EXT_color_buffer_float");
  const snow = opt.snow ?? 0;
  const moonPhase = opt.moon ?? 0.9;
  const P: Record<string, Prog> = {
    sky: program(gl, FULL, SKY), town: program(gl, TOWN_VS, TOWN_FS), light: program(gl, LIGHT_VS, LIGHT_FS), spark: program(gl, SPARK_VS, SPARK_FS),
    dot: program(gl, DOT_VS, DOT_FS), flake: program(gl, DOT_VS, FLAKE_FS), down: program(gl, FULL, DOWN), blur: program(gl, FULL, BLUR), final: program(gl, FULL, FINAL),
  };
  const none = gl.createVertexArray()!;

  // ---- Town and its lights ----
  const town: Town = paintTown(snow);
  const townTex = canvasTexture(gl, town.canvas);
  const r = rng(99);
  const L = town.lights;
  const state = new Float32Array(L.length * 3);
  const want = new Float32Array(L.length);
  L.forEach((l, i) => state.set([l.k, 0, r()], i * 3));
  const lampRect = buffer(gl, new Float32Array(L.flatMap((l) => [l.x, l.y - l.h / 2, l.w, l.h])));
  const lampState = buffer(gl, state, gl.DYNAMIC_DRAW);
  const lampVao = vao(gl, P.light, [
    { buf: lampRect, attrs: [{ name: "r", size: 4, stride: 4, offset: 0, div: 1 }] },
    { buf: lampState, attrs: [{ name: "s", size: 3, stride: 3, offset: 0, div: 1 }] },
  ]);
  const windows = L.map((l, i) => ({ i, k: l.k, x: l.x })).filter((l) => l.k === 0).sort((a, b) => Math.abs(a.x - 0.36) - Math.abs(b.x - 0.36)).map((l) => l.i);

  // ---- Sparks ----
  const kn = new Float32Array((TRAIL + 1) * 2 * 2);
  for (let i = 0; i <= TRAIL; i++) kn.set([i / TRAIL, -1, i / TRAIL, 1], i * 4);
  const kBuf = buffer(gl, kn);
  const sparkVao = (data: Float32Array) => {
    const buf = buffer(gl, data);
    return vao(gl, P.spark, [
      { buf: kBuf, attrs: [{ name: "k", size: 2, stride: 2, offset: 0 }] },
      { buf, attrs: [{ name: "dir", size: 4, stride: 7, offset: 0, div: 1 }, { name: "rnd", size: 3, stride: 7, offset: 4, div: 1 }] },
    ]);
  };
  const MANY = 260;
  const ball = (() => {
    const d = new Float32Array(MANY * 7);
    // In an order that is even over the ball however few of them are drawn.
    for (let i = 0; i < MANY; i++) {
      const u = (i * 0.7548776662 + 0.5) % 1;
      const w = (i * 0.5698402909 + 0.5) % 1;
      const z = u * 2 - 1;
      const s = Math.sqrt(1 - z * z);
      const f = 0.93 + r() * 0.12;
      d.set([Math.cos(w * 6.2832) * s * f, Math.sin(w * 6.2832) * s * f, z * f, 0.92 + r() * 0.16, r(), r(), r()], i * 7);
    }
    return sparkVao(d);
  })();
  const ring = (() => {
    const n = 40;
    const d = new Float32Array(n * 7);
    for (let i = 0; i < n; i++) {
      const w = (i / n) * 6.2832;
      const tilt = 0.42;
      d.set([Math.cos(w), Math.sin(w) * tilt, Math.sin(w) * 0.9, 1, r(), r(), r()], i * 7);
    }
    return sparkVao(d);
  })();
  const icons = new Map<string, { vao: WebGLVertexArrayObject; n: number }>();
  function icon(id: string, pts: [number, number][]) {
    if (!icons.has(id)) {
      const d = new Float32Array(pts.length * 7);
      pts.forEach(([x, y], i) => d.set([x, y, 0, 0.96 + r() * 0.08, 0.55 + r() * 0.45, r(), r()], i * 7));
      icons.set(id, { vao: sparkVao(d), n: pts.length });
    }
    return icons.get(id)!;
  }

  const DOTS = 900;
  const dotData = new Float32Array(DOTS * 8);
  const dotBuf = buffer(gl, dotData, gl.DYNAMIC_DRAW);
  const dotAttrs = [{ name: "a", size: 4, stride: 8, offset: 0 }, { name: "b", size: 4, stride: 8, offset: 4 }];
  const dotVao = vao(gl, P.dot, [{ buf: dotBuf, attrs: dotAttrs }]);
  const FLAKES = 130;
  const flakes = Array.from({ length: FLAKES }, () => ({ x: r(), y: r(), z: 0.35 + r() * 0.65, p: r() * 7 }));
  const flakeData = new Float32Array(FLAKES * 8);
  const flakeBuf = buffer(gl, flakeData, gl.DYNAMIC_DRAW);
  const flakeVao = vao(gl, P.flake, [{ buf: flakeBuf, attrs: dotAttrs }]);

  // ---- State ----
  let w = 0;
  let h = 0;
  let A = 0.46;
  let scene: Target | null = null;
  let quart: [Target, Target] | null = null;
  let eighth: [Target, Target] | null = null;
  const view = { horizon: 0.42, tod: 3, cam: 0, shade: 0, snowing: snow, townH: 0.2 };
  const goal = { ...view };
  const bursts: Live[] = [];
  const rockets: Rocket[] = [];
  const dots: Dot[] = [];
  const flashes: { x: number; y: number; c: V3; at: number; k: number }[] = [];
  let T = 0;
  let last = 0;
  let lampsOn = 0.4;

  let sharp = 1;
  let slowFor = 0;
  function resize() {
    const dpr = Math.min(opt.maxDpr ?? 2, window.devicePixelRatio || 1) * sharp;
    const nw = Math.max(2, Math.round(canvas.clientWidth * dpr));
    const nh = Math.max(2, Math.round(canvas.clientHeight * dpr));
    if (nw === w && nh === h) return;
    w = canvas.width = nw;
    h = canvas.height = nh;
    A = w / h;
    [scene, ...(quart ?? []), ...(eighth ?? [])].forEach((t) => freeTarget(gl, t));
    scene = target(gl, w, h, true);
    quart = [target(gl, w >> 2, h >> 2, true), target(gl, w >> 2, h >> 2, true)];
    eighth = [target(gl, w >> 4 || 1, h >> 4 || 1, true), target(gl, w >> 4 || 1, h >> 4 || 1, true)];
  }

  const use = (p: Prog) => (gl.useProgram(p.p), p);
  const f1 = (p: Prog, o: Record<string, number>) => Object.entries(o).forEach(([k, x]) => gl.uniform1f(p.u(k), x));
  const f3 = (p: Prog, o: Record<string, V3>) => Object.entries(o).forEach(([k, x]) => gl.uniform3fv(p.u(k), x));
  const flA = new Float32Array(16);
  const flC = new Float32Array(12);
  const setFlash = (p: Prog) => {
    gl.uniform4fv(p.u("fl"), flA);
    gl.uniform3fv(p.u("fc"), flC);
  };
  const tri = () => {
    gl.bindVertexArray(none);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  function townBoxes() {
    const th = view.townH;
    const tw = th * town.aspect;
    const y = view.horizon - town.bank * th;
    const x0 = A / 2 - tw * 0.36 - view.cam * 0.35;
    const out: { box: [number, number, number, number]; flip: number }[] = [{ box: [x0, y, tw, th], flip: 0 }];
    for (let x = x0 + tw, k = 1; x < A; x += tw, k++) out.push({ box: [x, y, tw, th], flip: k % 2 });
    for (let x = x0 - tw, k = 1; x > -tw; x -= tw, k++) out.push({ box: [x, y, tw, th], flip: k % 2 });
    return out;
  }

  function drawLayer(b: Live, l: Layer, t: number) {
    const age = t - l.delay;
    if (age <= 0 || age > l.life * 1.12) return;
    const p = P.spark;
    const [c0, c1, c2] = b.tint ?? l.c;
    f1(p, { R: l.r * b.scale, t: age, kd: l.k, g: l.g, trail: l.trail, life: l.life, wide: l.wide * (h / 844), tw: l.tw, mid: l.mid, power: l.power, hold: 0 });
    f3(p, { c0, c1, c2 });
    gl.uniform2f(p.u("drift"), 0.004, 0);
    const at = l.at ?? [[0, 0]];
    const v = l.form === "icon" ? b.icon! : { vao: l.form === "ring" ? ring : ball, n: l.form === "ring" ? 40 : l.n };
    if (!v) return;
    gl.bindVertexArray(v.vao);
    for (const [ox, oy] of at) {
      gl.uniform2f(p.u("O"), b.x + ox * b.scale, b.y + oy * b.scale);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (TRAIL + 1) * 2, v.n);
    }
  }

  function fillDots(n: number, x: number, y: number, s: number, c: V3, a: number, hard = 0) {
    if (n >= DOTS) return n;
    dotData.set([x, y, s, 0, c[0] * a, c[1] * a, c[2] * a, hard], n * 8);
    return n + 1;
  }

  function render(now: number) {
    if (gl.isContextLost()) return;
    resize();
    // Frames that keep coming late cost it some sharpness, down to about half, never the other way.
    const gap = last ? now - last : 16;
    slowFor = gap > 21 && gap < 120 ? slowFor + 1 : Math.max(0, slowFor - 0.5);
    if (slowFor > 45 && sharp > 0.5) {
      sharp = Math.max(0.5, sharp * 0.82);
      slowFor = 0;
      resize();
    }
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    T += dt;
    const ease = 1 - Math.exp(-dt * 2.4);
    for (const k of ["horizon", "tod", "cam", "shade", "townH"] as const) view[k] += (goal[k] - view[k]) * ease;
    const i0 = Math.min(HUES.length - 2, Math.max(0, Math.floor(view.tod)));
    const q = Math.min(1, Math.max(0, view.tod - i0));
    const a = HUES[i0];
    const b = HUES[i0 + 1];
    const H = {} as Hue;
    for (const k of ["s0", "s1", "s2", "s3", "m0", "m1", "w0", "w1", "amb"] as const) H[k] = mix3(a[k], b[k], q);
    H.night = mix(a.night, b.night, q);
    H.lamps = mix(a.lamps, b.lamps, q);
    const sway = Math.sin(T * 0.13) * 0.006;
    const cam = view.cam + sway;
    const hz = view.horizon;
    const moon: [number, number, number, number] = [A * 0.23 - cam * 0.02, hz + (1 - hz) * 0.80, 0.034, moonPhase];

    // Light thrown by the bursts of the last moments, the four strongest.
    for (let i = flashes.length - 1; i >= 0; i--) if (T - flashes[i].at > 1.6) flashes.splice(i, 1);
    const top = flashes.map((f) => ({ f, s: f.k * Math.exp(-(T - f.at) * 3.1) * Math.min(1, (T - f.at) * 30) })).sort((x, y) => y.s - x.s).slice(0, 4);
    flA.fill(0);
    flC.fill(0);
    top.forEach(({ f, s }, i) => {
      flA.set([f.x, f.y, 0, s], i * 4);
      flC.set(f.c, i * 3);
    });

    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    // 1: above the water
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene!.fb);
    gl.viewport(0, 0, w, h);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, Math.max(0, Math.floor(hz * h) - 2), w, h);
    let p = use(P.sky);
    f1(p, { A, H: hz, T, cam, night: H.night, snow });
    f3(p, { s0: H.s0, s1: H.s1, s2: H.s2, s3: H.s3, m0: H.m0, m1: H.m1 });
    gl.uniform4fv(p.u("moon"), moon);
    setFlash(p);
    tri();

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    p = use(P.spark);
    f1(p, { A });
    gl.uniform2f(p.u("px"), h, h);
    for (let i = bursts.length - 1; i >= 0; i--) {
      const f = bursts[i];
      const t = T - f.at;
      if (t < 0) continue;
      if (!f.lit) {
        f.lit = true;
        for (const l of f.shell.layers) if (l.flash) flashes.push({ x: f.x, y: f.y, c: (f.tint ?? l.c)[1], at: f.at + l.delay, k: l.flash * f.scale });
      }
      if (t > f.shell.life) {
        bursts.splice(i, 1);
        continue;
      }
      for (const l of f.shell.layers) drawLayer(f, l, t);
    }

    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    p = use(P.town);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, townTex);
    gl.uniform1i(p.u("tex"), 0);
    f1(p, { A, H: hz });
    f3(p, { amb: H.amb, s3: H.s3 });
    setFlash(p);
    gl.bindVertexArray(none);
    const boxes = townBoxes();
    for (const x of boxes) {
      gl.uniform4fv(p.u("box"), x.box);
      gl.uniform1f(p.u("flip"), x.flip);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    // Windows and lanterns come up slowly, each in its own time.
    for (let i = 0; i < L.length; i++) state[i * 3 + 1] += ((L[i].k ? 1 : want[i]) * H.lamps * lampsOnFor(i) - state[i * 3 + 1]) * (1 - Math.exp(-dt * 1.7));
    gl.bindBuffer(gl.ARRAY_BUFFER, lampState);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, state);
    gl.blendFunc(gl.ONE, gl.ONE);
    p = use(P.light);
    f1(p, { A, T });
    gl.bindVertexArray(lampVao);
    for (const x of boxes) {
      gl.uniform4fv(p.u("box"), x.box);
      gl.uniform1f(p.u("flip"), x.flip);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, L.length);
    }
    const nd = rocketDots(dt);
    drawDots(nd);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);

    // 2: glow
    p = use(P.down);
    const pass = (src: Target, dst: Target, cut: number) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
      gl.viewport(0, 0, dst.w, dst.h);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform2f(p.u("px"), 1 / src.w, 1 / src.h);
      gl.uniform1f(p.u("cut"), cut);
      tri();
    };
    gl.uniform1i(p.u("tex"), 0);
    pass(scene!, quart![0], 0.62);
    pass(quart![0], eighth![0], -1);
    p = use(P.blur);
    gl.uniform1i(p.u("tex"), 0);
    for (const [x, y] of [quart!, eighth!]) {
      for (const [from, to, dx, dy] of [[x, y, 1, 0], [y, x, 0, 1]] as const) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb);
        gl.viewport(0, 0, to.w, to.h);
        gl.bindTexture(gl.TEXTURE_2D, from.tex);
        gl.uniform2f(p.u("d"), dx / to.w, dy / to.h);
        tri();
      }
    }

    // 3: the screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    p = use(P.final);
    [scene!, quart![0], eighth![0]].forEach((t, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
    });
    gl.uniform1i(p.u("tex"), 0);
    gl.uniform1i(p.u("g1"), 1);
    gl.uniform1i(p.u("g2"), 2);
    f1(p, { A, H: hz, T, glow: 1, night: H.night, shade: view.shade });
    f3(p, { w0: H.w0, w1: H.w1, s3: H.s3 });
    gl.uniform4fv(p.u("moon"), moon);
    gl.uniform2f(p.u("res"), w, h);
    setFlash(p);
    tri();
    gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, w, Math.max(1, Math.floor(hz * h)));
    drawDots(nd);
    gl.disable(gl.SCISSOR_TEST);
    if (view.snowing > 0.01) drawSnow(dt, H);
    gl.disable(gl.BLEND);
  }

  // One whose end isn't known yet: quick at first, then hanging, still rising a little.
  const climbed = (s: number) => 1 - Math.exp(-Math.max(0, s) * 26);
  const lampsOnFor = (i: number) => (L[i].k ? 0.35 + 0.65 * lampsOn : 1);

  function rocketDots(dt: number) {
    let n = 0;
    for (let i = rockets.length - 1; i >= 0; i--) {
      const k = rockets[i];
      const u = (T - k.t0) / (k.t1 - k.t0);
      if (u < 0) continue;
      if (u >= 1) {
        rockets.splice(i, 1);
        continue;
      }
      const at = (s: number) => {
        const e = k.slow ? climbed(s) : 1 - (1 - Math.max(0, s)) ** 2.1;
        return [k.x0 + (k.x - k.x0) * e + Math.sin(s * 19) * 0.0022, k.y0 + (k.y - k.y0) * e] as const;
      };
      for (let j = 0; j < 56; j++) {
        const s = u - j * (k.slow ? 0.0011 : 0.0048);
        if (s < 0) break;
        const [x, y] = at(s);
        n = fillDots(n, x, y, j ? 0.014 * (1 - j / 60) : 0.03, j ? k.c : [1, 0.86, 0.62], (j ? 0.5 : 1.5) * (1 - j / 56) ** 1.5);
      }
      if (dots.length < 420) {
        const [x, y] = at(u);
        for (let j = 0; j < 2; j++) dots.push({ x, y, vx: (r() - 0.5) * 0.03, vy: -0.03 - r() * 0.05, g: 0.05, s: 0.006 + r() * 0.004, born: T, life: 0.35 + r() * 0.45, c: [1, 0.66, 0.3], drag: 1 });
      }
    }
    for (let i = dots.length - 1; i >= 0; i--) {
      const d = dots[i];
      const u = (T - d.born) / d.life;
      if (u >= 1) {
        dots[i] = dots[dots.length - 1];
        dots.pop();
        continue;
      }
      if (u < 0) continue;
      d.vy -= d.g * dt;
      const e = Math.exp(-d.drag * dt);
      d.vx *= e;
      d.vy *= e;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      n = fillDots(n, d.x, d.y, d.s * (1 - u * 0.5), d.c, (1 - u) * 1.5);
    }
    if (n) {
      gl.bindBuffer(gl.ARRAY_BUFFER, dotBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dotData, 0, n * 8);
    }
    return n;
  }
  function drawDots(n: number) {
    if (!n) return;
    const p = use(P.dot);
    f1(p, { A, ps: h });
    gl.bindVertexArray(dotVao);
    gl.drawArrays(gl.POINTS, 0, n);
  }
  function drawSnow(dt: number, H: Hue) {
    const c: V3 = mix3([1, 1, 1], H.s2, 0.35);
    flakes.forEach((f, i) => {
      f.y -= dt * (0.022 + 0.05 * f.z);
      f.x += dt * (Math.sin(T * 0.7 + f.p) * 0.018 + 0.006) * f.z;
      if (f.y < -0.02) (f.y = 1.02), (f.x = r());
      const x = ((f.x % 1) + 1) % 1;
      flakeData.set([x * A, f.y, 0.0026 + 0.0062 * f.z * f.z, 0, ...c, 0.75 * f.z * view.snowing], i * 8);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, flakeBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, flakeData);
    const p = use(P.flake);
    f1(p, { A, ps: h });
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(flakeVao);
    gl.drawArrays(gl.POINTS, 0, FLAKES);
  }

  return {
    render,
    resize,
    get sharp() {
      return sharp;
    },
    get busy() {
      return bursts.length + rockets.length + dots.length;
    },
    get aspect() {
      return A;
    },
    get horizon() {
      return view.horizon;
    },
    now: () => T,
    // Where the picture is going: the water line, the hour (0 day, 1 sunset, 2 blue hour, 3 night), how far to pan.
    to(o: Partial<typeof goal>, at_once = false) {
      Object.assign(goal, o);
      if (at_once) Object.assign(view, o);
    },
    // How many windows are lit, and how festive the lanterns are (0 to 1).
    windows(n: number) {
      windows.forEach((i, k) => (want[i] = k < n ? 1 : 0));
    },
    get windowCount() {
      return windows.length;
    },
    lanterns(x: number) {
      lampsOn = x;
    },
    // A shell goes off at (x, y) after `wait` seconds. x: 0 to 1 across, y: 0 to 1 between water and top.
    burst(shell: string | Shell, x: number, y: number, o: { wait?: number; scale?: number; tint?: V3[]; icon?: { id: string; pts: [number, number][] } } = {}) {
      const s = typeof shell === "string" ? SHELLS[shell] : shell;
      bursts.push({ shell: s, x: x * A, y: view.horizon + y * (1 - view.horizon), at: T + (o.wait ?? 0), scale: o.scale ?? 1, tint: o.tint, icon: o.icon && icon(o.icon.id, o.icon.pts) });
      if (bursts.length > 26) bursts.shift();
    },
    // A rocket from the screen point (x0, y0) to where a shell will go off, arriving after `secs`.
    rocket(x0: number, y0: number, x: number, y: number, secs: number, c: V3 = [1, 0.72, 0.36]) {
      rockets.push({ x0: x0 * A, y0, x: x * A, y: view.horizon + y * (1 - view.horizon), t0: T, t1: T + secs, c });
    },
    // The same, for a shell that waits in the sky until it is told to go. Returns where it has got to.
    climb(x0: number, y0: number, x: number, y: number, c: V3 = [1, 0.72, 0.36]) {
      const k: Rocket = { x0: x0 * A, y0, x: x * A, y: view.horizon + y * (1 - view.horizon), t0: T, t1: T + 24, c, slow: true };
      rockets.push(k);
      return (secs = 0) => {
        const e = climbed((T + secs - k.t0) / 24);
        k.t1 = T + secs + 0.001;
        // The curve is read by its share of the way, so the end is moved without moving the shell.
        k.slow = false;
        const from = climbed((T - k.t0) / 24);
        const y1 = k.y0 + (k.y - k.y0) * e;
        const x1 = k.x0 + (k.x - k.x0) * e;
        k.x0 = k.x0 + (k.x - k.x0) * from;
        k.y0 = k.y0 + (k.y - k.y0) * from;
        k.x = x1;
        k.y = y1;
        k.t0 = T;
        return { x: x1 / A, y: (y1 - view.horizon) / (1 - view.horizon) };
      };
    },
    // A handful of sparks at a screen point.
    spray(x: number, y: number, n: number, c: V3, o: { up?: number; wide?: number; life?: number; size?: number } = {}) {
      for (let i = 0; i < n && dots.length < 420; i++) {
        const a = r() * 6.2832;
        const v = r() * (o.wide ?? 0.18);
        dots.push({ x: x * A, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 + (o.up ?? 0.15) * r(), g: 0.5, s: (o.size ?? 0.011) * (0.6 + r() * 0.7), born: T, life: (o.life ?? 0.7) * (0.5 + r() * 0.6), c, drag: 1.6 });
      }
    },
    destroy() {
      [scene, ...(quart ?? []), ...(eighth ?? [])].forEach((t) => freeTarget(gl, t));
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
