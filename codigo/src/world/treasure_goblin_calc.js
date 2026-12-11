// Lógica pura do Goblin do Tesouro Dourado (v48.0 — Onda B #5):
// Monstro raro que nunca ataca, foge derrubando moedas e abre portal de fuga em 22 s.
// Sem Three.js / DOM — 100% testável no Node.

export const TREASURE_GOBLIN_CFG = {
  escapeS: 22,
  portalWarnS: 6,
  spawnMinS: 155,
  spawnMaxS: 230,
  fleeSpeed: 9.8,
  coinDropInterval: 0.48
};

export function goblinFleeDir(gx, gz, px, pz, timeSec = 0) {
  let dx = gx - px;
  let dz = gz - pz;
  let d = Math.hypot(dx, dz);
  if (d < 0.01) { dx = 1; dz = 0; d = 1; }
  dx /= d;
  dz /= d;
  // Zigue-zague lateral para ficar divertido de caçar
  const weave = Math.sin(timeSec * 2.5) * 0.42;
  let fx = dx - dz * weave;
  let fz = dz + dx * weave;
  // Desvia da Zona Segura de Valdória (centro 0,0 raio 68) para não fugir pra dentro da cidade
  const dc = Math.hypot(gx, gz);
  if (dc < 76 && dc > 0.1) {
    fx += (gx / dc) * 0.9;
    fz += (gz / dc) * 0.9;
  }
  const fl = Math.hypot(fx, fz) || 1;
  return { x: fx / fl, z: fz / fl };
}

export function treasureGoblinReward(lv = 1) {
  const L = Math.max(1, Math.floor(lv || 1));
  return {
    gold: 420 + L * 38,
    xp: 240 + L * 24,
    gearCount: 3
  };
}
