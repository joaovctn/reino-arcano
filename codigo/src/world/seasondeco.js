// Decoração da vila na semana da festa (item 30): mastros com bandeiras da cor da
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { Kit, M, boxGeo, cyl } from '../core/materials.js';
import { heightAt } from './terrain.js';
import { seasonState } from './seasons.js';
// @imports-end
// estação em volta da praça (0, 0), montados quando a festa começa e retirados no fim.
let deco = null; // { season, g, mat }
export function updateSeasonDeco(d = new Date()) {
  const st = seasonState(d);
  if (!st.festival) { if (deco) { scene.remove(deco.g); deco.g.traverse(o => o.geometry?.dispose()); deco.mat.dispose(); deco = null; } return; }
  if (deco?.season === st.id) return; // já decorado para esta estação
  if (deco) { scene.remove(deco.g); deco.g.traverse(o => o.geometry?.dispose()); deco.mat.dispose(); deco = null; }
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: st.color, side: THREE.DoubleSide, emissive: new THREE.Color(st.color), emissiveIntensity: .25 });
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2, x = Math.cos(a) * 26, z = Math.sin(a) * 26;
    const k = new Kit();
    k.add(cyl(.09, .12, 6, 8), M.wood, 0, 3, 0); // mastro
    k.add(new THREE.PlaneGeometry(2, 1.2).translate(1, 0, 0), mat, 0, 5.2, 0); // bandeira da estação
    const pole = k.build(); pole.position.set(x, heightAt(x, z), z); pole.rotation.y = -a; g.add(pole);
  }
  scene.add(g);
  deco = { season: st.id, g, mat };
}
export const seasonDeco = () => deco; // testes e diagnóstico
