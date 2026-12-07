// Sequência de acertos: lógica pura — sem imports, para testar no Node.
// Acertar inimigos sem tomar dano vai aumentando o dano: +5% por acerto consecutivo,
// até o limite de +100% (×2). Tomar qualquer dano zera a sequência (o zeramento já
// existe em meta/matchstats.js: mHit() soma, mHurt() zera). A fiação fica em
// magic/combat2.js (o multiplicador entra no combatMul, usado pelo damageEnemy).
export const STREAK_STEP = 0.05; // +5% de dano por acerto consecutivo
export const STREAK_CAP = 20; // no máximo 20 acertos contam: ×2 de dano
export function streakMult(streak) {
  return Math.round((1 + Math.min(STREAK_CAP, Math.max(0, streak)) * STREAK_STEP) * 100) / 100;
}
export function streakLabel(streak) {
  return `🔥 Sequência ×${streakMult(streak).toFixed(2).replace(/\.?0+$/, '')} (${streak} acertos)`;
}
