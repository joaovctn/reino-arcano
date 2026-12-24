// Os lugares particulares: Cripta, Fornalha e arena. O cenário só existe enquanto o herói está lá dentro.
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
import { decal } from '../fx/classfx.js';
import { fbm } from '../world/noise.js';
// @imports-end
// O servidor decide quem está na cripta (me.inst); aqui é só cenário e a parede que segura o herói.
const HALF_W = 30, HALF_L = 62, RING = 21; let hall = null, gate = null, pulse = 0; const torches = [];
const LOOK = { cripta: ['#0d0a14', .021, [3.4, 1.4, .35]], fornalha: ['#1c0904', .017, [4.2, 1.1, .15]], arena: ['#2a2230', .0075, [3.4, 1.6, .5]] };
// arena: areia em roda, muro baixo, colunas com estandarte e arquibancada na sombra
function buildRing() {
  const c = online.cat.crypt, cx = c[0] - 14, cz = c[1] + 50, g = new THREE.Group(), R = 34;
  const grid = new THREE.PlaneGeometry(R * 2, R * 2, 60, 60).rotateX(-Math.PI / 2), gp = grid.attributes.position;
  for (let i = 0; i < gp.count; i++) { gp.setY(i, groundY(cx + gp.getX(i), cz + gp.getZ(i)) + .06); } { const col = new Float32Array(gp.count * 3); for (let i = 0; i < gp.count; i++) { const k = .75 + .5 * fbm(gp.getX(i) * .22 + 40, gp.getZ(i) * .22 + 40, 3); col.set([.36 * k, .27 * k, .165 * k], i * 3); } grid.setAttribute('color', new THREE.BufferAttribute(col, 3)); } grid.computeVertexNormals(); // areia batida
  const floor = new THREE.Mesh(grid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); floor.position.set(cx, 0, cz); floor.receiveShadow = true; g.add(floor);
  const list = [], banners = []; torches.length = 0; for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, x = cx + Math.cos(a) * (RING + 2.2), z = cz + Math.sin(a) * (RING + 2.2); list.push([x, z, a]); if (i % 4 === 0) torches.push(V(x, groundY(x, z) + 4.6, z)); if (i % 4 === 2) banners.push([x, z, a]); }
  const inst = (geo, mat, arr, y, off = 0) => { const im = new THREE.InstancedMesh(geo, mat, arr.length), o = new THREE.Object3D(); arr.forEach(([x, z, a], i) => { o.position.set(x + Math.cos(a) * off, groundY(x, z) + y, z + Math.sin(a) * off); o.rotation.y = -a; o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.frustumCulled = false; g.add(im); };
  inst(new THREE.BoxGeometry(1.1, 2.6, 5.6), M.stone, list, 1); for (let k = 1; k < 5; k++) inst(new THREE.BoxGeometry(2.6, 2.4 + k * 1.5, 6.4 + k * .7), M.stone, list, .6 + k * .75, k * 2.5);
  inst(new THREE.CylinderGeometry(.55, .7, 6, 8), M.stone, list.filter((_, i) => i % 4 === 0), 1.6); inst(new THREE.BoxGeometry(.12, 5, 2.2), new THREE.MeshStandardMaterial({ color: '#5c141d', roughness: .9 }), banners, 4.4, -.7);
  g.userData = { cx, cz }; scene.add(g); return g;
}
function buildHall(place) {
  if (place === 'arena') return buildRing(); const hot = place === 'fornalha';
  const c = online.cat.crypt, cx = c[0] - 14, cz = c[1] + 50, g = new THREE.Group(), base = groundY(cx, cz);
  const fg = new THREE.PlaneGeometry(HALF_W * 2, HALF_L * 2, 30, 62).rotateX(-Math.PI / 2), pos = fg.attributes.position, uv = fg.attributes.uv; // a laje acompanha o terreno: os pés não afundam
  for (let i = 0; i < pos.count; i++) { pos.setY(i, groundY(cx + pos.getX(i), cz + pos.getZ(i)) + .05); uv.setXY(i, pos.getX(i) / 5, pos.getZ(i) / 5); } fg.computeVertexNormals();
  const floor = new THREE.Mesh(fg, M.stone); floor.position.set(cx, 0, cz); floor.receiveShadow = true;
  const shell = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2 + 2, 24, HALF_L * 2 + 2), new THREE.MeshBasicMaterial({ color: hot ? '#160604' : '#0b0a10', side: THREE.BackSide })); shell.position.set(cx, base + 6, cz);
  const cols = [], wall = []; for (let z = -HALF_L + 6; z <= HALF_L - 4; z += 14) for (const s of [-1, 1]) { cols.push([cx + s * 17, cz + z]); wall.push([cx + s * (HALF_W - .6), cz + z]); }
  const put = (geo, list, y) => { const im = new THREE.InstancedMesh(geo, M.stone, list.length), m = new THREE.Matrix4(); list.forEach(([x, z], i) => im.setMatrixAt(i, m.makeTranslation(x, groundY(x, z) + y, z))); im.frustumCulled = false; g.add(im); };
  put(new THREE.CylinderGeometry(1.05, 1.25, 13, 10), cols, 6); put(new THREE.BoxGeometry(3.4, 1, 3.4), cols, .4); put(new THREE.BoxGeometry(3, .9, 3), cols, 11.6); put(new THREE.BoxGeometry(2, 14, 5), wall, 6);
  // sarcófagos entre as colunas dão a escala do lugar
  put(new THREE.BoxGeometry(2.2, 1.1, 4.4), wall.filter((_, i) => i % 3 === 1).map(([x, z]) => [x + (x > cx ? -4 : 4), z + 7]), .5);
  torches.length = 0; cols.forEach(([x, z], i) => { if (i % 4 < 2) torches.push(V(x + (x > cx ? -1.5 : 1.5), groundY(x, z) + 3.4, z)); });
  const lit = new THREE.InstancedMesh(new THREE.CircleGeometry(5.5, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(hot ? .9 : .55, hot ? .22 : .2, .05), transparent: true, opacity: hot ? .55 : .4, blending: THREE.AdditiveBlending, depthWrite: false }), torches.length), m = new THREE.Matrix4();
  torches.forEach((t, i) => lit.setMatrixAt(i, m.makeTranslation(t.x, t.y - 3.2, t.z))); lit.frustumCulled = false;
  if (hot) for (const s of [-1, 1]) { // rios de metal derretido ao longo das paredes
    const lg = new THREE.PlaneGeometry(6, HALF_L * 2, 1, 40).rotateX(-Math.PI / 2), lp = lg.attributes.position; for (let i = 0; i < lp.count; i++) lp.setY(i, groundY(cx + s * 24 + lp.getX(i), cz + lp.getZ(i)) + .12);
    const lava = new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, .42, .06) })); lava.position.set(cx + s * 24, 0, cz); g.add(lava);
  }
  g.add(floor, shell, lit); g.userData = { cx, cz }; scene.add(g); return g;
}
function dropHall() { if (!hall) return; scene.remove(hall); hall.traverse(o => { if (!o.isMesh) return; o.geometry?.dispose?.(); if (o.material && o.material !== M.stone) o.material.dispose?.(); }); hall = gate = null; }
// grade da Fornalha: a mesma linha que o servidor não deixa passar
function showGate(z) {
  if (!z) { if (gate) { hall.remove(gate); gate.geometry.dispose(); gate.material.dispose(); gate = null; } return; }
  if (!gate) { const { cx } = hall.userData; gate = new THREE.InstancedMesh(new THREE.BoxGeometry(.35, 9, .35), new THREE.MeshStandardMaterial({ color: '#2a2320', emissive: '#ff5a1a', emissiveIntensity: .55, metalness: .7, roughness: .5 }), 34); const m = new THREE.Matrix4(); for (let i = 0; i < 34; i++) gate.setMatrixAt(i, m.makeTranslation(cx - 28 + i * 1.7, 0, 0)); gate.frustumCulled = false; hall.add(gate); }
  gate.position.set(0, groundY(hall.userData.cx, z) + 3.5, z);
}
// chamada depois do dia e da noite: lá dentro a névoa é a do lugar
export function tickCrypt(dt = 0) {
  const place = online.on && online.me?.inst ? online.me.place || 'cripta' : ''; if (hall && hall.userData.place !== place) dropHall(); if (!place) return;
  if (!hall) { hall = buildHall(place); hall.userData.place = place; } const { cx, cz } = hall.userData, [fog, dens, flame] = LOOK[place] || LOOK.cripta, r = online.run; scene.fog.color.set(fog); scene.fog.density = dens;
  if (place === 'arena') { const q = Math.hypot(player.x - cx, player.z - cz); if (q > RING) { player.x = cx + (player.x - cx) / q * RING; player.z = cz + (player.z - cz) / q * RING; } if (online.arena?.s === 0) player.rooted = .15; }
  else {
    const maxZ = r?.gate ? Math.min(cz + HALF_L - 2, r.gate - .8) : cz + HALF_L - 2; player.x = Math.min(cx + HALF_W - 3, Math.max(cx - HALF_W + 3, player.x)); player.z = Math.min(maxZ, Math.max(cz - HALF_L + 2, player.z)); showGate(r?.gate || 0);
    for (const c of online.cat.cols) { const q = Math.hypot(player.x - c[0], player.z - c[1]); if (q < 1.9 && q > .01) { player.x = c[0] + (player.x - c[0]) / q * 1.9; player.z = c[1] + (player.z - c[1]) / q * 1.9; } }
    if (r?.seals?.length && (pulse -= dt) <= 0) { pulse = .55; for (const [x, z, on] of r.seals) { const p = V(x, 0, z); decal('rune', p, 2.8, .75, on ? '#4ade80' : '#ff8a3a'); if (!on) glow.add(x, groundY(x, z) + .3, z, 0, 2.2, 0, 1.2, .3, .05, [3, 1.2, .3], [.4, .1, 0], 1, 0, 0); } }
  }
  for (const t of torches) if (Math.random() < .5 && distXZ(t, player) < 55) glow.add(t.x + rv(.15), t.y, t.z + rv(.15), rv(.2), rand(1.2, 2.4), rv(.2), rand(.35, .6), .5, .08, flame, [.7, .12, 0], 1, 0, -1);
}
