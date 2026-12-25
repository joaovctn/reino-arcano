// Segredos do mapa: uma lápide partida com uma chama fraca. Só aparece perto, e nenhum mapa marca antes de você achar.
// @imports-begin
import * as THREE from 'three';
import { online } from '../online/state.js';
import { meta, saveMeta } from '../meta/talents.js';
import { Kit, M } from '../core/materials.js';
import { groundY } from './buildings.js';
import { scene } from '../core/engine.js';
import { SECRETS, SECRET_NEAR, SECRET_R, secretGold, secretNear } from './secrets_calc.js';
import { V } from '../core/util.js';
import { beam } from '../fx/spellfx.js';
import { decal } from '../fx/classfx.js';
import { sound } from '../core/audio.js';
import { toast } from '../meta/achievements.js';
import { banner } from '../ui/hud.js';
import { S, player } from '../state.js';
import { glow } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { addXp, lvl } from '../meta/progress.js';
// @imports-end
// No mundo online quem confere a distância e paga é o servidor; aqui é só o desenho e o texto.
const props = new Map(); let hint = '', T = 0;
export const foundSecrets = () => online.on ? online.me?.secrets || [] : (meta.found ||= []);
function prop(s) {
  const g = new THREE.Group(), k = new Kit(); k.add(new THREE.CylinderGeometry(1, 1.25, .28, 9), M.stone, 0, .1, 0); k.add(new THREE.BoxGeometry(.8, 1.25, .2), M.stone, .05, .8, 0, .06, .1, -.09); k.add(new THREE.BoxGeometry(.5, .42, .2), M.stone, -.72, .3, .5, .5, .7, 1.2); k.add(new THREE.CylinderGeometry(.09, .13, .2, 7), M.dark, .55, .34, .62); g.add(k.build());
  const rune = new THREE.Mesh(new THREE.RingGeometry(.15, .21, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.15, .4), transparent: true, side: THREE.DoubleSide })); rune.position.set(.07, .95, .13); rune.rotation.x = -.06; g.add(rune); g.userData.rune = rune;
  g.position.set(s.x, groundY(s.x, s.z), s.z); g.rotation.y = s.x * .7 % 6.28; scene.add(g); return g;
}
function drop(id) { const g = props.get(id); scene.remove(g); g.userData.rune.material.dispose(); g.traverse(o => o.isMesh && o.geometry.dispose()); props.delete(id); }
export function secretFound(id) {
  const s = SECRETS.find(q => q.id === id); if (!s) return; const n = foundSecrets().length + (online.on && !foundSecrets().includes(id) ? 1 : 0), p = V(s.x, groundY(s.x, s.z), s.z); beam(p, [2.4, 1.8, .7], 18, 1.4, 1); decal('rune', p, 3, 3, '#e5b94c'); sound.perk?.(); sound.banner?.(); toast(`🗝️ ${s.name}`, s.text); banner(`🗝️ Segredo encontrado · ${n} de ${SECRETS.length}`, 3.4);
}
export function tickSecrets(dt) {
  const live = S.playing && !S.dungeon && !S.paused && (S.mode === 'mmorpg' || online.on) && !online.me?.inst; if (!live) { for (const id of [...props.keys()]) drop(id); hint = ''; return; }
  if (Math.random() < dt * 9) for (const [id, g] of props) if (!foundSecrets().includes(id)) glow.add(g.position.x + .55 + rv(.05), g.position.y + .5, g.position.z + .62, 0, rand(.5, 1), 0, rand(.5, .9), .3, .05, [2.6, 1.6, .4], [.6, .15, 0], 1, 0, 0);
  if ((T -= dt) > 0) return; T = .4; const found = foundSecrets();
  for (const s of SECRETS) { const d = Math.hypot(s.x - player.x, s.z - player.z); if (d < 110 && !props.has(s.id)) props.set(s.id, prop(s)); else if (d > 135 && props.has(s.id)) drop(s.id); if (props.has(s.id)) props.get(s.id).userData.rune.material.opacity = found.includes(s.id) ? .15 : 1; }
  const q = secretNear(player.x, player.z, found); if (!q) return; if (q.d < SECRET_NEAR && hint !== q.s.id) { hint = q.s.id; banner('🗝️ Algo aqui não está no mapa…', 2.4); } else if (q.d > 70 && hint === q.s.id) hint = '';
  if (online.on || q.d > SECRET_R || player.jump > 3 || player.fly > 3) return; const g = secretGold(lvl.level || 1); found.push(q.s.id); meta.gold = (meta.gold || 0) + g; meta.essence = (meta.essence || 0) + 3 + (found.length === SECRETS.length ? 25 : 0); addXp(40 + (lvl.level || 1) * 12); saveMeta(); secretFound(q.s.id);
}
// painel: a pista de cada lugar; quem já achou lê a história e o lugar no mapa
export function openSecrets() {
  document.getElementById('secretov')?.remove(); if (document.pointerLockElement) document.exitPointerLock(); const found = foundSecrets(), ov = document.createElement('div'); ov.id = 'secretov'; const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
  const box = mk('div', 'secretbox'), x = mk('button', 'secretx', '✕'); x.onclick = () => ov.remove(); box.append(x, mk('h3', '', `🗝️ Segredos do reino · ${found.length} de ${SECRETS.length}`), mk('p', '', 'Nenhum mapa mostra estes lugares. Cada um paga ouro, essência e experiência na primeira visita.'));
  for (const s of SECRETS) { const on = found.includes(s.id), r = mk('div', 'secretrow' + (on ? ' on' : '')); r.append(mk('b', '', on ? `✅ ${s.name}` : '❔ ???'), mk('small', '', on ? s.text : s.hint)); box.append(r); } ov.append(box); ov.onclick = e => { if (e.target === ov) ov.remove(); }; document.body.append(ov);
}
// só os já achados entram no mapa grande
export const secretMarks = () => S.mode === 'mmorpg' || online.on ? SECRETS.filter(s => foundSecrets().includes(s.id)).map(s => ({ x: s.x, z: s.z, icon: '🗝️', color: '#e5b94c', name: s.name, r: 0 })) : [];
