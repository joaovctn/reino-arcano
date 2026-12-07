// Mutadores de batalha (puros, testáveis no Node): 1–3 opcionais antes da batalha,
// cada um com +25% de cristais. O "chão de gelo" do pedido virou "vento gelado":
// o gelo do jogo (fx/icefloor.js) só existe sobre a água, e a batalha é em terra.
export const MUTATORS = [
  { id: 'swift', icon: '💨', name: 'Inimigos velozes', desc: 'Inimigos 30% mais rápidos', bonus: .25 },
  { id: 'mana', icon: '🔮', name: 'Mana dobrada', desc: 'Mana regenera o dobro', bonus: .25 },
  { id: 'night', icon: '🌙', name: 'Noite eterna', desc: 'A batalha inteira é de noite', bonus: .25 },
  { id: 'horde', icon: '👹', name: 'Horda', desc: '50% mais inimigos por onda', bonus: .25 },
  { id: 'glass', icon: '💔', name: 'Mago de vidro', desc: 'Você começa com 60 de vida', bonus: .25 },
  { id: 'cold', icon: '🥶', name: 'Vento gelado', desc: 'Rajadas frias te deixam lento', bonus: .25 }
];
export const MAX_MUTATORS = 3;
export const MUTATOR_BONUS = .25; // +25% de cristais por mutador
export const mutBonus = list => (Array.isArray(list) ? list.length : 0) * MUTATOR_BONUS;
export const hasMut = (list, id) => Array.isArray(list) && list.includes(id);
// só ids conhecidos, sem repetição, no máximo 3 — o que vem da rede ou da tela passa aqui
export function validMutators(list) {
  if (!Array.isArray(list)) return [];
  return [...new Set(list)].filter(id => MUTATORS.some(m => m.id === id)).slice(0, MAX_MUTATORS);
}
