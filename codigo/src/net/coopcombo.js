// Combo cooperativo: lógica pura — sem imports, para testar no Node.
// No coop, se dois jogadores lançarem magias ao mesmo tempo (janela curta, ~2 s)
// no mesmo alvo/área, sai uma magia combinada maior. A fiação fica em net/coop.js
// (noteCoopCast anota cada lançamento; fireCoopCombo dispara o efeito).
export const COOP_COMBO_WINDOW_MS = 2000; // janela: os dois lançamentos em até 2 s
export const COOP_COMBO_RANGE = 15; // e a até 15 m um do outro
export const COOP_COMBO_COOLDOWN_MS = 3000; // um combo a cada 3 s, no máximo
// Elemento de cada magia compartilhável (o gelo entra pelo gancho do canal em spells.js).
export const ELEMENT_OF = { meteor: 'fire', strike: 'bolt', wave: 'force', roots: 'nature', nova: 'arcane', pillar: 'earth', rockfall: 'earth', spikes: 'earth', ice: 'ice' };
export const COOP_COMBOS = {
  'fire+fire': { id: 'fire+fire', name: '☄️ Meteoro Duplo' },
  'fire+ice': { id: 'fire+ice', name: '💨 Explosão de Vapor' },
  'bolt+ice': { id: 'bolt+ice', name: '🌨️ Tempestade Glacial' },
  'earth+fire': { id: 'earth+fire', name: '🌋 Chuva de Magma' },
  'bolt+fire': { id: 'bolt+fire', name: '⚡ Explosão de Plasma' }
};
export const COOP_COMBO_IDS = Object.keys(COOP_COMBOS);
export const coopComboFor = (a, b) => COOP_COMBOS[[a, b].sort().join('+')] || { id: 'combo', name: '💥 Magia Combinada' };
// Dois lançamentos de jogadores diferentes, dentro da janela e do alcance → combo no ponto médio.
export function matchCoopCombo(casts, now) {
  for (let i = casts.length - 1; i >= 0; i--) for (let j = i - 1; j >= 0; j--) {
    const a = casts[i], b = casts[j];
    if (a.from === b.from) continue;
    if (now - a.at > COOP_COMBO_WINDOW_MS || now - b.at > COOP_COMBO_WINDOW_MS) continue;
    const dx = a.p.x - b.p.x, dz = a.p.z - b.p.z;
    if (dx * dx + dz * dz > COOP_COMBO_RANGE * COOP_COMBO_RANGE) continue;
    const combo = coopComboFor(ELEMENT_OF[a.kind] || 'arcane', ELEMENT_OF[b.kind] || 'arcane');
    return { id: combo.id, name: combo.name, p: { x: (a.p.x + b.p.x) / 2, y: 0, z: (a.p.z + b.p.z) / 2 }, a: a.kind, b: b.kind };
  }
  return null;
}
export function pruneCasts(casts, now) {
  for (let i = casts.length - 1; i >= 0; i--) if (now - casts[i].at > COOP_COMBO_WINDOW_MS) casts.splice(i, 1);
  return casts;
}
