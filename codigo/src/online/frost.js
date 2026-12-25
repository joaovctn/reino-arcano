// Picos Gelados no mundo online: o Posto da Geada (cenário), a viagem, a missão de classe e os títulos.
// @imports-begin
import * as THREE from 'three';
import { online, techRank } from './state.js';
import { groundY } from '../world/buildings.js';
import { player } from '../state.js';
import { Kit, M } from '../core/materials.js';
import { scene } from '../core/engine.js';
import { glow } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { closePanel, itemRow, mkBtn, mkEl, openPanel, redrawPanel } from './ui.js';
import { tr } from '../ui/i18n.js';
import { ONLINE_MAGE, TEMPLATES, templateOf, templatePaths } from '../meta/templates_calc.js';
// @imports-end
const act = (what, ...a) => online.act('Act', what, a.map(String)); let post = null; const fires = [];
const put = (k, x, z, r = 0) => { const g = k.build(); g.position.set(x, groundY(x, z), z); g.rotation.y = r; post.add(g); };
export const inPost = () => { const c = online.cat?.post; return !!c && !online.me?.inst && Math.hypot(player.x - c[0], player.z - c[1]) < c[2]; };
export const frostZone = () => !online.on || online.me?.inst || !online.cat?.post ? '' : inPost() ? '🛡️ Posto da Geada' : player.x < -300 && player.z < -440 ? '❄️ Picos Gelados' : '';
const inTown = () => !online.me?.inst && player.x * player.x + player.z * player.z < 78 * 78;
function tent(w) { const k = new Kit(); k.add(new THREE.ConeGeometry(w, 2.6, 4, 1), M.bark, 0, 1.3, 0, 0, Math.PI / 4, 0); k.add(new THREE.CylinderGeometry(.06, .06, 3.2, 5), M.dark, 0, 1.6, 0); k.add(new THREE.BoxGeometry(.8, 1.2, .1), M.dark, 0, .6, w * .66, -.42, 0, 0); return k; }
function stone(h, i) { const k = new Kit(), g = new THREE.DodecahedronGeometry(.62, 0).scale(.72, h / 1.15, .5); k.add(g, M.rock, 0, h / 2 - .1, 0, .05, i * 1.3, (i % 2 ? 1 : -1) * .07); k.add(new THREE.DodecahedronGeometry(.4, 0).scale(1.2, .5, 1), M.rock, .4, .05, .3, 0, i, 0); return k; } // menir bruto
function build(x, z) { // tudo dentro da área segura: círculo de pedras (viagem) no centro, barracas e braseiros em volta
  post = new THREE.Group(); fires.length = 0; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + .5; put(stone(2.2 + (i % 3) * .55, i), x + Math.cos(a) * 4.6, z + Math.sin(a) * 4.6, a); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + .9; put(tent(1.9 + (i % 2) * .3), x + Math.cos(a) * 11, z + Math.sin(a) * 11, -a - Math.PI / 2); }
  for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + .15, X = x + Math.cos(a) * 8, Z = z + Math.sin(a) * 8, k = new Kit(); k.add(new THREE.CylinderGeometry(.5, .3, .45, 8), M.dark, 0, .9, 0); k.add(new THREE.CylinderGeometry(.07, .12, .9, 6), M.dark, 0, .4, 0); put(k, X, Z); fires.push([X, groundY(X, Z) + 1.2, Z]); }
  const k = new Kit(); k.add(new THREE.CylinderGeometry(.09, .12, 6.4, 6), M.dark, 0, 3.2, 0); k.add(new THREE.BoxGeometry(1.4, 2.4, .06), M.roof, .72, 4.8, 0); put(k, x + 6.4, z - 4.2, .5);
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.1, 3.5, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 1.3, 1.9), transparent: true, opacity: .6, depthWrite: false, side: THREE.DoubleSide })); ring.position.set(x, groundY(x, z) + .08, z); post.add(ring); post.userData.ring = ring; scene.add(post);
}
function drop() { scene.remove(post); post.userData.ring.material.dispose(); post.traverse(o => o.isMesh && o.geometry.dispose()); post = null; fires.length = 0; }
export function tickPost() {
  const c = online.on && !online.me?.inst ? online.cat?.post : null, d = c ? Math.hypot(player.x - c[0], player.z - c[1]) : 1e9; if (d < 170 && !post) build(c[0], c[1]); else if (d > 200 && post) drop(); if (!post) return;
  post.userData.ring.material.opacity = .45 + Math.sin(performance.now() / 700) * .2; if (d < 90) for (const [x, y, z] of fires) if (Math.random() < .5) glow.add(x + rv(.2), y, z + rv(.2), rv(.25), rand(1, 2.2), rv(.25), rand(.4, .8), .45, .08, [.8, 2.2, 3], [.1, .4, .7], 1, 0, 0);
}
// ---------- viagem ----------
export function travelButton() {
  const me = online.me, cat = online.cat; if (!me || !cat?.post) return null; const back = inPost(), low = me.lv < cat.frostLv, b = mkBtn(back ? '🏰 Voltar a Valdória' : low ? `❄️ Picos Gelados (Nv ${cat.frostLv})` : '❄️ Ir aos Picos Gelados', () => { act('travel', back ? 'cidade' : 'picos'); closePanel(); }); b.disabled = !back && (low || !inTown()); return b;
}
// ---------- missão de classe (desenhada no painel do Capitão Varek) ----------
export function drawTrial(b) {
  const t = online.me?.trial; if (!t) return; b.append(mkEl('h4', '', `⚜️ ${t.name}`), mkEl('p', '', t.intro)); const ol = mkEl('div', 'on-trial'); t.steps.forEach(([txt, n], i) => { const done = t.step > i + 1 || t.step === i + 1 && t.n >= n, now = t.step === i + 1 && !done; ol.append(mkEl('span', done ? 'ok' : now ? 'now' : '', `${done ? '✅' : now ? '▶' : '○'} ${tr(txt)}${now ? ` · ${t.n}/${n}` : ''}`)); }); b.append(ol);
  const it = online.cat.items[t.item]; if (it) b.append(itemRow(it, 0)); const can = t.step === 0 ? online.me.lv >= t.lv : t.step === 3 && t.n >= t.steps[2][1]; const x = mkBtn(t.step >= 4 ? '✅ Concluída' : t.step === 0 ? (can ? 'Começar missão de classe' : `Começa no nível ${t.lv}`) : can ? 'Receber a arma lendária' : 'Em andamento', () => act('trial'), can ? 'on-main' : ''); x.disabled = !can; b.append(x);
}
export function trialNow() { const t = online.me?.trial; if (!t || t.step < 1 || t.step > 3) return ''; const [txt, n] = t.steps[t.step - 1]; return t.n >= n ? '⚜️ Volte ao Capitão Varek' : `⚜️ ${tr(txt)}: ${t.n} / ${n}`; }
// ---------- títulos ----------
export function openTitles() {
  if (!online.me) return; openPanel('🎖️ Títulos', b => {
    const me = online.me, has = me.titles || []; b.append(mkEl('p', 'on-sum', `${has.length} de ${(online.cat.titles || []).length} conquistados. O título aparece embaixo do seu nome para todo mundo.`)); if (me.title) b.append(mkBtn('Tirar título', () => act('title', '')));
    for (const t of [...(online.cat.titles || [])].sort((x, y) => has.includes(y.id) - has.includes(x.id))) { const on = has.includes(t.id), r = mkEl('div', 'on-item on-combo ' + (on ? 'on' : 'off')), w = mkEl('div', 'on-it'); w.append(mkEl('b', '', t.name), mkEl('small', '', t.text)); r.append(w); if (on) { const x = mkBtn(me.title === t.id ? '✔ Em uso' : 'Usar', () => act('title', t.id)); x.disabled = me.title === t.id; r.append(x); } b.append(r); }
  });
}
// ---------- modelo de caminhos: o mundo online não tem pontos, então o modelo só escolhe a ou b quando a técnica chega ao nível 2 ----------
const planKey = cls => `reino-plano-${cls}`; const getPlan = cls => { try { return localStorage.getItem(planKey(cls)) || ''; } catch { return ''; } }, setPlan = (cls, id) => { try { localStorage.setItem(planKey(cls), id); } catch { /* sem armazenamento: vale até fechar */ } };
const wants = (cls, id) => cls === 'mage' ? ONLINE_MAGE[id] || {} : templatePaths(templateOf(cls, id)); let lastPick = 0;
export function tickPlan() { // um caminho por vez, só para técnica ainda sem caminho: nunca troca o que você pagou
  const me = online.me; if (!online.on || !me || me.inst || performance.now() - lastPick < 1200) return; lastPick = performance.now(); const id = getPlan(me.cls); if (!id) return; const w = wants(me.cls, id);
  for (const k in w) if (!me.path[k] && online.cat.paths[k] && techRank(me.uses[k] || 0, online.cat.rankAt) >= 2) { act('path', k, w[k]); return; }
}
export function drawPlans(b) {
  const cls = online.me.cls, cur = getPlan(cls), row = mkEl('div', 'on-paths'); b.append(mkEl('h4', '', '🧭 Modelos prontos'), mkEl('p', 'on-empty', 'O modelo escolhe o caminho de cada técnica assim que ela chega ao nível 2. Não troca o que você já escolheu.'));
  for (const t of TEMPLATES[cls] || []) { const on = cur === t.id, x = mkBtn('', () => { setPlan(cls, on ? '' : t.id); redrawPanel(); }, 'on-path' + (on ? ' on' : '')); x.append(mkEl('b', '', `${on ? '✔ ' : ''}${t.icon} ${t.name}`), mkEl('small', '', t.text)); row.append(x); } b.append(row);
}
