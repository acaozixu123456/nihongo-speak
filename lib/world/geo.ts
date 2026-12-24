import * as THREE from "three";
import type { Raw } from "./kit";

export function toGeo(r: Raw): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(r.pos, 3));
  g.setAttribute("piv", new THREE.BufferAttribute(r.piv, 3));
  g.setAttribute("nor", new THREE.BufferAttribute(r.nor, 4, true));
  g.setAttribute("col", new THREE.BufferAttribute(r.col, 4, true));
  g.setAttribute("aux", new THREE.BufferAttribute(r.aux, 4, true));
  g.setIndex(new THREE.BufferAttribute(r.idx, 1));
  return g;
}
