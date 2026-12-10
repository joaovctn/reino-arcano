// v38.0 — Matemática pura (sem Three.js/DOM) para as 5 melhorias gráficas + 5 melhorias físicas.
// Testável diretamente no Node.

// #1 Espuma na beira d'água e brilho do sol na água
export function shorelineFoamAlpha(waterY, groundY) {
  const depth = waterY - groundY;
  if (depth <= 0 || depth >= 1.1) return 0;
  return Math.max(0, Math.min(1, 1 - depth / 1.1));
}
export function sunGlitterStrength(dayK, rain = 0) {
  return Math.max(0, Math.min(1, dayK * (1 - rain * 0.85)));
}

// #2 Pool de luzes dinâmicas de magias
export const SPELL_LIGHT_POOL = 4;
export function spellLightIntensity(base, t, dur) {
  if (dur <= 0 || t <= 0) return 0;
  return base * Math.max(0, Math.min(1, t / dur));
}

// #3 Aurora Boreal e Estrelas Cadentes à noite
export function auroraAlpha(dayK, rain = 0) {
  return Math.max(0, Math.min(0.65, (1 - dayK * 1.6) * (1 - rain * 0.7)));
}

// #4 Névoa baixa nos vales e lago (amanhecer / entardecer)
export function groundMistAlpha(dayK) {
  const twilight = 1 - Math.min(1, Math.abs(dayK - 0.35) / 0.35);
  return Math.max(0.06, Math.min(0.45, twilight * 0.42));
}

// #5 Partículas de ambiente por bioma/horário
export function ambientParticleKind(dayK, nearCrater = false) {
  if (nearCrater) return 'ash';
  if (dayK < 0.32) return 'firefly';
  return 'pollen';
}

// #6 Propagação real de fogo guiada pelo vento
export function canSpreadFire(rain = 0, activeEmitters = 0, maxEmitters = 18) {
  return rain < 0.3 && activeEmitters > 0 && activeEmitters < maxEmitters;
}
export function fireSpreadTarget(src, windX, windZ, dist = 8) {
  const len = Math.hypot(windX, windZ);
  const dx = len > 0.05 ? windX / len : 0.7;
  const dz = len > 0.05 ? windZ / len : 0.7;
  return { x: src.x + dx * dist, z: src.z + dz * dist };
}

// #7 Avalanche / deslizamento de pedregulhos em encostas
export function isSteepSlope(hCenter, hX, hZ, step = 4) {
  const gx = (hX - hCenter) / step, gz = (hZ - hCenter) / step;
  return Math.hypot(gx, gz) > 0.18;
}
export function downhillDir(hCenter, hX, hZ, step = 4) {
  const gx = (hX - hCenter) / step, gz = (hZ - hCenter) / step;
  const mag = Math.hypot(gx, gz);
  if (mag < 1e-4) return { x: 1, z: 0, slope: 0 };
  return { x: -gx / mag, z: -gz / mag, slope: mag };
}

// #8 Ondas concêntricas na água
export const WATER_RIPPLE_CFG = { rings: 3, maxR: 16, dur: 1.4 };
export function rippleProgress(t, dur = WATER_RIPPLE_CFG.dur) {
  const u = Math.max(0, Math.min(1, t / dur));
  return { scale: 1 + u * WATER_RIPPLE_CFG.maxR, opacity: (1 - u) * 0.75 };
}

// #9 Dano progressivo em construções (rachaduras + telhas caindo)
export function buildingDamageStage(hp, maxHp) {
  if (hp <= 0) return 'collapse';
  const ratio = hp / Math.max(1, maxHp);
  return ratio <= 0.75 ? 'cracked' : 'intact';
}

// #10 Vento físico em bandeiras e deriva aerodinâmica
export function flagFlutterAngle(time, windStrength, phase = 0) {
  const s = Math.max(0.3, Math.min(4, windStrength || 0.8));
  return Math.sin(time * (3.2 + s * 1.4) + phase) * (0.18 + s * 0.12);
}
