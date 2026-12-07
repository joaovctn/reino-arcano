// Pegadas e respingos no chão (item 25): desenho das marcas temporárias.
// Dois InstancedMesh (elipses escuras + anéis na água), no mesmo padrão das poças
// de fx/weathervis.js. O estado puro vive em fx/printstate.js.
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { heightAt } from '../world/terrain.js';
import { MAX_PRINTS, MAX_RIPPLES, createPrints, printFade, prunePrints, rippleT } from './printstate.js';
export { addRipple, addStep } from './printstate.js';

export const prints = createPrints();
const PRINT_COL = { snow: new THREE.Color('#8fa0b8'), mud: new THREE.Color('#3a2a18') };
let printsMesh = null, rippleMesh = null;
const _o = new THREE.Object3D();
function build() {
  const pm = new THREE.MeshBasicMaterial({ transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  printsMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2), pm, MAX_PRINTS);
  const rm = new THREE.MeshBasicMaterial({ color: '#cfe3ff', transparent: true, opacity: .35, depthWrite: false, blending: THREE.AdditiveBlending });
  rippleMesh = new THREE.InstancedMesh(new THREE.RingGeometry(.82, 1, 20).rotateX(-Math.PI / 2), rm, MAX_RIPPLES);
  for (const m of [printsMesh, rippleMesh]) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; scene.add(m); }
}
export function updateFootprints(dt, now) {
  if (!printsMesh) build();
  prunePrints(prints, now);
  printsMesh.count = prints.prints.length;
  for (let i = 0; i < prints.prints.length; i++) {
    const p = prints.prints[i], fade = printFade(p, now);
    const s = fade < .25 ? fade / .25 : 1; // encolhe ao sumir (sem alfa por instância, o sumiço é no tamanho)
    _o.position.set(p.x, heightAt(p.x, p.z) + .05, p.z);
    _o.rotation.set(0, p.angle, 0);
    _o.scale.set(.17 * s, 1, .36 * s);
    _o.updateMatrix(); printsMesh.setMatrixAt(i, _o.matrix);
    printsMesh.setColorAt(i, PRINT_COL[p.kind]);
  }
  printsMesh.instanceMatrix.needsUpdate = true;
  if (printsMesh.instanceColor) printsMesh.instanceColor.needsUpdate = true;
  rippleMesh.count = prints.ripples.length;
  for (let i = 0; i < prints.ripples.length; i++) {
    const r = prints.ripples[i], t = rippleT(r, now);
    _o.position.set(r.x, heightAt(r.x, r.z) + .06, r.z);
    _o.rotation.set(0, 0, 0);
    _o.scale.setScalar(.3 * (.2 + t * 1.6) * (t < .9 ? 1 : (1 - t) * 10)); // cresce e some no fim
    _o.updateMatrix(); rippleMesh.setMatrixAt(i, _o.matrix);
  }
  rippleMesh.instanceMatrix.needsUpdate = true;
}
