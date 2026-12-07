// Reações entre elementos — a decisão pura (o que acontece), sem efeitos nem dano.
// magic/elements.js aplica o resultado (partículas, som, dano). Puro para testar no Node.
export function elemMulRain(el, rain) {
  if (el === 'bolt') return 1 + rain * .5;
  if (el === 'fire') return 1 - rain * .4;
  return 1;
}
// estado do inimigo que importa para a reação: { alive, frozen, wet, burnT }
//   gelo + fogo  → VAPOR: descongela com dano e a nuvem cega quem está perto
//   água + raio  → ELETROCUTADO: dano extra e o choque pula para os molhados perto
//   água + fogo  → apaga o fogo (só vapor)
//   água         → molha (8 s); se estava queimando, apaga com vapor
//   gelo         → sem reação em elements.js (o congelamento vive em magic/spells.js)
//   terra + fogo → MAGMA: dano extra e vapor quente (a pedra queima por dentro)
//   terra + água → LAMA: o chão molhado vira lama e o inimigo anda devagar (4 s)
export function reactionOf(el, e) {
  if (!e.alive) return null;
  if (el === 'fire') {
    if (e.frozen > 0) return { kind: 'vapor', dmg: 4, steam: 9, unfreeze: true };
    if (e.wet > 0) return { kind: 'steam', steam: 3 };
  } else if (el === 'bolt') {
    if (e.wet > 0) return { kind: 'electrocuted', dmg: 4, stun: 1.2, chain: 14 };
  } else if (el === 'water') {
    return { kind: 'wet', wet: 8, steam: e.burnT > 0 ? 3 : 0 };
  } else if (el === 'earth') { // escola de Terra (item 29)
    if (e.burnT > 0) return { kind: 'magma', dmg: 6, steam: 4 };
    if (e.wet > 0) return { kind: 'mud', mud: 4 };
  }
  return null;
}
