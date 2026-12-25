// 登天. One verb in three forms, each asked higher than the last: the first towers stand on the river, the second on the top
// of a needle of rock that comes up out of it, the third on a sea of clouds.
import * as THREE from "three";
import type { Engine } from "./engine";
import type { Raw } from "./kit";
import { LEVELS } from "./needle";

const SPAN = 240; // its own measure of opening: so wide that all of it comes up together
// Above it the clouds hang that have to be gone through: where along the way, to the side, how high, how large.
const LID: [number, number, number, number][] = [];
for (let i = 0; i < 26; i++) {
  const h = (k: number) => (((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1) + 1) % 1;
  LID.push([44 + (i / 26) * 104, (h(1) - 0.5) * 104, 95 + h(2) * 9, 12 + h(3) * 10]);
}
export class Peak {
  readonly group = new THREE.Group();
  s = -1e9;
  up = 0; // how far it has come up out of the river: 1 standing, 2 with all its trees
  private off = { value: 0 };
  private front = { value: -1e9 };
  private pour = { value: -1e9 };
  private mats: THREE.Material[] = [];
  private extra: THREE.BufferGeometry[] = [];
  private of: Raw | null = null;
  constructor(private e: Engine) {
    this.group.visible = false;
  }
  dress(geo: THREE.BufferGeometry, raw: Raw) {
    if (this.of === raw) return;
    this.clear();
    const free = { uClear: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uSight: { value: [0, 1].map(() => new THREE.Vector4(-1e9, 0, 0, 1)) }, uPeak: { value: new THREE.Vector4(0, 1, 1, 0) }, uOpen: { value: 0 } };
    const own = <M extends THREE.Material>(m: M, water = false) => {
      Object.assign((m as unknown as THREE.ShaderMaterial).uniforms, free, water ? { uFront: this.pour, uSpan: { value: SPAN / 0.8 } } : { uFront: this.front, uSpan: { value: SPAN } });
      this.mats.push(m);
      return m;
    };
    const rock = new THREE.Mesh(geo, own(this.e.paper({ uOff: this.off })));
    rock.frustumCulled = false;
    const h = this.e.halos(raw.lamps.filter((l) => l.s > 0), this.off), f = this.e.falls(raw.falls, this.off);
    own(h.material as THREE.Material);
    this.extra.push(h.geometry);
    const lid = this.e.mist(LID.flatMap(([s, x, y, r]) => [x, y, -s, r]), LID.flatMap((_, i) => [0.62, (i * 0.37) % 1, 0, 0]), this.off);
    for (const q of [...(f.children as THREE.Mesh[]), lid]) (own(q.material as THREE.Material, true), this.extra.push(q.geometry));
    this.group.add(rock, h, f, lid);
    this.of = raw;
  }
  // At s along the river, out of which it comes.
  set(geo: THREE.BufferGeometry, raw: Raw, s: number) {
    this.dress(geo, raw);
    this.s = s;
    this.off.value = -s;
    this.up = 0;
    this.group.visible = true;
    this.step(0);
  }
  // How high its top is now.
  get top() {
    const k = Math.min(1, this.up);
    return LEVELS[1] * (0.05 + 0.95 * k * k * (3 - 2 * k));
  }
  step(dt: number) {
    if (!this.group.visible) return;
    this.up = Math.min(2.1, this.up + dt / 1.25);
    this.front.value = this.s + this.up * SPAN;
    this.pour.value = this.front.value + 6;
  }
  hide() {
    this.group.visible = false;
    this.s = -1e9;
  }
  clear() {
    this.group.clear();
    this.mats.forEach((m) => m.dispose());
    this.extra.forEach((g) => g.dispose());
    this.mats = [];
    this.extra = [];
    this.of = null;
  }
}
