// What the crane grows as it goes on without a slip, folded out of the same paper as itself: one long streamer from under
// its tail, then three, then all of them half as long again. It stays a crane: nothing is put on its wings, only
// their colours change. The streamers leave it from below and run towards the glass, close beside each other, each a chain of
// folds that follows the way the crane has taken a moment ago.
import * as THREE from "three";
import type { Engine } from "./engine";
import { COMMON, HAZE, PAL_N } from "./glsl";
import type { P3 } from "./kit";

const PTS = 20;
type Kind = { side: number; long: number; wide: number; rank: number };
const LIST: Kind[] = [
  { side: 0, long: 3.0, wide: 0.105, rank: 1 },
  ...[-1, 1].map((k): Kind => ({ side: k, long: 2.45, wide: 0.088, rank: 2 })),
];
const VERT = /* glsl */ `
uniform vec3 uCam; in vec4 p; in vec4 q; out vec2 vQ; out vec3 vW; out vec3 vN; out vec3 vS;
// p: where, how wide; q: which way it runs, how far along. It turns its face to the eye.
void main(){ vec3 e=normalize(uCam-p.xyz); vec3 s=cross(q.xyz,normalize(e+vec3(0.,.5,0.))); float l=length(s); s=l>1e-4?s/l:vec3(1.,0.,0.);
  vec3 w=p.xyz+s*position.x*p.w; vQ=vec2(position.x,q.w); vW=w; vS=s; vN=cross(q.xyz,s); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const FRAG = /* glsl */ `
in vec2 vQ; in vec3 vW; in vec3 vN; in vec3 vS; out vec4 o; uniform float uClip,uRich; uniform sampler2D uPaper;
void main(){ if(uClip>.5&&vW.y<0.) discard; int i=-vW.z>uDoor?${PAL_N}:0; float x=abs(vQ.x), y=vQ.y;
  // Cut in steps, each lying over the next, and it ends in a folded lozenge.
  float n=mix(15.,22.,uRich), step1=fract(y*n), t0=mix(.84,.87,uRich), body=mix(.30,.64,smoothstep(0.,.7,y))*(.62+.38*step1), tip=(y-t0)/(1.-t0);
  float prof=tip<0.?body:(tip<.42?mix(.22,1.,tip/.42):(1.-tip)/.58); if(x>prof) discard;
  float in1=x/max(prof,.02), fw=fwidth(x)*1.4/max(prof,.05);
  vec3 red=vec3(.70,.035,.03), orange=vec3(1.,.26,.035), gold=vec3(1.,.62,.13), cream=vec3(1.,.90,.66), teal=vec3(.0,.24,.30);
  vec3 c=mix(red,orange,smoothstep(.0,.5,y)); c=mix(c,gold,smoothstep(.45,.85,y)*.85);
  // In its full dress every third step is blue.
  c=mix(c,vec3(.01,.13,.36),.9*uRich*step(.5,y*n/3.-floor(y*n/3.)-.16)*smoothstep(.12,.3,y));
  c*=.62+.5*step1; if(tip>0.) c=mix(teal,gold,smoothstep(.40,.46,x+abs(tip-.42)*1.5));
  // The cut edge is pale, as paper is.
  c=mix(c,cream,smoothstep(1.-max(.13,fw),1.,in1)*.85);
  // Folded along the middle: one half looks up to one side, the other to the other.
  vec3 v=uCam-vW; float d=length(v); v/=d; vec3 nn=normalize(vN); if(dot(nn,v)<0.) nn=-nn; nn=normalize(nn+normalize(vS)*sign(vQ.x)*.62);
  float nl=dot(nn,SUN(i).xyz); vec3 amb=mix(AGND(i).rgb,ASKY(i).rgb,nn.y*.5+.5);
  c*=.86+.28*texture(uPaper,vec2(vQ.x*.12,y*1.4)).r;
  vec3 r=c*(amb*1.15+KEY(i).rgb*(smoothstep(-.2,1.,nl)+.55*smoothstep(0.,1.,-nl))+vec3(1.,.62,.30)*.30*(1.-.35*sign(vQ.x)));
  r=mix(r,hazeOf(i,-v),airOf(i,vW,d)); if(d<1.6) discard; o=vec4(r,1.); }`;

export class Plumes {
  readonly mesh: THREE.Mesh;
  rank = 0;
  private grown = LIST.map(() => 0);
  private full = { value: 0 }; // in its full dress
  private p: THREE.BufferAttribute;
  private q: THREE.BufferAttribute;
  waits = false; // before the towers it lets its feathers hang, so that they are never before a window
  private hang = 0;
  wind: [number, number] = [0, 3.4]; // which way the air drags it, over the ground, and how fast
  private was: P3 | null = null;
  private v: P3 = [0, 0, 0];
  private past: { t: number; d: P3 }[] = []; // which way the air went by, lately
  constructor(e: Engine) {
    const g = new THREE.BufferGeometry(), n = LIST.length * PTS * 2, at = new Float32Array(n * 3), ix: number[] = [];
    LIST.forEach((_, k) => {
      for (let i = 0; i < PTS; i++) {
        const a = (k * PTS + i) * 2;
        at.set([-1, 0, 0, 1, 0, 0], a * 3);
        if (i + 1 < PTS) ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    });
    g.setAttribute("position", new THREE.BufferAttribute(at, 3));
    const four = () => new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("p", (this.p = four()));
    g.setAttribute("q", (this.q = four()));
    g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: COMMON + VERT, fragmentShader: COMMON + HAZE + FRAG, uniforms: { ...e.u, uRich: this.full } }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
  // Which way the air went by, so many seconds ago.
  private air(ago: number): P3 {
    const H = this.past;
    let i = 0;
    while (i + 1 < H.length && H[0].t - H[i + 1].t < ago) i++;
    return H[Math.min(i, H.length - 1)].d;
  }
  // root: from the bird's own frame to the world.
  step(dt: number, now: number, root: (p: P3) => P3, size: number) {
    let any = false;
    this.hang += ((this.waits ? 1 : 0) - this.hang) * Math.min(1, dt * (this.waits ? 7 : 4));
    this.full.value += ((this.rank > 2 ? 1 : 0) - this.full.value) * Math.min(1, dt * (this.rank > 2 ? 2 : 9));
    const H = this.hang, o = root([0, 0, 0]), was = this.was ?? o, far = Math.hypot(o[0] - was[0], o[1] - was[1], o[2] - was[2]);
    // Put somewhere else, it hasn't flown there.
    const v = dt > 0 && far < 12 ? (o.map((x, i) => (x - was[i]) / dt) as P3) : this.v;
    this.v = this.v.map((x, i) => x + (v[i] - x) * Math.min(1, dt * 12)) as P3;
    this.was = o;
    const a: P3 = [this.wind[0] - this.v[0], -this.v[1] - 3.2 - 5 * H, this.wind[1] - this.v[2]], l = Math.hypot(...a) || 1;
    this.past.unshift({ t: now, d: a.map((x) => x / l) as P3 });
    if (this.past.length > 90) this.past.pop();
    const x0 = root([1, 0, 0]), right = x0.map((x, i) => (x - o[i]) / size) as P3, slow = 1 - Math.min(1, l / 40), rich = this.full.value;
    LIST.forEach((f, k) => {
      const on = this.rank >= f.rank ? 1 : 0;
      this.grown[k] += (on - this.grown[k]) * Math.min(1, dt * (on ? 2.6 : 9));
      const g = this.grown[k];
      if (g < 0.02) {
        // What hasn't grown takes no room.
        for (let i = 0; i < PTS * 2; i++) this.p.setXYZW(k * PTS * 2 + i, 0, -50, 0, 0);
        return;
      }
      any = true;
      const P: P3[] = [], long = f.long * size * (0.25 + 0.75 * g) * (1 + (f.side ? 0.5 : 0.22) * rich), seg = (long * (1 - H * 0.42)) / (PTS - 1), ph = k * 1.1;
      P.push(root([f.side * 0.035, -0.05 + 0.03 * Math.abs(f.side), 0.3]));
      for (let i = 1; i < PTS; i++) {
        const u = i / (PTS - 1), d = this.air(u * 0.42), b = P[i - 1];
        // They open a little and draw together again, and one wave runs down all of them.
        const fan = f.side * (0.30 - 0.36 * u) * (1 - H * 0.4) + (0.10 + 0.34 * slow) * (0.25 + u) * Math.sin(u * 5.2 - now * 4.6 + ph), up = (0.05 + 0.2 * slow) * (0.2 + u) * Math.sin(u * 4.4 - now * 3.9 + ph * 1.7);
        let n: P3 = [d[0] + right[0] * fan, d[1] + right[1] * fan + up, d[2] + right[2] * fan];
        const m = Math.hypot(...n) || 1;
        n = n.map((x) => x / m) as P3;
        P.push([b[0] + n[0] * seg, Math.max(0.12, b[1] + n[1] * seg), b[2] + n[2] * seg]);
      }
      for (let i = 0; i < PTS; i++) {
        const b = P[Math.max(0, i - 1)], c = P[Math.min(PTS - 1, i + 1)], m = Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]) || 1, at = (k * PTS + i) * 2;
        for (const j of [at, at + 1]) {
          this.p.setXYZW(j, P[i][0], P[i][1], P[i][2], f.wide * size * (0.4 + 0.6 * g) * (1 + 0.25 * rich));
          this.q.setXYZW(j, (c[0] - b[0]) / m, (c[1] - b[1]) / m, (c[2] - b[2]) / m, i / (PTS - 1));
        }
      }
    });
    this.p.needsUpdate = this.q.needsUpdate = true;
    this.mesh.visible = any;
  }
}
