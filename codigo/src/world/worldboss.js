// Chefe de mundo: lógica pura — sem imports, para testar no Node.
// O evento em si fica em world/events.js (usa o Colosso, tipo 'boss').
// No modo livre, o chefe aparece no mapa; no coop, ele é MAIOR, mais difícil e mais
// forte. Nunca aparece dentro da masmorra (o updateEvents já exige !S.dungeon).
export const WORLD_BOSS_TIMEOUT_S = 300; // 5 min para derrotar, senão ele vai embora
export const WORLD_BOSS_DIST = 60; // nasce a 60 m do jogador

// Escala do chefe: solo é o Colosso normal; com 2+ jogadores na sala, o Colosso
// Ancião — mais vida, mais dano, maior e com recompensa maior.
export function worldBossSpec(players) {
  if (players >= 2) return { type: 'boss', name: '👑 Colosso Ancião', hpMul: 3.2, dmgMul: 1.8, scale: 1.7, crystals: 50, xp: 300, coop: true };
  return { type: 'boss', name: '👑 Colosso do Mundo', hpMul: 1.6, dmgMul: 1.2, scale: 1.25, crystals: 25, xp: 150, coop: false };
}
// Ponto de surgimento: a WORLD_BOSS_DIST do jogador, no ângulo dado.
export function bossSpawnPoint(px, pz, angle, dist = WORLD_BOSS_DIST) {
  return { x: px + Math.cos(angle) * dist, z: pz + Math.sin(angle) * dist };
}
// Vida e dano finais do chefe, a partir da base do tipo 'boss'.
export function bossStats(baseHp, baseDmg, spec) {
  return { hp: Math.round(baseHp * spec.hpMul), dmg: baseDmg * spec.dmgMul };
}
