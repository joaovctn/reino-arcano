// Nível do mago e evolução das magias.
// @imports-begin
import { S, mods } from '../state.js';
import { meta, saveMeta } from './talents.js';
import { banner } from '../ui/hud.js';
import { sound } from '../core/audio.js';
import { vibrate } from '../ui/feedback.js';
import { track } from './telemetry.js';
import { toast } from './achievements.js';
import { $ } from '../core/util.js';
import { SPELL } from '../magic/spells.js';
import { BASIC, UNLOCKS, canUnlock, owned, unlock } from './grimoire.js';
import { ALTS, altHow, canUnlockAlt, chooseAlt, unlockAlt } from '../magic/alts.js';
import { STAT_POINTS_PER_LEVEL, migrateLevels, xpNeed } from './levels.js';
import { onRpgLevelUp } from './rpg_state.js';
import { partyXpMultiplier } from '../world/realms_calc.js';
import { coopPartyCount } from '../net/coop.js';
import { curClass, renderClassTree, treeNews } from './tree_state.js';
import { levelPower } from './skill_tree.js';
import { bindTemplates, dropPlan, followPlan, templatesHtml } from './templates.js';
import { openHotbarEditor } from '../ui/hotbar.js';
// @imports-end
// Derrotar inimigos dá experiência (XP); cada nível dá 1 ponto de magia e 1 ponto de status
// (Parte B, item 1: os status agora se compram com pontos de nível, com teto por nível).
const UP = { sdmg: k => `+${Math.round((k - 1) * 100)}% de força`, scd: k => `Recarrega ${Math.round((1 - k) * 100)}% mais rápido`, scost: k => `Custa ${Math.round((1 - k) * 100)}% menos mana` };
const up = (id, name, field, spell, k) => ({ id, name, desc: UP[field](k), apply: () => { mods[field][spell] = (mods[field][spell] || 1) * k; } });
export const EVOLUTIONS = {
  meteor: [{ id: 'meteor1', name: 'Meteoro gêmeo', desc: 'Cai um segundo meteoro logo depois', apply: () => { mods.meteors = Math.max(mods.meteors, 2); } }, { id: 'meteor2', name: 'Cratera viva', desc: 'A cratera fica em brasa e queima por mais tempo', apply: () => { mods.craterBurn = 1; } }],
  wave: [{ id: 'wave1', name: 'Onda dupla', desc: 'A onda de choque dispara duas vezes', apply: () => { mods.echo = true; } }, { id: 'wave2', name: 'Onda gélida', desc: 'Quem a onda acerta fica lento', apply: () => { mods.waveChill = 1; } }],
  storm: [{ id: 'storm1', name: 'Corrente', desc: 'Raios saltam para +2 inimigos', apply: () => { mods.chain += 2; } }, { id: 'storm2', name: 'Sobrecarga', desc: '+60% de dano dos raios', apply: () => { mods.boltDmg = 1.6; } }],
  ice: [{ id: 'ice1', name: 'Frio intenso', desc: 'Congela 40% mais rápido', apply: () => { mods.freeze *= 1.4; } }, { id: 'ice2', name: 'Estilhaços', desc: 'Inimigo congelado explode em gelo ao morrer', apply: () => { mods.shatter = 1; } }],
  tornado: [{ id: 'tornado1', name: 'Olho do furacão', desc: 'Tornados duram 4 s a mais', apply: () => { mods.tornado += 4; } }, { id: 'tornado2', name: 'Tornado elétrico', desc: 'Raios saem do funil e acertam inimigos', apply: () => { mods.tornadoBolt = 1; } }],
  roots: [{ id: 'roots1', name: 'Raízes famintas', desc: 'Raízes sugam vida e curam você', apply: () => { mods.rootLeech = 1; } }, { id: 'roots2', name: 'Floresta', desc: 'O círculo de raízes fica 60% maior', apply: () => { mods.rootSize = 1.6; } }],
  shield: [{ id: 'shield1', name: 'Espelho', desc: 'Tiros devolvidos causam o dobro', apply: () => { mods.reflect *= 2; } }, { id: 'shield2', name: 'Escudo leve', desc: 'Bloquear gasta metade da mana', apply: () => { mods.shieldCost = .5; } }],
  // v82: toda magia do Mago evolui (antes só sete evoluíam)
  slash: [up('slash1', 'Fio Dimensional', 'sdmg', 'slash', 1.4), up('slash2', 'Corte Final', 'scd', 'slash', .7)],
  quake: [up('quake1', 'Fenda', 'sdmg', 'quake', 1.4), up('quake2', 'Chão Partido', 'scd', 'quake', .75)],
  pillar: [up('pillar1', 'Obelisco', 'sdmg', 'pillar', 1.4), up('pillar2', 'Colosso', 'scd', 'pillar', .75)],
  spikes: [up('spikes1', 'Presas de Granito', 'sdmg', 'spikes', 1.4), up('spikes2', 'Empalar', 'scd', 'spikes', .7)],
  rockfall: [up('rockfall1', 'Rocha Bruta', 'sdmg', 'rockfall', 1.35), up('rockfall2', 'Soterrar', 'scd', 'rockfall', .75)],
  horizon: [up('horizon1', 'Linha do Fim', 'sdmg', 'horizon', 1.3), up('horizon2', 'Sem Amanhã', 'scd', 'horizon', .7)],
  blink: [up('blink1', 'Passo Leve', 'scost', 'blink', .4), up('blink2', 'Dobra Rápida', 'scd', 'blink', .65)],
  cataclysm: [up('cataclysm1', 'Fim de Era', 'sdmg', 'cataclysm', 1.35), up('cataclysm2', 'Nada Sobra', 'scd', 'cataclysm', .75)],
  singularity: [up('singularity1', 'Estrela Morta', 'sdmg', 'singularity', 1.35), up('singularity2', 'Horizonte Final', 'scd', 'singularity', .75)],
  heal: [up('heal1', 'Fonte Profunda', 'sdmg', 'heal', 1.35), up('heal2', 'Reza Curta', 'scd', 'heal', .65)]
};
export const XP = { kill: e => Math.round(e.points * .5 + 2) };
meta.lvl ??= { xp: 0, level: 1, points: 0, statPoints: 0, evo: [] };
export const lvl = meta.lvl;
lvl.statPoints ??= 0;
// Migração única do progresso antigo (Parte B, item 1 — regra em meta/levels.js):
// quem já tinha status comprados não perde nada; cada nível antigo vira 1 nível de jogador.
if (!lvl.migrated) {
  const m = migrateLevels(lvl, meta.levels);
  lvl.level = m.level; lvl.statPoints = m.statPoints; lvl.migrated = true; saveMeta();
}
export function addXp(n) {
  const gained = Math.round(n * partyXpMultiplier(coopPartyCount()));
  lvl.xp += gained;
  while (lvl.xp >= xpNeed(lvl.level)) {
    lvl.xp -= xpNeed(lvl.level); lvl.level++; lvl.points++; lvl.statPoints = (lvl.statPoints ?? 0) + STAT_POINTS_PER_LEVEL;
    onRpgLevelUp(); followPlan();
    const hero = curClass();
    banner(`⭐ Nível ${lvl.level}! +1 ponto de ${hero ? 'técnica' : 'magia'} · +1 de status`, 3); sound.perk(); vibrate([40, 40, 80]); track('level_up', null, lvl.level);
    const nova = Object.keys(UNLOCKS).find(id => UNLOCKS[id].level === lvl.level);
    toast(`⭐ Nível ${lvl.level} · +${Math.round((levelPower(lvl.level) / levelPower(lvl.level - 1) - 1) * 100)}% de dano`, hero ? treeNews(hero, lvl.level) : nova ? `${SPELL[nova].icon} ${SPELL[nova].name} disponível no Grimório!` : 'Gaste o ponto no Grimório');
  }
  saveMeta();
}
export const hasEvo = id => lvl.evo.includes(id);
export function buyEvo(spell, i) {
  const e = EVOLUTIONS[spell][i];
  if (!owned(spell) || hasEvo(e.id) || lvl.points < 1 || (i > 0 && !hasEvo(EVOLUTIONS[spell][i - 1].id))) return false;
  lvl.points--; lvl.evo.push(e.id); saveMeta(); sound.perk(); return true;
}
export function applyEvolutions() { for (const list of Object.values(EVOLUTIONS)) for (const e of list) if (hasEvo(e.id)) e.apply(); }
export function renderEvolutions() {
  const hero = curClass(); $('evoov').querySelector('h2').textContent = hero ? '🌳 Árvore de Técnicas' : '📖 Grimório';
  for (const x of $('evoov').querySelectorAll('[data-mage]')) x.hidden = !!hero;
  if (hero) { renderClassTree(hero, $('evolist'), $('evolvl')); return; }
  $('evolvl').innerHTML = `⭐ Nível <b>${lvl.level}</b> · ${lvl.xp}/${xpNeed(lvl.level)} XP · <b class="gold">${lvl.points}</b> ponto(s) de magia · <b class="gold">${lvl.statPoints ?? 0}</b> ponto(s) de status`;
  // grimório: magias básicas + as que se conquistam com nível e pontos
  const grim = '<p><button class="alt" id="grimslots">✏️ Escolher as magias dos botões</button></p><h3>📖 Magias</h3><div class="grim">' + Object.keys(SPELL).map(id => {
    const s = SPELL[id], u = UNLOCKS[id], own = owned(id), can = canUnlock(id);
    const tag = own ? (BASIC.includes(id) ? 'básica' : '✅ conquistada') : lvl.level < u.level ? `🔒 nível ${u.level}` : `${u.cost} ponto(s)`;
    return `<button class="${own ? 'own' : ''}" data-u="${id}" ${can ? '' : 'disabled'}><big>${s.icon}</big>${s.name}<small>${tag}</small></button>`;
  }).join('') + '</div>'
  // variantes: cada gesto pode lançar a magia original ou uma variante conquistada (estilos de mago)
  + '<h3>🔀 Variantes de magia</h3><p class="small">Uma variante troca o efeito de um gesto que você já conhece. Você faz o <b>mesmo gesto</b> (ou aperta a mesma tecla) e sai a magia nova. Só uma por gesto: toque de novo para voltar à original. Quando está ativa, o ícone da barra de magias muda.</p><div class="cards alts">' + Object.entries(ALTS).map(([id, a]) => {
    const own = lvl.spells.includes(id) || S.mode === 'free', on = meta.lvl.alt[a.slot] === id, h = altHow(id);
    const act = own ? (on ? `✅ Em uso · voltar para ${h.base.icon}` : `Usar no lugar de ${h.base.icon} ${h.base.name}`) : lvl.level < a.level ? `🔒 libera no nível ${a.level}` : `Conquistar · ${a.pts} ponto(s)`;
    return `<div class="card alt${on ? ' on' : ''}"><b>${a.icon} ${a.name} <small>· estilo ${a.style}</small></b>`
      + `<span><b>Como lançar:</b> ${h.gesture} — mesmo gesto de ${h.base.icon} ${h.base.name} (tecla ${h.key}).</span>`
      + `<span><b>O que faz:</b> ${h.effect}</span><small>Mana ${a.cost} · recarga ${a.cd / 1000} s</small>`
      + `<button class="${on ? 'own' : ''}" data-alt="${id}" ${own || canUnlockAlt(id) ? '' : 'disabled'}>${act}</button></div>`;
  }).join('') + '</div><h3>⭐ Evoluções</h3>';
  $('evolist').innerHTML = templatesHtml('mage') + grim + Object.entries(EVOLUTIONS).map(([sp, list]) => {
    const S2 = SPELL[sp];
    return `<div class="card evo"><b>${S2.icon} ${S2.name}</b>` + list.map((e, i) => {
      const own = hasEvo(e.id), can = !own && owned(sp) && lvl.points > 0 && (i === 0 || hasEvo(list[i - 1].id));
      return `<button class="${own ? 'own' : ''}" data-s="${sp}" data-i="${i}" ${can ? '' : 'disabled'}>${own ? '✅' : i ? '②' : '①'} ${e.name}<small>${e.desc}</small></button>`;
    }).join('') + '</div>';
  }).join('');
  if ($('grimslots')) $('grimslots').onclick = () => openHotbarEditor();
  bindTemplates('mage', $('evolist'), renderEvolutions); for (const b of $('evolist').querySelectorAll('button[data-s]')) b.onclick = () => { if (buyEvo(b.dataset.s, +b.dataset.i)) { dropPlan('mage'); renderEvolutions(); } };
  for (const b of $('evolist').querySelectorAll('button[data-alt]')) b.onclick = () => {
    const id = b.dataset.alt, a = ALTS[id];
    const h = altHow(id), tip = `Gesto: ${h.gesture} (tecla ${h.key}). ${h.effect}`;
    if (!lvl.spells.includes(id) && (S.mode !== 'free' || canUnlockAlt(id))) { // conquista de verdade (vale em todos os modos), também no Livre quando dá
      if (unlockAlt(id)) { sound.perk(); meta.altSeen[id] = true; toast(`${a.icon} ${a.name} conquistada!`, tip + ' Vale em todos os modos.'); }
      else toast(`🔒 ${a.name}`, `Precisa do nível ${a.level} e de ${a.pts} ponto${a.pts > 1 ? 's' : ''} de grimório.`);
    } else if (!lvl.spells.includes(id)) { // Livre sem pontos: só teste, e avisa
      const on = meta.lvl.alt[a.slot] === id; chooseAlt(a.slot, on ? null : id);
      if (!on) toast(`🧪 ${a.name} em teste`, `Só no modo Livre até você conquistar (nível ${a.level}, ${a.pts} ponto${a.pts > 1 ? 's' : ''}).`);
    }
    else { const on = meta.lvl.alt[a.slot] === id; chooseAlt(a.slot, on ? null : id); if (!on) { meta.altSeen[id] = true; toast(`${a.icon} ${a.name} ativa`, tip); } else toast(`${h.base.icon} ${h.base.name} de volta`, 'O gesto voltou a lançar a magia original.'); }
    renderEvolutions();
  };
  for (const b of $('evolist').querySelectorAll('button[data-u]')) b.onclick = () => { if (unlock(b.dataset.u)) { dropPlan('mage'); sound.perk(); toast(`${SPELL[b.dataset.u].icon} ${SPELL[b.dataset.u].name}`, 'Nova magia conquistada!'); renderEvolutions(); } };
}
