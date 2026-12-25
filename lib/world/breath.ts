// 一气呵成: a row of towers, and one line of light through all of them. The crane draws it, from window to window, and the
// glass goes after it; then, from high up, all of the line is seen; and the crane flies it in one breath.
// Here is what doesn't hang on the rest of the flight: the line itself, and where the glass is for it. Places are s along the
// way, x across it and y up, as everywhere.
import * as THREE from "three";
import type { Engine } from "./engine";
import type { P3 } from "./kit";

export type Spot3 = { s: number; x: number; y: number };
// A window that the line goes through: from its paper to where its hall ends.
export type Stop = { from: number; to: number; x: number; y: number };
// Where the glass is and where it looks: yaw to the right and pitch up; lens: how far the picture is slid; fov.
export type Eye = { p: P3; yaw: number; pitch: number; lx: number; ly: number; fov: number; roll?: number };

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const ease = (k: number) => k * k * (3 - 2 * k);
const N = 150; // pieces of the line

// Straight before a window and through its hall, and in between from one to the next. It comes to a window in a straight
// line, not in a bow: seen from below a bow ends over the window, and it looks as if the line went in one storey higher.
export function along(from: Spot3, stops: Stop[], s: number, before = 1.6, after = 2): [number, number] {
  let a = { s: from.s, x: from.x, y: from.y };
  for (const q of stops) {
    const b = Math.max(a.s + 1, q.from - before);
    if (s < b) {
      const u = clamp((s - a.s) / (b - a.s), 0, 1), k = ease(u), up = q.y > a.y ? u ** 1.12 : k;
      return [a.x + (q.x - a.x) * (before > 4 ? k : (k + u) / 2), a.y + (q.y - a.y) * (before > 4 ? k : up)];
    }
    a = { s: q.to + after, x: q.x, y: q.y };
    if (s < a.s) return [q.x, q.y];
  }
  return [a.x, a.y];
}

export const eyeOf = (cam: THREE.PerspectiveCamera, lx: number, ly: number): Eye => {
  const m = cam.matrixWorld.elements, d = [-m[8], -m[9], -m[10]];
  return { p: [m[12], m[13], m[14]], yaw: Math.atan2(d[0], -d[2]), pitch: Math.asin(clamp(d[1], -1, 1)), lx, ly, fov: cam.fov };
};
const turn = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export const blend = (a: Eye, b: Eye, k: number, look = k): Eye => ({
  p: [a.p[0] + (b.p[0] - a.p[0]) * k, a.p[1] + (b.p[1] - a.p[1]) * k, a.p[2] + (b.p[2] - a.p[2]) * k],
  yaw: turn(a.yaw, b.yaw, look), pitch: a.pitch + (b.pitch - a.pitch) * look, lx: a.lx + (b.lx - a.lx) * look, ly: a.ly + (b.ly - a.ly) * look, fov: a.fov + (b.fov - a.fov) * look,
});
export const lookAt = (p: P3, at: P3, fov: number, ly = 0): Eye => {
  const d = [at[0] - p[0], at[1] - p[1], at[2] - p[2]];
  return { p, yaw: Math.atan2(d[0], -d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])), lx: 0, ly, fov };
};

// Turned just so far that at is in the picture: not nearer than so much of half the page to its sides, x, or its foot, y.
export const hold = (e: Eye, at: P3, asp: number, x: number, y: number): Eye => {
  const d = [at[0] - e.p[0], at[1] - e.p[1], at[2] - e.p[2]], tan = Math.tan((e.fov * Math.PI) / 360), c = Math.cos(e.yaw), s = Math.sin(e.yaw), on = d[0] * s - d[2] * c;
  if (on < 1) return e;
  const side = (d[0] * c + d[2] * s) / on / tan / asp + e.lx, up = Math.tan(Math.atan2(d[1], on) - e.pitch) / tan - e.ly;
  return { ...e, yaw: e.yaw + Math.atan((side - clamp(side, -x, x)) * tan * asp), pitch: e.pitch + Math.atan(Math.min(0, up + y) * tan) };
};

// The line: a ribbon that always shows its face, as wide as a thread of light is, never thinner than can be seen. Light
// runs along it; what the crane has flown is gone.
const VERT = /* glsl */ `
in vec4 p; in vec4 q; uniform vec2 uPx; uniform float uWide; out vec2 vQ; out vec3 vW; out float vS;
void main(){ vec4 a=projectionMatrix*viewMatrix*vec4(p.xyz,1.), b=projectionMatrix*viewMatrix*vec4(q.xyz,1.); vec4 c=position.y<.5?a:b;
  vec2 A=a.xy/max(a.w,.05), B=b.xy/max(b.w,.05); vec2 d=(B-A)/uPx; float l=length(d); d=l>1e-4?d/l:vec2(0.,1.); vec2 n=vec2(-d.y,d.x);
  float w=max(uWide*projectionMatrix[1][1]/max(c.w,.05)/uPx.y,3.2); c.xy+=n*position.x*w*uPx*c.w; if(min(a.w,b.w)<.3) c=vec4(0.,0.,-9.,1.); vQ=vec2(position.x,position.y); vW=mix(p.xyz,q.xyz,position.y); vS=mix(p.w,q.w,position.y); gl_Position=c; }`;
const FRAG = /* glsl */ `
in vec2 vQ; in vec3 vW; in float vS; out vec4 o; uniform float uClip, uFrom, uTo, uLit, uRun; uniform vec2 uTail; uniform vec3 uTint;
void main(){ if(uClip>.5&&vW.y<0.) discard; if(vS<uFrom||vS>uTo) discard; float e=max(1.-abs(vQ.x),0.); float core=pow(e,9.), soft=pow(e,2.2)*.30;
  float beat=.72+.28*sin(vS*.55-uT*11.); float run=exp(-pow((vS-uRun)*.075,2.)); float head=exp(-max(vS-uFrom,0.)*.35)*step(1.,uFrom);
  float d=distance(vW,uCam); float a=smoothstep(2.,9.,d)*smoothstep(uTail.x,uTail.x+12.,vS)*(1.-smoothstep(uTail.y-16.,uTail.y,vS)); vec3 c=uTint*(core*1.5+soft)*beat*(1.+run*2.6+head*1.5)+vec3(1.,.95,.85)*pow(e,16.)*(.7+run*2.); o=vec4(c*a*uLit,min(1.,core*.8*uLit*a)); }`;
// Its end: a small star.
const SPARK_VERT = /* glsl */ `uniform vec4 uAtS; out vec2 vQ; out vec3 vW; void main(){ vQ=position.xy; vW=uAtS.xyz; vec4 v=viewMatrix*vec4(uAtS.xyz,1.); v.xy+=position.xy*max(uAtS.w,-v.z*.05*step(.001,uAtS.w)); gl_Position=projectionMatrix*v; }`;
const SPARK_FRAG = /* glsl */ `in vec2 vQ; in vec3 vW; out vec4 o; uniform float uClip, uLit; uniform vec3 uTint; void main(){ if(uClip>.5&&vW.y<0.) discard; float r=length(vQ); if(r>1.) discard; float t=uT*1.4; vec2 q=mat2(cos(t),-sin(t),sin(t),cos(t))*vQ; float ray=max(0.,1.-abs(q.x)*14.)*max(0.,1.-abs(q.y)*1.3)+max(0.,1.-abs(q.y)*14.)*max(0.,1.-abs(q.x)*1.3); float core=smoothstep(.16,.07,r); vec3 c=vec3(1.,.96,.88)*core*2.2+uTint*(pow(1.-r,3.)*.8+ray*.7*(1.-r)); o=vec4(c*uLit*smoothstep(2.,8.,distance(vW,uCam)),core*uLit); }`;

export class Thread {
  readonly group = new THREE.Group();
  private p: THREE.InstancedBufferAttribute;
  private q: THREE.InstancedBufferAttribute;
  readonly u = { uPx: { value: new THREE.Vector2(0.005, 0.003) }, uWide: { value: 0.16 }, uFrom: { value: -1 }, uTo: { value: 1e9 }, uLit: { value: 0 }, uRun: { value: -1e4 }, uTail: { value: new THREE.Vector2(-1e5, 1e6) }, uTint: { value: new THREE.Vector3(1, 0.62, 0.22) }, uAtS: { value: new THREE.Vector4() } };
  constructor(e: Engine) {
    const g = new THREE.InstancedBufferGeometry(), mk = (n: string) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, a);
      return a;
    };
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.p = mk("p");
    this.q = mk("q");
    g.instanceCount = N;
    const s = new THREE.BufferGeometry();
    s.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    s.setIndex([0, 1, 2, 0, 2, 3]);
    const a = new THREE.Mesh(g, e.glow(VERT, FRAG, this.u)), b = new THREE.Mesh(s, e.glow(SPARK_VERT, SPARK_FRAG, this.u));
    a.frustumCulled = b.frustumCulled = false;
    a.renderOrder = 72;
    b.renderOrder = 74;
    this.group.add(a, b);
    this.group.visible = false;
  }
  // at: the place of it so far along; from, to: where it begins and ends.
  lay(from: number, to: number, at: (s: number) => P3) {
    let was = at(from), s0 = from;
    for (let i = 0; i < N; i++) {
      const s1 = from + ((to - from) * (i + 1)) / N, next = at(s1);
      this.p.setXYZW(i, ...was, s0);
      this.q.setXYZW(i, ...next, s1);
      was = next;
      s0 = s1;
    }
    this.p.needsUpdate = this.q.needsUpdate = true;
    this.u.uAtS.value.set(...was, this.u.uAtS.value.w);
  }
}
