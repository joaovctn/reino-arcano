// O salão da Cripta: chão de laje, paredes, colunas e tochas. Só existe enquanto o herói está lá dentro.
// @imports-begin
import * as THREE from 'three';
import { online } from './state.js';
import { groundY } from '../world/buildings.js';
import { M } from '../core/materials.js';
import { V, distXZ } from '../core/util.js';
import { scene } from '../core/engine.js';
import { player } from '../state.js';
import { glow } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
// @imports-end
// O servidor decide quem está na cripta (me.inst); aqui é só cenário e a parede que segura o herói.
const HALF_W = 30, HALF_L = 62; let hall = null; const torches = [];
function buildHall() {
  const c = online.cat.crypt, cx = c[0] - 14, cz = c[1] + 50, g = new THREE.Group(), base = groundY(cx, cz);
  const fg = new THREE.PlaneGeometry(HALF_W * 2, HALF_L * 2, 30, 62).rotateX(-Math.PI / 2), pos = fg.attributes.position, uv = fg.attributes.uv; // a laje acompanha o terreno: os pés não afundam
  for (let i = 0; i < pos.count; i++) { pos.setY(i, groundY(cx + pos.getX(i), cz + pos.getZ(i)) + .05); uv.setXY(i, pos.getX(i) / 5, pos.getZ(i) / 5); } fg.computeVertexNormals();
  const floor = new THREE.Mesh(fg, M.stone); floor.position.set(cx, 0, cz); floor.receiveShadow = true;
  const shell = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2 + 2, 24, HALF_L * 2 + 2), new THREE.MeshBasicMaterial({ color: '#0b0a10', side: THREE.BackSide })); shell.position.set(cx, base + 6, cz);
  const cols = [], wall = []; for (let z = -HALF_L + 6; z <= HALF_L - 4; z += 14) for (const s of [-1, 1]) { cols.push([cx + s * 17, cz + z]); wall.push([cx + s * (HALF_W - .6), cz + z]); }
  const put = (geo, list, y) => { const im = new THREE.InstancedMesh(geo, M.stone, list.length), m = new THREE.Matrix4(); list.forEach(([x, z], i) => im.setMatrixAt(i, m.makeTranslation(x, groundY(x, z) + y, z))); im.frustumCulled = false; g.add(im); };
  put(new THREE.CylinderGeometry(1.05, 1.25, 13, 10), cols, 6); put(new THREE.BoxGeometry(3.4, 1, 3.4), cols, .4); put(new THREE.BoxGeometry(3, .9, 3), cols, 11.6); put(new THREE.BoxGeometry(2, 14, 5), wall, 6);
  // sarcófagos entre as colunas dão a escala do lugar
  put(new THREE.BoxGeometry(2.2, 1.1, 4.4), wall.filter((_, i) => i % 3 === 1).map(([x, z]) => [x + (x > cx ? -4 : 4), z + 7]), .5);
  torches.length = 0; cols.forEach(([x, z], i) => { if (i % 4 < 2) torches.push(V(x + (x > cx ? -1.5 : 1.5), groundY(x, z) + 3.4, z)); });
  const lit = new THREE.InstancedMesh(new THREE.CircleGeometry(5.5, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(.55, .2, .05), transparent: true, opacity: .4, blending: THREE.AdditiveBlending, depthWrite: false }), torches.length), m = new THREE.Matrix4();
  torches.forEach((t, i) => lit.setMatrixAt(i, m.makeTranslation(t.x, t.y - 3.2, t.z))); lit.frustumCulled = false;
  g.add(floor, shell, lit); g.userData = { cx, cz }; scene.add(g); return g;
}
// chamada depois do dia e da noite: dentro da cripta a névoa é da cripta
export function tickCrypt() {
  if (!online.on || !online.me?.inst) { if (hall) { scene.remove(hall); hall.traverse(o => { if (!o.isMesh) return; o.geometry?.dispose?.(); if (o.material && o.material !== M.stone) o.material.dispose?.(); }); hall = null; } return; }
  hall ??= buildHall(); const { cx, cz } = hall.userData; scene.fog.color.set('#0d0a14'); scene.fog.density = .021;
  player.x = Math.min(cx + HALF_W - 3, Math.max(cx - HALF_W + 3, player.x)); player.z = Math.min(cz + HALF_L - 2, Math.max(cz - HALF_L + 2, player.z));
  for (const c of online.cat.cols) { const q = Math.hypot(player.x - c[0], player.z - c[1]); if (q < 1.9 && q > .01) { player.x = c[0] + (player.x - c[0]) / q * 1.9; player.z = c[1] + (player.z - c[1]) / q * 1.9; } }
  for (const t of torches) if (Math.random() < .5 && distXZ(t, player) < 55) glow.add(t.x + rv(.15), t.y, t.z + rv(.15), rv(.2), rand(1.2, 2.4), rv(.2), rand(.35, .6), .5, .08, [3.4, 1.4, .35], [.7, .12, 0], 1, 0, -1);
}
