// Cálculos puros de combate (v29.0): Flurry Rush, Parry, Ataque Aéreo, Barris Explosivos e Cadeia de Raios.
// Sem three.js nem DOM — 100% testável no Node.

export const FLURRY_WINDOW_MS = 380;
export const PARRY_WINDOW_MS = 450;

// #1 Flurry Rush: esquivar perto de um golpe inimigo ativa câmera lenta + 2x dano
export function isPerfectDodge(lastThreatAt, now, windowMs = FLURRY_WINDOW_MS) {
  return lastThreatAt > 0 && now - lastThreatAt <= windowMs;
}

// #2 Parry com Escudo: levantar o escudo no instante do projétil devolve ele com dano dobrado
export function isPerfectParry(shieldRaisedAt, now, windowMs = PARRY_WINDOW_MS) {
  return shieldRaisedAt > 0 && now - shieldRaisedAt <= windowMs;
}

// #4 Ataque aéreo (Plunge Attack): dano e raio crescem com a altura da queda
export function plungeStats(height) {
  const h = Math.max(1.5, Math.min(35, height));
  return {
    dmg: Math.round(10 + h * 1.4),
    radius: Math.min(18, 5.5 + h * 0.35),
    knock: Math.min(28, 12 + h * 0.6)
  };
}

// #5 Cadeia de raios: escolhe até maxJumps alvos próximos sem repetir
export function pickChainTargets(origin, enemies, maxJumps = 3, range = 16) {
  const picked = [];
  let cur = origin;
  const used = new Set();
  for (let i = 0; i < maxJumps; i++) {
    let best = null, bd = range;
    for (const e of enemies) {
      if (!e.alive || used.has(e)) continue;
      const d = Math.hypot(e.pos.x - cur.x, e.pos.z - cur.z);
      if (d > 0.5 && d < bd) { bd = d; best = e; }
    }
    if (!best) break;
    used.add(best); picked.push(best); cur = best.pos;
  }
  return picked;
}

// #3 Barris explosivos: retorna vizinhos no raio para reação em cadeia
export function chainBarrels(origin, barrels, radius = 12) {
  return barrels.filter(b => !b.dead && Math.hypot(b.x - origin.x, b.z - origin.z) <= radius);
}
