// Talentos: progressão permanente. Antes se compravam com cristais e o máximo chegava
// @imports-begin
import { D } from '../config.js';
import { statMax } from './stats.js';
import { loadJSON, num, saveJSON } from '../core/store.js';
import { TALENT_MAX_LEVEL, talentCap } from './levels.js';
// @imports-end
// rápido demais; agora (Parte B, item 1) cada nível de status custa 1 ponto de status,
// ganho ao subir de nível, e o teto de cada status sobe com o nível do jogador
// (1 nível de status a cada 5 níveis — ver meta/levels.js). Os cristais continuam
// valendo para equipamento, visual e missões. Salvos no aparelho (localStorage) e
// aplicados no começo de toda partida.
import { stats, mods } from '../state.js';
export const TALENTS = [
  { id: 'vida', icon: '❤️', name: 'Vigor', desc: '+15 de vida máxima por nível', apply: l => { stats.maxHp += 15 * l; stats.hp = stats.maxHp; } },
  { id: 'mana', icon: '💧', name: 'Fonte arcana', desc: '+12% de regeneração de mana por nível', apply: l => mods.manaRegen *= 1 + .12 * l },
  { id: 'dano', icon: '🔥', name: 'Poder bruto', desc: '+8% de dano por nível', apply: l => mods.dmg *= 1 + .08 * l },
  { id: 'custo', icon: '📜', name: 'Economia', desc: '-6% no custo das magias por nível', apply: l => mods.cost *= 1 - .06 * l },
  { id: 'gelo', icon: '❄️', name: 'Inverno', desc: 'Congela 20% mais rápido por nível', apply: l => mods.freeze *= 1 + .2 * l },
  { id: 'vamp', icon: '🩸', name: 'Sede', desc: 'Cada inimigo derrotado cura 2 por nível', apply: l => mods.vamp += 2 * l },
  { id: 'raio', icon: '⚡', name: 'Condutor', desc: 'Raios saltam para +1 inimigo por nível', apply: l => mods.chain += l },
  { id: 'familiar', icon: '🦉', name: 'Familiar', desc: 'Um espírito voa ao seu lado e ataca sozinho. Mais rápido e forte a cada nível', apply: () => {} },
  { id: 'bencao', icon: '🎁', name: 'Bênção', desc: 'A batalha já começa com uma melhoria aleatória', apply: () => {} }
];
export const meta = { crystals: 0, levels: {}, story: 0, best: 0 };
Object.assign(meta, loadJSON('reino-meta', {}, m => {
  // conserta campos que, se viessem estragados, quebrariam telas inteiras
  m.crystals = num(m.crystals); m.story = num(m.story, 0, 0, 99); m.best = num(m.best);
  if (typeof m.levels !== 'object' || !m.levels) m.levels = {};
  if (m.inv && !Array.isArray(m.inv)) m.inv = [];
  if (m.lvl && (typeof m.lvl !== 'object' || !Number.isFinite(m.lvl.level))) delete m.lvl;
  return m;
}));
const save = () => saveJSON('reino-meta', meta);
export const saveMeta = () => save();
export const level = id => meta.levels[id] || 0;
// Comprar status (Parte B, item 1): 1 ponto de status por nível, com teto por nível
// do jogador. O nível antigo do status continua valendo mesmo acima do teto — o teto
// só trava a PRÓXIMA compra, até o jogador subir de nível.
export function buy(id) {
  const t = TALENTS.find(x => x.id === id);
  if (!t || !meta.lvl) return false;
  const l = level(id);
  if (l >= TALENT_MAX_LEVEL || l >= talentCap(meta.lvl.level ?? 1)) return false;
  if ((meta.lvl.statPoints ?? 0) < 1) return false;
  meta.lvl.statPoints -= 1; meta.levels[id] = l + 1; save(); return true;
}
export function applyTalents() { for (const t of TALENTS) if (level(t.id)) t.apply(level(t.id)); }
// cristais: 1 a cada 120 pontos, mais o prêmio da missão
export function earn(score, bonus = 0) { const n = Math.round((Math.floor(score / 120) + bonus) * D().reward); meta.crystals += n; meta.best = Math.max(meta.best, score); save(); return n; }
export function storyDone(id) { meta.story = Math.max(meta.story, id); save(); statMax('story', meta.story); }
