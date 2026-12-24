// The light the vessels stand in: the sky of the hour laid round them, and two paper windows whose reflections run
// over the glaze.
import * as THREE from "three";
import { PAL_N } from "@/lib/world/glsl";
import { LIGHTS, pack, type Season } from "@/lib/world/light";

const col = (p: Float32Array, i: number, k = 1) => new THREE.Color(p[i * 4] * k, p[i * 4 + 1] * k, p[i * 4 + 2] * k);
const LUM = [0.2126, 0.7152, 0.0722];

export class PotLight {
  private made = new Map<Season, THREE.WebGLRenderTarget>();
  private sun = new THREE.DirectionalLight("#fff", 1);
  private rim = new THREE.DirectionalLight("#fff", 1);
  private all = new THREE.HemisphereLight("#fff", "#fff", 1);
  constructor(private gl: THREE.WebGLRenderer, private scene: THREE.Scene) {
    scene.add(this.sun, this.sun.target, this.rim, this.rim.target, this.all);
  }
  // f: the way we look, on the flat.
  aim(f: THREE.Vector3) {
    const r = new THREE.Vector3(-f.z, 0, f.x);
    this.sun.position.copy(f).multiplyScalar(-5).addScaledVector(r, -3.2).setY(8.4);
    this.rim.position.copy(f).multiplyScalar(5).addScaledVector(r, -1.6).setY(3.2);
  }
  set(s: Season) {
    const P = new Float32Array(PAL_N * 4);
    pack(LIGHTS[s], P, 0);
    let t = this.made.get(s);
    if (!t) {
      // White porcelain has to stay white: the sky's colours only tint it.
      const pale = (c: THREE.Color, k: number) => c.lerp(new THREE.Color().setScalar(c.r * LUM[0] + c.g * LUM[1] + c.b * LUM[2]), k);
      const room = new THREE.Scene(), v = (i: number, k = 1) => ({ value: pale(col(P, i, k), 0.42) });
      const sky = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 20), new THREE.ShaderMaterial({
        side: THREE.BackSide, uniforms: { a: v(0), b: v(1), c: v(2, 1.3), g: v(11, 1.2), k: v(3, 1.4) },
        vertexShader: "varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: "varying vec3 d; uniform vec3 a, b, c, g, k; void main(){ float y = d.y; vec3 q = mix(c, b, smoothstep(0.0, 0.3, y)); q = mix(q, a, smoothstep(0.2, 0.85, y)); q += k * exp(-abs(y - 0.03) * 9.0) * 0.5; q = mix(q, g + c * 0.28, smoothstep(0.08, -0.3, y)); gl_FragColor = vec4(q, 1.0); }",
      }));
      room.add(sky);
      const pane = (x: number, y: number, z: number, w: number, h: number, k: number) => {
        const key = col(P, 10), l = key.r * LUM[0] + key.g * LUM[1] + key.b * LUM[2], m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: key.multiplyScalar(k / l).lerp(new THREE.Color(k, k, k), 0.55), side: THREE.DoubleSide }));
        m.position.set(x, y, z);
        m.lookAt(0, 0, 0);
        room.add(m);
      };
      pane(-6, 10, 5, 3.6, 5, 5.5);
      pane(-1.4, 10, 4, 2.2, 2.6, 3);
      pane(9, 3, 1, 1.2, 8, 3.2);
      const pm = new THREE.PMREMGenerator(this.gl);
      t = pm.fromScene(room, 0.014);
      pm.dispose();
      this.made.set(s, t);
    }
    this.scene.environment = t.texture;
    this.sun.color.copy(col(P, 10)).lerp(new THREE.Color(0.7, 0.66, 0.6), 0.5);
    this.sun.intensity = 2.1;
    this.rim.color.copy(col(P, 10)).add(col(P, 3));
    this.rim.intensity = 4.4;
    this.all.color.copy(col(P, 8, 1.4));
    this.all.groundColor.copy(col(P, 2, 0.6));
    this.all.intensity = 0.7;
    this.haze.copy(col(P, 2, 0.45)).add(col(P, 1, 0.45));
  }
  readonly haze = new THREE.Color();
  dispose() {
    this.made.forEach((t) => t.dispose());
  }
}
