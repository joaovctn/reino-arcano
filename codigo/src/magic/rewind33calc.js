// Cálculos puros da v33.0 (Voltar no Tempo, Singularidade e Tornado Guiado) — 100% testável no Node.

// #1 Voltar no Tempo (Rewind): curva suave de reconstrução (0..1)
export function rewindProgress(elapsed, duration = 1.8) {
  if (duration <= 0) return 1;
  const u = Math.max(0, Math.min(1, elapsed / duration));
  return u * u * (3 - 2 * u); // smoothstep
}

// #2 Singularidade: força gravitacional radial + espiral tangencial
export function singularityForce(dist, maxR = 34) {
  if (dist <= 0.5 || dist >= maxR) return { pull: 0, swirl: 0 };
  const k = 1 - dist / maxR;
  return {
    pull: 10 + 34 * k * k,
    swirl: 6 + 18 * k
  };
}

// #3 Tornado guiado pela mira: calcula nova velocidade XZ apontando suavemente para o alvo
export function steerTornadoVel(posX, posZ, velX, velZ, targetX, targetZ, speed = 13, dt = 0.016) {
  const dx = targetX - posX, dz = targetZ - posZ;
  const d = Math.hypot(dx, dz);
  if (d < 1.5) return { x: velX * Math.max(0, 1 - dt * 2), z: velZ * Math.max(0, 1 - dt * 2) };
  const wantX = (dx / d) * speed, wantZ = (dz / d) * speed;
  const k = Math.min(1, dt * 3.2);
  return {
    x: velX + (wantX - velX) * k,
    z: velZ + (wantZ - velZ) * k
  };
}
