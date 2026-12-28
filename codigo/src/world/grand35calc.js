// Cálculos puros da Grande Expansão v35.0 — 100% testável no Node (sem three.js nem DOM).
// #1 Ilha Flutuante + 2 Finais · #2 Poderes Supremos · #3 Fusão Elemental · #4 Torre Evoluível · #5 Modo Foto

// ---------- #1 A Ilha Flutuante da Pedra das Marés ----------
export const SKY_ISLAND = { x: -60, y: 235, z: -430, r: 24, k: 3.6 }; // só paisagem
export const SKY_PORTAL = { x: -72, z: -135 };

export const TIDE_STONE = { x: 1301, z: -1298 }; // a pedra fica no Cais do Vento
export function skyIslandReached(px, pz) {
  return Math.hypot(px - TIDE_STONE.x, pz - TIDE_STONE.z) < 4;
}

export const SPARK_ENDINGS = {
  seal: { id: 'seal', icon: '✨', name: 'Restaurar o Selo', title: 'Guardião Dourado', desc: 'Cura o céu do reino · +25% regeneração de mana e −15% dano sofrido', dmgMul: 1.0, manaMul: 1.25, armorMul: 0.85, aura: [4.2, 3.4, 1.0] },
  free: { id: 'free', icon: '🔥', name: 'Libertar a Magia', title: 'Arcano Mítico', desc: 'Desperta auroras místicas · +20% dano em todas as magias', dmgMul: 1.20, manaMul: 1.05, armorMul: 1.0, aura: [3.2, 1.2, 4.8] }
};
export function endingBonuses(choice) {
  return SPARK_ENDINGS[choice] || null;
}

// ---------- #2 Poderes Supremos ----------
export const SUPREME_POWERS = [
  { id: 'domain', icon: '☀️', name: 'Expansão de Domínio', cd: 28000, desc: 'Cúpula arcana por 10 s: inimigos lentos, meia gravidade e mana infinita' },
  { id: 'blades', icon: '🗡️', name: 'Mil Lâminas do Horizonte', cd: 22000, desc: '6 cortes dimensionais em sequência com pausa dramática' },
  { id: 'asteroid', icon: '☄️', name: 'Asteroide das Estrelas', cd: 35000, desc: 'Escurece o céu e puxa um asteroide colossal que dobra árvores em 90 m' }
];
export function supremeReady(lastAt = -Infinity, now = 0, cd = 25000) {
  return now - lastAt >= cd;
}

// ---------- #3 Fusão Elemental Física ----------
export const FUSIONS = {
  fire_tornado: { id: 'fire_tornado', icon: '🔥🌪️', name: 'Tornado de Fogo', dmg: 12, radius: 18 },
  cryo_nova: { id: 'cryo_nova', icon: '❄️🕳️', name: 'Nova Criogênica', dmg: 16, radius: 22 },
  electro_lake: { id: 'electro_lake', icon: '⚡🌊', name: 'Água Eletrificada', dmg: 14, radius: 28 },
  magma_volcano: { id: 'magma_volcano', icon: '🌋', name: 'Mini-Vulcão', dmg: 15, radius: 16 }
};
export function detectFusion(elemA, elemB, dist, maxDist = 20) {
  if (dist > maxDist) return null;
  const pair = [elemA, elemB].sort().join('+');
  if (pair === 'fire+tornado') return FUSIONS.fire_tornado;
  if (pair === 'hole+ice') return FUSIONS.cryo_nova;
  if (pair === 'bolt+water') return FUSIONS.electro_lake;
  if (pair === 'earth+fire') return FUSIONS.magma_volcano;
  return null;
}

// ---------- #4 Torre do Mago Evoluível na Vila ----------
export const TOWER_SPOT = { x: 42, z: -28 };
export const TOWER_LEVELS = [
  { lv: 1, name: 'Cabana de Pedra', cost: 20, desc: '+10% regeneração de mana', manaMul: 1.10, dmgMul: 1.0, hpAdd: 0 },
  { lv: 2, name: 'Torre do Observatório', cost: 45, desc: '+10% dano mágico · cristal flutuante', manaMul: 1.15, dmgMul: 1.10, hpAdd: 10 },
  { lv: 3, name: 'Cidadela do Arquimago', cost: 90, desc: '+35 vida máxima · anéis rúnicos e troféus', manaMul: 1.25, dmgMul: 1.15, hpAdd: 35 }
];
export function canUpgradeTower(curLv = 0, crystals = 0) {
  const next = TOWER_LEVELS[curLv];
  return !!next && crystals >= next.cost;
}
export function towerBonuses(curLv = 0) {
  if (curLv <= 0) return { manaMul: 1, dmgMul: 1, hpAdd: 0 };
  return TOWER_LEVELS[Math.min(curLv, TOWER_LEVELS.length) - 1];
}

// ---------- #5 Modo Foto Cinematográfico ----------
export const PHOTO_FILTERS = [
  { id: 'normal', name: 'Natural', contrast: 1.12, sat: 1.18, tint: [1.02, 1.0, 0.97] },
  { id: 'vivid', name: 'Cores Vivas', contrast: 1.18, sat: 1.38, tint: [1.04, 1.02, 0.95] },
  { id: 'sunset', name: 'Pôr do Sol', contrast: 1.15, sat: 1.25, tint: [1.14, 0.96, 0.84] },
  { id: 'noir', name: 'Arcano Noir', contrast: 1.28, sat: 0.22, tint: [0.92, 0.96, 1.10] }
];
export function photoCamPos(cx, cy, cz, yaw, pitch, dist) {
  const cp = Math.cos(pitch);
  return {
    x: cx + Math.sin(yaw) * cp * dist,
    y: cy + Math.sin(pitch) * dist,
    z: cz + Math.cos(yaw) * cp * dist
  };
}
