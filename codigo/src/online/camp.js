// Fogueiras de acampamento (o servidor decide tudo, Zone.Camp.cs): lenha, chama e brasas. Perto dela, fora de combate, a vida volta.
// @imports-begin
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene } from '../core/engine.js';
import { groundY } from '../world/buildings.js';
import { online } from './state.js';
import { player } from '../state.js';
import { glow } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
// @imports-end
// Uma fogueira = 2 desenhos (lenha e chama) e umas brasas: cabe no celular.
const fires = new Map(); let rows = [];
const wood = new THREE.MeshStandardMaterial({ color: '#3b2a1c', roughness: .95 }), flameMat = new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: .85, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
let logs = null, flame = null;
function geos() {
  if (logs) return; const parts = []; for (let i = 0; i < 4; i++) { const g = new THREE.CylinderGeometry(.09, .1, 1.1, 6); g.rotateZ(Math.PI / 2 - .35); g.rotateY(i * Math.PI / 2 + .4); g.translate(0, .22, 0); parts.push(g.toNonIndexed()); }
  for (let i = 0; i < 7; i++) { const g = new THREE.DodecahedronGeometry(.16); g.translate(Math.cos(i * .9) * .75, .1, Math.sin(i * .9) * .75); parts.push(g.toNonIndexed()); }
  logs = mergeGeometries(parts); flame = mergeGeometries([new THREE.ConeGeometry(.34, 1.1, 7).translate(0, .75, 0).toNonIndexed(), new THREE.ConeGeometry(.2, .75, 6).translate(.08, .7, .05).toNonIndexed()]);
}
/** [dono, x, z, segundos que faltam, serve de volta para mim?] */
export function onCamps(list) {
  geos(); rows = (list || []).map(([id, x, z, left, mine]) => ({ id, x, z, until: performance.now() / 1000 + left, mine: !!mine }));
  for (const [id, f] of fires) if (!rows.some(r => r.id === id && r.x === f.x && r.z === f.z)) { scene.remove(f.g); fires.delete(id); }
  for (const r of rows) if (!fires.has(r.id)) { const g = new THREE.Group(), fl = new THREE.Mesh(flame, flameMat); g.add(new THREE.Mesh(logs, wood), fl); g.position.set(r.x, groundY(r.x, r.z), r.z); scene.add(g); fires.set(r.id, { g, fl, x: r.x, z: r.z }); }
}
export function campFrame(now, dt) {
  if (!fires.size) return; const t = now / 1000;
  for (const [id, f] of fires) {
    const r = rows.find(q => q.id === id); if (!r || r.until < performance.now() / 1000 || online.me?.inst) { f.g.visible = false; continue; } f.g.visible = true;
    const d = Math.hypot(f.x - player.x, f.z - player.z); if (d > 90) continue;
    f.fl.scale.set(1 + Math.sin(t * 11 + id) * .12, 1 + Math.sin(t * 7.3 + id) * .22, 1 + Math.cos(t * 9 + id) * .12); f.fl.rotation.y = t * 1.3;
    if (d < 45 && Math.random() < dt * 14) glow.add(f.x + rv(.25), f.g.position.y + rand(.5, 1.1), f.z + rv(.25), rv(.4), rand(1.2, 2.6), rv(.4), rand(.5, 1), .16, .03, [4, 1.8, .4], [.6, .1, 0], 1, 1, 0);
  }
}
/** A fogueira mais perto onde eu posso renascer (ou null). */
export function campBack() { let best = null, bd = 250; const now = performance.now() / 1000; for (const r of rows) if (r.mine && r.until > now) { const d = Math.hypot(r.x - player.x, r.z - player.z); if (d < bd) { bd = d; best = { ...r, d: Math.round(d) }; } } return best; }
export const campState = () => ({ fires: [...fires.keys()], rows });
/** A MINHA fogueira acesa (ou null), com a distância até mim: é nela que se guarda o que está em risco (risk.js). */
export function ownCamp() { const now = performance.now() / 1000, r = rows.find(q => q.id === online.pid && q.until > now); return r ? { ...r, d: Math.hypot(r.x - player.x, r.z - player.z) } : null; }
export function clearCamps() { for (const f of fires.values()) scene.remove(f.g); fires.clear(); rows = []; }
