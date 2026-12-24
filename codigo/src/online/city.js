// A cidade conta a história: o que a maioria decidiu aparece na praça e no portão, para todos.
// @imports-begin
import * as THREE from 'three';
import { groundY } from '../world/buildings.js';
import { Kit, M } from '../core/materials.js';
import { scene } from '../core/engine.js';
import { online } from './state.js';
import { distXZ } from '../core/util.js';
import { player } from '../state.js';
import { glow } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
// @imports-end
// Só cenário, sem colisão: o servidor não precisa saber destas peças. O efeito de verdade (taxa, portão, preços) é dele.
const CAMP = { x: -46, z: -42 }, GATE = { x: 0, z: -79 }, HEART = { x: 24, z: -4 }; let built = '', group = null; const flames = [];
const at = (k, x, z, r = 0) => { const g = k.build(); g.position.set(x, groundY(x, z), z); g.rotation.y = r; group.add(g); return g; };
function tent(i) { const k = new Kit(), w = 2.1 + (i % 3) * .35; k.add(new THREE.ConeGeometry(w, 2.7, 4, 1), i % 2 ? M.thatch : M.wood, 0, 1.35, 0, 0, Math.PI / 4, 0); k.add(new THREE.CylinderGeometry(.06, .06, 3.3, 5), M.bark, 0, 1.65, 0); k.add(new THREE.BoxGeometry(.8, .5, .6), M.wood, w + .3, .25, .4, 0, i, 0); return k; }
function person(i) { const k = new Kit(); k.add(new THREE.CylinderGeometry(.2, .36, 1.15, 7), i % 2 ? M.bark : M.dark, 0, .6, 0); k.add(new THREE.SphereGeometry(.17, 8, 6), M.thatch, 0, 1.33, 0); k.add(new THREE.ConeGeometry(.24, .34, 7), i % 2 ? M.dark : M.bark, 0, 1.45, 0); return k; }
function brazier(h = 1.5) { const k = new Kit(); k.add(new THREE.CylinderGeometry(.5, .28, .5, 8), M.dark, 0, h, 0); for (let i = 0; i < 3; i++) { const a = i * 2.09; k.add(new THREE.CylinderGeometry(.05, .06, h + .1, 5), M.dark, Math.cos(a) * .28, h / 2, Math.sin(a) * .28, Math.sin(a) * .16, 0, -Math.cos(a) * .16); } return k; }
const flame = (x, z, y, blue = false) => flames.push({ x, z, y: groundY(x, z) + y, blue });
function build(refuge, heart) {
  group = new THREE.Group(); flames.length = 0;
  if (refuge === 'a') { // famílias: barracas em roda, fogueira e gente
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + .3; at(tent(i), CAMP.x + Math.cos(a) * 8.5, CAMP.z + Math.sin(a) * 7, -a); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, r = 2.6 + (i % 3) * 1.1; at(person(i), CAMP.x + Math.cos(a) * r, CAMP.z + Math.sin(a) * r, -a); } at(brazier(.5), CAMP.x, CAMP.z); flame(CAMP.x, CAMP.z, .9);
  } else if (refuge === 'b') { // muralha: estacas, braseiros altos e estandartes no portão norte
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const k = new Kit(), x = s * (6 + i * 1.5); k.add(new THREE.CylinderGeometry(.16, .22, 3.6, 6), M.bark, 0, 1.4, 0, .5, 0, 0); k.add(new THREE.ConeGeometry(.17, .6, 6), M.wood, 0, 3.2, .95, .5, 0, 0); at(k, x, GATE.z - 2 + (i % 2) * .7, Math.PI); }
    for (const s of [-1, 1]) { at(brazier(2.6), s * 4.6, GATE.z); flame(s * 4.6, GATE.z, 3); const k = new Kit(); k.add(new THREE.CylinderGeometry(.09, .11, 7, 6), M.dark, 0, 3.5, 0); k.add(new THREE.BoxGeometry(1.5, 2.7, .06), M.roof, 0, 5, .12); at(k, s * 7.4, GATE.z + 1.5); }
  }
  if (heart) { // o coração de Vulkar: na bigorna dos ferreiros (fogo) ou no altar da capela (luz fria)
    const k = new Kit(); k.add(new THREE.CylinderGeometry(1.7, 2.1, .5, 10), M.stone, 0, .25, 0); k.add(new THREE.CylinderGeometry(.75, 1, 1.3, 8), heart === 'a' ? M.dark : M.stone, 0, 1.1, 0); if (heart === 'a') k.add(new THREE.BoxGeometry(1.9, .45, .8), M.dark, 0, 1.95, 0); at(k, HEART.x, HEART.z);
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.5, 1), new THREE.MeshBasicMaterial({ color: heart === 'a' ? new THREE.Color(2.2, .6, .12) : new THREE.Color(.7, 1.5, 1.9) })); core.position.set(HEART.x, groundY(HEART.x, HEART.z) + 2.9, HEART.z); group.add(core); group.userData.core = core; flame(HEART.x, HEART.z, 2.7, heart === 'b');
  }
  scene.add(group);
}
function drop() { if (!group) return; scene.remove(group); group.userData.core?.material.dispose(); group.traverse(o => o.isMesh && o.geometry.dispose()); group = null; flames.length = 0; }
export function tickCity(dt) {
  const want = online.on && online.city ? online.city.join() : ''; if (want !== built) { drop(); built = want; if (want && want !== ',') build(...online.city); } if (!group) return;
  group.visible = !online.me?.inst; if (!group.visible) return; const c = group.userData.core; if (c) { const t = performance.now() / 1000; c.rotation.y += dt * .5; c.scale.setScalar(1 + Math.max(0, Math.sin(t * 3.4)) * .16); } // bate como um coração
  for (const f of flames) if (Math.random() < .55 && distXZ(f, player) < 90) glow.add(f.x + rv(.25), f.y, f.z + rv(.25), rv(.25), rand(1.1, 2.4), rv(.25), rand(.4, .8), .5, .08, f.blue ? [.8, 2.2, 3] : [3.4, 1.4, .35], f.blue ? [.1, .4, .7] : [.7, .12, 0], 1, 0, -1);
}
