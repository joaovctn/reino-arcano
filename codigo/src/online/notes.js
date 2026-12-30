// Recados fincados no mundo: um marco de pedras com uma luz. Só você e seus amigos veem (o servidor escolhe, Zone.Notes.cs).
// @imports-begin
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundY } from '../world/buildings.js';
import { scene } from '../core/engine.js';
import { online } from './state.js';
import { player } from '../state.js';
import { toast } from '../meta/achievements.js';
import { tr } from '../ui/i18n.js';
import { feed } from './ui.js';
import { sound } from '../core/audio.js';
// @imports-end
// Chegou a 5 m, o recado aparece na tela uma vez; afastou e voltou, aparece de novo.
let list = [], shown = new Set();
const marks = new Map();
const stone = new THREE.MeshStandardMaterial({ color: '#6b6a72', roughness: .95 }), lampMine = new THREE.MeshBasicMaterial({ color: '#fde68a' }), lampPal = new THREE.MeshBasicMaterial({ color: '#7dd3fc' });
let cairn = null, lamp = null;
function geos() {
  if (cairn) return; const part = (g, x, y, z, r) => { g.rotateY(r); g.translate(x, y, z); return g.toNonIndexed(); };
  cairn = mergeGeometries([part(new THREE.DodecahedronGeometry(.34), 0, .26, 0, .3), part(new THREE.DodecahedronGeometry(.26), .04, .7, .02, 1.1), part(new THREE.DodecahedronGeometry(.18), -.02, 1.02, 0, 2), part(new THREE.CylinderGeometry(.02, .02, .7, 5), 0, 1.5, 0, 0)]);
  lamp = new THREE.OctahedronGeometry(.13);
}
function put(n) {
  geos(); const g = new THREE.Group(), y = groundY(n.x, n.z); g.add(new THREE.Mesh(cairn, stone)); const l = new THREE.Mesh(lamp, n.mine ? lampMine : lampPal); l.position.y = 1.95; g.add(l); g.userData.lamp = l;
  g.position.set(n.x, y, n.z); scene.add(g); marks.set(n.id, g);
}
/** A lista que o servidor mandou: [id, nome, x, z, texto, meu?, dias que faltam] */
export function onNotes(rows) {
  list = (rows || []).map(([id, name, x, z, text, mine, days]) => ({ id, name, x, z, text, mine: !!mine, days }));
  for (const [id, g] of marks) if (!list.some(n => n.id === id)) { scene.remove(g); marks.delete(id); shown.delete(id); }
  for (const n of list) if (!marks.has(n.id)) put(n);
}
export const notesList = () => list;
export function notesFrame(now) {
  if (!list.length) return; const far = online.me?.inst;
  for (const n of list) {
    const g = marks.get(n.id); if (!g) continue; g.visible = !far; if (far) continue; const d = Math.hypot(n.x - player.x, n.z - player.z);
    g.userData.lamp.position.y = 1.95 + Math.sin(now / 500 + n.id) * .07; g.userData.lamp.rotation.y = now / 700;
    if (d < 5 && !shown.has(n.id)) { shown.add(n.id); if (!n.mine) { toast(`📜 ${tr('Recado de')} ${n.name}`, n.text); feed(`📜 ${n.name}: ${n.text}`); sound.perk?.(); } else feed(`📜 ${tr('Seu recado')}: ${n.text}`); }
    else if (d > 12) shown.delete(n.id);
  }
}
export function clearNotes() { for (const g of marks.values()) scene.remove(g); marks.clear(); list = []; shown = new Set(); }
