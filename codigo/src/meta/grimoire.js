// Grimório: quais magias você já conquistou.
// @imports-begin
import { meta, saveMeta } from './talents.js';
import { S } from '../state.js';
import { settings } from '../core/settings.js';
import { online } from '../online/state.js';
// @imports-end
// Começa com as básicas; as outras pedem um NÍVEL mínimo e custam PONTOS de magia
// (os mesmos pontos das evoluções — você escolhe entre magia nova ou fortalecer as que tem).
// Só vale no modo batalha, história e masmorra: no modo livre tudo fica liberado para treinar.
// Para mudar o equilíbrio do jogo, basta mexer nesta tabela.

export const BASIC = ['storm']; // v42.0 MMORPG: começa no Nível 1 com 1 magia inicial simples (Raio Arcano)
export const UNLOCKS = {
  wave: { level: 2, cost: 1 },
  shield: { level: 2, cost: 1 },
  ice: { level: 3, cost: 1 },
  slash: { level: 3, cost: 1 },
  roots: { level: 4, cost: 1 },
  blink: { level: 4, cost: 1 },
  tornado: { level: 5, cost: 1 },
  quake: { level: 7, cost: 2 },
  meteor: { level: 9, cost: 2 },
  grab: { level: 11, cost: 1 },
  cataclysm: { level: 20, cost: 3 }, // suprema
  singularity: { level: 60, cost: 5 } // segunda suprema
};
meta.lvl ??= { xp: 0, level: 1, points: 0, evo: [] };
// quem já jogava antes do grimório existir não perde nada: ganha de graça o que o nível já permite
if (!meta.lvl.spells) { meta.lvl.spells = Object.keys(UNLOCKS).filter(id => meta.lvl.level >= UNLOCKS[id].level); saveMeta(); }
// v123: o Mago tinha quase o dobro de magias das outras classes. Quem tinha gasto pontos nas que saíram recebe tudo de volta.
const GONE = { pillar: 1, spikes: 1, rockfall: 2, blackhole: 2, pillars: 1, avalanche: 2 };
export function refundGone(l) {
  let n = 0; l.spells = (l.spells || []).filter(id => { if (!(id in GONE)) return true; n += GONE[id]; return false; });
  l.evo = (l.evo || []).filter(id => { if (!/^(pillar|spikes|rockfall)[12]$/.test(id)) return true; n++; return false; });
  if (l.alt) for (const s of Object.keys(l.alt)) if (l.alt[s] in GONE) delete l.alt[s];
  l.points = (l.points || 0) + n; return n;
}
if (refundGone(meta.lvl)) saveMeta();
const ranked = () => S.mode === 'mmorpg' || S.mode === 'battle' || S.mode === 'story' || !!S.dungeon; // !! garante true/false
export const owned = id => BASIC.includes(id) || meta.lvl.spells.includes(id) || !UNLOCKS[id];
// trancada = está numa partida que conta e você ainda não conquistou
// no mundo online vale o nível do herói de lá, não o do jogo solo
export const isLocked = id => online.on ? !!online.locked?.(id) : ranked() && !settings.allSpells && !owned(id);
export function canUnlock(id) { const u = UNLOCKS[id]; return u && !owned(id) && meta.lvl.level >= u.level && meta.lvl.points >= u.cost; }
export function unlock(id) {
  if (!canUnlock(id)) return false;
  meta.lvl.points -= UNLOCKS[id].cost; meta.lvl.spells.push(id); saveMeta(); return true;
}
