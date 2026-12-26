// Moradores com rotina, na tela: modelo, passo, conversa e o cenário da taverna e das covas.
// @imports-begin
import * as THREE from 'three';
import { S, player } from '../state.js';
import { online } from '../online/state.js';
import { day } from '../core/daynight.js';
import { lvl } from '../meta/progress.js';
import { facRank } from '../online/factions_calc.js';
import { meta } from '../meta/talents.js';
import { foundSecrets } from './secrets.js';
import { trialDone } from '../meta/trials.js';
import { attachGlbToGroup } from '../core/assets3d.js';
import { createContactShadow } from './contact_shadows.js';
import { scene } from '../core/engine.js';
import { groundY } from './buildings.js';
import { Kit, M } from '../core/materials.js';
import { RESIDENTS, residentAt, talkLines } from './residents_calc.js';
import { distXZ } from '../core/util.js';
import { MOBILE } from '../config.js';
import { ROUTES } from './residents_routes.js';
import { glow } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { secretNear } from './secrets_calc.js';
import { openFactions } from '../online/social2.js';
import { sound } from '../core/audio.js';
import { fateOf } from '../online/swamp.js';
// @imports-end
// Quem decide onde cada um está é residents_calc.js; aqui só se desenha. Sem colisão: ninguém fica preso atrás de um morador.
const list = []; let set = null, card = null, talk = null; const pick = {};
export const residentsOn = () => S.playing && !S.dungeon && !S.ar && !online.me?.inst && (online.on || S.mode === 'mmorpg' || S.mode === 'free');
const hourNow = () => day.t * 24;
function ctx() {
  const o = online.on ? online.me : null; return { fate: online.on ? fateOf() : '', hour: hourNow(), refuge: online.on ? online.city?.[0] : '', heart: online.on ? online.city?.[1] : '', level: o ? o.lv : lvl.level || 1, fac: o ? (o.fac?.id && facRank(o.fac.rep[o.fac.id]) >= 1 ? o.fac.id : '') : '', cls: o ? o.cls : meta.heroClass || 'mage',
    found: foundSecrets().length, hunts: o ? o.hunts : meta.hunts || 0, trial: o ? o.trial?.step >= 4 : trialDone(meta.heroClass || 'mage'), ch4: o ? !!o.quest && online.cat.quests[o.quest.id]?.chapter === 4 : false };
}
function make(r) { // só existe perto: longe não há modelo nenhum na memória
  const g = new THREE.Group(); const tint = new THREE.Color(r.def.tint), mats = []; attachGlbToGroup(g, r.def.model, { onReady: ({ inst }) => { if (r.g !== g) return; inst.traverse(o => { if (!o.isMesh) return; const one = m => { const c = m.clone(); c.color?.multiply(tint); mats.push(c); return c; }; o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material); }); } });
  g.add(createContactShadow(.8, .7)); r.mats = mats; r.g = g; scene.add(g);
}
function drop(r) { scene.remove(r.g); r.g.__glbAnim?.dispose?.(); for (const m of r.mats) m.dispose(); r.g = null; }
function props() { // três mesas de barril na taverna, lanternas e quatro covas abertas
  set = new THREE.Group(); const put = (k, x, z, a = 0) => { const g = k.build(); g.position.set(x, groundY(x, z), z); g.rotation.y = a; set.add(g); };
  for (const [x, z] of [[-6.9, -33.4], [-9.7, -32.7], [-8.4, -37.1]]) { const k = new Kit(); k.add(new THREE.CylinderGeometry(.36, .32, .85, 10), M.wood, 0, .42, 0); k.add(new THREE.CylinderGeometry(.52, .52, .07, 12), M.wood, 0, .88, 0); k.add(new THREE.CylinderGeometry(.07, .06, .16, 7), M.dark, .16, 1, .1); k.add(new THREE.CylinderGeometry(.07, .06, .16, 7), M.dark, -.2, 1, -.08); put(k, x, z, x); }
  const k = new Kit(); k.add(new THREE.CylinderGeometry(.06, .08, 2.7, 6), M.dark, 0, 1.35, 0); k.add(new THREE.BoxGeometry(.75, .06, .06), M.dark, .32, 2.6, 0); k.add(new THREE.BoxGeometry(.5, .5, .05), M.wood, .42, 2.25, 0); put(k, -11.2, -31.9, -.3);
  for (let i = 0; i < 4; i++) { const q = new Kit(), x = -40.5 + i * 2.6, z = -63 - (i % 2) * .8; q.add(new THREE.BoxGeometry(1, .16, 2), M.bark, 0, .04, 0); q.add(new THREE.DodecahedronGeometry(.42, 0).scale(1, 1.25, .28), M.rock, 0, .42, -1.15, .04, 0, (i - 1.5) * .06); if (i === 2) q.add(new THREE.CylinderGeometry(.03, .03, 1.5, 5), M.wood, .6, .6, .4, .3, 0, .25); put(q, x, z, (i - 1.5) * .07); }
  scene.add(set);
}
function dropProps() { scene.remove(set); set.traverse(o => o.isMesh && o.geometry.dispose()); set = null; }
export function tickResidents(dt, now) {
  if (!list.length) for (const def of RESIDENTS) list.push({ def, g: null, x: 0, z: 0, inside: true, mats: [] });
  const on = residentsOn(), near = on && Math.hypot(player.x, player.z) < 210; if (near && !set) props(); else if (!near && set) dropProps(); if (talk && (!on || distXZ(player, talk) > 6.5)) closeTalk();
  const h = hourNow(), reach = MOBILE ? 65 : 95;
  for (const r of list) {
    const p = residentAt(r.def, h, ROUTES), d = Math.hypot(p.x - player.x, p.z - player.z), show = near && !p.inside && d < reach; r.inside = !show; r.act = p.act; r.x = p.x; r.z = p.z; if (!show) { if (r.g && (!near || d > reach + 25 || p.inside)) drop(r); else if (r.g) r.g.visible = false; continue; }
    if (!r.g) { make(r); r.g.rotation.y = p.yaw ?? 0; } r.g.visible = true; r.g.position.set(p.x, groundY(p.x, p.z), p.z);
    const fate = online.on ? fateOf() : '', turn = Math.atan2(player.x - p.x, player.z - p.z), face = talk === r || d < (fate === 'a' ? 9 : 4) && !p.walk && fate !== 'b' ? turn : fate === 'b' && d < 6 && !p.walk ? turn + Math.PI : /* quem leu os nomes é recebido de longe; para quem queimou o livro, viram as costas */ p.yaw ?? idleYaw(r); let q = face - r.g.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); r.g.rotation.y += q * Math.min(1, dt * 6); { const v = Math.hypot(p.x - (r.lx ?? p.x), p.z - (r.lz ?? p.z)) / Math.max(dt, .001); r.lx = p.x; r.lz = p.z; r.v = (r.v || 0) + (Math.min(v, 6) - (r.v || 0)) * Math.min(1, dt * 6); r.g.__glbAnim?.move(p.walk ? Math.max(.6, r.v) : 0); }
    const s = Math.sin(now / 1000 * (p.act === 'cava' || p.act === 'lenha' ? 2.6 : 1.1) + r.def.off[0] * 9); r.g.rotation.x = p.walk ? 0 : p.act === 'cava' || p.act === 'lenha' ? .1 + s * .1 : p.act === 'reza' || p.act === 'luto' ? .13 + s * .015 : p.act === 'balde' ? .08 + s * .05 : 0; // o corpo conta o que está fazendo
  }
  if (!set || !near) return; if (h > 17.5 || h < 5.5) if (Math.random() < .35) for (const [x, y, z] of [[-10.8, 2.2, -32], [-37, .5, -60.4]]) if (Math.hypot(x - player.x, z - player.z) < 70) glow.add(x + rv(.08), groundY(x, z) + y, z + rv(.08), 0, rand(.3, .7), 0, rand(.3, .6), .24, .05, [3, 1.5, .45], [.6, .16, 0], 1, 0, 0);
}
const LOOK = { cisterna: [3, 3], feira: [7, -8], taverna: [-8.2, -34.9], covas: [-37, -63], altar: [24, -4], livros: [-10, 6], forja: [5, 8], portao_n: [3, -200], mata: [-40, 95] };
const idleYaw = r => { const p = LOOK[residentAt(r.def, hourNow(), ROUTES).place]; return p ? Math.atan2(p[0] - r.x, p[1] - r.z) : 0; };
// ---------- conversa ----------
export function nearResident() { let best = null, bd = 3.4; for (const r of list) { if (r.inside || !r.g) continue; const d = distXZ(player, r); if (d < bd) { bd = d; best = r; } } return best ? { d: bd, npc: { id: 'res_' + best.def.id, resident: true, icon: best.def.icon, name: best.def.name, role: best.def.role, onInteract: () => openTalk(best) } } : null; }
const FAC_LEAD = { ivo: 'vigilia', tobias: 'cinza', bento: 'trilha' };
export function closeTalk() { card?.remove(); card = talk = null; }
export function openTalk(r) {
  const id = r.def.id, lines = talkLines(id, r.act, ctx()), n = pick[id] = ((pick[id] ?? -1) + 1) % lines.length; closeTalk(); talk = r; card = document.createElement('div'); card.id = 'talk'; const mk = (t, x, c) => { const e = document.createElement(t); if (x) e.textContent = x; if (c) e.className = c; return e; };
  const row = mk('div', '', 'talkrow'), btn = (t, f) => { const b = mk('button', t); b.onclick = e => { e.stopPropagation(); f(); }; row.append(b); }; card.append(mk('b', `${r.def.icon} ${r.def.name}`), mk('p', lines[n]));
  if (lines.length > 1) btn('💬 Mais', () => openTalk(r)); if (id === 'nara') btn('🗝️ Um boato', () => { const s = secretNear(player.x, player.z, foundSecrets()); card.querySelector('p').textContent = s ? s.s.hint : 'Você já sabe tudo o que eu sei.'; }); if (online.on && FAC_LEAD[id]) btn('⚔️ Facção', () => { closeTalk(); openFactions(FAC_LEAD[id]); }); btn('✕', closeTalk);
  card.append(row); document.body.append(card); sound.pickup?.();
}
export const talking = () => !!talk;
export const residentRows = () => list; // testes
