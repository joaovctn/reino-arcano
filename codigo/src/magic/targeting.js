// Seleção do alvo da mira assistida (puro, testável no Node).
// É o MESMO critério que a magia usa ao ser lançada (aim.js assist): o inimigo vivo mais
// perto do ponto mirado, num raio de 14 m. Inimigo invisível (cloak) não conta: a mira não
// pode puxar para o que o jogador não vê — antes o assist puxava e os colchetes do HUD
// marcavam outro, e em terceira pessoa ninguém sabia para onde a magia ia de verdade.
export const ASSIST_RADIUS = 14;
export function pickAssistTarget(aim, enemies, radius = ASSIST_RADIUS) {
  let best = null, bd = radius;
  for (const e of enemies) {
    if (!e.alive || e.cloak) continue;
    const d = Math.hypot(e.pos.x - aim.x, e.pos.z - aim.z);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
// ponto final da magia: a posição do alvo, se a mira puxou; senão o ponto mirado
export function assistPoint(aim, enemies, radius = ASSIST_RADIUS) {
  const t = pickAssistTarget(aim, enemies, radius);
  return t ? { x: t.pos.x, z: t.pos.z, target: t } : { x: aim.x, z: aim.z, target: null };
}
