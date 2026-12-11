// Lógica pura de Karma / Modo PK e Guardas Reais de Valdória (v49.0 — Onda C #9).
// Inspirado em Lineage II: alternar Pacífico/Caos (PK), Nome Vermelho e purificação no Altar.
// Sem Three.js / DOM — 100% testável no Node.

export const KARMA_THRESHOLDS = {
  suspect: -1,
  outlaw: -50
};

export function karmaStatus(karma = 0) {
  const k = Number.isFinite(karma) ? karma : 0;
  if (k <= KARMA_THRESHOLDS.outlaw) return 'outlaw';
  if (k <= KARMA_THRESHOLDS.suspect) return 'suspect';
  return 'peaceful';
}

export function cleanseCost(karma = 0) {
  const neg = Math.max(0, -(Number.isFinite(karma) ? karma : 0));
  if (neg <= 0) return 0;
  return Math.max(150, Math.round(neg * 8));
}

export function applyKillKarma({ pkOn = false, targetType = 'mob', mobLv = 1, karma = 0 } = {}) {
  const cur = Number.isFinite(karma) ? karma : 0;
  // Matar jogador/aldeão/guarda em modo Caos derruba o Karma para Fora-da-Lei
  if (pkOn && (targetType === 'player' || targetType === 'villager' || targetType === 'guard' || targetType === 'infraction')) {
    return Math.max(-500, cur - 60);
  }
  // Caçar monstros fortes (Nv >= 15) purifica Karma negativo gradualmente
  if (cur < 0 && targetType === 'mob' && mobLv >= 15) {
    return Math.min(0, cur + 12);
  }
  return cur;
}

export const ROYAL_GUARD_POSTS = [
  { id: 'guard_s', x: 0, z: 46, yaw: 0 },
  { id: 'guard_n', x: 0, z: -46, yaw: Math.PI },
  { id: 'guard_e', x: 46, z: 0, yaw: Math.PI / 2 },
  { id: 'guard_w', x: -46, z: 0, yaw: -Math.PI / 2 }
];
