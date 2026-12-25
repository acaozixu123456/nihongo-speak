// The dragon: eighty metres of folded washi, blank until it is painted, from the tail up to the head and last of all
// the eyes, and then it is alive. Built straight, nose towards -z with the neck at 0; the spine it is bent along is the
// way its head has just come, so that every part passes where the one before it passed.
import * as THREE from "three";
import type { Engine } from "./engine";
import { COMMON, HAZE, PAL_N } from "./glsl";
import { toGeo } from "./geo";
import { Mesher, STILL, rgb, rng, type P3, type RGB } from "./kit";

export const NOSE = 8.6, TAIL = 80; // metres before and behind the neck
const N = 64, STEP = 1.3; // points of the spine
// What a face is painted as: red over green, so that a tone laid on both leaves it as it is.
const [SCALE, BELLY, MANE, GOLD, EYE, MOUTH, TOOTH, HAIR] = [0, 1, 2, 3, 4, 5, 6, 7].map((k): RGB => [k / 8, 1, 0]);
const EYE_AT: P3 = [1.62, 1.12, -3.75];

// How thick it is, z metres behind the neck.
const THICK: [number, number][] = [[0, 1.3], [5, 1.5], [14, 2.05], [26, 2.25], [40, 1.95], [54, 1.3], [66, 0.62], [74, 0.16]];
export const thick = (z: number) => {
  for (let i = 0; i + 1 < THICK.length; i++) {
    const [a, ra] = THICK[i], [b, rb] = THICK[i + 1];
    if (z <= b) return ra + (rb - ra) * Math.max(0, (z - a) / (b - a));
  }
  return 0.16;
};

function build(): THREE.BufferGeometry {
  const m = new Mesher(rng(12));
  m.obj(0, 0, 0, 0, STILL);
  m.foot = 0;
  m.jitter = 0;
  const both = (f: (s: 1 | -1) => void) => (f(1), f(-1));
  // Seen from outside whichever side it is on.
  const tri = (s: number, a: P3, b: P3, c: P3) => void (s > 0 ? m.tri(a, b, c) : m.tri(a, c, b));
  const quad = (s: number, a: P3, b: P3, c: P3, d: P3) => void (s > 0 ? m.quad(a, b, c, d) : m.quad(a, d, c, b));

  // ---- The body, pleated like a paper lantern ----
  const S = 12, rings = 74;
  const ring = (j: number): P3[] => {
    const z = j, r = thick(z) * (j % 2 ? 0.92 : 1.03);
    return Array.from({ length: S }, (_, k) => {
      const a = (k / S) * Math.PI * 2;
      return [Math.sin(a) * r * 0.94, Math.cos(a) * r - (Math.cos(a) < -0.6 ? -0.08 * r : 0), z] as P3;
    });
  };
  for (let j = 0; j < rings; j++) {
    const a = ring(j), b = ring(j + 1);
    for (let k = 0; k < S; k++) {
      const q = (k + 1) % S;
      m.color(k >= 4 && k <= 7 ? BELLY : SCALE).quad(a[q], a[k], b[k], b[q]);
    }
  }
  // Along its back, one sheet after another.
  m.color(MANE);
  for (let j = 1; j < 72; j++) {
    const z = j, r = thick(z), h = (0.62 + 0.34 * (j % 2)) * (0.45 + r * 0.55), y = r * 0.93, w = 0.16 * r;
    both((s) => tri(s, [s * w, y, z - 0.55], [0, y + h, z + 1.05], [s * w, y, z + 0.55]));
  }
  // The end of the tail: flames.
  const flame = (root: P3, tip: P3, wide: P3, fold = 0.25) => {
    const at = (k: number, o: number, u = 0): P3 => [root[0] + (tip[0] - root[0]) * k + wide[0] * o + up[0] * u, root[1] + (tip[1] - root[1]) * k + wide[1] * o + up[1] * u, root[2] + (tip[2] - root[2]) * k + wide[2] * o];
    const up: P3 = [wide[1] * fold + (wide[0] ? 0 : fold * 0.5), fold * Math.abs(wide[0]) + fold * 0.2, 0];
    const A = at(0, 0.62), B = at(0, -0.62), O = at(0, 0, 1), L = at(0.36, 1), R = at(0.36, -1), C = at(0.4, 0, 1);
    m.quad(A, L, C, O).quad(O, C, R, B).tri(L, tip, C).tri(C, tip, R);
  };
  for (const [x, y, z, w] of [[0, 0.2, 82, 1.1], [0, 3.4, 79, 0.9], [0, -2.7, 78.5, 0.85], [1.9, 1.5, 78, 0.7], [-1.9, 1.5, 78, 0.7], [1.5, -1.6, 76.5, 0.6], [-1.5, -1.6, 76.5, 0.6]]) flame([0, 0, 72], [x, y, z], [x ? 0.12 : 0, w * 0.72, 0]);

  // ---- Four short legs, thrown back as it flies ----
  for (const z of [15, 47])
    both((s) => {
      const r = thick(z), k = r / 2.1;
      const p = (x: number, y: number, d: number): P3 => [s * (r * 0.72 + x * k), -r * 0.5 + y * k, z + d * k];
      const hip = p(-0.3, 0.2, 0), knee = p(1.9, -1.1, 1.9), foot = p(2.0, -2.5, -0.9);
      m.color(SCALE).stick(hip, knee, 0.86 * k, 0.5 * k, 6).stick(knee, foot, 0.5 * k, 0.32 * k, 6);
      m.color(MANE);
      flame(knee, p(2.5, 0.4, 4.4), [0, 0.5 * k, 0.1]);
      flame(p(1.0, -0.3, 1.0), p(1.7, 1.3, 3.4), [0, 0.42 * k, 0.1]);
      m.color(SCALE).lump(foot[0], foot[1], foot[2], 0.46 * k, 0.4 * k, 0, 1);
      m.color(GOLD);
      for (const [x, y, d] of [[-0.75, -0.75, -1.2], [0.05, -1.0, -1.45], [0.85, -0.7, -1.15], [0.1, -0.8, 1.0]]) {
        const mid: P3 = [foot[0] + s * x * 0.6 * k, foot[1] + y * 0.3 * k, foot[2] + d * 0.75 * k], tip: P3 = [foot[0] + s * x * k, foot[1] + y * 1.15 * k, foot[2] + d * k];
        m.stick(foot, mid, 0.2 * k, 0.17 * k, 4).stick(mid, tip, 0.17 * k, 0.01, 4);
      }
    });

  // ---- The head ----
  // Half sections of the skull from the nose back: down the side from the middle of the top to the lip.
  const skull: [number, [number, number][]][] = [
    [-8.45, [[0, 0.62], [0.42, 0.6], [0.6, 0.28], [0.5, -0.06]]],
    [-7.75, [[0, 1.12], [0.82, 1.2], [1.12, 0.46], [0.9, -0.14]]],
    [-6.7, [[0, 1.02], [0.8, 0.92], [1.12, 0.34], [0.98, -0.1]]],
    [-5.3, [[0, 1.12], [0.78, 1.0], [1.28, 0.4], [1.2, -0.04]]],
    [-4.3, [[0, 1.62], [0.92, 1.62], [1.52, 0.62], [1.46, -0.12]]],
    [-3.0, [[0, 2.2], [1.12, 2.16], [1.86, 0.86], [1.74, -0.34]]],
    [-1.4, [[0, 2.16], [1.2, 1.92], [1.98, 0.74], [1.72, -0.72]]],
    [0.6, [[0, 1.42], [0.86, 1.2], [1.36, 0.1], [1.0, -1.02]]],
  ];
  both((s) => {
    const P = (i: number, k: number): P3 => [skull[i][1][k][0] * s, skull[i][1][k][1], skull[i][0]];
    for (let i = 0; i + 1 < skull.length; i++)
      for (let k = 0; k < 3; k++) {
        m.color(k === 2 && i > 0 && i < 5 ? MANE : SCALE);
        const [A, B, C, D] = [P(i, k), P(i, k + 1), P(i + 1, k + 1), P(i + 1, k)];
        // Split along the shorter way, as paper folds.
        if (i % 2) (tri(s, A, D, B), tri(s, B, D, C));
        else (tri(s, A, C, B), tri(s, A, D, C));
      }
    m.color(SCALE);
    tri(s, P(0, 0), P(0, 1), P(0, 2));
    tri(s, P(0, 0), P(0, 2), P(0, 3));
    tri(s, P(0, 0), P(0, 3), [0, -0.12, -8.5]);
    // The roof of its mouth.
    m.color(MOUTH);
    for (let i = 0; i < 6; i++) quad(s, P(i, 3), P(i + 1, 3), [0, skull[i + 1][1][3][1] + 0.34, skull[i + 1][0]], [0, skull[i][1][3][1] + 0.3, skull[i][0]]);
    // Nostrils: two curled sheets.
    m.color(GOLD).stick([s * 0.62, 1.16, -8.05], [s * 0.98, 1.44, -7.55], 0.3, 0.16, 6).stick([s * 0.98, 1.44, -7.55], [s * 1.12, 1.2, -7.05], 0.16, 0.03, 5);
    m.color(MOUTH).lump(s * 0.6, 1.1, -8.18, 0.2, 0.17, 0, 1);
    // A curl of gold behind the corner of the mouth, one over the eye.
    m.color(GOLD);
    m.tri([s * 1.0, 1.72, -4.7], [s * 1.98, 1.86, -3.5], [s * 1.24, 2.28, -3.2]).tri([s * 1.98, 1.86, -3.5], [s * 2.5, 2.9, -1.9], [s * 1.24, 2.28, -3.2]);
    m.tri([s * 1.0, 1.72, -4.7], [s * 1.98, 1.86, -3.5], [s * 1.6, 1.5, -4.2]);
    m.tri([s * 1.98, 1.86, -3.5], [s * 1.94, 1.2, -2.9], [s * 2.5, 2.9, -1.9]);
    // The eye.
    m.color(EYE).lump(s * EYE_AT[0], EYE_AT[1], EYE_AT[2], 0.46, 0.46, 0, 2);
    // Fangs and teeth.
    m.color(TOOTH);
    const tooth = (x: number, y: number, z: number, h: number, w: number) => {
      const a: P3 = [s * x, y, z - w], b: P3 = [s * x, y, z + w], c: P3 = [s * (x - w * 1.3), y, z], t: P3 = [s * (x - w * 0.4), y - h, z + w * 0.3];
      m.tri(a, b, t).tri(b, c, t).tri(c, a, t);
    };
    tooth(0.62, -0.02, -8.05, 0.95, 0.2);
    tooth(0.98, -0.06, -6.9, 0.42, 0.18);
    for (let i = 0; i < 5; i++) tooth(1.02 + i * 0.1, -0.02 - i * 0.03, -6.2 + i * 0.66, 0.34, 0.17);
    // The lower jaw, open.
    m.push().turn(0, -0.62, -1.7, 0, -0.42);
    const jaw: [number, number, number, number][] = [[-6.35, 0.42, 0.1, -0.3], [-5.5, 0.72, 0.12, -0.62], [-3.6, 0.92, 0.02, -0.72], [-1.6, 1.28, 0.05, -0.8], [0.7, 1.4, 0.2, -0.62]];
    for (let i = 0; i + 1 < jaw.length; i++) {
      const [z0, w0, t0, b0] = jaw[i], [z1, w1, t1, b1] = jaw[i + 1];
      m.color(SCALE);
      quad(s, [s * w0, t0, z0], [s * w0 * 0.62, b0, z0], [s * w1 * 0.62, b1, z1], [s * w1, t1, z1]);
      m.color(BELLY);
      quad(s, [s * w0 * 0.62, b0, z0], [0, b0 - 0.12, z0], [0, b1 - 0.12, z1], [s * w1 * 0.62, b1, z1]);
      m.color(MOUTH);
      quad(s, [s * w1, t1, z1], [0, t1 - 0.2, z1], [0, t0 - 0.14, z0], [s * w0, t0, z0]);
    }
    m.color(SCALE);
    tri(s, [s * 0.42, 0.1, -6.35], [0, -0.05, -6.75], [s * 0.26, -0.3, -6.35]);
    tri(s, [s * 0.26, -0.3, -6.35], [0, -0.05, -6.75], [0, -0.42, -6.35]);
    m.color(TOOTH);
    m.push().turn(0, 0, 0, 0, 0, 0, 1, -1, 1);
    tooth(0.5, -0.06, -6.0, 0.86, 0.19);
    for (let i = 0; i < 4; i++) tooth(0.78 + i * 0.05, -0.04, -5.0 + i * 0.7, 0.32, 0.16);
    m.pop();
    // A beard.
    m.color(MANE);
    flame([s * 0.2, -0.3, -5.6], [s * 0.45, -2.5, -4.2], [0.1, 0, 0.42]);
    flame([s * 0.5, -0.4, -4.2], [s * 1.0, -2.8, -2.5], [0.12, 0, 0.46]);
    flame([s * 0.8, -0.4, -2.6], [s * 1.6, -3.0, -0.6], [0.14, 0, 0.5]);
    m.pop();
    // The tongue, a curl of red.
    if (s > 0) {
      m.color(MOUTH);
      const t: P3[] = [[0, -0.7, -2.6], [0, -1.15, -4.2], [0, -1.5, -5.7], [0, -1.35, -7.1], [0, -0.8, -8.0]];
      for (let i = 0; i + 1 < t.length; i++) {
        const w0 = 0.52 - i * 0.09, w1 = 0.52 - (i + 1) * 0.12;
        m.quad([-w0, t[i][1], t[i][2]], [w0, t[i][1], t[i][2]], [w1, t[i + 1][1], t[i + 1][2]], [-w1, t[i + 1][1], t[i + 1][2]]);
      }
    }
    // Antlers.
    m.color(GOLD);
    const horn: P3[] = [[s * 0.72, 2.0, -2.0], [s * 1.2, 3.5, -0.8], [s * 1.55, 4.7, 1.0], [s * 1.62, 5.35, 3.2]];
    m.stick(horn[0], horn[1], 0.36, 0.28, 6).stick(horn[1], horn[2], 0.28, 0.2, 6).stick(horn[2], horn[3], 0.2, 0.02, 5);
    m.stick(horn[1], [s * 2.35, 4.5, -0.9], 0.2, 0.12, 5).stick([s * 2.35, 4.5, -0.9], [s * 2.75, 5.5, -0.2], 0.12, 0.01, 4);
    m.stick(horn[2], [s * 2.55, 5.7, 1.4], 0.16, 0.01, 5).stick([s * 0.95, 2.8, -1.4], [s * 0.6, 3.7, -2.3], 0.17, 0.01, 4);
    // An ear.
    m.color(SCALE);
    m.tri([s * 1.7, 1.5, -1.9], [s * 3.1, 2.5, -0.7], [s * 3.9, 2.4, 1.0]).tri([s * 1.7, 1.5, -1.9], [s * 3.9, 2.4, 1.0], [s * 1.85, 0.8, -0.8]);
    m.color(MOUTH).tri([s * 1.78, 1.36, -1.72], [s * 3.7, 2.32, 0.86], [s * 3.0, 2.44, -0.62]);
    // Whiskers, longer than its face.
    m.color(HAIR);
    let p: P3 = [s * 0.95, 0.5, -7.6];
    for (let i = 0; i < 18; i++) {
      const k = (i + 1) / 18, q: P3 = [s * (0.95 + 4.1 * Math.sin(k * 1.75)), 0.5 - 1.25 * Math.sin(k * 2.7) + k * k * 2.2, -7.6 + k * 17], w0 = 0.12 * (1 - i / 18) + 0.03, w1 = 0.12 * (1 - k) + 0.03;
      m.quad([p[0], p[1] - w0, p[2]], [q[0], q[1] - w1, q[2]], [q[0], q[1] + w1, q[2]], [p[0], p[1] + w0, p[2]]);
      p = q;
    }
  });
  // The mane: three rows of flames thrown back from its cheeks and neck.
  m.color(MANE);
  for (const [row, z, r, l, n] of [[0, -1.9, 1.75, 3.6, 13], [1, -0.4, 1.6, 4.6, 14], [2, 1.6, 1.35, 4.4, 13]]) {
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5 * (row % 2)) / n) * Math.PI * 2, c = Math.cos(a), x = Math.sin(a);
      if (row === 0 && c > 0.55) continue; // its forehead is clear
      const k = l * (0.8 + 0.34 * m.rnd()) * (c < -0.4 ? 0.72 : 1), out = 0.46 + 0.22 * m.rnd();
      const root: P3 = [x * r * 0.9, c * r * 0.9 + (c > 0 ? 0.25 : 0), z], tip: P3 = [root[0] + x * k * out, root[1] + c * k * out, z + k];
      flame(root, tip, [c * 0.44, -x * 0.44, 0], 0.3);
    }
  }
  return toGeo(m.raw());
}

const VERT = /* glsl */ `
in vec4 nor; in vec4 col; in vec4 aux; uniform vec4 uS[${N}]; uniform vec4 uU[${N}]; uniform float uFlow;
out vec3 vW; out vec3 vN; out vec3 vL; flat out vec4 vC; out vec4 vA;
void main(){
  vec3 p=position; float id=floor(col.r/max(col.g,.01)*8.+.5);
  // Its mane and its whiskers stream behind it.
  if(id>1.5&&id<2.5&&p.z<8.){ float k=max(length(p.xy)-1.7,0.); p.xy+=vec2(sin(uFlow*2.1+p.z*.8+p.x*.6),cos(uFlow*1.8+p.z*.7+p.y*.7))*k*.16; }
  if(id>6.5){ float k=(p.z+7.6)/17.; p.xy+=vec2(sin(uFlow*1.6-k*6.+sign(p.x)*.7),cos(uFlow*1.9-k*5.2))*k*(.4+1.7*k); }
  if(id>1.5&&id<2.5&&p.z>71.){ float k=(p.z-71.)*.1; p.x+=sin(uFlow*2.4-p.z*.5)*k*1.3; }
  float u=clamp(p.z,0.,${((N - 2) * STEP).toFixed(2)})/${STEP.toFixed(2)}; int i=int(u); float f=u-float(i);
  vec3 a=uS[i].xyz, b=uS[i+1].xyz; int h=max(i-1,0), j=min(i+2,${N - 1});
  vec3 t0=normalize(uS[h].xyz-b), t1=normalize(a-uS[j].xyz); vec3 T=normalize(mix(t0,t1,f));
  vec3 U=mix(uU[i].xyz,uU[i+1].xyz,f); U=normalize(U-T*dot(U,T)); vec3 R=cross(T,U);
  // Bends evenly between the points.
  float f2=f*f, f3=f2*f; vec3 m0=(b-uS[h].xyz)*(i==0?1.:.5), m1=(uS[j].xyz-a)*.5;
  vec3 c=a*(2.*f3-3.*f2+1.)+m0*(f3-2.*f2+f)+b*(3.*f2-2.*f3)+m1*(f3-f2);
  vec3 w=c+R*p.x+U*p.y+T*(-min(p.z,0.)-max(p.z-${((N - 2) * STEP).toFixed(2)},0.));
  vec3 n=nor.xyz; vN=R*n.x+U*n.y-T*n.z; vW=w; vL=position; vC=col; vA=aux; vC.r=id;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;

const FRAG = /* glsl */ `
in vec3 vW; in vec3 vN; in vec3 vL; flat in vec4 vC; in vec4 vA; out vec4 o;
uniform sampler2D uPaper; uniform float uClip, uDone, uEye, uGlow, uThinD; uniform vec3 uInk[4]; uniform vec4 uStar, uStarC, uBurst, uBurstC;
// Scales laid one over the next, each with a rim of gold.
vec3 scales(vec2 p){ for(int k=0;k<3;k++){ float r=floor(p.y)-1.+float(k); float s=.5*mod(r,2.); vec2 c=vec2(floor(p.x-s)+.5+s,r); vec2 q=(p-c)/vec2(.74,1.42); float l=length(q); if(l<1.) return vec3(l,q.y,h21(c+3.)); } return vec3(.5,.5,.5); }
void main(){
  if(uClip>.5&&vW.y<0.) discard;
  int i=-vW.z>uDoor?${PAL_N}:0; float id=vC.r; vec3 v=uCam-vW; float dist=length(v); v/=dist; vec3 n=normalize(vN); if(dot(n,v)<0.) n=-n;
  float fib=texture(uPaper,vec2(vL.z+vL.x*.4,vL.y+vL.x*.7)*.11).r;
  // Bare paper.
  vec3 bare=vec3(1.,.96,.90)*(.80+.5*fib); if(id>4.5&&id<5.5) bare*=.62;
  // What the brush has reached: from the tail up.
  float at=(${TAIL.toFixed(1)}-vL.z)/${(TAIL + NOSE).toFixed(1)}; float wob=(vn(vec2(vL.x*1.7+vL.y*1.3,vL.z*1.1))-.5)*.035; float d=uDone*1.03-at+wob*step(uDone,.999)*step(.001,uDone);
  float ink=smoothstep(0.,.006,d), wet=exp(-abs(d)*70.)*step(.002,uDone)*step(uDone,.995);
  vec3 col; float em=0.; float ang=atan(vL.x,vL.y); float px=1.;
  // Until then it is drawn, and drawn only in ink: the scales, the bands of its belly, the hairs of its mane, and its outline.
  float sumi=0., wash=0.;
  if(id<.5){
    float rad=max(length(vL.xy),.5); vec2 q=vL.z>0.?vec2(ang*3.1831+20.,vL.z*1.15):vec2(vL.x*1.6+vL.z*.05+20.,vL.z*1.25-vL.y*.9); vec3 s=scales(q); float soft=1.-smoothstep(.25,.8,max(fwidth(q.x),fwidth(q.y)));
    vec3 deep=uInk[0]*uInk[0], tip=mix(deep,uInk[1]*uInk[1],.16);
    col=mix(deep*.95,mix(deep*.42,tip*1.15,smoothstep(-.5,.95,s.y))*(.86+.28*s.z),soft);
    sumi=smoothstep(.80,.93,s.x)*step(-.35,s.y)*soft*.9+(1.-soft)*.30; wash=(.10+.42*smoothstep(.35,-.9,s.y))*mix(.7,1.,s.z);
    float rim=smoothstep(.78,.9,s.x)*(1.-smoothstep(.95,1.,s.x))*step(0.,s.y); col=mix(col,uInk[1]*uInk[1]*.95,rim*soft*.8); em=.10+rim*soft*.16; }
  else if(id<1.5){ float b=abs(fract(vL.z*.5)-.5)*2.; col=uInk[1]*uInk[1]*(.62+.5*b); col=mix(col,uInk[0]*uInk[0],smoothstep(.12,.0,b)*.6); em=.06; sumi=smoothstep(.26,.08,b)*.75; }
  else if(id<2.5){ float k=clamp((length(vL.xy)-1.2)*.28,0.,1.); if(vL.z>71.) k=clamp((vL.z-72.)*.12,0.,1.); col=mix(uInk[2]*uInk[2],uInk[3]*uInk[3],k); em=.08+k*.16; wash=.30+.45*k; }
  else if(id<3.5){ col=vec3(.90,.52,.12)*(.6+.6*fib); em=.10; }
  else if(id<5.5&&id>4.5){ col=vec3(.42,.02,.03); em=.08; }
  else if(id<6.5&&id>5.5){ col=vec3(.95,.92,.84); em=.12; }
  else { col=uInk[3]*uInk[3]; em=.22; }
  sumi=max(sumi,smoothstep(.62,.86,1.-abs(dot(n,v)))*(id>3.5&&id<4.5?0.:.85));
  bare=mix(bare,vec3(.030,.034,.085),clamp(max(sumi,wash),0.,.94));
  vec3 base=mix(bare,col*(.8+.4*fib),ink);
  float up=n.y*.5+.5; vec3 L=SUN(i).xyz; float nl=dot(n,L); vec3 amb=mix(AGND(i).rgb,ASKY(i).rgb,up);
  vec3 c=base*(amb*1.35+KEY(i).rgb*(smoothstep(-.25,1.,nl)+.4*smoothstep(0.,1.,-nl)));
  c+=bare*(MID(i).rgb*.16+vec3(.17,.165,.16))*(1.-ink)*(.55+.45*up);
  // A lamp burns inside what is painted, and shines through the paper.
  float thin=.45+.55*abs(dot(n,v)); c+=base*(LAMP(i).rgb*.18+vec3(1.,.72,.42)*(.34+em*2.4))*ink*uGlow*thin;
  // The folds.
  float ed; vec2 e=vA.xy*255.; if(e.x<127.){ vec2 u=e/110.; vec2 fw=fwidth(u)+1e-5; vec2 m=min(u,1.-u)/fw; ed=min(m.x,m.y);} else { vec2 u=(e-145.)/110.; float w=1.-u.x-u.y; ed=min(min(u.x/(fwidth(u.x)+1e-5),u.y/(fwidth(u.y)+1e-5)),w/(fwidth(w)+1e-5)); }
  float line=(1.-smoothstep(.2,1.4,ed))*exp(-dist*.016); c+=mix(c*.55,(uInk[1]*uInk[1])*(.16+uGlow*.26),ink)*line*(id<.5?.4:.8);
  // Where the brush is just now.
  c+=mix(uInk[1]*uInk[1],vec3(1.,.9,.7),.4)*wet*3.2;
  if(id>3.5&&id<4.5){ vec3 q=normalize(vL-vec3(sign(vL.x)*${EYE_AT[0]},${EYE_AT[1]},${EYE_AT[2]})); float r=length(vec2(q.z+.34,q.y-.05)); vec3 white=vec3(.95,.93,.88)*(amb*1.5+KEY(i).rgb*.8+.10);
    float dot1=1.-smoothstep(.34,.40,r/max(uEye,.001)); vec3 iris=mix(vec3(3.4,2.0,.35),vec3(2.4,.5,.05),smoothstep(.2,.85,r)); float slit=1.-smoothstep(.10,.15,abs(q.z+.34)*1.4+max(abs(q.y-.05)-.34,0.));
    c=mix(white,mix(iris,vec3(.02,.01,.02),slit),uEye>.001?max(smoothstep(.5,1.,uEye),dot1):0.); if(uEye>.001&&uEye<.6) c=mix(white,vec3(.03,.02,.03),dot1); c+=vec3(1.)*smoothstep(.13,.07,length(vec2(q.z+.52,q.y-.34)))*uEye; }
  vec3 s=uStar.xyz-vW; float d2=dot(s,s); c+=base*uStarC.rgb*uStar.w/(1.+d2*.05); s=uBurst.xyz-vW; d2=dot(s,s); c+=base*uBurstC.rgb*uBurst.w/(1.+d2*.006);
  float fr=pow(max(1.-abs(dot(n,v)),0.),3.); c+=hazeOf(i,reflect(-v,n))*fr*(.35+.4*ink);
  float a=airOf(i,vW,dist*uThinD); c=mix(c,hazeOf(i,-v),a); o=vec4(c,1.); }`;

export type Paint = { name: string; ink: [number, number, number, number] }; // scales, gold, the root of the mane and its tips
export const PAINTS: Paint[] = [
  { name: "赤", ink: [0xd8261c, 0xffc456, 0xb8161a, 0xffa22e] },
  { name: "青", ink: [0x0c8f9c, 0xffdc82, 0x0a4fa8, 0x7df0e0] },
  { name: "金", ink: [0xe8951a, 0xfff0a8, 0xc83a16, 0xffd45a] },
  { name: "紫", ink: [0x7a35c8, 0xffd08a, 0xb0207a, 0xff9ad0] },
  { name: "翠", ink: [0x1a9a58, 0xffe28a, 0xd04a1c, 0xffb84a] },
];

let shared: THREE.BufferGeometry | null = null;
const near = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);

export class Ryu {
  readonly mesh: THREE.Mesh;
  readonly done = { value: 0 }; // painted so far, 0 to 1
  readonly eye = { value: 0 };
  readonly glow = { value: 0.6 };
  readonly thin = { value: 0.45 }; // how much of the air before it counts
  private flow = { value: 0 };
  private ink = { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) };
  private S = { value: Array.from({ length: N }, () => new THREE.Vector4()) };
  private U = { value: Array.from({ length: N }, () => new THREE.Vector4(0, 1, 0, 0)) };
  // The way its head came, newest first, in the frame it flies in.
  private trail: P3[] = [];
  constructor(e: Engine) {
    shared ??= build();
    this.mesh = new THREE.Mesh(
      shared,
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: COMMON + VERT, fragmentShader: COMMON + HAZE + FRAG,
        uniforms: { ...e.u, uS: this.S, uU: this.U, uFlow: this.flow, uDone: this.done, uEye: this.eye, uGlow: this.glow, uThinD: this.thin, uInk: this.ink },
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.dye(0);
  }
  dye(k: number) {
    PAINTS[k % PAINTS.length].ink.forEach((h, i) => this.ink.value[i].set(...rgb(h)));
  }
  // Put down somewhere new: all of it lies straight behind the head, along `back`.
  lay(p: P3, back: P3) {
    const l = Math.hypot(...back);
    this.trail = Array.from({ length: 180 }, (_, i) => [p[0] + (back[0] / l) * i * 0.6, p[1] + (back[1] / l) * i * 0.6, p[2] + (back[2] / l) * i * 0.6]);
  }
  // The head has got to p; to: from the frame it flies in to the world.
  move(dt: number, p: P3, to: (p: P3) => P3) {
    this.flow.value += dt;
    const T = this.trail, a = T[0];
    if (!a || Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) > 0.55) T.unshift([...p]);
    if (T.length > 260) T.length = 260;
    // Points at even distances along the way, back from the head.
    let i = T[0][0] === p[0] && T[0][1] === p[1] && T[0][2] === p[2] ? 1 : 0, from: P3 = p, left = 0;
    const V = this.S.value;
    for (let n = 0; n < N; n++) {
      let need = n ? STEP : 0;
      while (need > 0 && i < T.length) {
        const q = T[i], l = Math.hypot(q[0] - from[0], q[1] - from[1], q[2] - from[2]);
        if (l > need) {
          const k = need / l;
          from = [from[0] + (q[0] - from[0]) * k, from[1] + (q[1] - from[1]) * k, from[2] + (q[2] - from[2]) * k];
          need = 0;
        } else {
          need -= l;
          from = q;
          i++;
        }
      }
      left += need;
      const w = to(from);
      V[n].set(w[0], w[1] - left, w[2], 0);
    }
    // Its back never breaks: a sharp turn of the head is spread over the length of many bones.
    for (let k = 0; k < 18; k++) {
      let px = V[0].x, py = V[0].y, pz = V[0].z;
      for (let n = 1; n + 1 < N; n++) {
        const v = V[n], c = V[n + 1], x = v.x, y = v.y, z = v.z;
        v.set((px + c.x) * 0.25 + x * 0.5, (py + c.y) * 0.25 + y * 0.5, (pz + c.z) * 0.25 + z * 0.5, 0);
        (px = x), (py = y), (pz = z);
      }
    }
    // Which way is up all along it: towards the sky, turning no faster than paper can.
    const t = new THREE.Vector3(), u = new THREE.Vector3(), y = new THREE.Vector3();
    for (let n = 0; n < N; n++) {
      const b = V[Math.max(0, n - 1)], c = V[Math.min(N - 1, n + 1)];
      t.set(b.x - c.x, b.y - c.y, b.z - c.z).normalize();
      y.set(0, 1, 0).addScaledVector(t, -t.y);
      const flat = y.length();
      if (n) u.addScaledVector(t, -u.dot(t)).normalize();
      if (flat > 0.02) y.divideScalar(flat);
      if (!n) u.copy(flat > 0.05 ? y : u.set(0, 0, 1));
      else u.lerp(y, 0.3 * Math.min(1, flat * 1.6)).normalize();
      const o = this.U.value[n], k = n ? 1 : Math.min(1, dt * 10);
      o.set(o.x + (u.x - o.x) * k, o.y + (u.y - o.y) * k, o.z + (u.z - o.z) * k, 0);
      if (!n) u.set(o.x, o.y, o.z).normalize();
    }
  }
  // Where in the world the part z metres behind its neck is.
  at(z: number): P3 {
    const u = Math.min(N - 1.001, Math.max(0, z) / STEP), i = Math.floor(u), f = u - i, a = this.S.value[i], b = this.S.value[i + 1];
    const p: P3 = [a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f];
    if (z >= 0) return p;
    const c = this.S.value[1], l = Math.hypot(a.x - c.x, a.y - c.y, a.z - c.z) || 1;
    return [p[0] + ((a.x - c.x) / l) * -z, p[1] + ((a.y - c.y) / l) * -z, p[2] + ((a.z - c.z) / l) * -z];
  }
  // The part that is painted next, when `k` of the whole is.
  brush(k: number): P3 {
    return this.at(TAIL - k * (TAIL + NOSE));
  }
  paint(to: number, dt: number) {
    this.done.value = to > this.done.value ? Math.min(to, near(this.done.value, to + 0.02, 5, dt)) : to;
  }
}
