// 舞台. A stage of planks out in the water before an island, as at Itsukushima. On it somebody of paper plays the verb of that
// island, in whatever form it is asked for.
import * as THREE from "three";
import type { FormId } from "../verbs-model";
import { DOGU } from "./dogu";
import type { Engine } from "./engine";
import { toGeo } from "./geo";
import { COMMON, HAZE, PAPER_FRAG } from "./glsl";
import { Chochin, HALF_LINE, LINES, lineAt } from "./chochin";
import { clamp, lasts, moment, perform, pop, Show } from "./geki";
import { Company } from "./kami";
import { Mesher, rgb, rng, type P3 } from "./kit";

export const DECK = 0.86;
const HALF = [4.9, 2.35] as const, SIZE = 1.25; // how high it lies, how far it reaches, how large they are on it
const PLANK = [rgb(0xe2b483), rgb(0xd8a674), rgb(0xecc292), rgb(0xdcad7c)], RED = rgb(0xd8472c), DARK = rgb(0x8e2c24), GOLD = rgb(0xf0b850);
export const BACK = -HALF[1] - 0.15; // where the lanterns hang
const DROP = 0.14, WAIT = 0.9, LEAVE = 0.2, STANDS = 0.93; // seconds until it has folded away, and before it is played once more

// Its boards take the shadows of all that is on them.
const FLOOR = PAPER_FRAG.replace("void main(){", "uniform sampler2D uShade; uniform vec4 uShadeAt;\nvoid main(){").replace("vec3 c=base*(amb+KEY(i).rgb*wrap);", `
  float sh=0.,by=0.; if(n.y>.6){ vec2 q=(vW.xz-uShadeAt.xy)/uShadeAt.zw+.5; vec2 d=vec2(.16)/uShadeAt.zw; for(int a=-2;a<=2;a++) for(int b=-2;b<=2;b++) { vec2 k=texture(uShade,q+d*vec2(float(a),float(b))*.55).rg*(3.-abs(float(a)))*(3.-abs(float(b)))/81.; sh+=k.r; by+=k.g; } by=min(1.,by*1.25); }
  vec3 c=base*(amb*mix(vec3(1.),vec3(.42,.40,.56),sh)+KEY(i).rgb*wrap*(1.-sh))*mix(vec3(1.),vec3(.40,.30,.38),by);`);

// It closes as a book does that has something standing in it: first what stands lies down, then the two halves fold down
// from the middle.
const SHUT = /* glsl */ `uniform float uShut;
vec3 shut(vec3 p){ float a=smoothstep(0.,.4,uShut), b=smoothstep(.28,1.,uShut)*1.45, c=cos(b), d=sin(b), x=abs(p.x);
  if(p.y>0.){ p.z-=p.y*a*.8; p.y*=1.-a*.97; }
  return vec3(sign(p.x)*(x*c+p.y*d),p.y*c-x*d,p.z); }
void main(){`;

export class Butai {
  readonly group = new THREE.Group();
  private co: Company;
  private show: Show;
  private shade = new THREE.WebGLRenderTarget(384, 192, { type: THREE.UnsignedByteType, depthBuffer: false });
  private down = new THREE.OrthographicCamera(-HALF[0] - 0.4, HALF[0] + 0.4, HALF[1] + 0.4, -HALF[1] - 0.4, 0.1, 40);
  private body: THREE.Mesh;
  private at = new THREE.Vector3();
  private base = new THREE.Matrix4();
  private now: { verb: string; form: FormId | null; t: number; age: number } | null = null;
  private next: { verb: string; form: FormId | null; from: number } | null = null;
  readonly lamps: Chochin | null = null;
  hung = false; // the lanterns are out, and all of them are to be seen, whatever is played
  private fall = 0;
  private gone = 0;
  up = 0; // 0: under the water, 1: there
  onEnd: (() => void) | null = null;

  constructor(private e: Engine, private home: THREE.Object3D = e.scene) {
    this.co = new Company(e, DOGU, 14);
    this.show = new Show(this.co);
    const m = new Mesher(rng(77)), R = m.rnd, [X, Z] = HALF;
    m.obj(0, 0, 0);
    m.foot = 0;
    m.jitter = 0.02;
    // Under the planks it is dark.
    m.color(rgb(0x5a3030)).box(X * 2, 0.04, Z * 2, 0, -0.18, 0);
    const n = 15;
    for (let i = 0; i < n; i++) m.color(PLANK[Math.floor(R() * 4)]).box((X * 2) / n - 0.03, 0.12, Z * 2, -X + ((i + 0.5) * X * 2) / n, -0.12, 0);
    m.color(RED).box(X * 2 + 0.2, 0.2, 0.16, 0, -0.32, Z - 0.02).box(X * 2 + 0.2, 0.2, 0.16, 0, -0.32, -Z + 0.02).box(0.16, 0.2, Z * 2, X, -0.32, 0).box(0.16, 0.2, Z * 2, -X, -0.32, 0);
    for (const x of [-X + 0.3, -X / 3, X / 3, X - 0.3]) for (const z of [-Z + 0.3, Z - 0.35]) m.color(DARK).stick([x, -2, z], [x, -0.2, z], 0.13, 0.13, 7);
    // Posts with their caps of brass, and a rail at either side.
    for (const s of [-1, 1]) {
      for (const [z, h] of [[-Z + 0.1, 0.95], [0, 0.95], [Z - 0.1, 0.95]]) {
        m.color(RED).stick([s * X, -0.12, z], [s * X, h, z], 0.1, 0.1, 8);
        m.color(GOLD, 0.12).stick([s * X, h, z], [s * X, h + 0.06, z], 0.12, 0.12, 8).lump(s * X, h + 0.16, z, 0.11, 0.12, 0, 1).stick([s * X, h + 0.24, z], [s * X, h + 0.36, z], 0.04, 0.005, 6);
      }
      for (const y of [0.34, 0.72]) m.color(RED).box(0.09, 0.09, Z * 2 + 0.3, s * X, y, 0);
    }
    // Two lines from post to post behind, for the lanterns; behind a photograph there are others.
    const zb = BACK;
    if (home === e.scene) {
      for (const s of [-1, 1]) m.color(DARK).stick([s * HALF_LINE, -2, zb], [s * HALF_LINE, LINES[0][0] + 0.3, zb], 0.1, 0.07, 7).color(GOLD, 0.12).lump(s * HALF_LINE, LINES[0][0] + 0.38, zb, 0.13, 0.13, 0, 1);
      for (const row of [0, 1]) for (let i = 0; i < 16; i++) {
        const at = (k: number): P3 => { const x = -HALF_LINE + (k / 16) * HALF_LINE * 2; return [x, lineAt(row, x), zb]; };
        m.color(DARK).stick(at(i), at(i + 1), 0.02, 0.02, 4);
      }
    }
    const mat = e.paper({ uShade: { value: this.shade.texture }, uShadeAt: { value: new THREE.Vector4(0, 0, (HALF[0] + 0.4) * 2, -(HALF[1] + 0.4) * 2) }, uFront: { value: 1e9 }, uFree: { value: new THREE.Vector4(0, 0, 0, 1) }, uShut: { value: 1 } });
    mat.fragmentShader = COMMON + HAZE + FLOOR;
    mat.vertexShader = mat.vertexShader.replace("void main(){", SHUT).replace("w=position+piv+uFree.xyz", "w=shut(position+piv)+uFree.xyz");
    this.body = new THREE.Mesh(toGeo(m.raw()), mat);
    this.body.frustumCulled = false;
    this.group.add(this.body, this.co.group);
    this.group.visible = false;
    home.add(this.group);
    this.down.up.set(0, 0, -1);
    if (home === e.scene) home.add((this.lamps = new Chochin(e)).group);
  }
  // Out in the water at x, z.
  put(x: number, z: number) {
    this.at.set(x, 0, z);
    const u = (this.body.material as THREE.ShaderMaterial).uniforms;
    (u.uFree.value as THREE.Vector4).set(x, 0, z, 1);
    (u.uShadeAt.value as THREE.Vector4).set(x, z, (HALF[0] + 0.4) * 2, -(HALF[1] + 0.4) * 2);
  }
  // brisk: without what leads up to it, since the next is about to be said.
  play(verb: string, form: FormId | null, brisk = false) {
    this.gone = 0;
    const from = brisk && form ? Math.max(0, lasts(verb, form) * moment(verb) - 0.6) : 0;
    if (this.now && this.up > STANDS) (this.next = { verb, form, from }), (this.fall = DROP);
    else (this.now = { verb, form, t: from, age: 0 }), (this.next = null);
  }
  get playing() {
    return this.next ?? this.now;
  }
  stop() {
    this.now = this.next = null;
    this.gone = 0;
  }
  // They take their leave: all that is on it folds flat.
  clear() {
    if (!this.now || this.gone > 0) return;
    if (this.up < STANDS) return this.stop();
    this.next = null;
    this.gone = LEAVE;
  }
  // Whether it is night there.
  get night() {
    return this.now ? this.show.night : 0;
  }
  get bare() {
    return !this.now;
  }
  // How much of it the glass takes in, across, and how far to the side its middle is.
  get view(): [number, number] {
    const f = this.playing?.form ?? "dic";
    if (this.hung) return [9.7, 0];
    return f === "dic" || f === "nai" || f === "ren" || f === "imp" ? [7.4, 0] : f === "pot" ? [7.8, 0] : f === "ta" ? [8, 0] : f === "te" ? [8.8, 0.35] : f === "pass" || f === "caus" ? [8.9, -0.5] : [9.4, 0];
  }
  get where() {
    return this.at;
  }
  step(dt: number) {
    const on = this.up > 0.01;
    this.group.visible = on;
    const y = DECK - 2.4 * (1 - Math.min(1, this.up / 0.3)) ** 2;
    if (this.lamps) this.lamps.k.value = 1 - this.e.lens.fade;
    this.lamps?.step(dt, this.at.x, on ? y : DECK, this.at.z + BACK, this.hung && this.up > 0.9);
    if (!on) return;
    const u0 = (this.body.material as THREE.ShaderMaterial).uniforms;
    u0.uFree.value.set(this.at.x, y, this.at.z, 1);
    u0.uShut.value = 1 - clamp((this.up - 0.16) / 0.76);
    if (this.gone > 0 && (this.gone -= dt) <= 0) (this.now = null), (this.gone = 0);
    if (this.next) {
      this.fall -= dt;
      if (this.fall <= 0) (this.now = { ...this.next, t: this.next.from, age: 0 }), (this.next = null);
    }
    this.co.begin();
    const p = this.now;
    // Nobody comes on before it lies there open.
    if (p && (this.up > STANDS || p.age > 0)) {
      p.t += dt;
      p.age += dt;
      const all = lasts(p.verb, p.form);
      if (p.t > all + WAIT) (p.t = p.age = 0), this.onEnd?.();
      // Out of the floor like the page of a book that is opened, and back into it.
      const h = this.gone > 0 ? this.gone / LEAVE : this.next ? Math.max(0.001, this.fall / DROP) : Math.max(0.001, pop(Math.min(1, p.age / 0.3))) * Math.min(1, Math.max(0.001, (all + WAIT - p.t) / DROP));
      this.act(p.verb, p.form, Math.min(p.t, all), y, h);
    }
    this.co.end();
    this.shadows(y);
  }
  private act(verb: string, form: FormId | null, t: number, y: number, h = 1) {
    // Under the lanterns they are a little smaller: nothing is to stand before those.
    const s = SIZE * (this.hung ? 0.86 : 1);
    this.base.makeScale(s, s * h, s).setPosition(this.at.x, y, this.at.z);
    perform(this.show, this.base, verb, form, t);
    this.co.u.uPast.value = this.show.past;
  }
  // One moment of it, for a photograph. How much room those on it take comes back.
  still(verb: string, form: FormId, t: number): THREE.Box3 {
    const u = (this.body.material as THREE.ShaderMaterial).uniforms;
    this.group.visible = true;
    u.uFree.value.set(this.at.x, DECK, this.at.z, 1);
    u.uShut.value = 0;
    this.co.begin();
    this.act(verb, form, t, DECK);
    const all = this.co.room("rod");
    this.co.end();
    this.shadows(DECK);
    return all;
  }
  private shadows(y: number) {
    // Their shadows, seen from straight above.
    const { e } = this, u = this.co.u, P = e.u.P.value as ArrayLike<number>, l = Math.hypot(P[16], P[18]) || 1;
    u.uDeck.value = y;
    u.uFall.value.set((P[16] / l) * 0.44, 1, (P[18] / l) * 0.44);
    this.down.position.set(this.at.x, y + 20, this.at.z);
    this.down.lookAt(this.at.x, y, this.at.z);
    this.down.updateMatrixWorld();
    this.co.shade(e.gl, this.shade, this.down);
  }
  destroy() {
    this.home.remove(this.group);
    if (this.lamps) this.home.remove(this.lamps.group);
    this.co.destroy();
    this.lamps?.destroy();
    this.shade.dispose();
    this.body.geometry.dispose();
    (this.body.material as THREE.Material).dispose();
  }
}
