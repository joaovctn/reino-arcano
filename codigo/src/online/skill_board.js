// Árvore de habilidades do mundo online (as quatro classes): níveis, dois caminhos e forma mestre de cada técnica.
// @imports-begin
import { HERO_CLASSES, allSkills } from '../meta/classes_calc.js';
import { online, techRank } from './state.js';
import { MAGE_TEXT, MAGE_TREE, openSpellSlots } from '../ui/spell_slots.js';
import { SPELL } from '../magic/spells.js';
import { closePanel, mkBtn, mkEl, openPanel, redrawPanel, traitChip } from './ui.js';
import { drawPlans } from './frost.js';
import { guideOpen } from './guide.js';
import { openTalents, talentsLeft } from './talents.js';
import { pathTrait } from './feel_calc.js';
// @imports-end
// Aqui só se mostra e se pede: quem conta os acertos, cobra o ouro e aplica o dano é o servidor (Zone.Growth.cs).
let sel = null;
const heroOf = () => HERO_CLASSES.find(c => c.id === online.me.cls);
function listOf() {
  const cat = online.cat, h = heroOf(), lv = id => cat.open?.[id] || 1;
  const all = online.me.cls === 'mage' ? MAGE_TREE.filter(id => cat.paths[id]).map(id => ({ id, icon: SPELL[id].icon, name: SPELL[id].name, desc: MAGE_TEXT[id] })) : allSkills(h).map(s => ({ id: s.id, icon: s.icon, name: s.name, desc: s.desc }));
  return all.map(s => ({ ...s, lv: lv(s.id) })).sort((a, b) => a.lv - b.lv);
}
const state = id => { const me = online.me, at = online.cat.rankAt, uses = me.uses[id] || 0, r = techRank(uses, at); return { uses, r, max: at.length + 1, next: at[r - 1], prev: at[r - 2] || 0, lock: online.locked?.(id) || 0, path: me.path[id], master: !!online.tech?.(id)?.master }; };
const waiting = id => { const t = state(id); return !t.lock && t.r >= 2 && !t.path && !!online.cat.paths[id]; };
// dano de um acerto, com o ataque de agora (a defesa do monstro ainda desconta)
export function hitPower(atk, mult, rank, path, master) { return Math.round(atk * mult * (1 + .05 * (rank - 1)) * (path?.mult || 1) * (master?.mult || 1)); }
export function openSkills(pick) {
  if (!online.me) return; guideOpen('tree'); const l = listOf(); if (typeof pick === 'string') sel = pick; if (!l.some(s => s.id === sel)) sel = (l.find(s => waiting(s.id)) || l[0]).id;
  openPanel('🌳 Árvore de habilidades', b => { b.parentNode.classList.add('on-tree'); draw(b); });
}
function draw(b) {
  const l = listOf(), wrap = mkEl('div', 'tr-wrap'), map = mkEl('div', 'tr-map'); let last = 0, row = null;
  for (const s of l) {
    if (s.lv !== last) { last = s.lv; row = mkEl('div', 'tr-row'); row.append(mkEl('small', 'tr-lv', `Nv ${s.lv}`)); map.append(row); }
    const t = state(s.id), n = mkBtn('', () => { sel = s.id; redrawPanel(); }, `tr-node${s.id === sel ? ' sel' : ''}${t.lock ? ' lock' : ''}${t.path ? ' p-' + t.path : ''}${t.master ? ' top' : ''}${waiting(s.id) ? ' wait' : ''}`);
    n.title = s.name; n.append(mkEl('i', '', s.icon), mkEl('small', '', t.lock ? '🔒' : '●'.repeat(t.r) + '○'.repeat(t.max - t.r))); row.append(n);
  }
  if (online.me.talPts || online.me.lv >= online.cat.specLv) { const n = talentsLeft(online.me), x = mkBtn(n ? `🌟 Talentos e especialização · ${n} para gastar` : '🌟 Talentos e especialização', openTalents, 'on-main'); b.append(x); }
  wrap.append(map, detail(l.find(s => s.id === sel))); b.append(wrap); b.append(mkEl('p', 'on-empty', '🎯 Quer comparar? Bata no boneco de treino, dentro da cidade, ao sul da praça.')); drawPlans(b);
}
function detail(s) {
  const d = mkEl('div', 'tr-info'), t = state(s.id), cat = online.cat, k = cat.skills?.[s.id], paths = cat.paths[s.id] || [], M = cat.masters?.[s.id], on = paths.find(p => p.key === t.path);
  const h = mkEl('div', 'tr-head'); h.append(mkEl('i', '', s.icon), mkEl('b', '', s.name)); d.append(h, mkEl('p', '', s.desc || ''));
  if (t.lock) { d.append(mkEl('p', 'on-sum', `🔒 Abre quando você chegar ao nível ${t.lock}.`)); return d; }
  if (k) { const cd = k.cd * (on?.cd || 1), cost = Math.round(k.cost * (on?.cost || 1)); d.append(mkEl('p', 'tr-nums', [k.mult > 0 ? `⚔️ ${hitPower(online.me.atk, k.mult, t.r, on, t.master ? M : null)}${k.ticks > 1 && k.ticks < 20 ? ` × ${k.ticks + (t.master ? M?.ticks || 0 : 0)}` : ''} de dano` : '', `⏳ ${+cd.toFixed(1)} s`, cost ? `🔮 ${cost}` : ''].filter(Boolean).join('  ·  '))); }
  const bar = mkEl('div', 'tr-bar'), fill = mkEl('i'); fill.style.width = `${t.next ? Math.min(100, (t.uses - t.prev) / (t.next - t.prev) * 100) : 100}%`; bar.append(fill, mkEl('span', '', t.next ? `Nível ${t.r} · ${t.uses} / ${t.next}` : `Nível ${t.r} · máximo`)); d.append(bar);
  d.append(mkEl('p', 'on-empty', t.next ? 'Sobe de nível quando você usa a habilidade em luta. Cada nível dá +5% de dano.' : 'Você já domina esta habilidade.'));
  if (paths.length) {
    d.append(mkEl('b', 'tr-sub', t.r < 2 ? '🔒 Caminho: abre no nível 2 da habilidade' : t.path ? 'Caminho escolhido' : 'Escolha um caminho')); const r = mkEl('div', 'on-paths tr-fork');
    for (const p of paths) { const is = t.path === p.key, x = mkBtn('', () => online.act('Act', 'path', [s.id, p.key]), 'on-path' + (is ? ' on' : '')); x.append(mkEl('b', '', `${is ? '✔' : p.key === 'a' ? '◆' : '◇'} ${p.name}`), mkEl('small', '', p.text)); { const t = pathTrait(p); if (t) x.append(traitChip(t)); } /* v173: a cor que este caminho deixa no acerto */ x.disabled = t.r < 2 || is; if (t.path && !is) x.append(mkEl('small', '', `Trocar: ${cat.swap} 🪙`)); r.append(x); } d.append(r);
  }
  if (M) { const x = mkEl('div', 'on-master' + (t.master ? ' on' : '')); x.append(mkEl('b', '', `${t.master ? '👑' : '♛'} ${M.name}`), mkEl('small', '', M.text), ...(t.master ? [] : [mkEl('small', '', `Forma mestre: nível ${cat.masterRank} da habilidade e um caminho escolhido.`)])); d.append(x); }
  if (online.me.cls === 'mage') { d.append(mkEl('p', 'on-empty', 'O caminho e a forma mestre também mudam o desenho da magia.')); if (s.id !== 'storm') d.append(mkBtn('✏️ Pôr num botão da tela', () => { closePanel(); openSpellSlots({ pick: s.id }); }, 'on-main')); }
  return d;
}
