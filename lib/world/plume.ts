// What the crane grows as it goes on without a slip: long feathers from its tail, from its wings and on its head, until
// it is a phoenix. Each is a chain of points that follow one another, so it streams at speed and sinks when it waits.
import * as THREE from "three";
import type { Engine } from "./engine";
import { COMMON, HAZE, PAL_N } from "./glsl";
import type { P3 } from "./kit";

const PTS = 16;
type Kind = { at: "tail" | "wing" | "head"; side: number; i: number; long: number; wide: number; rank: number };
const LIST: Kind[] = [
  ...[-1, 1].map((k): Kind => ({ at: "tail", side: k * 0.5, i: 1, long: 1.9, wide: 0.13, rank: 2 })),
  { at: "tail", side: 0, i: 0, long: 2.5, wide: 0.17, rank: 1 },
  ...[-1, 1].map((k): Kind => ({ at: "tail", side: k, i: 2, long: 2.4, wide: 0.145, rank: 2 })),
  ...[-1, 1].map((k): Kind => ({ at: "tail", side: k * 1.7, i: 3, long: 2.7, wide: 0.16, rank: 3 })),
  ...[-1, 1].flatMap((k) => [0, 1, 2].map((i): Kind => ({ at: "wing", side: k, i, long: 1.15 - i * 0.2, wide: 0.13, rank: 3 }))),
  ...[-1, 0, 1].map((k): Kind => ({ at: "head", side: k, i: 0, long: 0.55 - Math.abs(k) * 0.12, wide: 0.075, rank: 3 })),
];
const VERT = /* glsl */ `
in vec4 p; in vec4 q; out vec2 vQ; out vec3 vW; flat out float vR;
// p: where, how wide; q: which way it runs, how far along
void main(){ vec3 e=normalize(uCam-p.xyz); vec3 s=cross(q.xyz,normalize(e+vec3(0.,.5,0.))); float l=length(s); s=l>1e-4?s/l:vec3(1.,0.,0.); vec3 w=p.xyz+s*position.x*p.w; vQ=vec2(position.x,q.w); vW=w; vR=position.y; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const FRAG = /* glsl */ `
in vec2 vQ; in vec3 vW; flat in float vR; out vec4 o; uniform float uClip, uGold;
void main(){ if(uClip>.5&&vW.y<0.) discard; int i=-vW.z>uDoor?${PAL_N}:0; float x=abs(vQ.x), y=vQ.y;
  // A slender shaft with cut barbs, swelling to a drop at its end, and in the drop an eye.
  float drop=clamp((y-.66)/.34,0.,1.), full=sqrt(max(0.,drop*(1.-drop)))*2.*(.58+.42*drop)*mix(.62,1.,uGold);
  float barb=abs(fract(y*30.-x*1.6)-.5)*2.; float shaft=mix(.30,.50,smoothstep(0.,.4,y))*(1.-.62*smoothstep(.5,.72,y))*(.62+.38*barb);
  // The first of all is no peacock's yet but a pheasant's: a long blade that runs out to a point, barred, with its quill to be seen.
  float blade=min(1.,2.5*sqrt(y+.004)*(1.-y))*(.88+.12*barb)*.5;
  float prof=mix(blade,max(shaft*step(y,.9),full*(.92+.08*barb)),step(.5,uGold)); if(x>prof) discard;
  float in1=x/max(prof,.02);
  vec3 c=mix(vec3(.72,.03,.05),vec3(1.,.24,.04),smoothstep(.05,.62,y)); c=mix(c,vec3(1.,.40,.05),smoothstep(.5,.9,y)*.8); c=mix(c,vec3(1.,.76,.32),smoothstep(.62,1.,in1)*.75); 
  float bar=smoothstep(.30,.36,abs(fract(y*11.-x*.8)-.5)); vec3 wash=mix(vec3(.80,.05,.03),vec3(1.,.46,.10),smoothstep(.05,.95,y)); c=mix(mix(wash,wash*.62,bar*smoothstep(.2,.35,in1)),c,step(.5,uGold)); c=mix(c,vec3(1.,.80,.44),smoothstep(.80,1.,in1)*.7*step(uGold,.5));
  // The eye: a drop within the drop, dusky red about it, with one glint.
  float ey=(y-.86)*11., eye=length(vec2(vQ.x*(2.5-.7*clamp(ey,-1.,1.)),ey)); c=mix(c,mix(c,vec3(.66,.04,.05),.85),smoothstep(1.35,1.05,eye)*uGold); c=mix(c,mix(vec3(1.,.86,.52),mix(vec3(.01,.16,.34),vec3(.03,.50,.50),clamp(ey*.5+.5,0.,1.)),uGold),smoothstep(.86,.74,eye)*uGold); c=mix(c,vec3(1.,.90,.62),smoothstep(.17,.10,length(vec2(vQ.x*2.2-.14,ey-.36)))*.9*uGold);
  c=mix(c,vec3(1.,.84,.5),smoothstep(.07,.02,x)*step(y,.8)*.8); c=mix(c,vec3(1.,.95,.80),smoothstep(.13,.06,x)*step(uGold,.5));
  vec3 v=uCam-vW; float d=length(v); vec3 l=ASKY(i).rgb*1.1+KEY(i).rgb*.75+vec3(1.,.66,.34)*.55; vec3 r=c*l; r=mix(r,hazeOf(i,-v/d),airOf(i,vW,d)); if(d<1.6) discard; o=vec4(r,1.); }`;

export class Plumes {
  readonly mesh: THREE.Mesh;
  rank = 0;
  private grown = LIST.map(() => 0);
  private pts: P3[][] = LIST.map(() => []);
  private p: THREE.BufferAttribute;
  private q: THREE.BufferAttribute;
  private gold = { value: 0 };
  waits = false; // before the towers it lets its feathers hang, so that they are never before a window
  private hang = 0;
  wind: [number, number] = [0, 3.4]; // which way the air drags it, over the ground, and how fast
  constructor(e: Engine) {
    const g = new THREE.BufferGeometry(), n = LIST.length * PTS * 2, at = new Float32Array(n * 3), ix: number[] = [];
    LIST.forEach((_, k) => {
      for (let i = 0; i < PTS; i++) {
        const a = (k * PTS + i) * 2;
        at.set([-1, k, 0, 1, k, 0], a * 3);
        if (i + 1 < PTS) ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    });
    g.setAttribute("position", new THREE.BufferAttribute(at, 3));
    this.p = new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.q = new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("p", this.p);
    g.setAttribute("q", this.q);
    g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: COMMON + VERT.replace("in vec4 p;", "uniform vec3 uCam; in vec4 p;"), fragmentShader: COMMON + HAZE + FRAG, uniforms: { ...e.u, uGold: this.gold } }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
  // root: from the bird's own frame to the world; b: how its wings stand; vs: its speed.
  step(dt: number, now: number, root: (p: P3) => P3, size: number, wing: (x: number) => P3) {
    let any = false;
    this.gold.value += (Math.min(1, Math.max(0, this.rank - 1)) - this.gold.value) * Math.min(1, dt * 4);
    this.hang += ((this.waits ? 1 : 0) - this.hang) * Math.min(1, dt * (this.waits ? 7 : 4));
    const H = this.hang, air = Math.hypot(...this.wind), [wx, wz] = this.wind.map((x) => x / air);
    LIST.forEach((f, k) => {
      const on = this.rank >= f.rank ? 1 : 0;
      this.grown[k] += (on - this.grown[k]) * Math.min(1, dt * (on ? 2.2 : 9));
      const g = this.grown[k], P = this.pts[k];
      if (g < 0.02) return void (P.length = 0);
      any = true;
      // On a wing: at its hind edge, wherever the beat has it.
      const x = 1.17 - f.i * 0.27, k1 = (x - 0.085) / 1.135, w0 = wing(x);
      const r0 = f.at === "tail" ? root([f.side * 0.03, 0.62 - f.i * 0.05, 0.82]) : f.at === "head" ? root([f.side * 0.035, 0.76, -0.84]) : root([f.side * w0[0], 0.135 + 0.08 * k1 + w0[1], 0.27 - 0.18 * k1 + w0[2]]);
      const seg = (f.long * size * (0.25 + 0.75 * g) * (1 - H * (f.at === "head" ? 0.3 : 0.42))) / (PTS - 1);
      if (!P.length) for (let i = 0; i < PTS; i++) P.push([r0[0], r0[1], r0[2] + i * seg * 0.5]);
      P[0] = r0;
      const w = now * 2.1 + k * 1.7;
      for (let i = 1; i < PTS; i++) {
        const u = i / PTS, a = P[i], b = P[i - 1];
        // The air drags it back, its weight draws it down, and it is never quite still.
        const fan = f.at === "tail" ? f.side * (2.9 + 1.6 * u) : f.at === "head" ? f.side * 2 : f.side * 0.7;
        let nx = a[0] + ((fan + Math.sin(w - u * 5) * 1.0 * u) * wz + air * wx) * dt, ny = a[1] + (-H * (f.at === "head" ? 1.6 : 4.2) + (f.at === "head" ? 2.4 * (1 - u) : f.at === "tail" ? 1.5 * (1 - u) + 0.25 * (1 - Math.abs(f.side) * 0.5) - 1.5 * u * u : -0.5) + Math.cos(w * 0.8 - u * 4) * 0.7 * u) * dt, nz = a[2] + air * wz * dt;
        let dx = nx - b[0], dy = ny - b[1], dz = nz - b[2];
        // Never folded back over itself.
        const low = seg * 0.25 - dx * wx - dz * wz;
        if (low > 0) (dx += wx * low), (dz += wz * low);
        const l = Math.hypot(dx, dy, dz) || 1;
        (dx /= l), (dy /= l), (dz /= l);
        (nx = b[0] + dx * seg), (ny = Math.max(0.12, b[1] + dy * seg)), (nz = b[2] + dz * seg);
        P[i] = [nx, ny, nz];
      }
      for (let i = 0; i < PTS; i++) {
        const a = P[Math.max(0, i - 1)], c = P[Math.min(PTS - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) || 1, at = (k * PTS + i) * 2;
        for (const o of [at, at + 1]) {
          this.p.setXYZW(o, P[i][0], P[i][1], P[i][2], f.wide * size * (0.4 + 0.6 * g));
          this.q.setXYZW(o, (c[0] - a[0]) / l, (c[1] - a[1]) / l, (c[2] - a[2]) / l, i / (PTS - 1));
        }
      }
    });
    // What hasn't grown takes no room.
    this.grown.forEach((g, k) => {
      if (g >= 0.02) return;
      for (let i = 0; i < PTS * 2; i++) this.p.setXYZW(k * PTS * 2 + i, 0, -50, 0, 0);
    });
    this.p.needsUpdate = this.q.needsUpdate = true;
    this.mesh.visible = any;
  }
}
