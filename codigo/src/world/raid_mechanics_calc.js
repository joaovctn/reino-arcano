// Lógica pura das Mecânicas de Raide estilo WoW (v49.0 — Onda C #10):
// Runas de Absorção ("Soak Circles") e Pilares de Escudo durante Chefes de Mundo / Masmorra.
// Sem Three.js / DOM — 100% testável no Node.

export const RAID_CFG = {
  soakIntervalS: 13,
  soakDurationS: 6.5,
  soakHoldS: 1.1,
  soakRadius: 4.4,
  buffDurationS: 12,
  buffDmgMul: 1.4,
  failDamage: 20,
  pillarIntervalS: 19,
  pillarHpRatio: 0.22,
  pillarArmorMul: 0.35
};

export function createSoakState(x, z) {
  return {
    x,
    z,
    r: RAID_CFG.soakRadius,
    timeLeft: RAID_CFG.soakDurationS,
    hold: 0,
    status: 'active' // 'active' | 'absorbed' | 'exploded'
  };
}

export function stepSoakState(soak, dt, playerDist) {
  if (!soak || soak.status !== 'active') return soak;
  const d = Math.max(0, dt);
  soak.timeLeft = Math.max(0, soak.timeLeft - d);
  if (playerDist <= soak.r) {
    soak.hold += d;
    if (soak.hold >= RAID_CFG.soakHoldS) {
      soak.status = 'absorbed';
      return soak;
    }
  } else {
    soak.hold = Math.max(0, soak.hold - d * 0.5);
  }
  if (soak.timeLeft <= 0) {
    soak.status = 'exploded';
  }
  return soak;
}
