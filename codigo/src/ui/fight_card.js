// Resumo da luta na tela: ao cair, dentro da tela de derrota; ao vencer um chefe, um cartão que fecha sozinho.
// @imports-begin
import { HERO_CLASSES } from '../meta/classes_calc.js';
import { KIND_NAME, fmtDur } from '../meta/matchstats.js';
import { SPELL } from '../magic/spells.js';
import { FIGHT_TIPS, HOW_NAME, fightReport, whoIs } from '../meta/fight_log.js';
import { S } from '../state.js';
// @imports-end
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const EXTRA = { poison: 'Veneno', burn: 'Queimadura', bleed: 'Sangramento', curse: 'Maldição', combo: 'Combo', espinhos: 'Espinhos', aparo: 'Tiro devolvido', corrente: 'Golpe final do grupo', shadow: 'Sombra', storm: 'Tempestade', arrow: 'Flecha', reacao: 'Reação' };
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + ' mi' : n >= 1e4 ? Math.round(n / 1e3) + ' mil' : String(Math.round(n));
export function hitName(id) {
  for (const c of HERO_CLASSES) { const s = [c.basicAttack, ...c.skills, ...(c.buyableSkills || [])].find(k => k?.id === id); if (s) return s.name; }
  return id.startsWith('basic_') ? 'Golpe básico' : EXTRA[id] || KIND_NAME[id] || SPELL[id]?.name || HOW_NAME[id] || 'Outros';
}
function bars(title, rows, cls) {
  const b = el('div', 'fc-col ' + cls); b.append(el('b', '', title)); const top = Math.max(1, rows[0]?.[1] || 1); if (!rows.length) b.append(el('small', '', 'Nada nesta luta'));
  for (const [name, n, how] of rows.slice(0, 4)) { const r = el('div', 'fc-bar'), i = el('i'); i.style.width = Math.max(4, n / top * 100) + '%'; const l = el('span', 'fc-l', name); if (how) l.append(el('em', '', how)); r.append(i, l, el('span', 'fc-n', fmt(n))); b.append(r); }
  return b;
}
export function fightCard(r) {
  const box = el('div', 'fightcard'); if (!r) return box; const last = r.end?.[r.end.length - 1];
  if (r.why === 'dead' && last) { const c = el('div', 'fc-cause'); c.append(el('small', '', 'O que derrubou você'), el('strong', '', last[0])); const d = el('span'); d.append(el('em', '', HOW_NAME[last[1]] || (last[1] ? hitName(last[1]) : 'golpe')), document.createTextNode(` · ${fmt(last[2])}`)); c.append(d, el('p', '', FIGHT_TIPS[last[1]] || FIGHT_TIPS[''])); box.append(c); }
  const nums = el('div', 'fc-nums'), cell = (v, l) => { const d = el('div'); d.append(el('b', '', v), el('small', '', l)); return d; };
  nums.append(cell(fmt(r.dealt), 'dano causado'), cell(fmt(r.dealt / Math.max(1, r.secs)), 'por segundo'), cell(fmt(r.taken), 'dano sofrido'), cell(fmt(r.healed), 'vida recuperada')); box.append(nums);
  const cols = el('div', 'fc-cols'); cols.append(bars('Seus golpes', r.by.map(([k, n]) => [hitName(k), n]), 'mine'), bars('De onde veio o dano', r.from.map(([k, n]) => { const [who, how] = String(k).split('|'); return [who, n, how ? HOW_NAME[how] || hitName(how) : '']; }), 'theirs')); box.append(cols);
  return box;
}
let card = null, timer = 0;
export function closeFightCard() { clearTimeout(timer); card?.remove(); card = null; }
export function showFightCard(r, title) { // vitória: não para o jogo, fecha no toque ou em 14 s
  closeFightCard(); if (!r) return; card = el('div', 'fc-pop'); const h = el('div', 'fc-head'), x = el('button', '', '✕'); x.setAttribute('aria-label', 'Fechar'); x.onclick = e => { e.stopPropagation(); closeFightCard(); }; h.append(el('h3', '', title), x);
  card.append(h, el('p', 'fc-time', `Luta de ${fmtDur(r.secs)}`), fightCard(r)); card.addEventListener('pointerdown', e => e.stopPropagation()); document.body.append(card); timer = setTimeout(closeFightCard, 14000);
}
export function bossFightCard(e) { const r = fightReport('boss', whoIs(e)); if (r && r.secs >= 5) setTimeout(() => { if (S.playing) showFightCard(r, `🏆 ${r.name} caiu`); }, 1800); }
