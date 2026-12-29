import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/*
  Hundreds of small parts drawn as a handful: everything of one material becomes
  one shape. Bevels are cut here, while each box still knows its own size.
*/
export function bake(root, bevel = .022) {
  root.updateMatrixWorld(true); const by = new Map(), back = root.matrixWorld.clone().invert(), m = new THREE.Matrix4(), v = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh) return; const g = o.geometry.clone(), n = g.attributes.position.count; m.multiplyMatrices(back, o.matrixWorld);
    const e = m.elements, big = [0, 4, 8].map((k) => Math.hypot(e[k], e[k + 1], e[k + 2])), b = g.attributes.aBev, own = new Float32Array(n * 4), p = g.attributes.position;
    for (let i = 0; i < n; i++) { own[i * 4 + 3] = b ? b.getW(i) : 1; if (b) { const c = Math.min(bevel, Math.min(...big) * .22); p.setXYZ(i, p.getX(i) - b.getX(i) * c / big[0], p.getY(i) - b.getY(i) * c / big[1], p.getZ(i) - b.getZ(i) * c / big[2]); } }
    g.setAttribute("aBev", new THREE.BufferAttribute(own, 4)); Object.keys(g.attributes).forEach((k) => { if (!["position", "normal", "uv", "aBev"].includes(k)) g.deleteAttribute(k); });
    if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i)); g.morphAttributes = {}; g.applyMatrix4(m); const list = by.get(o.material) || []; list.push(g); by.set(o.material, list);
  });
  return [...by].map(([material, list]) => [material, mergeGeometries(list)]);
}
