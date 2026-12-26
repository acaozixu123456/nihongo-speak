// The camera, the sky, the water with its mirror, and the lens. What stands in the world is put in from outside.
import * as THREE from "three";
import { COMMON, DOWN, DRIFT_FRAG, DRIFT_VERT, FALL_FRAG, FALL_VERT, FULL, HALO_FRAG, HALO_VERT, HAZE, LENS, SOFT, MIST_FRAG, MIST_VERT, PAL_N, PAPER_FRAG, PAPER_VERT, RAYS, SKY_BAKE, SKY_FRAG, SKY_VERT, UP, WATER_FRAG, WATER_VERT, way, wayD, wayX } from "./glsl";
import { rng, type Fall, type Lamp } from "./kit";
import { LIGHTS, pack, type Light } from "./light";

const GL = THREE.GLSL3;
const tri = () => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  return g;
};
export type DriftKind = "petal" | "firefly" | "maple" | "snow" | "none";

const NODYE = new THREE.Vector4(0, 0, 0, 0);
export class Engine {
  readonly gl: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly cam = new THREE.PerspectiveCamera(58, 1, 0.3, 2600);
  readonly mirrorCam = new THREE.PerspectiveCamera();
  // Shared by every material.
  readonly u = {
    P: { value: new Float32Array(PAL_N * 2 * 4) }, uDoor: { value: 1e9 }, uFlood: { value: 0 }, uT: { value: 0 }, uBend: { value: 1 }, uCam: { value: new THREE.Vector3() }, uZoom: { value: 1 },
    uSkyA: { value: null as THREE.Texture | null }, uSkyB: { value: null as THREE.Texture | null }, uPaper: { value: null as THREE.Texture | null }, uWaves: { value: null as THREE.Texture | null },
    uClip: { value: 0 }, uFront: { value: 1e9 }, uSpan: { value: 46 }, uWind: { value: 1 }, uWave: { value: new THREE.Vector3() },
    uStar: { value: new THREE.Vector4(0, -99, 0, 0) }, uStarC: { value: new THREE.Vector4(1, 0.8, 0.5, 0) },
    uBurst: { value: new THREE.Vector4(0, -99, 0, 0) }, uBurstC: { value: new THREE.Vector4(1, 0.8, 0.5, 0) },
    uMirror: { value: null as THREE.Texture | null }, uRes: { value: new THREE.Vector2(1, 1) }, uWake: { value: new THREE.Vector4() },
    uRip: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 9, 0)) },
    uLift: { value: Array.from({ length: 3 }, () => new THREE.Vector4(0, 0, 9, 0)) }, // what hangs over the water, and draws it up: x, z, width, how much
    uSight: { value: Array.from({ length: 2 }, () => new THREE.Vector4(-1e9, 0, 0, 1)) }, // from where the towers are looked at: see inSight
    uClear: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, // where the way is kept clear: from, to, the tower's place, how much
    uEye: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, // where the windows are looked at from, and how far off
    uSill: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, // and they, as they lie in the picture there: left, right, lowest; how far back the last stands, in times of that way, 0 for none
    uPeak: { value: new THREE.Vector4(0, 1, 1, 0) }, // where a mountain comes up: along, its reach to the sides and along, how much
    uWay: { value: new THREE.Vector4() }, uOpen: { value: 0 }, uVoid: { value: new THREE.Vector2(-1e9, -1e9) }, uBow: { value: new THREE.Vector4() }, // the line that is flown to a window and out behind it, and how far what stands on it has folded away
    uGap: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uGapOn: { value: 0 }, uHush: { value: 0 }, // how far the sky steps back behind the towers
    uIf: { value: new THREE.Vector4(0, 0, 0, 0) }, uIfC: { value: new THREE.Vector3() }, uIfL: { value: new THREE.Vector4(0, 0, 0, 0) }, // 〜ば: where on the water the other country begins (x, z), how far it reaches, how bright its rim is; the glass below the water while the mirror is drawn; and the colour of its leaves
    uFocus: { value: new THREE.Vector4(10, 3, 6, 0) }, // see blurry
    uSplit: { value: 0 }, uRiver: { value: 0 }, uInv: { value: new THREE.Matrix4() },
  };
  lens = { boost: 0, fade: 0, fadeC: new THREE.Color(1, 1, 1), dull: 0, exp: 1, moon: 0, soft: 0, night: 0, lit: 0.72 }; // moon: how near sun or moon has been drawn, 0 to 1, or how far it has turned away, down to -1
  scale = 1; // of the full resolution
  private main!: THREE.WebGLRenderTarget;
  private mirror!: THREE.WebGLRenderTarget;
  private skies: THREE.WebGLRenderTarget[] = [];
  private chain: THREE.WebGLRenderTarget[] = [];
  private rays!: THREE.WebGLRenderTarget;
  private hazy: THREE.WebGLRenderTarget | null = null;
  private quad = new THREE.Mesh(tri());
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private fx: Record<"bake" | "down" | "up" | "rays" | "lens" | "soft", THREE.ShaderMaterial>;
  readonly sky: THREE.Mesh;
  readonly water: THREE.Mesh;
  readonly drift: THREE.Mesh;
  private driftM: THREE.ShaderMaterial;
  private bakeAt = [99, 99];
  private lights: (Light | null)[] = [null, null];
  private w = 1;
  private h = 1;
  dpr = 1;

  constructor(readonly canvas: HTMLCanvasElement, bend = 1) {
    way.bend = this.u.uBend.value = bend;
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
    this.gl.toneMapping = THREE.NoToneMapping;
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.gl.autoClear = false;
    this.gl.info.autoReset = false;
    // A phone may take the chip away while one is elsewhere: what was painted beforehand has to be painted again.
    canvas.addEventListener("webglcontextrestored", () => this.bakeAt.fill(99));
    const f = (frag: string, u: Record<string, THREE.IUniform>) =>
      new THREE.ShaderMaterial({ glslVersion: GL, vertexShader: FULL, fragmentShader: frag, uniforms: u, depthTest: false, depthWrite: false });
    this.fx = {
      bake: f(COMMON + SKY_BAKE, { P: this.u.P, uDoor: this.u.uDoor, uT: this.u.uT, uPal: { value: 0 } }),
      down: f(DOWN, { uTex: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } }),
      up: f(UP, { uTex: { value: null }, uPx: { value: new THREE.Vector2() }, uK: { value: 1 } }),
      rays: f(RAYS, { uTex: { value: null }, uAt: { value: new THREE.Vector3() }, uAsp: { value: 1 } }),
      soft: f(SOFT, { uTex: { value: null }, uPx: { value: new THREE.Vector2() } }),
      lens: f(LENS, {
        uTex: { value: null }, uSoftT: { value: null }, uSoft: { value: 0 }, uNight: { value: 0 }, uLit: { value: 0.72 }, uBloom: { value: null }, uRays: { value: null }, uGrade: this.grade, uTime: this.u.uT, uBoost: { value: 0 },
        uFade: { value: 0 }, uDull: { value: 0 }, uFadeC: { value: new THREE.Vector3() }, uCentre: { value: new THREE.Vector2(0.5, 0.5) }, uAsp: { value: 1 },
      }),
    };
    this.quad.frustumCulled = false;
    this.u.uPaper.value = paperTex();
    this.u.uWaves.value = waveTex();
    for (let i = 0; i < 2; i++) {
      const t = new THREE.WebGLRenderTarget(1024, 640, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
      this.skies.push(t);
    }
    this.u.uSkyA.value = this.skies[0].texture;
    this.u.uSkyB.value = this.skies[1].texture;
    this.sky = new THREE.Mesh(tri(), new THREE.ShaderMaterial({ glslVersion: GL, vertexShader: COMMON + SKY_VERT, fragmentShader: COMMON + SKY_FRAG, uniforms: this.u, depthWrite: false, depthFunc: THREE.LessEqualDepth }));
    this.sky.frustumCulled = false;
    this.sky.renderOrder = 50;
    const wg = new THREE.PlaneGeometry(2600, 2600, 1, 1);
    wg.rotateX(-Math.PI / 2);
    this.water = new THREE.Mesh(wg, new THREE.ShaderMaterial({ glslVersion: GL, vertexShader: COMMON + WATER_VERT, fragmentShader: COMMON + HAZE.replace("uniform vec3 uCam;", "uniform vec3 uCam;") + WATER_FRAG, uniforms: this.u }));
    this.water.frustumCulled = false;
    this.water.renderOrder = 40;
    const dg = new THREE.InstancedBufferGeometry();
    dg.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    dg.setIndex([0, 1, 2, 0, 2, 3]);
    const R = rng(5), seeds = new Float32Array(900 * 4).map(() => R());
    dg.setAttribute("seed", new THREE.InstancedBufferAttribute(seeds, 4));
    dg.instanceCount = 0;
    this.driftM = this.glow(DRIFT_VERT, DRIFT_FRAG, { uBox: { value: new THREE.Vector3(46, 26, 70) }, uVel: { value: new THREE.Vector3(1, -1, 0) }, uKind: { value: new THREE.Vector4() }, uSize: { value: 0.1 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uAmt: { value: 1 } });
    this.drift = new THREE.Mesh(dg, this.driftM);
    this.drift.frustumCulled = false;
    this.drift.renderOrder = 70;
    this.scene.add(this.sky, this.water, this.drift);
    this.own = [...this.scene.children];
    this.scene.matrixWorldAutoUpdate = false;
    this.cam.matrixAutoUpdate = false;
    this.mirrorCam.matrixAutoUpdate = false;
    this.mirrorCam.matrixWorldAutoUpdate = false;
    this.cam.matrixWorldAutoUpdate = false;
  }

  // ---- Materials ----
  paper(extra: Record<string, THREE.IUniform> = {}) {
    return new THREE.ShaderMaterial({ glslVersion: GL, side: THREE.DoubleSide, vertexShader: COMMON + PAPER_VERT, fragmentShader: COMMON + HAZE + PAPER_FRAG, uniforms: { ...this.u, uOff: { value: 0 }, uStill: { value: 0 }, uThin: { value: 1 }, uSide: { value: 0 }, uVeil: { value: 0 }, uFree: { value: new THREE.Vector4(0, 0, 0, 0) }, uCome: { value: new THREE.Vector4(0, 0, 0, 0) }, uRip: { value: 0 }, uMoonlit: { value: 0 }, uDye: { value: NODYE }, ...extra } });
  }
  // Premultiplied: rgb is added, alpha covers.
  glow(vert: string, frag: string, extra: Record<string, THREE.IUniform> = {}, o: Partial<THREE.ShaderMaterialParameters> = {}) {
    return new THREE.ShaderMaterial({
      glslVersion: GL, vertexShader: COMMON + vert, fragmentShader: COMMON + HAZE + frag, uniforms: { ...this.u, ...extra }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...o,
    });
  }
  halos(lamps: Lamp[], off: THREE.IUniform): THREE.Mesh {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = new Float32Array(lamps.length * 4), c = new Float32Array(lamps.length * 4), of = new Float32Array(lamps.length * 3);
    lamps.forEach((l, i) => {
      at.set([l.x, l.y, l.z, l.s * 1.35], i * 4);
      c.set([l.c[0] ** 2.2 * l.k, l.c[1] ** 2.2 * l.k, l.c[2] ** 2.2 * l.k, 1], i * 4);
      of.set([l.of[0], l.of[2], l.far ?? 0], i * 3);
    });
    g.setAttribute("at", new THREE.InstancedBufferAttribute(at, 4));
    g.setAttribute("tint", new THREE.InstancedBufferAttribute(c, 4));
    g.setAttribute("of", new THREE.InstancedBufferAttribute(of, 3));
    g.instanceCount = lamps.length;
    const m = new THREE.Mesh(g, this.glow(HALO_VERT.replace("uniform vec3 uCam; ", ""), HALO_FRAG, { uOff: off }, {}));
    // The vertex stage has no haze, so it needs the camera declared by itself.
    (m.material as THREE.ShaderMaterial).vertexShader = COMMON + HALO_VERT;
    m.frustumCulled = false;
    m.renderOrder = 60;
    return m;
  }

  // Falling water, with the mist it raises.
  falls(list: Fall[], off: THREE.IUniform): THREE.Group {
    const grid = new THREE.PlaneGeometry(2, 1, 10, 24).translate(0, 0.5, 0);
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(grid.index);
    g.setAttribute("position", grid.getAttribute("position"));
    const at: number[] = [], how: number[] = [], mat: number[] = [], mh: number[] = [];
    for (const f of list) {
      at.push(f.x, f.y0, f.z);
      how.push(f.y1 - f.y0, f.w, f.yaw, (Math.abs(f.z * 0.37) % 1) * 0.99 + (f.stones ? 1 : 0));
      for (let i = 0; i < 7; i++) {
        const a = (i / 7 - 0.5) * 2;
        const d = 1.4 + (i % 3) * 1.1, e = a * f.w * 0.75;
        mat.push(f.x + Math.sin(f.yaw) * d + Math.cos(f.yaw) * e, Math.max(0, f.y0) + 0.7 + (i % 2) * 1.5, f.z + Math.cos(f.yaw) * d - Math.sin(f.yaw) * e, 2.6 + (i % 3) * 1.2);
        mh.push(0.34, i / 7 + 0.05, 0, 0);
      }
    }
    g.setAttribute("at", new THREE.InstancedBufferAttribute(new Float32Array(at), 3));
    g.setAttribute("how", new THREE.InstancedBufferAttribute(new Float32Array(how), 4));
    g.instanceCount = list.length;
    const m = new THREE.Mesh(g, this.glow(FALL_VERT, FALL_FRAG, { uOff: off }));
    m.frustumCulled = false;
    m.renderOrder = 55;
    const out = new THREE.Group();
    out.add(m, this.mist(mat, mh, off));
    return out;
  }
  // Soft clouds of mist: x, y, z, size; how thick, its own number.
  mist(at: number[], how: number[], off: THREE.IUniform, free = false): THREE.Mesh {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute("at", new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
    g.setAttribute("how", new THREE.InstancedBufferAttribute(new Float32Array(how), 4));
    g.instanceCount = at.length / 4;
    const m = new THREE.Mesh(g, this.glow(MIST_VERT, MIST_FRAG, { uOff: off, uFreeM: { value: free ? 1 : 0 } }));
    m.frustumCulled = false;
    m.renderOrder = 62;
    return m;
  }

  // ---- Light ----
  // a: the season we are in; b: the one behind the doors.
  setLight(a: Light, b: Light = a) {
    const put = (l: Light, i: 0 | 1) => {
      const packed = (l as Light & { packed?: Float32Array }).packed;
      if (packed) this.u.P.value.set(packed, i * PAL_N * 4);
      else pack(l, this.u.P.value, i);
      this.lights[i] = l;
      this.bakeAt[i] = 99;
    };
    if (a !== this.lights[0]) put(a, 0);
    if (b !== this.lights[1]) put(b, 1);
  }
  setDrift(kind: DriftKind, n: number, amt = 1) {
    const u = this.driftM.uniforms, g = this.drift.geometry as THREE.InstancedBufferGeometry;
    g.instanceCount = kind === "none" ? 0 : Math.min(900, n);
    u.uAmt.value = amt;
    u.uKind.value.x = { petal: 0, firefly: 1, maple: 2, snow: 3, none: 0 }[kind];
    if (kind === "petal") (u.uTint.value.set(1.0, 0.62, 0.70), (u.uSize.value = 0.085), u.uVel.value.set(-1.5, -1.0, 0.8), u.uBox.value.set(40, 24, 60));
    if (kind === "firefly") (u.uTint.value.set(0.62, 1.0, 0.24), (u.uSize.value = 0.34), u.uVel.value.set(0.1, 0.05, 0.1), u.uBox.value.set(46, 15, 80));
    if (kind === "maple") (u.uTint.value.set(0.95, 0.16, 0.04), (u.uSize.value = 0.15), u.uVel.value.set(-1.2, -1.5, 0.7), u.uBox.value.set(40, 24, 60));
    if (kind === "snow") (u.uTint.value.set(1, 1, 1), (u.uSize.value = 0.055), u.uVel.value.set(-0.9, -1.9, 0.6), u.uBox.value.set(34, 22, 48));
  }

  // ---- Size ----
  size(w: number, h: number, dpr: number) {
    this.dpr = dpr;
    this.gl.setPixelRatio(dpr);
    this.gl.setSize(w, h, false);
    this.w = w;
    this.h = h;
    this.fit();
  }
  fit() {
    const W = Math.max(2, Math.round(this.w * this.dpr * this.scale)), H = Math.max(2, Math.round(this.h * this.dpr * this.scale));
    this.main?.dispose();
    this.mirror?.dispose();
    this.rays?.dispose();
    this.hazy?.dispose();
    this.hazy = null;
    this.chain.forEach((c) => c.dispose());
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter } as const;
    this.main = new THREE.WebGLRenderTarget(W, H, { ...o, samples: this.samples });
    this.mirror = new THREE.WebGLRenderTarget(Math.round(W * 0.5), Math.round(H * 0.5), o);
    this.chain = [];
    let [a, b] = [W, H];
    for (let i = 0; i < 6 && Math.min(a, b) > 12; i++) {
      a = Math.round(a / 2);
      b = Math.round(b / 2);
      this.chain.push(new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false }), new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false }));
    }
    this.rays = new THREE.WebGLRenderTarget(Math.round(W / 4), Math.round(H / 4), { ...o, depthBuffer: false });
    this.cam.aspect = this.w / this.h;
    this.cam.updateProjectionMatrix();
    this.u.uMirror.value = this.mirror.texture;
  }
  samples = 4;

  // Where the finished picture goes, if not straight to the page; and what is to be done once it is made.
  out: (() => THREE.WebGLRenderTarget) | null = null;
  after: (() => void) | null = null;
  readonly grade = { value: new THREE.Vector4(1, 1, 0.6, 0) };
  pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.gl.setRenderTarget(to);
    this.gl.render(this.quad, this.flat);
  }
  private bake() {
    // The clouds move slowly: a new picture of the sky now and then is enough.
    for (const i of [0, 1] as const) {
      if (this.bakeAt[i]++ < 40 || (i === 1 && this.u.uDoor.value > 1e8 && this.bakeAt[i] < 90)) continue;
      this.bakeAt[i] = 0;
      this.fx.bake.uniforms.uPal.value = i * PAL_N;
      this.pass(this.fx.bake, this.skies[i]);
      break;
    }
  }

  private R = new THREE.Matrix4().makeScale(1, -1, 1);
  private v3 = new THREE.Vector3();
  // For things that have to be turned about to be drawn in the water.
  onMirror: ((on: boolean) => void) | null = null;
  own: THREE.Object3D[] = []; // sky, water, and what is in the air
  // Up to the chip before it is seen: drawn once, on a picture of one point.
  send(list: THREE.Object3D[]) {
    this.dot ??= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    this.gl.setRenderTarget(this.dot);
    list.forEach((o) => this.gl.render(o, this.cam));
    this.gl.setRenderTarget(null);
  }
  private dot?: THREE.WebGLRenderTarget;
  // Too far off to be missed in the water.
  notMirrored: THREE.Object3D[] = [];
  render() {
    if (!this.lens.moon) return this.make();
    // Drawn near: larger, further to the middle, and not so sharp a light any more. Not wanted: it goes off to the side and is small.
    if (this.lens.moon < 0) {
      const P = this.u.P.value, k = -this.lens.moon, was = P.slice(16, 24), a = Math.atan2(P[16], -P[18]) + (P[16] < 0 ? -1 : 1) * 0.42 * k, el = Math.asin(P[17]) * (1 - 0.35 * k);
      P.set([Math.sin(a) * Math.cos(el), Math.sin(el), -Math.cos(a) * Math.cos(el), P[19] * (1 - 0.62 * k)], 16);
      for (let i = 20; i < 23; i++) P[i] *= 1 - 0.55 * k;
      this.make();
      return void P.set(was, 16);
    }
    const P = this.u.P.value, k = this.lens.moon, was = P.slice(16, 24), full = P[23] > 0.5, r = Math.max(P[19] * 1.25, full ? 0.25 : 0.1), x = P[16] * (1 - 0.75 * k), y = P[17] + ((full ? 0.3 : 0.17) - P[17]) * k * 0.8, top = Math.max(P[20], P[21], P[22]);
    P[16] = x;
    P[17] = y;
    P[18] = -Math.sqrt(Math.max(0.01, 1 - x * x - y * y));
    P[19] += (r - P[19]) * k;
    for (let i = 20; i < 23; i++) P[i] *= 1 + (Math.min(1, (full ? 1.15 : 2.2) / top) - 1) * k;
    this.make();
    P.set(was, 16);
  }
  private make() {
    const { gl, cam, u } = this;
    gl.info.reset();
    this.bake();
    if (this.bakeAt[1] > 90) this.bake();
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    u.uCam.value.setFromMatrixPosition(cam.matrixWorld);
    this.scene.updateMatrixWorld(true);
    // The world as the water sees it.
    if (this.water.visible) {
      const m = this.mirrorCam;
      m.projectionMatrix.copy(cam.projectionMatrix);
      m.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
      m.matrixWorld.multiplyMatrices(this.R, cam.matrixWorld);
      m.matrixWorldInverse.copy(m.matrixWorld).invert();
      const y = u.uCam.value.y;
      u.uClip.value = 1;
      u.uCam.value.y = -y;
      this.water.visible = false;
      const d = this.drift.visible;
      this.drift.visible = false;
      const hid = this.notMirrored.filter((o) => o.visible);
      hid.forEach((o) => (o.visible = false));
      u.uRes.value.set(this.mirror.width, this.mirror.height);
      u.uInv.value.multiplyMatrices(m.matrixWorld, m.projectionMatrixInverse);
      this.gap(m);
      gl.setRenderTarget(this.mirror);
      gl.clear();
      this.onMirror?.(true);
      if (u.uIf.value.z > 0) u.uIfC.value.copy(u.uCam.value);
      gl.render(this.scene, m);
      u.uIfC.value.set(0, 0, 0);
      this.onMirror?.(false);
      this.water.visible = true;
      this.drift.visible = d;
      hid.forEach((o) => (o.visible = true));
      u.uClip.value = 0;
      u.uCam.value.y = y;
    }
    u.uRes.value.set(this.main.width, this.main.height);
    u.uInv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    this.gap(cam);
    gl.setRenderTarget(this.main);
    gl.clear();
    gl.render(this.scene, cam);
    if (this.snaps) this.develop();

    // The lens: light spills, the sun throws rays.
    const { down, up, rays, lens } = this.fx;
    const n = this.chain.length / 2;
    let from: THREE.WebGLRenderTarget = this.main;
    for (let i = 0; i < n; i++) {
      down.uniforms.uTex.value = from.texture;
      down.uniforms.uPx.value.set(1 / from.width, 1 / from.height);
      down.uniforms.uFirst.value = i === 0 ? 1 : 0;
      this.pass(down, this.chain[i * 2]);
      from = this.chain[i * 2];
    }
    const L = this.v3.set(this.u.P.value[16], this.u.P.value[17], this.u.P.value[18]).multiplyScalar(900).add(u.uCam.value).project(cam);
    const seen = L.z < 1 && Math.abs(L.x) < 1.5 && Math.abs(L.y) < 1.5;
    rays.uniforms.uTex.value = this.chain[2].texture;
    rays.uniforms.uAt.value.set(L.x * 0.5 + 0.5, L.y * 0.5 + 0.5, seen ? Math.max(0, 1 - Math.max(Math.abs(L.x), Math.abs(L.y)) * 0.5) * 1.7 : 0);
    rays.uniforms.uAsp.value = cam.aspect;
    this.pass(rays, this.rays);
    up.uniforms.uK.value = 1;
    for (let i = n - 1; i > 0; i--) {
      const a = i === n - 1 ? this.chain[i * 2] : this.chain[i * 2 + 1];
      up.uniforms.uTex.value = a.texture;
      up.uniforms.uPx.value.set(1 / a.width, 1 / a.height);
      const to = this.chain[(i - 1) * 2 + 1];
      // This size's own light, with the wider ones laid over it.
      this.fx.down.uniforms.uFirst.value = 0;
      this.copy(this.chain[(i - 1) * 2], to, [1, 0.9, 0.8, 0.75, 0.7, 0.7][i - 1]);
      up.blending = THREE.AdditiveBlending;
      up.transparent = true;
      this.pass(up, to);
    }
    // What is behind the stage, or before it, is out of focus.
    if (lens.uniforms.uSoft.value > 0 || this.lens.soft > 0) lens.uniforms.uSoft.value = this.lens.soft;
    if (this.lens.soft > 0) {
      const { width: W, height: H } = this.main, { soft } = this.fx, r = 0.0078 * Math.max(W, H) * Math.min(1.25, this.lens.soft);
      this.hazy ??= new THREE.WebGLRenderTarget(Math.round(W / 2), Math.round(H / 2), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
      soft.uniforms.uTex.value = this.main.texture;
      soft.uniforms.uPx.value.set(r / W, r / H);
      this.pass(soft, this.hazy);
      lens.uniforms.uSoftT.value = this.hazy.texture;
    }
    const g = this.u.P.value;
    lens.uniforms.uTex.value = this.main.texture;
    lens.uniforms.uBloom.value = this.chain[1].texture;
    lens.uniforms.uRays.value = this.rays.texture;
    lens.uniforms.uGrade.value.set(g[13 * 4] * this.lens.exp, g[13 * 4 + 1], g[13 * 4 + 2] * 0.32, 0);
    lens.uniforms.uBoost.value = this.lens.boost;
    lens.uniforms.uFade.value = this.lens.fade;
    lens.uniforms.uFadeC.value.set(this.lens.fadeC.r, this.lens.fadeC.g, this.lens.fadeC.b);
    lens.uniforms.uDull.value = this.lens.dull;
    lens.uniforms.uNight.value = this.lens.night * Math.min(1, this.lens.soft);
    lens.uniforms.uLit.value = this.lens.lit;
    lens.uniforms.uAsp.value = cam.aspect;
    this.pass(lens, this.out?.() ?? null);
    this.after?.();
    // What is still to be seen in the thick of a cloud.
    if (this.over && this.lens.fade > 0.01 && this.over.on) this.over.draw(this.gl, cam, this.lens.fade);
  }
  // What is seen now, kept as a photograph.
  shot: THREE.WebGLRenderTarget | null = null;
  private snaps = false;
  snap() {
    this.snaps = true;
    this.shot?.dispose();
    this.shot = null;
  }
  private develop() {
    this.snaps = false;
    this.shot = new THREE.WebGLRenderTarget(this.main.width, this.main.height, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false });
    this.copy(this.main, this.shot, 1);
  }
  over: { on: boolean; draw(gl: THREE.WebGLRenderer, cam: THREE.Camera, k: number): void } | null = null;
  private cp?: THREE.ShaderMaterial;
  private copy(a: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget, k: number) {
    this.cp ??= new THREE.ShaderMaterial({ glslVersion: GL, vertexShader: FULL, fragmentShader: "precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform float uK; void main(){ o=vec4(texture(uTex,vUv).rgb*uK,1.); }", uniforms: { uTex: { value: null }, uK: { value: 1 } }, depthTest: false, depthWrite: false });
    this.cp.uniforms.uTex.value = a.texture;
    this.cp.uniforms.uK.value = k;
    this.pass(this.cp, to);
  }
  // Where the open doorway is on the screen, so the sky inside it is the next season's.
  door: THREE.Vector3[] | null = null;
  private gap(c: THREE.Camera) {
    this.u.uGapOn.value = 0;
    if (!this.door) return;
    const q = this.door.map((p) => this.v3.copy(p).applyMatrix4(c.matrixWorldInverse).z);
    if (Math.max(...q) > -0.4) {
      // Going through it.
      if (Math.min(...q) > -0.4) return;
      this.u.uGap.value[0].set(-9, -9, 9, -9);
      this.u.uGap.value[1].set(9, 9, -9, 9);
      this.u.uGapOn.value = 1;
      return;
    }
    const p = this.door.map((d) => d.clone().project(c));
    this.u.uGap.value[0].set(p[0].x, p[0].y, p[1].x, p[1].y);
    this.u.uGap.value[1].set(p[2].x, p[2].y, p[3].x, p[3].y);
    this.u.uGapOn.value = 1;
  }

  private rip = 0;
  ripple(x: number, z: number, k = 1) {
    this.u.uRip.value[this.rip++ % 10].set(x, z, 0, k);
  }
  tick(dt: number) {
    this.u.uT.value += dt;
    for (const r of this.u.uRip.value) if (r.w > 0 && (r.z += dt) > 5) r.w = 0;
    const b = this.u.uBurst.value;
    b.w *= Math.exp(-dt * 2.6);
  }
  destroy() {
    [this.main, this.mirror, this.rays, this.dot, ...this.chain, ...this.skies].forEach((t) => t?.dispose());
    Object.values(this.fx).forEach((m) => m.dispose());
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
}
export { wayD, wayX };

// ---- Two small pictures made on the spot ----
// Washi: long fibres pressed into a sheet.
function paperTex() {
  const S = 256, c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  const R = rng(11);
  g.fillStyle = "#808080";
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 1500; i++) {
    const x = R() * S, y = R() * S, a = R() * 6.28, l = 6 + R() * 26, b = (R() - 0.5) * 14;
    g.strokeStyle = R() < 0.55 ? `rgba(255,255,255,${0.05 + R() * 0.13})` : `rgba(0,0,0,${0.04 + R() * 0.1})`;
    g.lineWidth = 0.5 + R() * 1.1;
    for (const ox of [-S, 0, S])
      for (const oy of [-S, 0, S]) {
        if (x + ox < -40 || x + ox > S + 40 || y + oy < -40 || y + oy > S + 40) continue;
        g.beginPath();
        g.moveTo(x + ox, y + oy);
        g.quadraticCurveTo(x + ox + Math.cos(a) * l * 0.5 - Math.sin(a) * b, y + oy + Math.sin(a) * l * 0.5 + Math.cos(a) * b, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l);
        g.stroke();
      }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}
// The slope of small waves, repeating.
function waveTex() {
  const S = 256, h = new Float32Array(S * S), R = rng(23);
  const W = Array.from({ length: 54 }, () => {
    const k = 2 + Math.floor(R() ** 1.5 * 26), a = R() * 6.283;
    return [Math.round(Math.cos(a) * k), Math.round(Math.sin(a) * k), R() * 6.283, 1 / (1 + k * 0.55)];
  });
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let s = 0;
      for (const [a, b, p, m] of W) s += m * (1 - Math.abs(Math.sin(((a * x + b * y) / S) * 3.14159 * 2 * 0.5 * 2 + p)) * 1.2);
      h[y * S + x] = s;
    }
  const d = new Uint8Array(S * S * 4);
  let mx = 0;
  const at = (x: number, y: number) => h[((y + S) % S) * S + ((x + S) % S)];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) mx = Math.max(mx, Math.abs(at(x + 1, y) - at(x - 1, y)));
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      d[i] = 127.5 + ((at(x + 1, y) - at(x - 1, y)) / mx) * 127;
      d[i + 1] = 127.5 + ((at(x, y + 1) - at(x, y - 1)) / mx) * 127;
      d[i + 3] = 255;
    }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
