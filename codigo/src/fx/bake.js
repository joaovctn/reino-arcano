// Junta as peças rígidas de um grupo numa malha por material. Um portão de 950 pecinhas vira umas 35: a placa desenha em 35 chamadas, não 950.
// @imports-begin
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// @imports-end
/** `loose`: nós que se mexem sozinhos (folha de porta, mandíbula). Continuam nós; as malhas de cada um são juntadas dentro dele. A forma final é a mesma. */
export function bakeGroup(root, loose = []) {
  root.updateMatrixWorld(true);
  const nodes = new Set([root, ...loose]), owner = o => { for (let p = o.parent; p; p = p.parent) if (nodes.has(p)) return p; return null; }, buckets = new Map(), dead = [], M = new THREE.Matrix4();
  root.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material) || o.userData.loose) return; const n = owner(o); if (!n) return; // userData.loose: malha que se mexe sozinha (o coração do titã), fica como está
    const key = n.uuid + '|' + o.material.uuid + '|' + (o.castShadow ? 1 : 0); let b = buckets.get(key); if (!b) buckets.set(key, b = { n, mat: o.material, cast: o.castShadow, geos: [] });
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(M.copy(n.matrixWorld).invert().multiply(o.matrixWorld)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); g.morphAttributes = {};
    b.geos.push(g); dead.push(o);
  });
  for (const o of dead) { o.parent.remove(o); o.geometry.dispose(); }
  for (const b of buckets.values()) {
    if (b.geos.some(g => g.attributes.color)) for (const g of b.geos) if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); // quem não tinha cor entra branco
    const geo = mergeGeometries(b.geos); for (const g of b.geos) g.dispose(); if (!geo) continue;
    const m = new THREE.Mesh(geo, b.mat); m.castShadow = b.cast; b.n.add(m);
  }
  return root;
}
