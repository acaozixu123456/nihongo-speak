// 写真. What has been done stays as a photograph: the print on an island shows its own verb at the best moment of the deed, taken
// on a stage like the one out in front, of an evening when the lanterns are lit. There is one print, on the island one is at.
import * as THREE from "three";
import { Butai } from "./butai";
import type { Engine } from "./engine";
import { COMMON, HAZE } from "./glsl";
import { clamp, lasts, moment } from "./geki";

const W = 6.5, H = 4.2; // the part of the sheet that is the picture, see photo() in isles
const VERT = /* glsl */ `out vec2 vU; out vec3 vW; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
// uSoon: how far it has come out. x: the flash, y: from a blank sheet to the picture.
const FRAG = /* glsl */ `in vec2 vU; in vec3 vW; uniform sampler2D uShot; uniform vec2 uSoon; out vec4 o;
void main(){ float dist=distance(uCam,vW); vec3 c=texture(uShot,vU).rgb; vec2 q=vU-.5; c*=1.06-.9*dot(q,q);
  float g=dot(c,vec3(.3,.55,.15)); c=max(vec3(0.),mix(vec3(g),c,.45+.72*uSoon.y)); c=mix(vec3(.34,.33,.30),c,smoothstep(0.,1.,uSoon.y));
  c+=vec3(3.2,3.,2.7)*uSoon.x; o=vec4(mix(hazed(c,vW),c,.6),blurry(dist)); }`;
// What lies behind the stage, soft as a lens leaves it: the mountain over the water in the last light, and lanterns.
const FAR_VERT = /* glsl */ `out vec2 vU; void main(){ vU=position.xy; gl_Position=vec4(position.xy,.9999,1.); }`;
const FAR_FRAG = /* glsl */ `in vec2 vU; out vec4 o;
float lump(vec2 p,vec2 r,float s){ return 1.-smoothstep(1.-s,1.+s,length(p/r)); }
void main(){ vec2 q=vec2(vU.x*1.548,vU.y); float y=q.y-.2, t=y/.8;
  vec3 c=mix(vec3(.98,.58,.36),vec3(.80,.36,.44),smoothstep(0.,.42,t)); c=mix(c,vec3(.30,.20,.50),smoothstep(.3,1.05,t));
  float a=abs(q.x-.62), m=min(.62*exp(-a*1.55),.46+.02*sin(q.x*40.)); c=mix(c,vec3(.36,.24,.50),smoothstep(-.012,.012,m-y));
  c=mix(c,vec3(.98,.86,.86),smoothstep(-.012,.012,m-y)*smoothstep(-.02,.02,y-.32-.035*abs(fract(q.x*7.)-.5)*2.));
  float h=.09+.05*sin(q.x*2.6+.6)+.025*sin(q.x*6.1); c=mix(c,vec3(.25,.20,.42),smoothstep(-.015,.015,h-y));
  if(y<0.){ c=mix(vec3(.88,.48,.40),vec3(.22,.20,.46),1.-smoothstep(-.5,0.,y)); c+=vec3(.5,.34,.22)*smoothstep(.75,.95,sin(q.x*9.+sin(y*61.)*2.)*sin(y*88.+q.x*2.))*(1.-smoothstep(-.05,0.,y)); }
  for(int i=0;i<9;i++){ float k=float(i); vec2 p=vec2(-1.45+k*.36+.07*sin(k*4.),.215+.03*sin(k*7.)); c+=vec3(1.,.62,.26)*.55*lump(q-p,vec2(.035+.015*sin(k*3.)),.35); }
  for(int i=0;i<6;i++){ float k=float(i), u=(k-2.5)*.56; vec2 p=vec2(u,.80+.05*u*u); vec3 l=i%3==0?vec3(1.5,.34,.16):i%3==1?vec3(1.5,1.22,.72):vec3(1.5,.82,.22);
    c+=l*.16*exp(-dot(q-p,q-p)*26.); c=mix(c,l,lump(q-p,vec2(.085,.10),.09)); }
  o=vec4(c,1.); }`;

export class Shashin {
  readonly mesh: THREE.Mesh;
  of = "";
  private rt = new THREE.WebGLRenderTarget(560, 362, { type: THREE.HalfFloatType, samples: 4 });
  private set = new THREE.Scene();
  private stage: Butai;
  private back: THREE.Mesh;
  private glass = new THREE.PerspectiveCamera(24, W / H, 1, 60);
  private soon = new THREE.Vector2(0, 1);
  private t = 9;
  constructor(private e: Engine) {
    this.stage = new Butai(e, this.set);
    this.back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FAR_VERT, fragmentShader: FAR_FRAG, depthWrite: false }));
    this.back.frustumCulled = false;
    this.back.renderOrder = -1;
    this.set.add(this.back);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H).translate(0, 1.15 + H / 2, 0.11), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: COMMON + VERT, fragmentShader: COMMON + HAZE + FRAG, uniforms: { ...e.u, uShot: { value: this.rt.texture }, uSoon: { value: this.soon } } }));
    this.mesh.matrixAutoUpdate = false;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }
  // Of this verb, standing at x, z. fresh: one sees it being taken.
  take(verb: string, x: number, z: number, fresh = false) {
    const { gl, u } = this.e, was = u.uCam.value.clone(), f = u.uFocus.value.w;
    this.of = verb;
    if (this.stage.where.x !== x || this.stage.where.z !== z) this.stage.put(x, z);
    // As near as all of it can be seen.
    const all = this.stage.still(verb, "dic", lasts(verb, "dic") * moment(verb)), l = Math.max(all.min.x, x - 4.4), r = Math.min(all.max.x, x + 4.4), low = 0.86, h = clamp(Math.max(all.max.y - low + 0.35, ((r - l + 0.3) * H) / W), 3, 5.6), D = h / 2 / Math.tan((this.glass.fov * Math.PI) / 360) + 0.3;
    this.glass.position.set((l + r) / 2, low + h * 0.5, z + D);
    this.glass.lookAt((l + r) / 2, low + h * 0.5 - 0.04 * D, z);
    this.glass.updateMatrixWorld();
    u.uCam.value.copy(this.glass.position);
    u.uFocus.value.w = 0;
    const to = gl.getRenderTarget();
    gl.setRenderTarget(this.rt);
    gl.clear();
    gl.render(this.set, this.glass);
    gl.setRenderTarget(to);
    u.uCam.value.copy(was);
    u.uFocus.value.w = f;
    this.t = fresh ? 0 : 9;
    this.step(0);
  }
  step(dt: number) {
    this.t += dt;
    this.soon.set(Math.exp(-this.t * 5.5), clamp((this.t - 0.25) / 1.5, 0, 1));
  }
  destroy() {
    this.stage.destroy();
    this.back.geometry.dispose();
    (this.back.material as THREE.Material).dispose();
    this.rt.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
