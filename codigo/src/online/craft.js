// Coleta e oficina do mundo online: os pontos no mapa, o botão de colher e o painel de fabricação.
// @imports-begin
import * as THREE from 'three';
import { online } from './state.js';
import { Kit, M } from '../core/materials.js';
import { hash } from '../world/noise.js';
import { scene } from '../core/engine.js';
import { freeGroup } from '../fx/destruction.js';
import { groundY } from '../world/buildings.js';
import { V, distXZ } from '../core/util.js';
import { S, player } from '../state.js';
import { dust, glow } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { MOBILE } from '../config.js';
import { itemRow, mkBtn, mkEl, openPanel } from './ui.js';
import { later } from '../fx/classfx.js';
import { sound } from '../core/audio.js';
import { banner, popNumber } from '../ui/hud.js';
// @imports-end
// O servidor manda onde ficam os pontos (catálogo) e quais estão esgotados (nd). Colher é um pedido: ele confere distância, tempo e luta.
const act = (what, ...a) => online.act('Act', what, a.map(String)); const spots = []; let nearSpot = null, btn = null, busy = 0, busyMax = 1;
const LABEL = { ferro: '⛏️ Minerar', erva: '🌿 Colher ervas', madeira: '🪓 Cortar lenha' };
export function spotModel(kind, i) { // peças do próprio cenário, com um brilho discreto: precisa parecer parte do mundo
  const k = new Kit(), t = n => hash(i * 7.3, n); // sorteio fixo: igual em todas as telas
  if (kind === 'ferro') { for (let n = 0; n < 4; n++) k.add(new THREE.DodecahedronGeometry(.55 + t(n) * .5, 0), M.rock, (t(n + 9) - .5) * 1.7, .3 + t(n + 5) * .3, (t(n + 20) - .5) * 1.7, t(n) * 3, t(n + 1) * 3, 0); for (let n = 0; n < 6; n++) k.add(new THREE.OctahedronGeometry(.17 + t(n + 30) * .12, 0), M.gold, (t(n + 40) - .5) * 1.7, .5 + t(n + 50) * .6, (t(n + 60) - .5) * 1.7, t(n) * 3, 0, t(n + 2) * 3); }
  else if (kind === 'madeira') { for (let n = 0; n < 5; n++) k.add(new THREE.CylinderGeometry(.2, .23, 2.3, 7), M.bark, (n % 3 - 1) * .46 + (n > 2 ? .23 : 0), n > 2 ? .6 : .22, (t(n) - .5) * .25, Math.PI / 2, 0, (t(n + 3) - .5) * .1); k.add(new THREE.CylinderGeometry(.42, .55, .6, 8), M.bark, 1.35, .28, .2); }
  else for (let n = 0; n < 16; n++) { const a = t(n) * 6.28, r = .15 + t(n + 7) * .65; k.add(new THREE.ConeGeometry(.09, .55 + t(n + 14) * .55, 4), M.leaves, Math.cos(a) * r, .3, Math.sin(a) * r, Math.sin(a) * .45, 0, -Math.cos(a) * .45); if (n < 5) k.add(new THREE.OctahedronGeometry(.09, 0), M.gold, Math.cos(a) * r * 1.3, .72 + t(n + 14) * .3, Math.sin(a) * r * 1.3); }
  return k.build();
}
export function tickCraft(dt) {
  if (!online.on || !online.cat) { if (spots.length) { for (const s of spots) { scene.remove(s.g); freeGroup(s.g); } spots.length = 0; } nearSpot = null; if (btn) btn.hidden = true; busy = 0; return; }
  if (!spots.length) online.cat.nodes.forEach(([x, z, kind], i) => { const g = spotModel(kind, i); g.position.set(x, groundY(x, z), z); g.rotation.y = i * 1.7; scene.add(g); spots.push({ i, x, z, kind, g }); });
  if (busy > 0) busy -= dt; let best = null, bd = 4.4; const down = online.nd || [];
  for (const s of spots) {
    const free = !down.includes(s.i), d = distXZ(s, player); s.free = free; s.g.visible = free && d < 130 && !online.me?.inst; if (!s.g.visible) continue;
    if (d < 45 && Math.random() < dt * 2.5) glow.add(s.x + rv(.9), s.g.position.y + rand(.2, 1), s.z + rv(.9), 0, .45, 0, 1.3, .1, .02, s.kind === 'erva' ? [.7, 1.9, .5] : [2.2, 1.5, .5], [.1, .1, 0], 1, 0, 0);
    if (d < bd) { bd = d; best = s; }
  }
  nearSpot = best; btn ??= makeBtn(); const show = !!best && !online.dead && !S.paused; if (btn.hidden === show) btn.hidden = !show;
  if (show) { const t = busy > 0 ? `${Math.round((1 - busy / busyMax) * 100)}%` : LABEL[best.kind] + (MOBILE ? '' : ' [F]'); if (btn.textContent !== t) btn.textContent = t; }
}
function makeBtn() { const b = mkEl('button', 'on-gather'); b.type = 'button'; b.hidden = true; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); gatherNearest(); }); document.body.append(b); return b; }
// true = havia um ponto por perto (a tecla F então não chama a montaria)
export function gatherNearest() { if (!online.on || !nearSpot || online.dead) return false; if (busy <= 0) act('gather', nearSpot.i); return true; }
export const craftSpots = () => spots; // minimapa
export function onGather(what, a, b) {
  if (what === 'start') { busy = busyMax = b; const s = spots[a]; if (s) { player.yaw = Math.atan2(-(s.x - player.x), -(s.z - player.z)); const p = V(s.x, s.g.position.y, s.z); for (let i = 0; i < 3; i++) later(i * .55, () => { if (busy > 0) { dust(p, 4, 1, 2); (s.kind === 'erva' ? sound.pickup : sound.crumble)?.(p); } }); } return; }
  busy = 0; if (what !== 'done') return; const m = online.cat.mats[a]; popNumber(V(player.x, groundY(player.x, player.z) + 2.4, player.z), `+${b} ${m.icon}`, '#fde68a'); sound.perk();
}
export function onCraft(id) { const r = online.cat.recipes.find(x => x.id === id); if (!r) return; banner(`🛠️ Você fez: ${r.name || online.cat.items[r.item].name}`, 2.4); sound.shieldWall(); }
export const matsLine = () => Object.entries(online.cat.mats).map(([k, m]) => `${m.icon} ${online.me.mats[k] || 0}`).join('  ');

export function openWorkshop() {
  if (!online.me) return; openPanel('🛠️ Oficina', b => {
    const me = online.me; b.append(mkEl('p', 'on-sum', `${matsLine()}  🪙 ${me.gold}`), mkEl('p', 'on-empty', 'Colha pedras, ervas e lenha pelo mapa. Quanto mais você colhe, mais rende.'));
    for (const r of online.cat.recipes) {
      const it = r.item && online.cat.items[r.item], cost = Object.entries(r.cost).map(([k, n]) => `${online.cat.mats[k].icon} ${me.mats[k] || 0}/${n}`).join('  ') + (r.gold ? `  🪙 ${r.gold}` : ''), ok = me.gold >= r.gold && Object.entries(r.cost).every(([k, n]) => (me.mats[k] || 0) >= n), x = mkBtn('Fazer', () => act('craft', r.id)); x.disabled = !ok;
      if (it) { const row = itemRow(it, 0, x); row.firstChild.append(mkEl('small', '', cost)); b.append(row); } else { const row = mkEl('div', 'on-item'), t = mkEl('div', 'on-it'); t.append(mkEl('b', '', `${r.icon} ${r.name}`), mkEl('small', '', cost)); row.append(t, x); b.append(row); }
    }
  });
}
