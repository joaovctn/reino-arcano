// Os lugares particulares: Cripta, Fornalha e arena. O cenário só existe enquanto o herói está lá dentro.
// @imports-begin
import * as THREE from 'three';
import { online } from './state.js';
import { groundY } from '../world/buildings.js';
import { Kit, M } from '../core/materials.js';
import { V, distXZ } from '../core/util.js';
import { scene } from '../core/engine.js';
import { player } from '../state.js';
import { glow } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { decal } from '../fx/classfx.js';
import { fbm } from '../world/noise.js';
import { stumps } from './swamp.js';
import { buildCarcass, leaveCarcass, tickCarcass } from './carcass.js';
import { buildVale, tickValeScene } from './vale.js';
import { buildHome, leaveHome, tickHomeRoom } from './home.js';
// @imports-end
// O servidor decide quem está na cripta (me.inst); aqui é só cenário e a parede que segura o herói.
const HALF_W = 30, HALF_L = 62, RING = 21; let hall = null, gate = null, pulse = 0; const torches = [];
const LOOK = { cripta: ['#0d0a14', .021, [3.4, 1.4, .35]], fornalha: ['#1c0904', .017, [4.2, 1.1, .15]], catedral: ['#04141a', .026, [.5, 2.4, 2.9]], raide: ['#2a0e10', .012, [3.6, .7, .3]], desafio: ['#1a1626', .017, [2.6, 1.6, 3.2]], vale: ['#5a4a4e', .0085, [2.6, 1.2, .5]], casa: ['#1a120c', .002, [3, 1.6, .6]], carcaca: ['#1f0c0b', .0125, [2.4, .5, .3]], raiz: ['#172a12', .021, [.9, 2.4, .5]], trono: ['#1c2033', .015, [1.5, 1.9, 3]], arena: ['#2a2230', .0075, [3.4, 1.6, .5]] };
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
const ALTARS = c => [[c[0] - 25, c[1] + 93], [c[0] - 3, c[1] + 93], [c[0] - 14, c[1] + 107]]; // os mesmos do servidor (Zone.Cathedral.cs)
function buildHall(place) {
  if (place === 'arena') return buildRing(); if (place === 'vale' || place === 'casa') { const c = online.cat.crypt, x = c[0] - 14, z = c[1] + 50, g = (place === 'vale' ? buildVale : buildHome)(x, z, torches); g.userData = { cx: x, cz: z, look: place === 'casa' ? homeLook() : '' }; return g; } if (place === 'carcaca') { const c = online.cat.crypt, x = c[0] - 14, z = c[1] + 50, g = buildCarcass(x, z, torches); g.userData = { cx: x, cz: z }; return g; } const hot = place === 'fornalha', sea = place === 'catedral', bog = place === 'raiz', king = place === 'trono', maw = place === 'raide';
  const c = online.cat.crypt, cx = c[0] - 14, cz = c[1] + 50, g = new THREE.Group(), base = groundY(cx, cz);
  const fg = new THREE.PlaneGeometry(HALF_W * 2, HALF_L * 2, 30, 62).rotateX(-Math.PI / 2), pos = fg.attributes.position, uv = fg.attributes.uv; // a laje acompanha o terreno: os pés não afundam
  for (let i = 0; i < pos.count; i++) { pos.setY(i, groundY(cx + pos.getX(i), cz + pos.getZ(i)) + .05); uv.setXY(i, pos.getX(i) / 5, pos.getZ(i) / 5); } fg.computeVertexNormals();
  const floor = new THREE.Mesh(fg, M.stone); floor.position.set(cx, 0, cz); floor.receiveShadow = true;
  const shell = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2 + 2, 24, HALF_L * 2 + 2), new THREE.MeshBasicMaterial({ color: hot ? '#160604' : maw ? '#1c080a' : bog ? '#101d0d' : king ? '#141726' : sea ? '#041218' : '#0b0a10', side: THREE.BackSide })); shell.position.set(cx, base + 6, cz);
  const cols = [], wall = []; for (let z = -HALF_L + 6; z <= HALF_L - 4; z += 14) for (const s of [-1, 1]) { cols.push([cx + s * 17, cz + z]); wall.push([cx + s * (HALF_W - .6), cz + z]); }
  const put = (geo, list, y) => { const im = new THREE.InstancedMesh(geo, M.stone, list.length), m = new THREE.Matrix4(); list.forEach(([x, z], i) => im.setMatrixAt(i, m.makeTranslation(x, groundY(x, z) + y, z))); im.frustumCulled = false; g.add(im); };
  put(new THREE.CylinderGeometry(1.05, 1.25, 13, 10), cols, 6); put(new THREE.BoxGeometry(3.4, 1, 3.4), cols, .4); put(new THREE.BoxGeometry(3, .9, 3), cols, 11.6); put(new THREE.BoxGeometry(2, 14, 5), wall, 6);
  // sarcófagos entre as colunas dão a escala do lugar
  put(new THREE.BoxGeometry(2.2, 1.1, 4.4), wall.filter((_, i) => i % 3 === 1).map(([x, z]) => [x + (x > cx ? -4 : 4), z + 7]), .5);
  torches.length = 0; cols.forEach(([x, z], i) => { if (i % 4 < 2) torches.push(V(x + (x > cx ? -1.5 : 1.5), groundY(x, z) + 3.4, z)); });
  const lit = new THREE.InstancedMesh(new THREE.CircleGeometry(5.5, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: maw ? new THREE.Color(.95, .12, .06) : bog ? new THREE.Color(.25, .6, .12) : king ? new THREE.Color(.3, .42, .8) : sea ? new THREE.Color(.1, .62, .74) : new THREE.Color(hot ? .9 : .55, hot ? .22 : .2, .05), transparent: true, opacity: hot ? .55 : .4, blending: THREE.AdditiveBlending, depthWrite: false }), torches.length), m = new THREE.Matrix4();
  torches.forEach((t, i) => lit.setMatrixAt(i, m.makeTranslation(t.x, t.y - 3.2, t.z))); lit.frustumCulled = false;
  if (hot) for (const s of [-1, 1]) { // rios de metal derretido ao longo das paredes
    const lg = new THREE.PlaneGeometry(6, HALF_L * 2, 1, 40).rotateX(-Math.PI / 2), lp = lg.attributes.position; for (let i = 0; i < lp.count; i++) lp.setY(i, groundY(cx + s * 24 + lp.getX(i), cz + lp.getZ(i)) + .12);
    const lava = new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, .42, .06) })); lava.position.set(cx + s * 24, 0, cz); g.add(lava);
  }
  if (sea) { // água rasa, sinos caídos, bancos virados e os três altares do fundo
    const wg = new THREE.PlaneGeometry(HALF_W * 2, HALF_L * 2, 12, 24).rotateX(-Math.PI / 2), wp = wg.attributes.position; for (let i = 0; i < wp.count; i++) wp.setY(i, groundY(cx + wp.getX(i), cz + wp.getZ(i)) + .1); const water = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: '#0d3a44', transparent: true, opacity: .42, roughness: .12, metalness: .55, depthWrite: false })); water.position.set(cx, 0, cz); g.add(water);
    const bg = new THREE.LatheGeometry([[0, 2.2], [.5, 2.15], [.85, 1.7], [1, .9], [1.3, .25], [1.55, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 18), bm = new THREE.MeshStandardMaterial({ color: '#4f5b4a', metalness: .75, roughness: .5, side: THREE.DoubleSide }); for (const [x, z, s, rz] of [[-21, -30, 1.3, 1.2], [20, -4, 1, 1.75], [-22, 26, 1.6, 1.35]]) { const b = new THREE.Mesh(bg, bm); b.position.set(cx + x, groundY(cx + x, cz + z) + s * .9, cz + z); b.scale.setScalar(s); b.rotation.set(.2, x, rz); g.add(b); }
    const kit = new Kit(); for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, x = cx + s * (8 + i % 3), z = cz - 44 + i * 5.4; kit.add(new THREE.BoxGeometry(4.6, .22, .8), M.wood, x, groundY(x, z) + (i % 3 ? .55 : .25), z, i % 3 ? 0 : .9, s * .12 + i * .07, i % 4 ? 0 : .22); kit.add(new THREE.BoxGeometry(4.6, .9, .14), M.wood, x, groundY(x, z) + (i % 3 ? 1 : .3), z + .4, i % 3 ? 0 : 1.2, s * .12 + i * .07, i % 4 ? 0 : .22); }
    for (const [x, z] of ALTARS(c)) { const y = groundY(x, z); kit.add(new THREE.CylinderGeometry(1.9, 2.3, .4, 10), M.stone, x, y + .15, z); kit.add(new THREE.CylinderGeometry(.22, .3, 1.5, 8), M.stone, x, y + .95, z); } g.add(kit.build());
    const big = new THREE.Mesh(bg, bm); big.scale.setScalar(4.2); big.position.set(cx, base + 13, cz + 55); g.add(big); g.userData0 = big;
  }
  if (bog || king) { const kit = new Kit(), H = (x, z) => groundY(cx + x, cz + z);
    if (bog) { // raízes que atravessaram o teto e água parada
      const wg = new THREE.PlaneGeometry(HALF_W * 2, HALF_L * 2, 12, 24).rotateX(-Math.PI / 2), wp = wg.attributes.position; for (let i = 0; i < wp.count; i++) wp.setY(i, groundY(cx + wp.getX(i), cz + wp.getZ(i)) + .1); const w = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: '#2a3a14', transparent: true, opacity: .5, roughness: .1, metalness: .4, depthWrite: false })); w.position.set(cx, 0, cz); g.add(w);
      for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, z = -54 + i * 7, a = V(cx + s * 29, H(s * 29, z) + 13, cz + z), e = V(cx + s * (9 + i * 5 % 9), H(s * 12, z + 6) - .4, cz + z + 6 - i % 5 * 3), m = a.clone().lerp(e, .5).add(V(s * -2, 2.5 - i % 3, i % 4 - 2)); g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, m, e]), 14, .32 + i % 3 * .16, 7), M.bark)); }
    } else { // sala do trono: tapete gasto, estandartes sem brasão, mesas viradas e o trono no fundo
      const cg = new THREE.PlaneGeometry(6.4, HALF_L * 2 - 8, 2, 50).rotateX(-Math.PI / 2), cp = cg.attributes.position; for (let i = 0; i < cp.count; i++) cp.setY(i, groundY(cx + cp.getX(i), cz + cp.getZ(i)) + .09); const c2 = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: '#3a1218', roughness: 1 })); c2.position.set(cx, 0, cz); g.add(c2); const y = H(0, 52);
      for (let i = 0; i < 4; i++) kit.add(new THREE.BoxGeometry(17 - i * 3, .6, 9 - i * 1.6), M.stone, cx, y + .3 + i * .55, cz + 55); kit.add(new THREE.BoxGeometry(3.4, 1, 3), M.dark, cx, y + 2.6, cz + 56); kit.add(new THREE.BoxGeometry(3.4, 8.4, .8), M.dark, cx, y + 6.4, cz + 57.3); for (const s of [-1, 1]) { kit.add(new THREE.BoxGeometry(.7, 1.6, 2.6), M.dark, cx + s * 1.6, y + 3.6, cz + 56); kit.add(new THREE.ConeGeometry(.5, 3.4, 4), M.dark, cx + s * 1.4, y + 12, cz + 57.3); } kit.add(new THREE.ConeGeometry(.6, 5, 4), M.dark, cx, y + 12.6, cz + 57.3);
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) kit.add(new THREE.BoxGeometry(2.6, 6.4 - i % 3, .07), M.roof, cx + s * 17, H(s * 17, -48 + i * 17) + 8.6, cz - 48 + i * 17 + 1.4, 0, 0, (i % 3 - 1) * .03);
    } g.add(kit.build()); }
  if (maw) { // montes de coroas e ossos, correntes do teto e a boca no fundo da sala
    const gold = new THREE.MeshStandardMaterial({ color: '#b8862a', metalness: .95, roughness: .3 }), crown = new THREE.InstancedMesh(new THREE.CylinderGeometry(.42, .34, .34, 9, 1, true), gold, 150), o = new THREE.Object3D(); gold.side = THREE.DoubleSide; let k = 0;
    for (let i = 0; i < 150; i++) { const s = i % 2 ? 1 : -1, z = -52 + Math.floor(i / 15) * 11.4, r = rv(3.4), q = rv(3), x = s * 23 + r, h = Math.max(0, 1.9 - Math.hypot(r, q) * .55); o.position.set(cx + x, groundY(cx + x, cz + z + q) + h + .12, cz + z + q); o.rotation.set(rv(1.4), rv(3), rv(1.4)); o.scale.setScalar(rand(.7, 1.3)); o.updateMatrix(); crown.setMatrixAt(k++, o.matrix); } crown.frustumCulled = false; g.add(crown);
    const kit = new Kit(); for (let i = 0; i < 10; i++) { const s = i % 2 ? 1 : -1, z = -52 + i * 11.4; kit.add(new THREE.SphereGeometry(3, 10, 6).scale(1, .5, 1), M.dark, cx + s * 23, groundY(cx + s * 23, cz + z), cz + z); for (let c = 0; c < 9; c++) kit.add(new THREE.TorusGeometry(.42, .13, 5, 9), M.dark, cx + s * (10 + i % 3 * 2), base + 17 - c * .72, cz + z - 4, 0, c % 2 ? 1.57 : 0, 0); }
    for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI, u = i % 2 ? 1 : .8; for (const d of [-1, 1]) kit.add(new THREE.ConeGeometry(.75 * u, 4.6 * u, 6), M.rock, cx + Math.cos(a) * 19 * (i % 2 ? 1 : .96), base + 7 + d * (Math.sin(a) * 8.4 + 1), cz + 59, 0, 0, d < 0 ? 0 : Math.PI); } g.add(kit.build());
    const pit = new THREE.Mesh(new THREE.CircleGeometry(17.5, 40).scale(1, .5, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, .16, .06) })); pit.position.set(cx, base + 7.4, cz + 61.2); pit.rotation.y = Math.PI; g.add(pit); }
  g.add(floor, shell, lit); g.userData = { cx, cz, bell: g.userData0 }; scene.add(g); return g;
}
const homeLook = () => { const h = online.me?.house; return h ? `${h.tier}|${h.theme}|${h.trophies.join()}` : ''; }; // cresceu, mudou de cor ou ganhou troféu: monta de novo
function dropHall() { if (!hall) return; if (hall.userData.place === 'carcaca') leaveCarcass(); else if (hall.userData.place === 'casa') leaveHome(); scene.remove(hall); hall.traverse(o => { if (!o.isMesh) return; o.geometry?.dispose?.(); if (o.material && o.material !== M.stone) o.material.dispose?.(); }); hall = gate = null; }
// grade da Fornalha: a mesma linha que o servidor não deixa passar
function showGate(z) {
  if (!z) { if (gate) { hall.remove(gate); gate.geometry.dispose(); gate.material.dispose(); gate = null; } return; }
  if (!gate) { const { cx, place } = hall.userData, bony = place === 'carcaca'; gate = new THREE.InstancedMesh(bony ? new THREE.ConeGeometry(.75, 11, 7) : new THREE.BoxGeometry(.35, 9, .35), bony ? new THREE.MeshStandardMaterial({ color: '#d8caa8', emissive: '#4a0a08', emissiveIntensity: .5, roughness: .55 }) : new THREE.MeshStandardMaterial({ color: '#2a2320', emissive: '#ff5a1a', emissiveIntensity: .55, metalness: .7, roughness: .5 }), 34); const m = new THREE.Matrix4(); for (let i = 0; i < 34; i++) { m.makeTranslation(cx - 28 + i * 1.7, 0, 0); if (bony) m.multiply(new THREE.Matrix4().compose(V(0, (i * 7 % 5) * .22 - .5, (i % 2) * .5), new THREE.Quaternion().setFromEuler(new THREE.Euler((i * 13 % 7 - 3) * .04, i, (i * 5 % 9 - 4) * .035)), V(.8 + (i * 3 % 4) * .16, .72 + (i * 11 % 6) * .09, .8 + (i * 3 % 4) * .16))); gate.setMatrixAt(i, m); } gate.frustumCulled = false; hall.add(gate); }
  gate.position.set(0, groundY(hall.userData.cx, z) + 3.5, z);
}
// círios: apagados soltam só fumaça; com alguém perto a chama cresce; acesos, iluminam o chão. O sino do teto balança antes de tocar
function candles(r, dt) {
  const al = online.altar && online.altar.until > performance.now() ? online.altar : null, b = hall.userData.bell; if (b) b.rotation.z = al ? Math.sin(performance.now() / 260) * .5 : b.rotation.z * .97;
  if ((pulse -= dt) <= 0) { pulse = .4; for (const [x, z, on] of r?.seals || []) decal('rune', V(x, 0, z), 2.9, .55, on ? '#5cffc0' : '#e8c98a'); }
  for (const [x, z, on, k] of r?.seals || []) { const y = groundY(x, z) + 1.4, f = on ? 1 : k; if (f > .03 && Math.random() < .5 + f * .5) glow.add(x + rv(.1), y, z + rv(.1), rv(.2), 1 + 2 * f, rv(.2), .3 + .4 * f, .3 + .5 * f, .06, [2.6, 1.9, .8], [.6, .2, 0], 1, 0, -1); else if (Math.random() < .08) glow.add(x, y, z, 0, .7, 0, 1, .2, .3, [.35, .4, .4], [0, 0, 0], .5, 0, 0); }
  if (al && Math.random() < .9) glow.add(al.x + rv(3), groundY(al.x, al.z) + rand(.2, 3), al.z + rv(3), 0, 1.6, 0, .8, .22, .04, [.7, 3, 2.1], [0, .5, .4], 1, 0, 0);
}
// chamada depois do dia e da noite: lá dentro a névoa é a do lugar
export function tickCrypt(dt = 0) {
  const place = online.on && online.me?.inst ? online.me.place || 'cripta' : ''; if (hall && (hall.userData.place !== place || place === 'casa' && hall.userData.look !== homeLook())) dropHall(); if (!place) return;
  if (!hall) { hall = buildHall(place); hall.userData.place = place; } const { cx, cz } = hall.userData, [fog, dens, flame] = LOOK[place] || LOOK.cripta, r = online.run; scene.fog.color.set(fog); scene.fog.density = dens;
  if (place === 'vale') tickValeScene(dt, cx, cz); else if (place === 'casa') tickHomeRoom(dt, cx, cz);
  else if (place === 'arena') { const q = Math.hypot(player.x - cx, player.z - cz); if (q > RING) { player.x = cx + (player.x - cx) / q * RING; player.z = cz + (player.z - cz) / q * RING; } if (online.arena?.s === 0) player.rooted = .15; }
  else {
    const maxZ = r?.gate ? Math.min(cz + HALF_L - 2, r.gate - .8) : cz + HALF_L - 2; player.x = Math.min(cx + HALF_W - 3, Math.max(cx - HALF_W + 3, player.x)); player.z = Math.min(maxZ, Math.max(cz - HALF_L + 2, player.z)); showGate(r?.gate || 0);
    for (const c of online.cat.cols) { const q = Math.hypot(player.x - c[0], player.z - c[1]); if (q < 1.9 && q > .01) { player.x = c[0] + (player.x - c[0]) / q * 1.9; player.z = c[1] + (player.z - c[1]) / q * 1.9; } }
    if (place === 'carcaca') tickCarcass(dt); else if (place === 'catedral') candles(r, dt); else if (place === 'raiz') stumps(r, dt);
    else if (r?.seals?.length && (pulse -= dt) <= 0) { pulse = .55; for (const [x, z, on] of r.seals) { const p = V(x, 0, z); decal('rune', p, 2.8, .75, on ? '#4ade80' : '#ff8a3a'); if (!on) glow.add(x, groundY(x, z) + .3, z, 0, 2.2, 0, 1.2, .3, .05, [3, 1.2, .3], [.4, .1, 0], 1, 0, 0); } }
  }
  for (const t of torches) if (Math.random() < .5 && distXZ(t, player) < 55) glow.add(t.x + rv(.15), t.y, t.z + rv(.15), rv(.2), rand(1.2, 2.4), rv(.2), rand(.35, .6), .5, .08, flame, [.7, .12, 0], 1, 0, -1);
}
