// Talentos (um ponto por nível acima do 30) e especialização (nível 40). O servidor confere e aplica: Zone.Talents.cs.
// @imports-begin
import { online } from './state.js';
import { mkBtn, mkEl, openPanel, redrawPanel } from './ui.js';
import { SPEC_COLOR } from './spec_fx.js';
import { tr } from '../ui/i18n.js';
import { openPets } from './companions.js';
// @imports-end
const act = (...a) => online.act('Act', 'talent', a), BRANCH = { furia: ['🔥 Fúria', '#e0563a'], ferro: ['⛰️ Ferro', '#7fa3c8'], astucia: ['🌀 Astúcia', '#b79be8'] };
export const talentsLeft = me => Math.max(0, (me?.talPts || 0) - Object.values(me?.tal || {}).reduce((a, n) => a + n, 0));
export const specOf = me => online.cat?.specs?.find(s => s.id === me?.spec) || null;
let sure = '';
export function openTalents() {
  if (!online.me) return; sure = ''; openPanel('🌟 Talentos', b => {
    b.parentNode.classList.add('on-tree'); { const p = online.cat.pets?.find(x => x.id === online.me.pet); if (online.me.lv >= online.cat.petLv) b.append(mkBtn(p ? `🐾 Companheiro: ${tr(p.name)}` : '🐾 Escolher companheiro', openPets)); } const me = online.me, cat = online.cat, left = talentsLeft(me), mine = cat.specs.filter(s => s.cls === me.cls);
    // ---------- especialização ----------
    b.append(mkEl('h4', '', '⚜️ Especialização')); const low = me.lv < cat.specLv; if (low) b.append(mkEl('p', 'on-empty', `Abre no nível ${cat.specLv}. Dá para ler antes de escolher.`));
    const two = mkEl('div', 'spec-two'); for (const s of mine) {
      const on = me.spec === s.id, x = mkBtn('', () => { if (sure !== s.id) { sure = s.id; redrawPanel(); return; } sure = ''; act('spec', s.id); }, `spec-card${on ? ' on' : ''}${low ? ' low' : ''}`); x.style.setProperty('--sc', SPEC_COLOR[s.id]);
      x.append(mkEl('i', '', s.icon), mkEl('b', '', s.name), mkEl('small', '', s.text), mkEl('small', 'sg', `✦ ${tr(s.sign)}`), mkEl('span', '', on ? '✔ Seu caminho' : low ? `🔒 Nv ${cat.specLv}` : sure === s.id ? 'Toque de novo para confirmar' : me.spec ? `Trocar · ${cat.specSwap} 🪙` : 'Escolher')); x.disabled = low || on || (me.spec && me.gold < cat.specSwap); two.append(x);
    } b.append(two);
    // ---------- talentos ----------
    b.append(mkEl('h4', '', '🌟 Talentos'), mkEl('p', 'on-sum', me.talPts ? left ? `${left} pontos para gastar` : 'Todos os pontos gastos. Cada nível dá mais um.' : `Cada nível acima do ${cat.talFrom} dá um ponto.`));
    const cols = mkEl('div', 'tal-cols'); for (const [k, [name, color]] of Object.entries(BRANCH)) {
      const list = cat.talents.filter(t => t.branch === k), spent = list.reduce((a, t) => a + (me.tal[t.id] || 0), 0), col = mkEl('div', 'tal-col'); col.style.setProperty('--sc', color); col.append(mkEl('b', 'tal-h', `${name} · ${spent}`));
      for (const t of list) { const n = me.tal[t.id] || 0, lock = spent < t.need, full = n >= t.max, x = mkBtn('', () => act('add', t.id), `tal${n ? ' has' : ''}${full ? ' full' : ''}${lock ? ' lock' : ''}${t.max === 1 ? ' key' : ''}`), tx = mkEl('span'); tx.append(mkEl('b', '', t.name), mkEl('small', '', t.text)); x.append(mkEl('i', '', t.icon), tx, mkEl('em', '', lock ? `🔒 ${t.need}` : `${n}/${t.max}`)); x.disabled = lock || full || !left; col.append(x); } cols.append(col);
    } b.append(cols); if (Object.keys(me.tal).length) { const r = mkBtn(`↩️ Refazer talentos · ${cat.talReset} 🪙`, () => act('reset')); r.disabled = me.gold < cat.talReset; b.append(r); }
  });
}
