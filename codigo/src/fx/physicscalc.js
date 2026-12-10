// Cálculos puros de física (v28.2): sem three.js nem DOM — 100% testável no Node.
// Cobre: inércia/atrito, escorregar em ladeiras e gelo, correntes térmicas no planador,
// empuxo e ondas na água, vento climático, arco de arremesso + dano de parede, impacto de
// destroços voando e esmagamento de árvores tombando.

// 1) Inércia suave do jogador (tração muda por superfície: terra = 13, gelo = 2.6, água = 5.5, ar = 4.5)
export function playerAccel(cur, target, dt, traction = 13) {
  const k = 1 - Math.exp(-Math.max(0.5, traction) * Math.max(0, dt));
  return cur + (target - cur) * k;
}

// 2) Escorregar em encostas muito íngremes (gradiente gx, gz = dh/dx, dh/dz)
export function slopeSlide(gx, gz, maxSlope = 0.78) {
  const s = Math.hypot(gx, gz);
  if (s <= maxSlope) return { x: 0, z: 0, sliding: false };
  const excess = Math.min(2.5, s - maxSlope);
  // desliza na direção contrária ao gradiente (morro abaixo)
  const spd = excess * 12;
  return { x: (-gx / s) * spd, z: (-gz / s) * spd, sliding: true };
}

// 3) Intensidade do impacto ao pousar (0..1)
export function fallImpact(vy) {
  if (vy >= -9) return 0;
  return Math.min(1, (-vy - 9) / 18);
}

// 4) Corrente térmica no planador (estilo Zelda BotW): fogo no chão e gêiseres levantam o mago
export function thermalLift(px, pz, py, sources) {
  let lift = 0;
  for (const s of sources) {
    const r = s.r || 9;
    const d = Math.hypot(px - s.x, pz - s.z);
    if (d > r) continue;
    const h = py - (s.y ?? 0);
    if (h < -2 || h > (s.maxH || 42)) continue;
    const falloff = (1 - d / r) * (1 - Math.max(0, h) / (s.maxH || 42));
    lift = Math.max(lift, (s.strength || 12) * Math.max(0.25, falloff));
  }
  return lift;
}

// 5) Empuxo na água para madeira/árvores no Rapier
export function buoyancyForce(y, waterY, halfH, vy, density = 0.52) {
  const bottom = y - halfH;
  if (bottom >= waterY) return { fy: 0, drag: 0, submerged: 0 };
  const submerged = Math.min(1, (waterY - bottom) / Math.max(0.1, halfH * 2));
  // gravidade do Rapier é 24: empuxo > 24/density faz madeira boiar perto da superfície
  const fy = (24 / Math.max(0.2, density)) * submerged;
  const drag = -vy * 4.5 * submerged;
  return { fy, drag, submerged };
}

// 6) Força de impacto na água (respingo + onda radial que empurra objetos boiando)
export function splashPower(mass, vy) {
  const sp = Math.abs(vy);
  if (sp < 3) return { count: 0, radius: 0, push: 0 };
  const k = Math.min(3, (sp / 12) * Math.sqrt(Math.max(0.4, mass)));
  return { count: Math.round(6 + k * 14), radius: 5 + k * 9, push: 4 + k * 10 };
}

// 7) Vento global (tempestades, nevascas e brisa natural): empurra capa, flechas e destroços leves
export function windVector(timeSec, rain = 0, snow = 0, storm = 0) {
  const base = 0.8 + rain * 3.5 + snow * 4.5 + storm * 6.5;
  const gust = 1 + 0.35 * Math.sin(timeSec * 0.7) + 0.2 * Math.sin(timeSec * 2.1);
  const ang = 0.65 + Math.sin(timeSec * 0.12) * 0.45;
  const mag = base * gust;
  return { x: Math.cos(ang) * mag, z: Math.sin(ang) * mag, strength: mag };
}

// 8) Arco vertical de arremesso em inimigos + dano extra ao bater em parede/árvore/inimigo
export function knockArcVy(knock, mass = 1) {
  if (knock < 5) return 0;
  return Math.min(18, (knock * 0.48) / Math.max(0.5, mass));
}
export function wallSlamDamage(speed, threshold = 8) {
  if (speed < threshold) return 0;
  return Math.min(18, Math.round((speed - threshold) * 0.9 + 2));
}

// 9) Dano quando destroço voando pelo Rapier acerta um inimigo
export function debrisHitDamage(speed, mass = 1) {
  if (speed < 7) return 0;
  return Math.min(22, Math.round((speed - 6) * 0.85 * Math.sqrt(Math.max(0.5, mass))));
}

// 10) Dano quando uma árvore tombando esmaga um inimigo
export function treeCrushDamage(height) {
  return Math.min(28, Math.round(8 + Math.max(2, height) * 1.1));
}
