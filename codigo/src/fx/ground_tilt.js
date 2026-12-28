// Deita um desenho de magia conforme a inclinação do chão. Antes o anel ficava na horizontal e metade dele entrava no morro, com um corte reto.
// @imports-begin
import * as THREE from 'three';
import { groundY } from '../world/buildings.js';
// @imports-end
const up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3();
/** Põe em q a rotação do chão em (x, z), medida num raio s. Morro íngreme demais é limitado, para o anel não virar parede. */
export function groundTilt(q, x, z, s) {
  s = Math.max(1, Math.min(9, s)); const gx = groundY(x + s, z) - groundY(x - s, z), gz = groundY(x, z + s) - groundY(x, z - s), m = s * .9, c = v => Math.max(-m, Math.min(m, v));
  return q.setFromUnitVectors(up, n.set(-c(gx), 2 * s, -c(gz)).normalize());
}
