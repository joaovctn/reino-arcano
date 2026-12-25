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
// distância de um ponto ao TRECHO que o projétil andou neste quadro. Medir só o ponto final deixava a flecha pular
// por cima de um lobo a 30 quadros por segundo: ela anda mais de 2 m por quadro.
export function sweepDist(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l)) : 0; return Math.hypot(px - ax - dx * t, pz - az - dz * t); }
// Ajuda de mira no celular: sem ninguém perto do ponto mirado, vale o monstro mais no centro da tela, à frente e ao alcance.
// O ponto mirado cai longe quando a câmera olha para o horizonte, e o golpe passava por cima de quem estava na frente.
// Só contra monstro: rival de duelo (e.rival) nunca entra aqui. O alvo de agora tem uma folga, para a mira não ficar pulando.
export const CONE = { cos: Math.cos(.36), range: 42, keep: .06 };
export function pickConeTarget(from, dir, enemies, last = null, cone = CONE) {
  const n = Math.hypot(dir.x, dir.z) || 1; let best = null, bs = -1;
  for (const e of enemies) {
    if (!e.alive || e.cloak || e.rival) continue; const dx = e.pos.x - from.x, dz = e.pos.z - from.z, d = Math.hypot(dx, dz); if (d > cone.range || d < .01) continue;
    const c = (dx * dir.x + dz * dir.z) / (d * n); if (c < (e === last ? cone.cos - cone.keep : cone.cos)) continue; const s = c - d / cone.range * .12 + (e === last ? cone.keep : 0); if (s > bs) { bs = s; best = e; }
  }
  return best;
}
