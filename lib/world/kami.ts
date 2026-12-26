// 紙人. Small people folded of washi, and the things they handle. Nothing here moves by itself: each moment the stage says
// afresh where everybody stands and how they hold themselves, and all of them are drawn at once.
import * as THREE from "three";
import type { Engine } from "./engine";
import { COMMON, HAZE, PAPER_FRAG } from "./glsl";
import { toGeo } from "./geo";
import { Mesher, mix, rgb, rng, type P3, type RGB } from "./kit";

// ---- How one holds oneself ----
// Two high, and looking towards us; its own left hand is to the right of the picture.
// x, y, z, ry, rx, rz: where its feet are, and which way it is turned. hip: how far it has gone down in its knees.
// lean, tilt, twist: the body from the hips. hx, hy, hz: the head on its neck. L, R: where the hands are, from the hips, along
// with the body; l, r: the feet, from between them. sq: 1 as it is, less when pressed down.
export type Eye = "dot" | "happy" | "shut" | "wide" | "tight" | "angry" | "sad" | "star" | "side";
export type Mouth = "none" | "smile" | "open" | "flat" | "sad" | "o" | "wave" | "shout" | "grin";
export type Pose = {
  x: number; y: number; z: number; ry: number; rx: number; rz: number; s: number; sq: number; hip: number;
  lean: number; tilt: number; twist: number; hx: number; hy: number; hz: number;
  L: P3; R: P3; l: P3; r: P3; lt: number; rt: number; eye: Eye; mouth: Mouth; red: number; pale: number;
  bare: number; // 1: without sandals
};
export const stand = (): Pose => ({
  x: 0, y: 0, z: 0, ry: 0, rx: 0, rz: 0, s: 1, sq: 1, hip: 0, lean: 0, tilt: 0, twist: 0, hx: 0, hy: 0, hz: 0,
  L: [0.4, 0.04, 0.08], R: [-0.4, 0.04, 0.08], l: [0.12, 0, 0], r: [-0.12, 0, 0], lt: 0, rt: 0, eye: "dot", mouth: "smile", red: 1, pale: 0, bare: 0,
});
// What somebody wears, and how the hair is cut.
export type Look = { a: RGB; b: RGB; hair: RGB; cut: number; cloth: number };
const EYES: Eye[] = ["dot", "happy", "shut", "wide", "tight", "angry", "sad", "star", "side"];
const MOUTHS: Mouth[] = ["none", "smile", "open", "flat", "sad", "o", "wave", "shout", "grin"];
export const CUTS = 5;

// ---- The figure ----
const BODY = 0, HEAD = 1, ARM_L = 2, ARM_R = 3, HAND_L = 4, HAND_R = 5, LEG_L = 6, LEG_R = 7, FOOT_L = 8, FOOT_R = 9, BONES = 10;
const HIP = 0.44, NECK = 0.56, SHOULDER: P3 = [0.19, 0.47, 0.01];
// What a corner is dyed with: its own colour, the cloth, the sash, the hair, the skin.
const OWN = 0, CLOTH = 1, SASH = 2, HAIR = 3, SKIN = 4;
const WASHI = rgb(0xfff3e4), INK = rgb(0x2c2024), WHITE = rgb(0xfffaf2);
const HX = 0.47, HY = 0.43, HZ = 0.44, HC = 0.4; // the head, and how far over the neck its middle is

function figure(): THREE.BufferGeometry {
  const m = new Mesher(rng(3));
  const on = (bone: number, dye: number, only = 0) => {
    m.obj(bone, dye, only);
    m.foot = 0;
    m.jitter = 0.03;
    return m;
  };
  // ---- the head ----
  const at = (az: number, el: number, k = 1): P3 => [Math.sin(az) * Math.cos(el) * HX * k, HC + Math.sin(el) * HY * k, Math.cos(az) * Math.cos(el) * HZ * k];
  const S = 16, rows = [-1.45, -1.05, -0.7, -0.35, 0, 0.35, 0.7, 1.05, 1.45];
  on(HEAD, SKIN).color(WASHI);
  m.plain = true; // no folds across a face
  m.jitter = 0.012;
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < S; i++) {
    const a = ((i + 0.5) / S) * 6.283, b = ((i + 1.5) / S) * 6.283, t = 0.93 + 0.07 * (j / rows.length);
    m.tri(at(a, rows[j]), at(b, rows[j]), at(b, rows[j + 1]), [t, t, t]).tri(at(a, rows[j]), at(b, rows[j + 1]), at(a, rows[j + 1]), [t, t, t]);
  }
  // On its face: drawn flat, u to the right and v up in parts of the head, and laid round it.
  const put = (u: number, v: number, lift = 1.03): P3 => at(u / HX, v / HY, lift);
  const spot = (u: number, v: number, w: number, h: number, c: RGB, lift = 1.03, n = 10, glow = 0) => {
    m.color(c, glow);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283;
      m.tri(put(u, v, lift), put(u + Math.cos(a) * w, v + Math.sin(a) * h, lift), put(u + Math.cos(b) * w, v + Math.sin(b) * h, lift));
    }
  };
  const line = (p: [number, number][], w: number, c: RGB = INK, lift = 1.035) => {
    m.color(c);
    for (let i = 0; i + 1 < p.length; i++) {
      const [a, b] = [p[i], p[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (-(b[1] - a[1]) / d) * w, y = ((b[0] - a[0]) / d) * w;
      const e0 = i ? 1 : 0.55, e1 = i + 2 < p.length ? 1 : 0.55;
      m.quad(put(a[0] - x * e0, a[1] - y * e0, lift), put(b[0] - x * e1, b[1] - y * e1, lift), put(b[0] + x * e1, b[1] + y * e1, lift), put(a[0] + x * e0, a[1] + y * e0, lift));
    }
  };
  const arc = (u: number, v: number, w: number, h: number, n = 6): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const x = -1 + (2 * i) / n; return [u + x * w, v + (1 - x * x) * h]; });
  const EY = -0.035, EX = 0.165;
  const eye = (k: Eye, draw: (s: 1 | -1) => void) => {
    on(HEAD, OWN, 1 + EYES.indexOf(k));
    m.jitter = 0;
    m.plain = true;
    draw(1);
    draw(-1);
  };
  const dot = (u: number, v: number, w = 0.048, h = 0.072) => (spot(u, v, w, h, INK), spot(u - w * 0.3, v + h * 0.38, w * 0.36, h * 0.3, WHITE, 1.045, 7, 0.4));
  eye("dot", (s) => dot(s * EX, EY));
  eye("side", (s) => dot(s * EX + 0.05, EY));
  eye("happy", (s) => line(arc(s * EX, EY - 0.03, 0.075, 0.075), 0.02));
  eye("shut", (s) => line(arc(s * EX, EY + 0.02, 0.075, -0.045), 0.018));
  eye("wide", (s) => (spot(s * EX, EY + 0.02, 0.1, 0.115, WHITE, 1.03, 14, 0.25), line([...Array.from({ length: 9 }, (_, i): [number, number] => [s * EX + Math.cos(0.35 + i * 0.305) * 0.104, EY + 0.02 + Math.sin(0.35 + i * 0.305) * 0.12])], 0.013), spot(s * EX, EY + 0.012, 0.052, 0.062, INK, 1.045), spot(s * EX + 0.018, EY + 0.034, 0.016, 0.02, WHITE, 1.06)));
  eye("tight", (s) => line([[s * (EX + 0.07), EY + 0.06], [s * (EX - 0.06), EY], [s * (EX + 0.07), EY - 0.06]], 0.02));
  eye("angry", (s) => (dot(s * EX, EY - 0.02, 0.046, 0.058), line([[s * (EX - 0.08), EY + 0.055], [s * (EX + 0.09), EY + 0.135]], 0.024)));
  eye("sad", (s) => (dot(s * EX, EY - 0.01, 0.046, 0.062), line([[s * (EX - 0.07), EY + 0.15], [s * (EX + 0.08), EY + 0.085]], 0.017)));
  eye("star", (s) => {
    m.color(rgb(0xffb02a), 0.35);
    const p = (i: number): P3 => { const a = i * 0.62832 + 1.5708, r = i % 2 ? 0.045 : 0.115; return put(s * EX + Math.cos(a) * r, EY + 0.01 + Math.sin(a) * r * 1.05, 1.04); };
    for (let i = 0; i < 10; i++) m.tri(put(s * EX, EY + 0.01, 1.045), p(i), p(i + 1));
  });
  const mouth = (k: Mouth, draw: () => void) => {
    on(HEAD, OWN, 21 + MOUTHS.indexOf(k));
    m.jitter = 0;
    m.plain = true;
    draw();
  };
  const MY = -0.165, RED = rgb(0xc8403a), DEEP = rgb(0x7a2426);
  mouth("smile", () => line(arc(0, MY + 0.015, 0.06, -0.035), 0.013));
  mouth("flat", () => line([[-0.05, MY], [0.05, MY]], 0.013));
  mouth("sad", () => line(arc(0, MY - 0.03, 0.06, 0.04), 0.014));
  mouth("wave", () => line([[-0.09, MY - 0.01], [-0.045, MY + 0.02], [0, MY - 0.012], [0.045, MY + 0.02], [0.09, MY - 0.01]], 0.013));
  mouth("o", () => (spot(0, MY - 0.01, 0.04, 0.05, DEEP), spot(0, MY - 0.03, 0.022, 0.02, RED, 1.04)));
  const bowl = (w: number, h: number) => {
    m.color(DEEP);
    const n = 8, e = (i: number): P3 => { const a = Math.PI + (i / n) * Math.PI; return put(Math.cos(a) * w, MY + 0.03 + Math.sin(a) * h, 1.032); };
    for (let i = 0; i < n; i++) m.tri(put(0, MY + 0.03, 1.032), e(i), e(i + 1));
    spot(0, MY + 0.03 - h * 0.72, w * 0.5, h * 0.24, RED, 1.04, 8);
  };
  mouth("open", () => bowl(0.09, 0.105));
  mouth("shout", () => (spot(0, MY - 0.03, 0.1, 0.12, DEEP, 1.032, 12), spot(0, MY - 0.095, 0.062, 0.045, RED, 1.04, 9)));
  mouth("grin", () => {
    bowl(0.115, 0.09);
    m.color(WHITE).quad(put(-0.1, MY - 0.004, 1.042), put(0.1, MY - 0.004, 1.042), put(0.105, MY + 0.028, 1.042), put(-0.105, MY + 0.028, 1.042));
  });
  // Its cheeks.
  on(HEAD, OWN, 40);
  m.plain = true;
  for (const s of [1, -1]) spot(s * 0.27, -0.125, 0.06, 0.038, rgb(0xffb0a4), 1.025, 9);
  // ---- hair ----
  // A shell from the crown down to where it is cut: low says how far, by the angle from the face.
  const shell = (low: (a: number) => number, k = 1.09, step = 20) => {
    const R = 5;
    for (let i = 0; i < step; i++) {
      const a = (i / step) * 6.283, b = ((i + 1) / step) * 6.283, w = (x: number) => Math.atan2(Math.sin(x), Math.cos(x)), la = low(w(a)), lb = low(w(b));
      for (let j = 0; j < R; j++) {
        const e = (l: number, q: number) => l + (1.5 - l) * (q / R), f = (q: number) => k + 0.035 * (1 - q / R), t = 0.86 + 0.05 * j + (i % 2) * 0.05;
        m.quad(at(a, e(la, j), f(j)), at(b, e(lb, j), f(j)), at(b, e(lb, j + 1), f(j + 1)), at(a, e(la, j + 1), f(j + 1)), [t, t, t, t]);
      }
      // The thickness of it, below.
      m.quad(at(a, la, k + 0.035), at(b, lb, k + 0.035), at(b, lb, 0.88), at(a, la, 0.88), [0.6, 0.6, 0.6, 0.6]);
    }
  };
  const hair = (cut: number) => on(HEAD, HAIR, 50 + cut).color(WHITE);
  // Bobbed, with a straight fringe.
  hair(0);
  shell((a) => (Math.abs(a) < 0.92 ? 0.3 : Math.abs(a) < 1.25 ? -0.5 : -0.86), 1.1);
  // Short, with a cowlick.
  hair(1);
  shell((a) => (Math.abs(a) < 1.02 ? 0.36 + 0.16 * Math.abs(Math.sin(a * 5.2)) : Math.abs(a) < 1.6 ? 0.02 : -0.42), 1.07);
  for (const [x, y, w] of [[-0.02, 0.24, 0.1], [0.09, 0.17, 0.08], [-0.12, 0.15, 0.07]]) m.tri([x - w, HC + HY * 1.02, -0.02], [x + w, HC + HY * 1.02, 0], [x * 2.4 + 0.08, HC + HY + y, -0.06]).tri([x, HC + HY * 1.02, -w], [x, HC + HY * 1.02, w], [x * 2.4 + 0.08, HC + HY + y, -0.06]);
  // Put up, with a pin through it.
  hair(2);
  shell((a) => (Math.abs(a) < 0.5 ? 0.62 - 0.34 * Math.abs(a) * 1.3 : Math.abs(a) < 1.1 ? 0.24 - (Math.abs(a) - 0.5) * 0.5 : -0.5), 1.07);
  m.lump(0, HC + HY + 0.13, -0.1, 0.17, 0.15, 0.05, 1);
  on(HEAD, SASH, 52).color(WHITE).stick([-0.27, HC + HY + 0.2, -0.05], [0.25, HC + HY + 0.06, -0.12], 0.018, 0.018, 4).lump(-0.28, HC + HY + 0.2, -0.05, 0.05, 0.05, 0, 1);
  // Two tails.
  hair(3);
  shell((a) => (Math.abs(a) < 0.95 ? 0.32 + 0.1 * Math.cos(a * 9) : Math.abs(a) < 1.3 ? -0.1 : -0.55), 1.07);
  for (const s of [1, -1]) m.stick([s * 0.44, HC + 0.12, -0.08], [s * 0.66, HC - 0.02, -0.1], 0.07, 0.12, 6).stick([s * 0.66, HC - 0.02, -0.1], [s * 0.68, HC - 0.34, -0.08], 0.12, 0.015, 6);
  on(HEAD, SASH, 53).color(WHITE);
  for (const s of [1, -1]) m.lump(s * 0.47, HC + 0.11, -0.08, 0.085, 0.085, 0, 1);
  // A cap.
  hair(4);
  shell((a) => (Math.abs(a) < 1.02 ? 0.42 : Math.abs(a) < 1.6 ? -0.05 : -0.5), 1.06);
  on(HEAD, SASH, 54).color(WHITE);
  shell((a) => 0.52 - 0.1 * Math.abs(Math.sin(a / 2)), 1.13);
  for (let i = 0; i < 6; i++) {
    const a = -0.9 + i * 0.3, b = a + 0.3, e = (x: number, k: number, y: number): P3 => [Math.sin(x) * HX * k, HC + y, Math.cos(x) * HZ * k];
    m.quad(e(a, 1, 0.24), e(b, 1, 0.24), e(b, 1.42, 0.17), e(a, 1.42, 0.17));
  }
  m.lump(0, HC + HY * 1.14, 0, 0.045, 0.03, 0, 1);
  // ---- the body, from the hips ----
  const N = 10, robe: [number, number][] = [[0.36, -0.2], [0.34, -0.06], [0.285, 0.12], [0.235, 0.24]], top: [number, number][] = [[0.235, 0.24], [0.225, 0.36], [0.2, 0.46], [0.13, 0.54], [0.09, 0.58]];
  on(BODY, CLOTH).color(WHITE).lathe(robe, N, { twist: 0, tone: (i) => 0.92 + i * 0.03 }).lathe(top, N, {});
  on(BODY, OWN).color(rgb(0x7a5c58)).lathe([[0.36, -0.2], [0, -0.1]], N, {});
  // Its front, laid left over right, with the white of what is under it.
  const f = (x: number, y: number, k = 1.05): P3 => {
    const pr = [...robe, ...top.slice(1)], j = Math.max(0, pr.findIndex((p, i) => i + 1 < pr.length && pr[i + 1][1] >= y)), [r0, y0] = pr[j], [r1, y1] = pr[j + 1] ?? pr[j], r = (r0 + ((r1 - r0) * (y - y0)) / Math.max(1e-3, y1 - y0)) * k, u = Math.max(-0.97, Math.min(0.97, x / r));
    return [u * r, y, Math.sqrt(1 - u * u) * r];
  };
  const strip = (p: [number, number][], w: number, k: number) => { for (let i = 0; i + 1 < p.length; i++) m.quad(f(p[i][0] - w, p[i][1], k), f(p[i + 1][0] - w, p[i + 1][1], k), f(p[i + 1][0] + w, p[i + 1][1], k), f(p[i][0] + w, p[i][1], k)); };
  const lap = (s: number, k: number) => strip([[s * 0.09, 0.56], [s * 0.05, 0.47], [-s * 0.0, 0.38], [-s * 0.05, 0.31]], 0.028, k);
  m.color(WHITE, 0.1);
  lap(1, 1.09);
  on(BODY, SASH).color(WHITE);
  lap(-1, 1.12);
  strip([[-0.02, 0.2], [-0.05, 0.05], [-0.07, -0.19]], 0.014, 1.06);
  // The sash, and its bow behind.
  m.lathe([[0.262, 0.17], [0.265, 0.3]], N, {}).lathe([[0.262, 0.17], [0.2, 0.15]], N, {}).lathe([[0.265, 0.3], [0.2, 0.31]], N, {});
  for (const s of [1, -1]) m.quad([0, 0.27, -0.27], [s * 0.2, 0.36, -0.33], [s * 0.21, 0.17, -0.33], [0, 0.2, -0.27]).quad([0, 0.23, -0.27], [s * 0.05, 0.23, -0.27], [s * 0.15, -0.02, -0.36], [s * 0.05, -0.03, -0.35]);
  m.lump(0, 0.235, -0.28, 0.05, 0.05, 0, 1);
  // ---- arms: from the shoulder one long downwards ----
  for (const [a, h] of [[ARM_L, HAND_L], [ARM_R, HAND_R]]) {
    const C = 7, cuff = 0.145;
    on(a, CLOTH).color(WHITE).lathe([[0, 0.05], [0.085, 0.02], [0.105, -0.25], [cuff, -0.8]], C, {});
    // The bag of the sleeve.
    m.tri([0, -0.3, -0.1], [0, -0.8, -0.12], [0, -0.86, -0.29]);
    on(a, SASH).color(WHITE).lathe([[cuff * 1.01, -0.8], [cuff * 0.98, -0.74]], C, {}).lathe([[cuff, -0.8], [0.03, -0.72]], C, { tone: () => 0.6 });
    // What is seen of the arm between that and the hand.
    on(a, SKIN).color(WASHI).lathe([[0.05, -0.7], [0.046, -1]], 6, {});
    on(h, SKIN).color(WASHI);
    m.plain = true;
    m.lump(0, 0, 0, 0.076, 0.076, 0, 1);
  }
  for (const [a, h] of [[LEG_L, FOOT_L], [LEG_R, FOOT_R]]) {
    on(a, SKIN).color(WASHI).lathe([[0.075, 0], [0.06, -0.8], [0.06, -1]], 6, {});
    on(h, OWN).color(WHITE, 0.05).lathe([[0.085, 0.06], [0.09, 0.14], [0.07, 0.17]], 7, { cap: true });
    on(h, OWN, 60).color(rgb(0x5a3c38)).box(0.17, 0.065, 0.27, 0, 0, 0.045);
    m.color(rgb(0xd8482c)).stick([-0.07, 0.07, 0.03], [0, 0.085, 0.13], 0.018, 0.018, 4).stick([0.07, 0.07, 0.03], [0, 0.085, 0.13], 0.018, 0.018, 4);
    on(h, SKIN).color(WASHI).lump(0, 0.1, 0.08, 0.075, 0.045, 0, 1);
  }
  return toGeo(m.raw());
}

// ---- How both are lit ----
// Like all paper here, only that where it is comes with every single piece.
const HEADS = /* glsl */ `
uniform float uFlat; uniform vec3 uFall; uniform float uDeck;
out vec3 vW; out vec3 vN; out vec4 vC; out vec4 vA; out vec3 vL; out float vK; out float vS; out vec4 vWear; out vec3 vWearB; out vec4 vHow; out float vHigh;
mat4 T(vec4 a,vec4 b,vec4 c){ return transpose(mat4(a,b,c,vec4(0.,0.,0.,1.))); }
void place(mat4 m, vec3 p){ vec4 w=m*vec4(p,1.); vec3 n=nor.xyz; vec3 k=vec3(dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,m[2].xyz)); vN=mat3(m)*(n/max(k,vec3(1e-6)));
  vHigh=w.y-uDeck; if(uFlat>.5&&uFlat<1.5) w.xyz-=uFall*(vHigh/uFall.y);
  vW=w.xyz; vA=vec4(aux.xy,0.,.42); vL=p; vK=1.; vS=1e4; gl_Position=projectionMatrix*viewMatrix*w; }
`;
const FIGURE_VERT = /* glsl */ `
in vec3 piv; in vec4 nor; in vec4 col; in vec4 aux; uniform sampler2D uRig;
${HEADS}
vec4 q(int i){ return texelFetch(uRig,ivec2(i,gl_InstanceID),0); }
void main(){ int b=int(piv.x+.5), dye=int(piv.y+.5), only=int(piv.z+.5); vec4 a=q(30), s=q(31), h=q(32), how=q(33);
  int as=int(s.a); bool here=only==0||(only==60&&as<2)||only==1+int(how.x+.5)||only==21+int(how.y+.5)||(only==40&&how.z>.5)||only==50+int(h.a+.5);
  vC=col; vWear=vec4(0.); vWearB=s.rgb; if(dye==1){ vC.rgb*=a.rgb; vWear=vec4(a.a,float(b>1),0.,1.); } else if(dye==2) vC.rgb*=s.rgb; else if(dye==3){ vC.rgb*=h.rgb; vWear.z=2.; } else if(dye==4) vWear.z=1.;
  vHow=vec4(how.a,float(as%2),0.,0.);
  // A long step opens the hem.
  vec3 at=position; if(b==0) at.z*=1.+(s.a-float(as))*smoothstep(.12,-.2,at.y);
  place(T(q(b*3),q(b*3+1),q(b*3+2)),at); if(!here) gl_Position=vec4(0.,0.,-9.,1.); }`;
const THING_VERT = /* glsl */ `
in vec3 piv; in vec4 nor; in vec4 col; in vec4 aux; in vec4 iA, iB, iC, iD;
${HEADS}
void main(){ vC=col; vWear=vec4(0.); vWearB=vec3(0.); if(piv.y>.5) vC.rgb*=iD.rgb; float airy=step(1.5,iD.a); vHow=vec4(max(iD.a-2.*airy,0.),airy,step(iD.a,-.5),0.); place(T(iA,iB,iC),position); }`;
const CLOTH_GLSL = /* glsl */ `
in vec4 vWear; in vec3 vWearB; in vec4 vHow; uniform float uPast;
float ln(float d,float w){ float f=fwidth(d); return 1.-smoothstep(w-f,w+f,abs(d)); }
// Patterns printed on washi, u round and v up. Each is one line of what the old papers have.
float cloth(vec2 p,float k){
  if(k<.5) return 0.;
  if(k<1.5){ vec2 q=vec2(p.x+.5*mod(floor(p.y*2.),2.),p.y*2.); q=vec2(fract(q.x)-.5,fract(q.y)); float a=0.; for(int j=0;j<3;j++){ vec2 e=q+vec2(j==0?0.:(j==1?.5:-.5),j==0?0.:.0); float r=length(vec2(e.x,(e.y-(j==0?0.:1.))*.5)); if(j==0&&r<.5) a=max(ln(fract(r*5.)-.5,.2),0.); } return a; }
  if(k<2.5){ vec2 q=fract(p*1.2+vec2(.5*mod(floor(p.y*1.2),2.),0.))-.5; float f=fwidth(p.x)*1.5; return 1.-smoothstep(.2-f,.2+f,length(q)); }
  if(k<3.5){ vec2 q=floor(p*1.5); return mod(q.x+q.y,2.); }
  if(k<4.5){ vec2 q=vec2(p.x*1.6,p.y*1.1); float s=mod(floor(q.x),2.); vec2 e=vec2(fract(q.x)-.5,fract(q.y+s*.5+abs(fract(q.x)-.5)*.7)); return step(.5,e.y)*step(.06,abs(e.x)); }
  if(k<5.5){ float s=fract(p.x*2.2); float f=fwidth(p.x*2.2); return smoothstep(.32-f,.32+f,s)*(1.-smoothstep(.62-f,.62+f,s)); }
  vec2 g=p*.95; g.x+=.5*mod(floor(g.y),2.); vec2 q=fract(g)-.5; float a=atan(q.y,q.x), r=length(q), f=fwidth(p.x)*1.4, R=.2+.1*abs(cos(a*2.5)); return (1.-smoothstep(R-f,R+f,r))*smoothstep(.05-f,.05+f,r);
}`;
const PRINT = /* glsl */ `vec3 base=vC.rgb*vC.rgb;
  if(vWear.w>.5){ float ua=atan(vL.x,vL.z)*(vWear.y>.5?.955:1.432); float far=smoothstep(26.,60.,length(uCam-vW)); base=mix(base,mix(base,vWearB*vWearB,.86),cloth(vec2(ua,vL.y*(vWear.y>.5?4.6:5.2)),vWear.x)*(1.-far)); }
  base=mix(base,vec3(.93,.95,.98),vHow.x); if(uPast>0.&&vHow.z<.5){ float g=dot(base,vec3(.32,.56,.12)); base=mix(base,mix(vec3(.10,.055,.03),vec3(1.05,.82,.55),g),uPast); }`;
// Hair is one sheet, and shines in a ring.
const GLOSS = /* glsl */ `if(vC.a>.93||vWear.z>.5) edge=0.;
  if(vWear.z>1.5){ float h=(vL.y-.4)/.47, w=atan(vL.x,vL.z)*2.6; float r=1.-smoothstep(.02,.15,abs(h-.58-.05*abs(fract(w)*2.-1.))); base+=(base*1.5+.05)*r*smoothstep(.45,.95,dot(n,normalize(v+vec3(-.45,.75,0.)))); }`;
const FIGURE_FRAG = PAPER_FRAG.replace("if(vC.a>.93) edge=0.;", GLOSS).replace("void main(){", CLOTH_GLSL + "\nvoid main(){").replace("vec3 base=vC.rgb*vC.rgb;", PRINT)
  // The light comes round them a little, so that nobody is only a dark shape before the sky; and paper lets some of it through.
  .replace("vec3 amb=mix(AGND(i).rgb,ASKY(i).rgb,up);", "vec3 amb=mix(AGND(i).rgb,ASKY(i).rgb,up)*1.08; vec3 vv=normalize(uCam-vW+vec3(0.,3.,0.)); wrap=max(wrap,.62*smoothstep(-.35,1.,dot(n,normalize(vv+vec3(-.55,.5,0.)))));");

// ---- Where every bone is ----
const M = () => new THREE.Matrix4();
const E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3();
export const trs = (o: THREE.Matrix4, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) => o.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, "YXZ")), SC.set(sx, sy, sz));
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), tmp = M();
// A limb from a to b, which its own shape has hanging down one long.
function limb(o: THREE.Matrix4, a: THREE.Vector3, b: THREE.Vector3, thick: number, front: THREE.Vector3) {
  Y.subVectors(a, b);
  const l = Math.max(1e-3, Y.length());
  Y.divideScalar(l);
  X.crossVectors(Y, front);
  if (X.lengthSq() < 1e-4) X.set(1, 0, 0);
  X.normalize();
  Z.crossVectors(X, Y);
  return o.makeBasis(X.clone().multiplyScalar(thick), Y.clone().multiplyScalar(l), Z.clone().multiplyScalar(thick)).setPosition(a);
}
export type Rig = { bones: THREE.Matrix4[]; root: THREE.Matrix4 };
const REACH = 0.98;
export function rig(p: Pose, base: THREE.Matrix4): Rig {
  const root = M().multiplyMatrices(base, trs(tmp, p.x, p.y, p.z, p.ry, p.rx, p.rz, p.s)), w = 1 / Math.sqrt(p.sq);
  const hips = M().multiplyMatrices(root, trs(tmp, 0, HIP - p.hip, 0, p.twist, p.lean, p.tilt)), body = hips.clone().scale(SC.set(w, p.sq, w));
  const head = hips.clone().multiply(trs(tmp, 0, NECK * p.sq, 0.01, p.hy, p.hx, p.hz)).scale(SC.set(Math.sqrt(w), Math.sqrt(p.sq), Math.sqrt(w)));
  const out = [body, head] as THREE.Matrix4[], k = root.getMaxScaleOnAxis(), fwd = new THREE.Vector3(0, 0, 1).transformDirection(hips);
  const arm = (s: 1 | -1, h: P3) => {
    const a = new THREE.Vector3(SHOULDER[0] * s, SHOULDER[1], SHOULDER[2]), b = new THREE.Vector3(...h), d = b.clone().sub(a), l = d.length();
    if (l > REACH) b.copy(a).addScaledVector(d, REACH / l);
    return [a.applyMatrix4(body), b.applyMatrix4(body)];
  };
  const [la, lb] = arm(1, p.L), [ra, rb] = arm(-1, p.R);
  const back = fwd.clone().negate();
  out[ARM_L] = limb(M(), la, lb, k, back);
  out[ARM_R] = limb(M(), ra, rb, k, back);
  out[HAND_L] = hips.clone().setPosition(lb);
  out[HAND_R] = hips.clone().setPosition(rb);
  const leg = (s: 1 | -1, f: P3) => [new THREE.Vector3(0.12 * s, HIP - p.hip + 0.02, 0).applyMatrix4(root), new THREE.Vector3(f[0], f[1] + 0.1, f[2]).applyMatrix4(root)];
  const [ll, lf] = leg(1, p.l), [rl, rf] = leg(-1, p.r), front = new THREE.Vector3(0, 0, 1).transformDirection(root);
  out[LEG_L] = limb(M(), ll, lf, k, front);
  out[LEG_R] = limb(M(), rl, rf, k, front);
  out[FOOT_L] = M().multiplyMatrices(root, trs(tmp, p.l[0], p.l[1], p.l[2], 0, p.lt));
  out[FOOT_R] = M().multiplyMatrices(root, trs(tmp, p.r[0], p.r[1], p.r[2], 0, p.rt));
  return { bones: out, root };
}

// ---- All that is on the stage in one moment ----
const WIDE = 34;
type Stack = { mesh: THREE.Mesh; at: Record<"iA" | "iB" | "iC" | "iD", THREE.InstancedBufferAttribute>; n: number; max: number };
export type Shapes = Record<string, (m: Mesher) => void>;
// A thing is made when it is first wanted. In its shape dye(true) says that what follows takes on a colour given each time.
export class Company {
  readonly group = new THREE.Group();
  private data: Float32Array;
  private tex: THREE.DataTexture;
  private people: THREE.Mesh;
  private n = 0;
  private things = new Map<string, Stack>();
  readonly u = { uFlat: { value: 0 }, uFall: { value: new THREE.Vector3(0, 1, 0) }, uDeck: { value: 0 }, uPast: { value: 0 }, uRig: { value: null as THREE.Texture | null } };
  private mat: THREE.ShaderMaterial;
  private dark: THREE.ShaderMaterial[];
  constructor(e: Engine, private shapes: Shapes, private most = 16) {
    this.data = new Float32Array(WIDE * most * 4);
    this.tex = this.u.uRig.value = new THREE.DataTexture(this.data, WIDE, most, THREE.RGBAFormat, THREE.FloatType);
    const make = (vert: string) => {
      const m = e.paper(this.u);
      m.vertexShader = COMMON + vert;
      m.fragmentShader = COMMON + HAZE + FIGURE_FRAG;
      return m;
    };
    const own = figure(), g = new THREE.InstancedBufferGeometry();
    g.setIndex(own.index);
    for (const k of ["position", "piv", "nor", "col", "aux"]) g.setAttribute(k, own.getAttribute(k));
    g.instanceCount = 0;
    this.people = new THREE.Mesh(g, make(FIGURE_VERT));
    this.people.frustumCulled = false;
    this.mat = make(THING_VERT);
    // The same as they are, only as what they keep the light from; and, in green, what of the floor is right under them. Signs
    // are not there to anybody but us, and leave none.
    this.dark = [FIGURE_VERT, THING_VERT].map((v) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: COMMON + v, fragmentShader: "in float vHigh; in vec4 vHow; uniform float uFlat; out vec4 o; void main(){ if(vHow.y>.5) discard; o=uFlat>1.5?vec4(0.,1.-smoothstep(.02,.85,vHigh),0.,1.):vec4(1.,0.,0.,1.); }", uniforms: { ...e.u, ...this.u } }));
    this.group.add(this.people);
  }
  begin() {
    this.n = 0;
    for (const s of this.things.values()) s.n = 0;
  }
  person(p: Pose, look: Look, r: Rig, airy = false) {
    if (this.n >= this.most) return;
    const d = this.data, o = this.n++ * WIDE * 4;
    for (let b = 0; b < BONES; b++) {
      const m = r.bones[b].elements;
      for (let j = 0; j < 3; j++) d.set([m[j], m[4 + j], m[8 + j], m[12 + j]], o + (b * 3 + j) * 4);
    }
    const step = p.hip < 0.2 ? Math.min(0.9, Math.max(0, (Math.max(Math.abs(p.l[2]), Math.abs(p.r[2])) + 0.1) / 0.34 - 1)) : 0;
    d.set([...look.a, look.cloth, ...look.b, (airy ? 1 : 0) + (p.bare ? 2 : 0) + step, ...look.hair, look.cut, EYES.indexOf(p.eye), MOUTHS.indexOf(p.mouth), p.red, p.pale], o + 120);
  }
  thing(name: string, m: THREE.Matrix4, dye: RGB = [1, 1, 1], pale = 0) {
    let s = this.things.get(name);
    if (!s) this.things.set(name, (s = this.stock(name, 8)));
    if (s.n >= s.max) {
      // More of them than there was room for.
      const was = s, more = this.stock(name, s.max * 3);
      for (const k of ["iA", "iB", "iC", "iD"] as const) (more.at[k].array as Float32Array).set(was.at[k].array as Float32Array);
      more.n = was.n;
      this.group.remove(was.mesh);
      was.mesh.geometry.dispose();
      this.things.set(name, (s = more));
    }
    const e = m.elements, i = s.n++;
    s.at.iA.setXYZW(i, e[0], e[4], e[8], e[12]);
    s.at.iB.setXYZW(i, e[1], e[5], e[9], e[13]);
    s.at.iC.setXYZW(i, e[2], e[6], e[10], e[14]);
    s.at.iD.setXYZW(i, dye[0], dye[1], dye[2], pale);
  }
  // From where to where a thing goes, as it was cut.
  box(name: string): THREE.Box3 {
    let s = this.things.get(name);
    if (!s) this.things.set(name, (s = this.stock(name, 8)));
    const g = s.mesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    return g.boundingBox!;
  }
  // How much room all of them take up now, without the thing of this name.
  room(...but: string[]): THREE.Box3 {
    const all = new THREE.Box3(), one = new THREE.Box3(), M = new THREE.Matrix4(), p = new THREE.Vector3();
    for (let i = 0; i < this.n; i++)
      for (let b = 0; b < BONES; b++) {
        const o = (i * WIDE + b * 3) * 4, d = this.data;
        all.expandByPoint(p.set(d[o + 3], d[o + 7], d[o + 11]).addScalar(0.3)).expandByPoint(p.addScalar(-0.6));
      }
    for (const [name, { at, n }] of this.things)
      for (let i = 0; !but.includes(name) && i < n; i++) {
        const r = (k: "iA" | "iB" | "iC") => (at[k].array as Float32Array).subarray(i * 4, i * 4 + 4) as unknown as [number, number, number, number];
        all.union(one.copy(this.box(name)).applyMatrix4(M.set(...r("iA"), ...r("iB"), ...r("iC"), 0, 0, 0, 1)));
      }
    return all;
  }
  private stock(name: string, max: number): Stack {
    let h = 5;
    for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const m = new Mesher(rng(h)), make = this.shapes[name];
    if (!make) throw new Error(`no such thing: ${name}`);
    m.obj(0, 0, 0);
    m.foot = 0;
    m.jitter = 0.03;
    make(m);
    const own = toGeo(m.raw()), g = new THREE.InstancedBufferGeometry(), at = {} as Stack["at"];
    g.setIndex(own.index);
    for (const k of ["position", "piv", "nor", "col", "aux"]) g.setAttribute(k, own.getAttribute(k));
    for (const k of ["iA", "iB", "iC", "iD"] as const) {
      at[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      at[k].setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, at[k]);
    }
    g.instanceCount = 0;
    const mesh = new THREE.Mesh(g, this.mat);
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return { mesh, at, n: 0, max };
  }
  end() {
    (this.people.geometry as THREE.InstancedBufferGeometry).instanceCount = this.n;
    this.people.visible = this.n > 0;
    this.tex.needsUpdate = true;
    for (const s of this.things.values()) {
      (s.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = s.n;
      s.mesh.visible = s.n > 0;
      if (s.n) for (const k of Object.values(s.at)) k.needsUpdate = true;
    }
  }
  shade(gl: THREE.WebGLRenderer, to: THREE.WebGLRenderTarget, cam: THREE.Camera) {
    const all = [this.people, ...[...this.things.entries()].filter(([, s]) => s.n).map(([, s]) => s.mesh)], was = all.map((m) => m.material);
    all.forEach((m, i) => (m.material = this.dark[i ? 1 : 0]));
    const old = gl.getClearColor(new THREE.Color()), a = gl.getClearAlpha();
    gl.setRenderTarget(to);
    gl.setClearColor(0, 0);
    gl.clear();
    this.u.uFlat.value = 1;
    gl.render(this.group, cam);
    this.u.uFlat.value = 2;
    gl.render(this.group, cam);
    this.u.uFlat.value = 0;
    gl.setRenderTarget(null);
    gl.setClearColor(old, a);
    all.forEach((m, i) => (m.material = was[i]));
  }
  destroy() {
    this.dark.forEach((m) => m.dispose());
    this.people.geometry.dispose();
    (this.people.material as THREE.Material).dispose();
    this.mat.dispose();
    this.tex.dispose();
    for (const s of this.things.values()) s.mesh.geometry.dispose();
  }
}

// ---- Who there is ----
const HAIRS = [rgb(0x33262a), rgb(0x4a332c), rgb(0x2a2a38), rgb(0x6a4632)];
const ROBES: [RGB, RGB][] = [
  [rgb(0xe8573c), rgb(0xffe2a8)], [rgb(0x2f6fc0), rgb(0xfff0d0)], [rgb(0xf2a72e), rgb(0xc83a34)], [rgb(0x2f9c86), rgb(0xffd98a)],
  [rgb(0xd8508a), rgb(0xfff2e0)], [rgb(0x6a58b8), rgb(0xffc75a)], [rgb(0x8cb83a), rgb(0xf4583c)], [rgb(0x3aa6cc), rgb(0xff8a70)],
];
export const lookOf = (seed: number): Look => {
  const R = rng(seed * 7 + 3), [a, b] = ROBES[Math.floor(R() * ROBES.length)];
  return { a, b, hair: HAIRS[Math.floor(R() * HAIRS.length)], cut: Math.floor(R() * CUTS), cloth: 1 + Math.floor(R() * 6) };
};
// Who does it to one: in dusk colours, and never quite to be trusted.
export const RIVAL: Look = { a: rgb(0x4a4468), b: rgb(0xb8a8e0), hair: rgb(0x1e1a28), cut: 1, cloth: 5 };
export { mix };
