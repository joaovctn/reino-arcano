// Forja de magias — as regras puras (dados, nomes e números), sem cena nem inimigos.
// magic/forge.js aplica (custo de mana, recarga, projéteis). Puro para testar no Node.
export const ELEMENTS = {
  fire: { name: 'Fogo', adj: 'Flamejante', kind: 'fire', col: [4, 1.4, .3] },
  ice: { name: 'Gelo', adj: 'Glacial', kind: 'ice', col: [.8, 2.6, 4] },
  bolt: { name: 'Raio', adj: 'Elétrica', kind: 'bolt', col: [2.2, 2.4, 5] },
  earth: { name: 'Terra', adj: 'Telúrica', kind: 'earth', col: [2.2, 1.4, .5] },
  arcane: { name: 'Arcano', adj: 'Arcana', kind: 'arcane', col: [2.6, .9, 4] }
};
export const SHAPES = { orb: 'Orbe', wave: 'Onda', rain: 'Chuva', ring: 'Anel', lance: 'Lança' };
export const EFFECTS = { boom: 'da Explosão', stun: 'Atordoante', pull: 'Gravitacional', drain: 'Vampírica' };
export const MAX_FORGED = 3, FORGE_COST = 30, FORGE_CD = 4000;
// dano base (× mods.dmg) por forma: orbe explode, onda é cone, chuva são 5 impactos,
// anel explode em volta, lança atravessa em linha
export const SHAPE_DMG = { orb: 7, wave: 6, rain: 4.5, ring: 6, lance: 8 };
export const forgedName = f => `${SHAPES[f.shape]} ${ELEMENTS[f.el].adj} ${EFFECTS[f.fx]}`;
// arcano bate mais forte; terra arremessa (empurrão 10 em vez de 4)
export const forgeDmgMul = el => el === 'arcane' ? 1.3 : 1;
export const forgeKnock = el => el === 'earth' ? 10 : 4;
export const isForgedValid = f => !!f && !!ELEMENTS[f.el] && !!SHAPES[f.shape] && !!EFFECTS[f.fx];
