// One vessel and the spirit in it: whole or in shards, each shard on its way or at rest, its cracks open, lacquered
// or gold. All of it is one mesh; where every shard is and how it is mended is handed to the shader.
import * as THREE from "three";
import type { VesselKind } from "@/content/kintsugi-roots";
import { FACE_H, FACE_W, drawFace, type Look, type Mood } from "./face";
import { paintSkin } from "./glaze";
import { faceOn, shapeOf, type P3 } from "./shapes";
import { MAX_SHARDS, rng, shatter, type Broken, type Extra } from "./shatter";

const N = MAX_SHARDS;
const VERT_HEAD = /* glsl */ `
attribute vec4 tag;
uniform vec4 uPos[${N}];
uniform vec4 uRot[${N}];
uniform vec4 uPiv[${N}];
uniform vec4 uLv[${N}];
varying vec3 vRest;
varying vec3 vRestN;
varying vec2 vAt;
varying vec2 vTag;
varying vec4 vA;
varying vec4 vB;
varying vec3 vT;
vec3 spin(vec4 q, vec3 p) { return p + 2.0 * cross(q.xyz, cross(q.xyz, p) + q.w * p); }
`;
const FRAG_HEAD = /* glsl */ `
uniform sampler2D uSheet;
uniform sampler2D uFace;
uniform vec4 uFaceBox;
uniform vec3 uInside;
uniform vec3 uClay;
uniform vec3 uBody;
uniform float uDisc;
uniform float uRough;
uniform float uAnger;
uniform float uTime;
uniform float uShine;
uniform vec4 uHaze;
varying vec3 vRest;
varying vec3 vRestN;
varying vec2 vAt;
varying vec2 vTag;
varying vec4 vA;
varying vec4 vB;
varying vec3 vT;
float h31(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n31(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
}
// How mended a crack is here: what was, and what is flowing in from above.
vec2 coat(vec4 l, float t, float n) {
  float at = t * 0.8 + n * 0.25;
  float in_ = smoothstep(at - 0.03, at + 0.01, l.z * 1.12);
  float off = (l.z * 1.12 - at) * 14.0;
  float front = exp(-off * off) * step(l.z, 0.999) * step(0.001, l.z);
  return vec2(mix(l.x, l.y, in_), front);
}
float gSlope;
vec3 gGlow;
float gMetal;
float gRough;
`;
const FRAG_COLOR = /* glsl */ `
{
  float kind = vTag.y;
  float e = vTag.x;
  float n = n31(vRest * 9.0);
  float n2 = n31(vRest * 31.0);
  vec2 at = uDisc > 0.5 ? vec2(vRest.x, vRest.y) / uDisc * 0.25 + 0.5 : vec2(vAt.x, 1.0 - vAt.y);
  vec3 col = kind < 0.5 ? texture2D(uSheet, at).rgb : kind < 1.5 ? uInside : kind < 2.5 ? uClay * (0.8 + 0.35 * n2) : uBody;
  gRough = kind > 1.5 && kind < 2.5 ? 0.95 : uRough;
  gMetal = 0.0;
  gGlow = vec3(0.0);
  gSlope = 0.0;
  if (kind < 0.5 && vRestN.z > 0.05) {
    vec2 f = (vRest.xy - uFaceBox.xy) / uFaceBox.zw + 0.5;
    if (all(greaterThan(f, vec2(0.0))) && all(lessThan(f, vec2(1.0)))) {
      vec4 c = texture2D(uFace, f);
      col = mix(col, c.rgb, c.a);
      gGlow += c.rgb * c.a * 0.16;
      gRough = mix(gRough, 0.22, c.a);
    }
  }
  vec2 a = coat(vA, vT.x, n);
  vec2 b = coat(vB, vT.y, n);
  // Shards that are away show bare edges: vT.z is how far this one is from its place.
  float home = 1.0 - smoothstep(0.02, 0.12, vT.z);
  float lv = max(a.x, b.x) * home;
  float front = max(a.y, b.y) * home;
  if (kind < 2.5) {
    float w = (kind > 1.5 ? 9.0 : 0.013 + 0.012 * lv * 0.55 + 0.012 * (n - 0.4) * step(0.5, lv) + 0.006 * (n2 - 0.5));
    float aa = max(0.0035, fwidth(e));
    float line = 1.0 - smoothstep(w - aa, w + aa, e);
    if (lv < 0.5) {
      float crack = 1.0 - smoothstep(0.004, 0.004 + aa * 1.3, e);
      if (kind < 1.5) col = mix(col, vec3(0.05, 0.03, 0.03), crack * home * 0.85);
      // Anger smoulders in the open breaks.
      float smoul = uAnger * (kind > 1.5 ? 1.0 : exp(-e * 34.0) * 0.7);
      float pulse = 0.65 + 0.35 * sin(uTime * 3.0 + n * 9.0);
      gGlow += mix(vec3(0.62, 0.10, 0.50), vec3(1.0, 0.28, 0.16), n2) * smoul * pulse * (kind > 1.5 ? 1.0 : 0.8);
    } else {
      float g = smoothstep(2.4, 2.9, lv);
      float r = smoothstep(1.4, 1.8, lv);
      vec3 lac = mix(vec3(0.13, 0.03, 0.022), vec3(0.40, 0.055, 0.03), r);
      lac = mix(lac, vec3(0.95, 0.62, 0.22), r * (1.0 - g) * step(0.76, n2) * 0.8);
      vec3 gold = mix(vec3(0.95, 0.50, 0.085), vec3(1.0, 0.72, 0.24), n);
      vec3 s = mix(lac, gold, g);
      col = mix(col, s, line);
      gMetal = line * g;
      gRough = mix(gRough, mix(0.2, 0.2 + 0.12 * n2, g), line);
      gSlope = -line * e / max(w * w, 0.00001) * 0.024;
      vec3 vw = normalize(vViewPosition);
      float glit = pow(0.5 + 0.5 * sin(dot(vw, vec3(23.0, 17.0, 11.0)) * 2.0 + n * 26.0), 6.0);
      float ridge = 1.0 - clamp(e / max(w, 0.0001), 0.0, 1.0);
      gGlow += mix(vec3(1.0, 0.46, 0.08), vec3(1.0, 0.66, 0.24), ridge) * line * g * (0.16 + ridge * 0.42 + glit * ridge * 1.5);
    }
    gGlow += vec3(1.0, 0.72, 0.28) * front * exp(-e * 26.0) * 2.6;
  }
  float heat = max(vA.w * home, vA.w * 0.6);
  gGlow += vec3(1.0, 0.70, 0.30) * heat * (kind > 1.5 && kind < 2.5 ? 1.2 : 0.35 * exp(-e * 9.0) + 0.08);
  gGlow += uShine * (col * vec3(0.62, 0.52, 0.36) + vec3(1.0, 0.84, 0.52) * 0.55 * pow(max(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0), 2.6));
  diffuseColor.rgb = col;
}
`;

const tube = (pts: P3[], radii: number[], seg = 40, ring = 14): Extra => {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const pos: number[] = [];
  const nor: number[] = [];
  const index: number[] = [];
  const f = c.computeFrenetFrames(seg);
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const p = c.getPointAt(t);
    const k = t * (radii.length - 1);
    const j = Math.min(radii.length - 2, Math.floor(k));
    const r = radii[j] + (radii[j + 1] - radii[j]) * (k - j);
    for (let a = 0; a <= ring; a++) {
      const w = (a / ring) * Math.PI * 2;
      const n = f.normals[i].clone().multiplyScalar(Math.cos(w)).addScaledVector(f.binormals[i], Math.sin(w));
      pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r);
      nor.push(n.x, n.y, n.z);
    }
  }
  const m = ring + 1;
  for (let i = 0; i < seg; i++) for (let a = 0; a < ring; a++) index.push(i * m + a, i * m + a + 1, (i + 1) * m + a, i * m + a + 1, (i + 1) * m + a + 1, (i + 1) * m + a);
  return { pos, nor, index };
};
const ball = (x: number, y: number, z: number, r: number, flat = 1): Extra => {
  const g = new THREE.SphereGeometry(r, 20, 14);
  g.scale(1, flat, 1);
  g.translate(x, y, z);
  return { pos: g.attributes.position.array, nor: g.attributes.normal.array, index: g.index!.array };
};
function extras(kind: VesselKind): Extra[] {
  const s = shapeOf(kind);
  if (kind === "teapot")
    return [
      tube([[0.62, -0.18, 0.05], [0.95, -0.02, 0.07], [1.05, 0.26, 0.08], [1.24, 0.44, 0.09]], [0.2, 0.13, 0.085, 0.07]),
      tube([[-0.5, 0.42, 0], [-0.62, 0.86, 0], [0, 1.24, 0], [0.62, 0.86, 0], [0.5, 0.42, 0]], [0.05, 0.062, 0.066, 0.062, 0.05], 48),
      ball(0, s.top + 0.06, 0, 0.11, 0.85),
    ];
  if (kind === "bell") return [tube([[-0.13, s.top - 0.03, 0], [-0.14, s.top + 0.16, 0], [0, s.top + 0.27, 0], [0.14, s.top + 0.16, 0], [0.13, s.top - 0.03, 0]], [0.045, 0.045], 30)];
  if (kind === "chest") return [ball(0, s.top + 0.05, 0, 0.1, 0.8)];
  return [];
}

type Fly = { t0: number; dur: number; from: THREE.Vector3; turn: number; axis: THREE.Vector3; done: boolean; on?: () => void };
const skins = new Map<VesselKind, { tex: THREE.CanvasTexture; skin: ReturnType<typeof paintSkin>["skin"] }>();
const bases = new Map<string, { broken: Broken; geo: THREE.BufferGeometry; room?: THREE.Vector3[] }>();
const lin = (c: string) => new THREE.Color(c);

export class Pot {
  readonly group = new THREE.Group();
  readonly body = new THREE.Group(); // sways; the group is where it stands
  readonly kind: VesselKind;
  readonly n: number;
  private mesh: THREE.Mesh;
  private line: THREE.Mesh;
  private u: Record<string, THREE.IUniform>;
  private broken: Broken;
  private pos: THREE.Vector4[] = [];
  private rot: THREE.Vector4[] = [];
  private lv: THREE.Vector4[] = [];
  private p: THREE.Vector3[] = [];
  private vel: THREE.Vector3[] = [];
  private q: THREE.Quaternion[] = [];
  private away: number[] = []; // 0 in its place, 1 hanging in the air
  private fly: (Fly | null)[] = [];
  private seedR: number[] = [];
  private look: Look = { mood: "calm", x: 0, y: 0, blink: 0, talk: 0 };
  private want = { x: 0, y: 0 };
  private drawn = "";
  private faceG: CanvasRenderingContext2D;
  private faceT: THREE.CanvasTexture;
  private nextBlink = 1.5;
  private hurtFor = 0;
  private wowFor = 0;
  private base: Mood = "calm";
  readonly haze = new THREE.Vector4(0, 0, 0, 0); // the air in between: its colour, and how much of it
  t = 0;
  anger = 0;
  private angerNow = 0;
  shine = 0;
  spread = 1; // how far apart the shards hang

  constructor(kind: VesselKind, public levels: number[]) {
    this.kind = kind;
    const s = shapeOf(kind);
    const count = Math.min(N, Math.max(13, levels.length * 3));
    const key = `${kind}:${count}`;
    let b = bases.get(key);
    if (!b) {
      const broken = shatter(s, count, kind.charCodeAt(0) * 31 + kind.length * 7 + 5, extras(kind));
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(broken.pos, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(broken.nor, 3));
      geo.setAttribute("uv", new THREE.BufferAttribute(broken.uv, 2));
      geo.setAttribute("tag", new THREE.BufferAttribute(broken.tag, 4));
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);
      bases.set(key, (b = { broken, geo }));
    }
    this.broken = b.broken;
    this.n = b.broken.n;
    let k = skins.get(kind);
    if (!k) {
      const { sheet, skin } = paintSkin(s);
      const tex = new THREE.CanvasTexture(sheet);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.anisotropy = 4;
      skins.set(kind, (k = { tex, skin }));
    }
    const { tex, skin } = k;
    const c = document.createElement("canvas");
    c.width = FACE_W;
    c.height = FACE_H;
    this.faceG = c.getContext("2d")!;
    this.faceT = new THREE.CanvasTexture(c);
    this.faceT.colorSpace = THREE.SRGBColorSpace;
    this.faceT.generateMipmaps = false;
    this.faceT.minFilter = THREE.LinearFilter;
    const r = rng(kind.length * 13 + 3);
    for (let i = 0; i < N; i++) {
      this.pos.push(new THREE.Vector4());
      this.rot.push(new THREE.Vector4(0, 0, 0, 1));
      this.lv.push(new THREE.Vector4());
      if (i >= this.n) continue;
      this.p.push(new THREE.Vector3());
      this.vel.push(new THREE.Vector3());
      this.q.push(new THREE.Quaternion());
      this.away.push(0);
      this.fly.push(null);
      this.seedR.push(r());
    }
    this.room = b.room ??= this.makeRoom();
    const { y: fy, w: fw } = faceOn(s);
    this.u = {
      uPos: { value: this.pos }, uRot: { value: this.rot }, uLv: { value: this.lv },
      uPiv: { value: Array.from({ length: N }, (_, i) => (i < this.n ? new THREE.Vector4(...this.broken.pivot[i], this.broken.box[i][0]) : new THREE.Vector4())) },
      uBoxH: { value: Array.from({ length: N }, (_, i) => (i < this.n ? this.broken.box[i][1] : 1)) },
      uSheet: { value: tex }, uFace: { value: this.faceT }, uFaceBox: { value: new THREE.Vector4(0, fy, fw, (fw * FACE_H) / FACE_W) },
      uInside: { value: lin(skin.inside) }, uClay: { value: lin(skin.clay) }, uBody: { value: lin(skin.body) },
      uDisc: { value: s.disc ? s.wide / 2 : 0 }, uRough: { value: skin.rough }, uAnger: { value: 0 }, uTime: { value: 0 }, uShine: { value: 0 }, uHaze: { value: this.haze },
    };
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0, envMapIntensity: 1 });
    const move = (sh: { vertexShader: string; uniforms: Record<string, THREE.IUniform> }) => {
      Object.assign(sh.uniforms, this.u);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\n${VERT_HEAD}\nuniform float uBoxH[${N}];`);
    };
    mat.onBeforeCompile = (sh) => {
      move(sh);
      sh.vertexShader = sh.vertexShader
        .replace("#include <beginnormal_vertex>", `int id = int(tag.x + 0.5);\nint nb = int(tag.y + 0.5);\nvec3 objectNormal = spin(uRot[id], normal);\nvRestN = normal;`)
        .replace("#include <begin_vertex>", /* glsl */ `
vec3 transformed = spin(uRot[id], position - uPiv[id].xyz) + uPiv[id].xyz + uPos[id].xyz;
vRest = position; vAt = uv; vTag = tag.zw; vA = uLv[id]; vB = uLv[nb];
vT = vec3((uPiv[id].w - position.y) / uBoxH[id], (uPiv[nb].w - position.y) / uBoxH[nb], max(length(uPos[id].xyz), length(uPos[nb].xyz) * step(tag.w, 1.5)));`);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>\n${FRAG_HEAD}`)
        .replace("#include <map_fragment>", FRAG_COLOR)
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = gRough;")
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor = gMetal;")
        .replace("#include <normal_fragment_maps>", /* glsl */ `
{
  vec3 px = dFdx(-vViewPosition); vec3 py = dFdy(-vViewPosition);
  float hx = dFdx(vTag.x) * gSlope; float hy = dFdy(vTag.x) * gSlope;
  vec3 r1 = cross(py, normal); vec3 r2 = cross(normal, px);
  float det = dot(px, r1) * faceDirection;
  vec3 gr = sign(det) * (hx * r1 + hy * r2);
  if (abs(det) > 1e-9) normal = normalize(abs(det) * normal - gr);
}`)
        // A dark glaze keeps its colour: of the sky only what is bright shows in it.
        .replace("#include <lights_fragment_maps>", "#include <lights_fragment_maps>\nfloat dark = 1.0 - smoothstep(0.04, 0.4, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));\nirradiance = mix(vec3(dot(irradiance, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.0, 0.98, 0.97), irradiance, 0.4 * (1.0 - 0.8 * dark)) * (1.0 + 1.3 * dark);\nfloat lit = dot(radiance, vec3(0.2126, 0.7152, 0.0722)); radiance *= lit / (lit + 1.2 * dark + 1e-4);")
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += gGlow;")
        .replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze.rgb, uHaze.a);");
    };
    mat.customProgramCacheKey = () => "utsuwa-pot";
    this.mesh = new THREE.Mesh(b.geo, mat);
    this.mesh.frustumCulled = false;
    // An ink line around everything, like the houses across the river have.
    const ink = new THREE.MeshBasicMaterial({ color: "#1c1420", side: THREE.BackSide });
    ink.onBeforeCompile = (sh) => {
      move(sh);
      sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", /* glsl */ `
int id = int(tag.x + 0.5);
float grow = tag.w > 1.5 && tag.w < 2.5 ? 0.0105 * smoothstep(0.02, 0.1, length(uPos[id].xyz)) : 0.0105;
vec3 transformed = spin(uRot[id], position + normal * grow - uPiv[id].xyz) + uPiv[id].xyz + uPos[id].xyz;`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec4 uHaze;").replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze.rgb, uHaze.a);");
    };
    ink.customProgramCacheKey = () => "utsuwa-ink";
    this.line = new THREE.Mesh(b.geo, ink);
    this.line.frustumCulled = false;
    this.body.add(this.line, this.mesh);
    this.group.add(this.body);
    levels.forEach((l, m) => this.shardsOf(m).forEach((i) => this.lv[i].set(l, l, 1, 0)));
    if (!levels.length) for (let i = 0; i < this.n; i++) this.lv[i].set(3, 3, 1, 0);
    this.paintFace();
  }
  dispose() {
    this.faceT.dispose();
    (this.mesh.material as THREE.Material).dispose();
    (this.line.material as THREE.Material).dispose();
  }

  // In the water everything is the other way round, so what is its front there is what is its back here.
  mirrored(on: boolean) {
    (this.mesh.material as THREE.Material).side = on ? THREE.BackSide : THREE.FrontSide;
    (this.line.material as THREE.Material).side = on ? THREE.FrontSide : THREE.BackSide;
  }
  // Too far off for its outline to be seen.
  outlined(on: boolean) {
    this.line.visible = on;
  }
  // Where a shard is now, within the vessel; o: which way is out from there.
  shard(i: number, o?: THREE.Vector3) {
    o?.set(...this.broken.out[i]);
    return new THREE.Vector3(...this.broken.pivot[i]).add(this.p[i]);
  }
  // How far down it reaches, its loose shards with it.
  get lowest() {
    let y = 0;
    for (let i = 0; i < this.n; i++) {
      const [top, high] = this.broken.box[i], wide = this.away[i] || this.fly[i] ? 0.09 : 0;
      y = Math.min(y, top - high + this.p[i].y - wide);
    }
    return y;
  }
  get highest() {
    let y = 0;
    for (let i = 0; i < this.n; i++) y = Math.max(y, this.broken.box[i][0] + this.p[i].y);
    return y;
  }
  // How far to the side.
  get broadest() {
    let x = 0;
    for (let i = 0; i < this.n; i++) x = Math.max(x, Math.abs(this.broken.pivot[i][0] + this.p[i].x) + this.broken.half[i]);
    return x;
  }
  get flying() {
    return this.fly.some(Boolean);
  }
  shardsOf(m: number) {
    const out: number[] = [];
    for (let i = m; i < this.n; i += this.levels.length) out.push(i);
    return out;
  }
  whose(i: number) {
    return this.levels.length ? i % this.levels.length : 0;
  }

  // ---- What happens to it ----
  // The mistakes not said right yet hang in the air. now: without the way there.
  open(now = false, power = 1) {
    for (let i = 0; i < this.n; i++) {
      const off = this.levels.length > 0 && this.levels[this.whose(i)] < 1;
      this.away[i] = off ? 1 : 0;
      if (now) {
        this.p[i].copy(this.rest(i));
        this.vel[i].set(0, 0, 0);
      } else {
        const o = this.broken.out[i];
        this.vel[i].set(o[0], o[1] + 0.25, o[2]).multiplyScalar((off ? 4.6 : 0.9) * power * (0.7 + this.seedR[i] * 0.6));
      }
    }
  }
  // Everything jumps; what is not fixed settles back where it hung.
  jolt(power = 1) {
    for (let i = 0; i < this.n; i++) {
      const o = this.broken.out[i];
      const k = this.away[i] > 0 ? 2.4 : 0.35;
      this.vel[i].x += o[0] * k * power * (0.6 + this.seedR[i]);
      this.vel[i].y += (o[1] < 0 ? 0.1 : o[1] + 0.2) * k * power;
      this.vel[i].z += o[2] * k * power;
    }
  }
  // The shards of mistake m come home, one just after the other; then the next coat runs into its cracks.
  mend(m: number, to: number, wait: number, on?: (k: number, last: boolean) => void) {
    const from = this.levels[m];
    const mine = this.shardsOf(m);
    this.levels[m] = to;
    const back = mine.filter((i) => this.away[i] > 0);
    const coat = (i: number, at: number) => this.later(at, () => this.lv[i].set(from, to, 0.001, 1));
    if (!back.length) {
      mine.forEach((i, k) => coat(i, wait + k * 0.12));
      this.later(wait, () => on?.(0, true));
      return;
    }
    back.forEach((i, k) => {
      const at = wait + k * 0.14;
      const dur = 0.42 + this.seedR[i] * 0.12;
      this.later(Math.max(0, at - dur), () => {
        this.fly[i] = { t0: this.t, dur, from: this.p[i].clone(), turn: 1 + Math.round(this.seedR[i]), axis: new THREE.Vector3(this.seedR[i] - 0.5, 1, 0.4 - this.seedR[i]).normalize(), done: false, on: () => on?.(k, k === back.length - 1) };
      });
      coat(i, at);
    });
  }
  // As it is kept, without any show.
  set(levels: number[]) {
    this.levels = [...levels];
    levels.forEach((l, m) => this.shardsOf(m).forEach((i) => this.lv[i].set(l, l, 1, 0)));
    this.open(true);
  }
  // A miss on something that was already mended: its shards come loose again.
  loosen(m: number, to: number) {
    const from = this.levels[m];
    this.levels[m] = to;
    for (const i of this.shardsOf(m)) {
      this.lv[i].set(from, to, 0.001, 0);
      this.away[i] = to < 1 ? 1 : 0;
      if (to < 1) this.vel[i].set(...this.broken.out[i]).multiplyScalar(3);
    }
  }
  heat(m: number, k = 1) {
    for (const i of this.shardsOf(m)) this.lv[i].w = Math.max(this.lv[i].w, k);
  }
  hurt(s = 0.7) {
    this.hurtFor = s;
  }
  wow(s = 0.9) {
    this.wowFor = s;
  }
  mood(m: Mood) {
    this.base = m;
  }
  watch(x: number, y: number) {
    this.want = { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) };
  }
  talk(k: number) {
    this.look.talk = k;
  }
  readonly way = new THREE.Vector3(); // from the vessel to whoever is close by, as long as they are close: 0 to 1
  // How far out a shard hangs, and how it is tilted there.
  private outward(i: number, spread: number) {
    const o = this.broken.out[i], k = (0.3 + 0.34 * this.seedR[i]) * spread;
    // There is water under it: what breaks off below goes out to the side instead of down.
    const low = o[1] < 0;
    return new THREE.Vector3(o[0] * k * (low ? 1.3 : 1.1), o[1] * k * (low ? 0.4 : 1) + 0.06 * k, o[2] * k * 0.8);
  }
  private tilt(i: number, w: number) {
    const r = this.seedR[i] - 0.5;
    return new THREE.Euler(r * w * 2, r * w, -r * w * 1.7);
  }
  // Two that would hang into each other move apart: how far each one makes room.
  private room: THREE.Vector3[];
  private makeRoom() {
    const { pos, tag, pivot } = this.broken, all: number[][] = pivot.map(() => []), GAP = 0.1;
    for (let i = 0; i < pos.length / 3; i++) if (tag[i * 4 + 3] < 2) all[tag[i * 4]].push(i * 3);
    const pts = all.map((l, i) => {
      const e = this.tilt(i, 0.3), step = Math.max(1, Math.floor((l.length * pivot.length) / 1500));
      return l.filter((_, k) => k % step === 0).map((a) => new THREE.Vector3(pos[a] - pivot[i][0], pos[a + 1] - pivot[i][1], pos[a + 2] - pivot[i][2]).applyEuler(e));
    });
    const wide = pts.map((l) => Math.max(0, ...l.map((p) => p.length())));
    const at = pivot.map((p, i) => new THREE.Vector3(...p).add(this.outward(i, 1))), room = pivot.map(() => new THREE.Vector3());
    const d = new THREE.Vector3(), q = new THREE.Vector3();
    for (let turn = 0; turn < 24; turn++) {
      let still = true;
      for (let i = 0; i < pivot.length; i++)
        for (let j = i + 1; j < pivot.length; j++) {
          d.copy(at[i]).sub(at[j]);
          if (d.length() > wide[i] + wide[j] + GAP) continue;
          let m = GAP * GAP;
          for (const a of pts[i]) {
            q.copy(a).add(d);
            for (const b of pts[j]) m = Math.min(m, q.distanceToSquared(b));
          }
          if (m >= GAP * GAP) continue;
          still = false;
          d.setLength((GAP - Math.sqrt(m)) * 0.5 + 0.008);
          for (const [k, s] of [[i, 1], [j, -1]]) at[k].addScaledVector(d, s), room[k].addScaledVector(d, s);
        }
      if (still) break;
    }
    return room;
  }
  // Where a shard hangs while it is away.
  private rest(i: number) {
    const o = this.broken.out[i];
    const r = this.seedR[i];
    const at = this.outward(i, this.spread).add(this.room[i]).multiplyScalar(this.away[i]);
    // Whoever comes close is let through: what hangs in between goes aside.
    const open = this.way.length() * this.away[i];
    if (open > 0.01) {
      const v = this.way.clone().normalize(), d = o[0] * v.x + o[1] * v.y + o[2] * v.z;
      if (d > 0) {
        const s = new THREE.Vector3(o[0] - v.x * d, o[1] - v.y * d, o[2] - v.z * d);
        if (s.length() < 0.2) s.set(v.z * (r < 0.5 ? 1 : -1), 0.3, -v.x * (r < 0.5 ? 1 : -1));
        s.normalize().multiplyScalar(open * Math.min(1, d * 1.6) * 1.7);
        s.y *= s.y < 0 ? 0.25 : 0.8;
        at.add(s).addScaledVector(v, -0.35 * d * open);
      }
    }
    return at;
  }
  private todo: { at: number; f: () => void }[] = [];
  private later(s: number, f: () => void) {
    this.todo.push({ at: this.t + s, f });
  }

  update(dt: number) {
    this.t += dt;
    const t = this.t;
    for (let k = this.todo.length - 1; k >= 0; k--) if (this.todo[k].at <= t) this.todo.splice(k, 1)[0].f();
    const e = new THREE.Euler();
    const goal = new THREE.Quaternion();
    for (let i = 0; i < this.n; i++) {
      const r = this.seedR[i];
      const f = this.fly[i];
      const l = this.lv[i];
      if (l.z < 1) l.z = Math.min(1, l.z + dt * 0.85);
      l.w *= Math.exp(-dt * 1.9);
      if (f) {
        const k = Math.min(1, (t - f.t0) / f.dur);
        const s = k * k * (2.6 - 1.6 * k);
        const lift = Math.sin(Math.PI * k) * 0.35;
        const o = this.broken.out[i];
        this.p[i].copy(f.from).multiplyScalar(1 - s);
        this.p[i].x += o[0] * lift;
        this.p[i].y += lift * 0.4;
        this.p[i].z += Math.max(0.3, o[2]) * lift;
        this.q[i].setFromAxisAngle(f.axis, (1 - k) * f.turn * Math.PI * 2 * (k > 0 ? 1 : 0));
        if (k >= 1) {
          this.fly[i] = null;
          this.away[i] = 0;
          this.p[i].set(0, 0, 0);
          this.vel[i].set(0, 0, 0);
          this.q[i].identity();
          l.w = 1;
          f.on?.();
        }
      } else {
        const h = this.rest(i);
        const a = this.away[i];
        if (a) {
          h.y += Math.sin(t * (0.9 + r * 0.7) + r * 40) * 0.035;
          h.x += Math.sin(t * (0.6 + r * 0.5) + r * 23) * 0.02;
        }
        const stiff = a ? 34 : 150;
        const damp = a ? 6.5 : 17;
        this.vel[i].x += ((h.x - this.p[i].x) * stiff - this.vel[i].x * damp) * dt;
        this.vel[i].y += ((h.y - this.p[i].y) * stiff - this.vel[i].y * damp) * dt;
        this.vel[i].z += ((h.z - this.p[i].z) * stiff - this.vel[i].z * damp) * dt;
        this.p[i].addScaledVector(this.vel[i], dt);
        const w = a * 0.3 + Math.min(0.9, this.vel[i].length() * 0.12);
        e.copy(this.tilt(i, w));
        e.x += Math.sin(t * 0.7 + r * 30) * 0.07 * a;
        e.y += Math.sin(t * 0.5 + r * 17) * 0.16 * a;
        this.q[i].slerp(goal.setFromEuler(e), Math.min(1, dt * 7));
      }
      this.pos[i].set(this.p[i].x, this.p[i].y, this.p[i].z, 0);
      this.rot[i].set(this.q[i].x, this.q[i].y, this.q[i].z, this.q[i].w);
    }
    this.angerNow += (this.anger - this.angerNow) * Math.min(1, dt * 2.5);
    this.u.uAnger.value = this.angerNow;
    this.u.uTime.value = t;
    this.u.uShine.value += (this.shine - this.u.uShine.value) * Math.min(1, dt * 3);

    // Its face
    this.hurtFor -= dt;
    this.wowFor -= dt;
    const L = this.look;
    L.mood = this.hurtFor > 0 ? "hurt" : this.wowFor > 0 ? "wow" : this.base;
    L.x += (this.want.x - L.x) * Math.min(1, dt * 9);
    L.y += (this.want.y - L.y) * Math.min(1, dt * 9);
    this.nextBlink -= dt;
    L.blink = this.nextBlink < 0 ? Math.sin(Math.min(1, -this.nextBlink / 0.17) * Math.PI) : 0;
    if (this.nextBlink < -0.17) this.nextBlink = 1.6 + Math.random() * 3.4;
    this.paintFace();
  }
  private paintFace() {
    const l = this.look;
    const now = `${l.mood}${Math.round(l.x * 16)},${Math.round(l.y * 16)},${Math.round(l.blink * 6)},${Math.round(l.talk * 7)}`;
    if (now === this.drawn) return;
    this.drawn = now;
    drawFace(this.faceG, l);
    this.faceT.needsUpdate = true;
  }
}
