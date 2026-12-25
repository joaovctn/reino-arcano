// Aplicar um modelo de árvore à sua conta. Quem segue um modelo não precisa voltar ao Grimório: cada nível compra o próximo item.
// @imports-begin
import { meta, saveMeta } from './talents.js';
import { TEMPLATES, runTemplate, templateOf, templatePaths } from './templates_calc.js';
import { EVOLUTIONS, buyEvo, hasEvo, lvl } from './progress.js';
import { buyMaster, buyPassive, choosePath, treeOf } from './tree_state.js';
import { MASTER_COST, PATH_LV, freePoints, masterLv, passiveLv, treeSkill } from './skill_tree.js';
import { UNLOCKS, owned, unlock } from './grimoire.js';
import { sound } from '../core/audio.js';
import { toast } from './achievements.js';
// @imports-end
const plan = () => (meta.treePlan && typeof meta.treePlan === 'object' ? meta.treePlan : meta.treePlan = {});
export const planOf = cls => templateOf(cls, plan()[cls]);
export function dropPlan(cls) { if (plan()[cls]) { delete plan()[cls]; saveMeta(); } }
function buyHero(cls) {
  const lv = () => lvl.level || 1; return (op, nth) => {
    const [k, id, key] = op.split(':'), t = treeOf(cls), pts = freePoints(t, lv());
    if (k === 'p') { if (t.path[id]) return 'skip'; if (choosePath(cls, id, key)) return 'ok'; return lv() >= Math.max(PATH_LV, treeSkill(cls, id).lv) && !pts ? 'wait' : 'skip'; }
    if (k === 'm') { if (t.master.includes(id)) return 'skip'; if (buyMaster(cls, id)) return 'ok'; return t.path[id] && lv() >= masterLv(treeSkill(cls, id).lv) && pts < MASTER_COST ? 'wait' : 'skip'; }
    if ((t.pas[id] || 0) >= nth) return 'skip'; if (buyPassive(cls, id)) return 'ok'; return lv() >= passiveLv(nth) && !pts ? 'wait' : 'skip';
  };
}
const buyMage = op => {
  const [k, id, i] = op.split(':'); if (k === 'u') { if (owned(id)) return 'skip'; if (unlock(id)) return 'ok'; return lvl.level >= UNLOCKS[id].level ? 'wait' : 'skip'; }
  const e = EVOLUTIONS[id]?.[+i]; if (!e || !owned(id) || hasEvo(e.id)) return 'skip'; if (buyEvo(id, +i)) return 'ok'; return lvl.points < 1 ? 'wait' : 'skip';
};
export function followPlan(cls = meta.heroClass || 'mage') { const t = planOf(cls); return t ? runTemplate(t, cls === 'mage' ? buyMage : buyHero(cls)) : 0; }
export function applyTemplate(cls, id) {
  const t = templateOf(cls, id); if (!t) return -1; if (cls !== 'mage' && plan()[cls] !== id) { const tr = treeOf(cls), want = templatePaths(t); if (Object.keys(tr.path).some(k => want[k] && want[k] !== tr.path[k])) for (const k of Object.keys(tr.path)) if (want[k] && want[k] !== tr.path[k]) choosePath(cls, k, want[k]); } // trocar de caminho não custa: o ponto já foi pago
  plan()[cls] = id; const n = followPlan(cls); saveMeta(); return n;
}
export function templatesHtml(cls) {
  const cur = plan()[cls]; return `<h3>🧭 Modelos prontos</h3><p class="small">Escolha um jeito de jogar. O jogo gasta seus pontos na ordem certa agora e a cada nível novo. Se você mexer em algo, o modelo se desliga.</p><div class="tplrow">${TEMPLATES[cls].map(t => `<button class="${cur === t.id ? 'own' : ''}" data-tpl="${t.id}"><big>${t.icon}</big><b>${t.name}</b><small>${t.text}</small><small class="gold">${cur === t.id ? '✅ Seguindo' : 'Seguir este modelo'}</small></button>`).join('')}</div>`;
}
export function bindTemplates(cls, box, again) {
  for (const b of box.querySelectorAll('[data-tpl]')) b.onclick = () => { if (planOf(cls)?.id === b.dataset.tpl) { dropPlan(cls); again(); return; } const n = applyTemplate(cls, b.dataset.tpl); sound.perk?.(); toast(`🧭 ${templateOf(cls, b.dataset.tpl).name}`, n > 0 ? `${n} compra(s) feita(s) na sua árvore` : 'Pronto: os próximos pontos seguem este modelo'); again(); };
}
