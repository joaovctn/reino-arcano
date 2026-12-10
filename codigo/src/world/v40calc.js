// v40.0 — Regras puras (sem Three.js/DOM) para as 8 novas mecânicas criativas.
// Testável diretamente no Node.

// #1 Halo de 6 Espadas Voadoras
export const SWORDS_CFG = { count: 6, dur: 18, range: 28, dmg: 14, fireCd: 0.65, cd: 20000 };
export function swordHaloPos(px, py, pz, yaw, idx, time, count = SWORDS_CFG.count) {
  const a = (idx / count) * Math.PI * 2 + time * 1.4;
  const r = 1.65;
  const bx = Math.sin(yaw) * 1.1, bz = Math.cos(yaw) * 1.1;
  return {
    x: px + bx + Math.cos(a) * Math.cos(yaw) * r,
    y: py + 2.3 + Math.sin(a) * r * 0.75,
    z: pz + bz - Math.cos(a) * Math.sin(yaw) * r
  };
}

// #2 Catapulta Arcana Funcional
export const CATAPULT_CFG = { dist: 115, peakH: 38, dur: 2.3, triggerR: 3.6 };
export function catapultArcPos(start, end, u, peakH = CATAPULT_CFG.peakH) {
  const t = Math.max(0, Math.min(1, u));
  return {
    x: start.x + (end.x - start.x) * t,
    y: start.y + (end.y - start.y) * t + 4 * peakH * t * (1 - t),
    z: start.z + (end.z - start.z) * t
  };
}

// #3 Simulador de Guerras IA vs IA (Diretor de Batalha)
export const WAR_PRESETS = [
  { id: 'golem_vs_arch', icon: '🗿', name: '6 Golems × 10 Arqueiros', blue: ['golem', 6], red: ['archer', 10] },
  { id: 'knight_vs_wraith', icon: '⚔️', name: '8 Cavaleiros × 8 Espectros', blue: ['knight', 8], red: ['wraith', 8] },
  { id: 'chaos_war', icon: '🔥', name: 'Guerra Total (12 × 12)', blue: ['knight', 12], red: ['golem', 12] }
];
export function pickWarTarget(self, list) {
  let best = null, bd = 1e9;
  for (const e of list) {
    if (!e.alive || !e.warTeam || e.warTeam === self.warTeam) continue;
    const d = Math.hypot(e.pos.x - self.pos.x, e.pos.z - self.pos.z);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

// #4 Desenhar Runas no Toque (Reconhecedor Geométrico Puro)
export function classifyTouchRune(pts) {
  if (!Array.isArray(pts) || pts.length < 5) return 'slash';
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, len = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
    if (i > 0) len += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
  }
  const diag = Math.hypot(maxX - minX, maxY - minY) || 1;
  const endDist = Math.hypot(pts[pts.length - 1].x - pts[0].x, pts[pts.length - 1].y - pts[0].y);
  // Loop fechado -> Círculo (Onda + Escudo)
  if (endDist < diag * 0.38 && len > diag * 2.1) return 'circle';
  // Conta mudanças bruscas de direção horizontal (Z / zigzag)
  let dxFlips = 0, lastDx = 0;
  for (let i = 2; i < pts.length; i += 2) {
    const dx = pts[i].x - pts[i - 2].x;
    if (Math.abs(dx) > 6) {
      if (lastDx && Math.sign(dx) !== Math.sign(lastDx)) dxFlips++;
      lastDx = dx;
    }
  }
  if (dxFlips >= 2) return 'zigzag';
  if (dxFlips === 1 && len > diag * 1.5) return 'triangle';
  return 'tornado';
}

// #5 Eco do Passado (Replay Fantasma 8 s)
export const ECHO_CFG = { dur: 8, sampleHz: 12 };
export function sampleEchoFrame(frames, elapsed, dur = ECHO_CFG.dur) {
  if (!frames.length) return null;
  const u = Math.max(0, Math.min(1, elapsed / Math.max(0.1, dur)));
  const idx = Math.min(frames.length - 1, Math.floor(u * frames.length));
  return frames[idx];
}

// #6 Chão Vivo (Óleo Explosivo, Lama, Gelo)
export const SURFACE_TYPES = {
  oil: { id: 'oil', icon: '🛢️', name: 'Óleo Explosivo', r: 5.5, dur: 25, col: '#18181b' },
  mud: { id: 'mud', icon: '🟤', name: 'Lama Pegajosa', r: 6.0, dur: 20, col: '#5c4033' },
  ice: { id: 'ice', icon: '🧊', name: 'Pista de Gelo', r: 6.5, dur: 20, col: '#7dd3fc' }
};
export function inSurfacePatch(patch, pos) {
  return Math.hypot(pos.x - patch.x, pos.z - patch.z) <= patch.r;
}

// #7 Roleta do Caos (Eventos a cada 25 s)
export const CHAOS_WHEEL_INTERVAL = 25;
export const CHAOS_RULES = [
  { id: 'moon', icon: '🌙', name: 'Gravidade da Lua', desc: 'Pulos gigantes em câmera leve!' },
  { id: 'barrels', icon: '🛢️', name: 'Chuva de Barris', desc: 'Barris explosivos caem do céu!' },
  { id: 'bighead', icon: '🎈', name: 'Inimigos Gigantes', desc: 'Todos os inimigos crescem 1,6×!' },
  { id: 'infmana', icon: '🔮', name: 'Mana Infinita', desc: 'Mana cheia sem parar!' },
  { id: 'turbo', icon: '⚡', name: 'Velocidade Turbo', desc: 'Tudo 2× mais frenético!' }
];
export function rollChaosRule(prevId = null, rnd = Math.random) {
  const pool = CHAOS_RULES.filter(r => r.id !== prevId);
  return pool[Math.floor(rnd() * pool.length) % pool.length];
}

// #8 Cerco à Vila (3 ondas defendendo o Cristal)
export const SIEGE_CFG = { waves: 3, crystalHp: 100, reward: 80 };
export function siegeWaveCount(wave) {
  return 4 + wave * 3;
}
