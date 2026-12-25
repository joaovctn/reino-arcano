// A árvore do herói desta conta: o que está gravado em meta.tree e as compras. As regras ficam em skill_tree.js (puro).
// @imports-begin
import { CLASS_TREE, MASTER_COST, PASSIVE_RANKS, PATH_LV, RESPEC_GOLD, TREE_CLASSES, canMaster, canPassive, canPath, cleanTree, evolved, freePoints, masterLv, passiveBonuses, passiveLv, skillLocked, spentPoints } from './skill_tree.js';
import { meta, saveMeta } from './talents.js';
import { S } from '../state.js';
import { masteryLvl } from '../magic/power.js';
import { sound } from '../core/audio.js';
import { refreshLiveStats } from './gear.js';
import { classSkillById, heroClassById } from './classes_calc.js';
import { withLegend, wornLegend } from './legends_calc.js';
import { bindTemplates, dropPlan, templatesHtml } from './templates.js';
// @imports-end
export const curClass = () => (CLASS_TREE[meta.heroClass] ? meta.heroClass : null);
const heroLv = () => meta.lvl?.level || 1;
// Quem já jogava antes da árvore continua com todas as técnicas abertas (não tiramos nada de ninguém).
function boot() {
  if (meta.tree && typeof meta.tree === 'object') return;
  const veteran = (meta.lvl?.level || 1) > 1 || (meta.lvl?.xp || 0) > 0;
  meta.tree = {}; for (const c of TREE_CLASSES) meta.tree[c] = { path: {}, master: [], pas: {}, grand: veteran };
  saveMeta();
}
const clean = {}; let cleanOf = null; // a limpeza roda uma vez por objeto gravado, não a cada golpe
export function treeOf(cls) {
  boot(); if (!CLASS_TREE[cls]) return cleanTree(cls, null);
  if (cleanOf !== meta.tree) { cleanOf = meta.tree; for (const k in clean) delete clean[k]; }
  if (!clean[cls]) clean[cls] = meta.tree[cls] = cleanTree(cls, meta.tree[cls]);
  return clean[cls];
}
export const treePoints = cls => freePoints(treeOf(cls), heroLv());
export const techLocked = (cls, id) => skillLocked(cls, id, heroLv(), treeOf(cls)) && S.mode !== 'free';
export const tech = (cls, id) => withLegend(evolved(cls, id, treeOf(cls), masteryLvl(id)), wornLegend(meta.eq, cls, id));
export const passives = () => { const c = curClass(); return passiveBonuses(c ? treeOf(c) : null); };

const done = () => { saveMeta(); sound.perk?.(); refreshLiveStats(); return true; };
export function choosePath(cls, id, key) {
  const t = treeOf(cls); if (!canPath(cls, id, key, heroLv(), t)) return false;
  t.path[id] = key; return done(); // trocar de a para b não custa: o ponto já foi pago
}
export function buyMaster(cls, id) { const t = treeOf(cls); if (!canMaster(cls, id, heroLv(), t)) return false; t.master.push(id); return done(); }
export function buyPassive(cls, id) { const t = treeOf(cls); if (!canPassive(cls, id, heroLv(), t)) return false; t.pas[id] = (t.pas[id] || 0) + 1; return done(); }
export function respec(cls) {
  const t = treeOf(cls); if (!spentPoints(t) || (meta.gold || 0) < RESPEC_GOLD) return false;
  meta.gold -= RESPEC_GOLD; t.path = {}; t.master = []; t.pas = {}; return done();
}

// ---------- a tela (abre no Grimório quando a classe não é o mago) ----------
const btn = (cls, attrs, on, can, html) => `<button class="${on ? 'own' : ''}" ${attrs} ${can ? '' : 'disabled'}>${html}</button>`;
export function renderClassTree(cls, box, head) {
  const C = heroClassById(cls), T = CLASS_TREE[cls], t = treeOf(cls), lv = heroLv(), pts = freePoints(t, lv), spent = spentPoints(t);
  head.innerHTML = `${C.icon} <b>${C.name}</b> · Nível <b>${lv}</b> · <b class="gold">${pts}</b> ponto(s) de técnica`;
  const at = k => (T.skills[k.id]?.shop ? 99 : T.skills[k.id]?.lv || 0), order = [...C.skills, ...(C.buyableSkills || [])].sort((x, y) => at(x) - at(y)); // de baixo para cima no nível; exclusivas no fim
  const cards = order.map(sk => {
    const s = T.skills[sk.id]; if (!s) return '';
    const lock = skillLocked(cls, sk.id, lv, t), m = masteryLvl(sk.id), v = evolved(cls, sk.id, t, m), mlv = masterLv(s.lv), mOn = t.master.includes(sk.id);
    const paths = ['a', 'b'].map(k => { const on = t.path[sk.id] === k, can = canPath(cls, sk.id, k, lv, t); return btn(cls, `data-tp="${sk.id}:${k}"`, on, can, `${on ? '✅' : k === 'a' ? '◆' : '◇'} ${s[k].name}<small>${s[k].text}</small>`); }).join('');
    const why = mOn ? '' : lv < mlv ? `🔒 nível ${mlv}` : !t.path[sk.id] ? 'escolha um caminho antes' : `${MASTER_COST} pontos`;
    return `<div class="card evo tree${lock ? ' lock' : ''}${t.path[sk.id] ? ' on-' + t.path[sk.id] : ''}${mOn ? ' top' : ''}"><i class="lv">${s.shop ? '🪙' : 'Nv ' + s.lv}</i><b>${sk.icon} ${sk.name}</b><small class="tag">${s.tag}</small>`
      + `<small>${sk.desc}</small>`
      + `<small class="nums">${lock ? `🔒 abre no nível ${s.lv}` : `Maestria ${'★'.repeat(m)}${'☆'.repeat(5 - m)} · dano +${Math.round((v.dmgMul - 1) * 100)}% · recarga ${(sk.cd * v.cdMul / 1000).toFixed(1)} s`}</small>`
      + (lock ? '' : `<div class="two">${paths}</div>` + btn(cls, `data-tm="${sk.id}"`, mOn, canMaster(cls, sk.id, lv, t), `${mOn ? '👑' : '♛'} ${s.m.name}<small>${s.m.text}${why ? ` · ${why}` : ''}</small>`)) + '</div>';
  }).join('');
  const pas = T.passives.map(p => { const n = t.pas[p.id] || 0, need = passiveLv(n + 1); return btn(cls, `data-ts="${p.id}"`, n > 0, canPassive(cls, p.id, lv, t), `<big>${p.icon}</big>${p.name} <i>${'●'.repeat(n)}${'○'.repeat(PASSIVE_RANKS - n)}</i><small>${p.text}${n < PASSIVE_RANKS && lv < need ? ` · 🔒 nível ${need}` : ''}</small>`); }).join('');
  box.innerHTML = templatesHtml(cls) + `<p class="small">Cada técnica abre num nível. Use-a para ganhar maestria, escolha <b>um</b> dos dois caminhos (1 ponto) e depois a forma mestre (2 pontos). Cada classe tem os próprios pontos.</p>`
    + `<h3>🌳 Técnicas</h3>${cards}<h3>🧬 Passivas</h3><div class="grim pas">${pas}</div>`
    + (spent ? `<p><button class="alt" id="treereset" ${(meta.gold || 0) < RESPEC_GOLD ? 'disabled' : ''}>↺ Recomeçar a árvore (${RESPEC_GOLD} 🪙)</button></p>` : '');
  const again = ok => { if (ok) { dropPlan(cls); renderClassTree(cls, box, head); } }; bindTemplates(cls, box, () => renderClassTree(cls, box, head)); // mexeu na mão: o modelo se desliga
  for (const b of box.querySelectorAll('[data-tp]')) b.onclick = () => { const [id, k] = b.dataset.tp.split(':'); again(choosePath(cls, id, k)); };
  for (const b of box.querySelectorAll('[data-tm]')) b.onclick = () => again(buyMaster(cls, b.dataset.tm));
  for (const b of box.querySelectorAll('[data-ts]')) b.onclick = () => again(buyPassive(cls, b.dataset.ts));
  const r = box.querySelector('#treereset'); if (r) r.onclick = () => { if (r.dataset.sure) again(respec(cls)); else { r.dataset.sure = 1; r.textContent = `Confirmar? Devolve ${spent} ponto(s)`; } };
}
// o que mudou ao subir de nível, em uma linha (progress.js mostra)
export function treeNews(cls, lv) {
  const T = CLASS_TREE[cls]; if (!T) return '';
  const id = Object.keys(T.skills).find(k => T.skills[k].lv === lv && lv > 1), t = treeOf(cls);
  if (id && !t.grand) { const s = classSkillById(cls, id); return `${s.icon} Nova técnica: ${s.name}!`; }
  if (lv === PATH_LV) return 'Os caminhos das técnicas abriram: veja no Grimório';
  const m = Object.keys(T.skills).find(k => masterLv(T.skills[k].lv) === lv); if (m) return `♛ Forma mestre liberada: ${T.skills[m].m.name}`;
  return `${freePoints(t, lv)} ponto(s) de técnica para usar no Grimório`;
}
