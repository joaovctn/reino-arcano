// Missão de classe no modo solo: o que está gravado (meta.trial), a contagem e o cartão no Capitão Varek.
// @imports-begin
import { meta, saveMeta } from './talents.js';
import { online } from '../online/state.js';
import { S } from '../state.js';
import { TRIALS, TRIAL_LV, soloStep, trialStep } from './trials_calc.js';
import { sound } from '../core/audio.js';
import { banner } from '../ui/hud.js';
import { addXp, lvl } from './progress.js';
import { toast } from './achievements.js';
import { LEGENDS, LEGEND_DROP, dropLegend, makeLegend, questLegend } from './legends_calc.js';
import { createMmoItem, tierForLevel } from './gear_mmo.js';
// @imports-end
const cls = () => meta.heroClass || 'mage';
export function trialOf(c = cls()) { meta.trial ||= {}; return meta.trial[c] ||= { s: 0, n: 0 }; }
export const trialDone = c => (meta.trial?.[c]?.s || 0) >= 4;
export function trialGoal(goal, n = 1) {
  if (online.on || !S.playing || S.mode !== 'mmorpg') return; const c = cls(), st = trialOf(c), r = trialStep(c, st, goal, n); if (!r) return; const t = TRIALS[c];
  if (r === 'count') { if (st.n % 5 === 0) saveMeta(); return; } saveMeta(); sound.perk?.();
  if (r === 'step') banner(`⚜️ ${t.name}: ${soloStep(t.steps[st.s - 1])[0]}`, 3.4); else banner(`⚜️ ${t.name}: volte ao Capitão Varek`, 3.6);
}
export function trialLine() { // uma linha no canto da tela, só com a missão em andamento
  if (online.on || S.mode !== 'mmorpg') return ''; const st = meta.trial?.[cls()], t = TRIALS[cls()]; if (!st || st.s < 1 || st.s > 3) return ''; const s = soloStep(t.steps[st.s - 1]); return st.n >= s[2] ? '⚜️ Volte ao Capitão Varek' : `⚜️ ${s[0]} · ${st.n}/${s[2]}`;
}
export function trialClaim() {
  const c = cls(), st = trialOf(c), t = TRIALS[c]; if (!t) return false;
  if (st.s === 0) { if ((lvl.level || 1) < TRIAL_LV) return false; st.s = 1; st.n = 0; saveMeta(); sound.pickup?.(); banner(`⚜️ ${t.name}: ${soloStep(t.steps[0])[0]}`, 3.4); return true; }
  if (st.s !== 3 || st.n < soloStep(t.steps[2])[2]) return false; if (meta.inv.length >= 36) { toast('🎒 Mochila cheia', 'Abra espaço para receber a arma lendária.'); return false; }
  st.s = 4; const it = makeLegend(questLegend(c), lvl.level || 1, { createMmoItem, tierForLevel }); meta.inv.push(it); meta.gold = (meta.gold || 0) + 1500; meta.activeTitle = `<${t.title}>`; addXp(1200); saveMeta(); sound.win?.(); toast(`⚜️ ${t.name}`, `${LEGENDS[it.leg].icon} ${it.name}: ${LEGENDS[it.leg].text}`); return true;
}
export function trialCardHtml() {
  const c = cls(), t = TRIALS[c]; if (!t) return ''; const st = trialOf(c), lv = lvl.level || 1, L = LEGENDS[questLegend(c)];
  const steps = t.steps.map((q, i) => { const s = soloStep(q), done = st.s > i + 1 || st.s === i + 1 && st.n >= s[2]; return `<li class="${done ? 'ok' : st.s === i + 1 ? 'now' : ''}">${done ? '✅' : st.s === i + 1 ? '▶' : '○'} ${s[0]}${st.s === i + 1 && !done ? ` · ${st.n}/${s[2]}` : ''}</li>`; }).join('');
  const can = st.s === 0 ? lv >= TRIAL_LV : st.s === 3 && st.n >= soloStep(t.steps[2])[2], txt = st.s >= 4 ? '✅ Concluída' : st.s === 0 ? (lv >= TRIAL_LV ? '⚜️ Começar' : `🔒 Nv ${TRIAL_LV}`) : can ? '🎁 Receber' : 'Em andamento';
  return `<div class="trialcard"><div><b>⚜️ ${t.name}</b><p class="small">${t.intro}</p><ol>${steps}</ol><small class="gold">${L.icon} ${L.name}: ${L.text}</small></div><button data-trial ${can ? '' : 'disabled'}>${txt}</button></div>`;
}
// lendário que cai de chefe ou de presa (a segunda peça da classe)
export function rollLegendDrop(kind, mobLv) {
  if (online.on || S.mode !== 'mmorpg' || mobLv < 8 || Math.random() >= LEGEND_DROP[kind] || meta.inv.length >= 36) return null; const it = makeLegend(dropLegend(cls()), Math.min(mobLv, lvl.level || 1), { createMmoItem, tierForLevel }); if (!it) return null;
  meta.inv.push(it); saveMeta(); sound.win?.(); toast('🌟 Lendário!', `${LEGENDS[it.leg].icon} ${it.name}: ${LEGENDS[it.leg].text}`); return it;
}
