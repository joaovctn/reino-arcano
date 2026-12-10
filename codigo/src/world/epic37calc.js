// v37.0 — Regras puras (sem Three.js/DOM) para as 10 novas mecânicas da atualização Cósmica.
// Testável diretamente no Node.

// #1 Domo de Gravidade Zero (Antigravidade)
export const ZEROG_CFG = { radius: 28, dur: 10, lift: 5.5, cd: 18000 };
export function inZeroGDome(center, pos, radius = ZEROG_CFG.radius) {
  if (!center || !pos) return false;
  return Math.hypot(pos.x - center.x, pos.z - center.z) <= radius;
}

// #2 Gancho Arcano (Grapple estilo AoT / Homem-Aranha)
export const GRAPPLE_CFG = { maxDist: 95, speed: 54, stopDist: 3.5, cd: 3500 };
export function grappleStep(cur, target, dt, speed = GRAPPLE_CFG.speed) {
  const dx = target.x - cur.x, dy = target.y - cur.y, dz = target.z - cur.z;
  const d = Math.hypot(dx, dy, dz);
  if (d <= GRAPPLE_CFG.stopDist || d < 1e-4) return { x: target.x, y: target.y, z: target.z, done: true };
  const step = Math.min(d, speed * dt) / d;
  return { x: cur.x + dx * step, y: cur.y + dy * step, z: cur.z + dz * step, done: false };
}

// #3 Espelho Dimensional (Refletor de Magias 2×)
export const MIRROR_CFG = { width: 9, height: 6, dur: 8, dmgMul: 2.0, cd: 14000 };
export function mirrorHits(mirrorPos, mirrorNormal, point, halfW = MIRROR_CFG.width * 0.5) {
  if (!mirrorPos || !point) return false;
  const dx = point.x - mirrorPos.x, dz = point.z - mirrorPos.z;
  const distPlane = Math.abs(dx * mirrorNormal.x + dz * mirrorNormal.z);
  const along = Math.abs(dx * -mirrorNormal.z + dz * mirrorNormal.x);
  return distPlane < 2.2 && along <= halfW;
}

// #4 Arco Celestial (Disparo Perfurante + Chuva de 20 Flechas)
export const BOW_CFG = { range: 75, pierceDmg: 22, rainCount: 20, rainR: 11, rainDmg: 14, cd: 12000 };
export function bowLineHit(origin, dir, target, maxDist = BOW_CFG.range, width = 2.6) {
  const dx = target.x - origin.x, dz = target.z - origin.z;
  const along = dx * dir.x + dz * dir.z;
  if (along < 0 || along > maxDist) return false;
  const side = Math.abs(dx * -dir.z + dz * dir.x);
  return side <= width;
}

// #5 Ritual do Eclipse Solar Real
export const ECLIPSE_CFG = { dur: 18, crystalMul: 2, dmgMul: 1.35, cd: 35000 };
export function eclipseBonuses(active) {
  return active ? { crystalMul: ECLIPSE_CFG.crystalMul, dmgMul: ECLIPSE_CFG.dmgMul } : { crystalMul: 1, dmgMul: 1 };
}

// #6 Prisão de Cristais (Jaula Rúnica de 8 pilares)
export const PRISON_CFG = { radius: 7.5, pillars: 8, dur: 9, shockDmg: 4, cd: 16000 };
export function prisonPillarCoords(cx, cz, r = PRISON_CFG.radius, n = PRISON_CFG.pillars) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r };
  });
}
export function clampInsidePrison(center, pos, r = PRISON_CFG.radius - 0.8) {
  const dx = pos.x - center.x, dz = pos.z - center.z, d = Math.hypot(dx, dz);
  if (d <= r || d < 1e-4) return { x: pos.x, z: pos.z, hitWall: false };
  return { x: center.x + (dx / d) * r, z: center.z + (dz / d) * r, hitWall: true };
}

// #7 Colosso Guardião Aliado (12 metros)
export const GUARDIAN_CFG = { height: 12, dur: 20, speed: 9.5, stompCd: 2.2, stompR: 16, stompDmg: 24, cd: 30000 };

// #8 Sinfonia Rúnica (Mini-jogo de Ritmo de 4 notas)
export const SYMPHONY_NOTES = [
  { id: 'arc', icon: '🔮', name: 'Arcano', freq: 523.25 },
  { id: 'bolt', icon: '⚡', name: 'Raio', freq: 659.25 },
  { id: 'fire', icon: '🔥', name: 'Fogo', freq: 783.99 },
  { id: 'ice', icon: '❄️', name: 'Gelo', freq: 1046.5 }
];
export function generateSymphonySeq(rnd = Math.random) {
  return Array.from({ length: 4 }, () => SYMPHONY_NOTES[Math.floor(rnd() * SYMPHONY_NOTES.length)].id);
}
export function checkSymphonyInput(seq, step, noteId) {
  if (!Array.isArray(seq) || step >= seq.length) return { ok: false, done: false };
  if (seq[step] !== noteId) return { ok: false, done: false };
  return { ok: true, done: step + 1 >= seq.length };
}

// #9 Radar de Tesouro Enterrado (Quente / Frio)
export const TREASURE_CFG = { minR: 50, maxR: 115, digR: 14, rewardCrystals: 50 };
export function treasurePulseRate(dist) {
  if (dist <= 12) return 0.22;
  if (dist <= 30) return 0.45;
  if (dist <= 60) return 0.85;
  return 1.5;
}
export function treasureTempLabel(dist) {
  if (dist <= 14) return '🔥 PELANDO! Use Terremoto ou Meteoro aqui!';
  if (dist <= 35) return '🟠 Quente! Está bem perto!';
  if (dist <= 70) return '🟡 Morno... siga o anel!';
  return '🔵 Frio... procure em outra direção.';
}

// #10 Câmera Drone Livre (360° em Câmera Lenta)
export const DRONE_CFG = { timeScale: 0.15, orbitSpeed: 1.4, minDist: 6, maxDist: 65 };
export function droneCameraPos(focus, yaw, pitch, dist) {
  const cp = Math.cos(pitch);
  return {
    x: focus.x + Math.sin(yaw) * cp * dist,
    y: focus.y + Math.sin(pitch) * dist + 4,
    z: focus.z + Math.cos(yaw) * cp * dist
  };
}
