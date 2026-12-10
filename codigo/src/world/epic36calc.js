// v36.0 — Regras puras (sem Three.js/DOM) para as 10 grandes novidades da atualização Épica.
// Testável diretamente no Node.

// #1 Choque de Poderes (Beam Clash estilo anime)
export const CLASH_CFG = { start: 0.45, tapBoost: 0.13, foePush: 0.26, dur: 4.0 };
export function clashStep(meter, dt, foeRate = CLASH_CFG.foePush) {
  return Math.max(0, Math.min(1, meter - foeRate * dt));
}
export function clashTap(meter, boost = CLASH_CFG.tapBoost) {
  return Math.max(0, Math.min(1, meter + boost));
}
export function clashOutcome(meter, timeLeft) {
  if (meter >= 0.98) return 'win';
  if (meter <= 0.02) return 'lose';
  if (timeLeft <= 0) return meter >= 0.5 ? 'win' : 'lose';
  return 'ongoing';
}

// #2 Portais Espaciais Duplos (Portal A <-> Portal B)
export const PORTAL_RADIUS = 3.2;
export const PORTAL_CD_MS = 1400;
export function portalDest(fromA, posA, posB) {
  if (!posA || !posB) return null;
  const dst = fromA ? posB : posA;
  return { x: dst.x, y: dst.y, z: dst.z + 2.4 };
}

// #3 Clones das Sombras (Ilusão Arcana)
export const CLONE_CFG = { count: 2, dur: 12, dmgMul: 0.5, cd: 20000 };
export function cloneOffsets(yaw, r = 4.2) {
  const lx = Math.cos(yaw) * r, lz = -Math.sin(yaw) * r;
  return [{ x: lx, z: lz }, { x: -lx, z: -lz }];
}

// #4 Tsunami & Dobrar Água
export const TSUNAMI_CFG = { speed: 24, width: 22, dur: 4.5, dmg: 16, push: 32, cd: 16000 };
export function tsunamiHits(wavePos, waveDir, targetPos, width = TSUNAMI_CFG.width) {
  const dx = targetPos.x - wavePos.x, dz = targetPos.z - wavePos.z;
  const along = dx * waveDir.x + dz * waveDir.z;
  const side = Math.abs(dx * -waveDir.z + dz * waveDir.x);
  return Math.abs(along) < 4.5 && side < width * 0.5;
}

// #5 Telecinese Colossal (Arrancar Pedras Gigantes e Arremessar)
export const COLOSSAL_CFG = { holdDur: 8, throwSpeed: 42, blastR: 20, dmg: 30, cd: 14000 };
export function colossalOrbitPos(px, py, pz, angle) {
  return { x: px + Math.cos(angle) * 3.8, y: py + 5.8 + Math.sin(angle * 2) * 0.5, z: pz + Math.sin(angle) * 3.8 };
}

// #6 Corrida Aérea de Dragão (Anéis no Céu)
export const SKY_RACE_RINGS = [
  { x: 0, y: 34, z: -55 }, { x: 55, y: 46, z: -95 }, { x: 115, y: 58, z: -60 },
  { x: 140, y: 70, z: 10 }, { x: 110, y: 82, z: 85 }, { x: 45, y: 92, z: 125 },
  { x: -35, y: 88, z: 110 }, { x: -95, y: 74, z: 55 }, { x: -110, y: 56, z: -20 },
  { x: -55, y: 42, z: -65 }
];
export function skyRaceMedal(sec) {
  if (sec <= 32) return { id: 'gold', icon: '🥇', name: 'Ouro', reward: 60 };
  if (sec <= 48) return { id: 'silver', icon: '🥈', name: 'Prata', reward: 35 };
  return { id: 'bronze', icon: '🥉', name: 'Bronze', reward: 15 };
}

// #7 Modo Arquiteto / Destruição Livre (Sandbox)
export const SANDBOX_PIECES = [
  { id: 'wall', icon: '🧱', name: 'Muro de Pedra', w: 6, h: 4, d: 1.4, col: '#8b8378' },
  { id: 'tower', icon: '🗼', name: 'Torreta de Pedra', w: 3.4, h: 9, d: 3.4, col: '#7c7366' },
  { id: 'bridge', icon: '🌉', name: 'Ponte de Madeira', w: 8, h: 0.7, d: 3.2, col: '#8d5b32' },
  { id: 'barrel', icon: '🛢️', name: 'Barril Explosivo', w: 1.4, h: 1.9, d: 1.4, col: '#dc2626' },
  { id: 'dummy', icon: '🎯', name: 'Boneco de Treino', w: 1.2, h: 2.6, d: 1.2, col: '#d97706' }
];

// #8 Transformação Elemental (Avatar Puro 15 s)
export const AVATAR_FORMS = [
  { id: 'flame', icon: '🔥', name: 'Avatar de Chamas', dur: 15, dmgMul: 1.55, speedMul: 1.22, col: '#f97316', glow: [5, 2.0, 0.4] },
  { id: 'storm', icon: '⚡', name: 'Espectro de Raio', dur: 15, dmgMul: 1.35, speedMul: 1.48, col: '#38bdf8', glow: [1.6, 3.6, 6] },
  { id: 'crystal', icon: '💎', name: 'Titã de Cristal', dur: 15, dmgMul: 1.45, speedMul: 1.05, col: '#c084fc', glow: [3.2, 1.4, 5.5] }
];
export function avatarBonus(formId) {
  const f = AVATAR_FORMS.find(x => x.id === formId);
  return f ? { dmgMul: f.dmgMul, speedMul: f.speedMul } : { dmgMul: 1, speedMul: 1 };
}

// #9 Pacto das Cartas Arcanas (Tarô Modificador de Run, até 3 ativas)
export const MAX_ARCANA = 3;
export const ARCANA_CARDS = [
  { id: 'sol', icon: '☀️', name: 'O Sol', desc: 'Meteoros quicam e geram 2 explosões extras' },
  { id: 'lua', icon: '🌙', name: 'A Lua', desc: 'Teleporte deixa uma bomba arcana atrás' },
  { id: 'torre', icon: '🗼', name: 'A Torre', desc: 'Cortes abrem pilares de fogo no impacto' },
  { id: 'estrela', icon: '⭐', name: 'A Estrela', desc: 'Regeneração de mana 50% mais rápida' },
  { id: 'carro', icon: '🐎', name: 'O Carro', desc: '+25% velocidade de movimento' },
  { id: 'morte', icon: '💀', name: 'A Morte', desc: '+40% dano em inimigos abaixo de 40% de vida' }
];
export function toggleArcanaList(list, id) {
  const s = new Set(Array.isArray(list) ? list : []);
  if (s.has(id)) s.delete(id);
  else if (s.size < MAX_ARCANA && ARCANA_CARDS.some(c => c.id === id)) s.add(id);
  return [...s];
}

// #10 Pesca Arcana & Serpente do Lago
export const FISHING_SPOTS = [
  { x: 168, z: 122 }, { x: 185, z: 145 }, { x: 155, z: 158 }, { x: 198, z: 118 }
];
export function rollFishCatch(rnd) {
  if (rnd < 0.22) return { id: 'serpent', icon: '🐍', name: 'Serpente do Lago!', reward: 45, boss: true };
  if (rnd < 0.50) return { id: 'chest', icon: '🧰', name: 'Baú Submerso', reward: 22, boss: false };
  if (rnd < 0.78) return { id: 'rune', icon: '🔮', name: 'Runa das Águas', reward: 14, boss: false };
  return { id: 'crystal', icon: '💎', name: 'Cristal do Lago', reward: 8, boss: false };
}

// Polimento: Golpe de Finalização em Chefes (< 15% HP)
export function canExecuteBoss(e) {
  return !!(e && e.alive && e.boss && e.maxHp > 0 && e.hp / e.maxHp <= 0.15);
}
