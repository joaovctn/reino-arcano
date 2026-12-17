// Sistemas Avançados de Raide, Combate e Qualidade de Vida (v59.3)
// 100% puro, sem Three.js / DOM — testável no Node.

// #1 Provocação (Taunt) e Papel de Tanque
export const TAUNT_CFG = {
  radius: 18,
  durS: 6.0,
  cdMs: 11000,
  shieldDmgMul: 0.72
};

export function isTankStance(classId = 'mage', warriorStance = 'sword_1h') {
  return classId === 'warrior' && warriorStance === 'sword_shield';
}

// #2 Tabela de Dano e Contribuição de Raide (DPS / Tanque / Cura)
export function recordRaidContribution(board, actorId, actorName, { dmg = 0, tanked = 0, healed = 0 } = {}) {
  if (!board || !actorId) return board;
  const cur = board[actorId] || { id: actorId, name: actorName || 'Herói', dmg: 0, tanked: 0, healed: 0 };
  if (actorName) cur.name = actorName;
  cur.dmg += Math.max(0, dmg);
  cur.tanked += Math.max(0, tanked);
  cur.healed += Math.max(0, healed);
  board[actorId] = cur;
  return board;
}

export function rankedRaidBoard(board = {}) {
  const rows = Object.values(board).map(r => ({
    ...r,
    score: Math.round(r.dmg + r.tanked * 0.8 + r.healed * 0.9)
  }));
  rows.sort((a, b) => b.score - a.score);
  const totalScore = rows.reduce((s, r) => s + r.score, 0) || 1;
  let topTankId = null, maxTank = 0;
  for (const r of rows) {
    if (r.tanked > maxTank) { maxTank = r.tanked; topTankId = r.id; }
  }
  return rows.map((r, i) => ({
    ...r,
    rank: i + 1,
    pct: Math.round((r.score / totalScore) * 100),
    isTopDps: i === 0 && r.dmg > 0,
    isTopTank: r.id === topTankId && r.tanked > 0
  }));
}

export function raidBonusReward(rank = 1, isTopTank = false) {
  let crystals = rank === 1 ? 20 : rank === 2 ? 12 : 6;
  let gold = rank === 1 ? 3500 : rank === 2 ? 2000 : 1000;
  if (isTopTank) { crystals += 10; gold += 1500; }
  return { crystals, gold };
}

// #3 Loot Exclusivo de Raide: Conjunto Mítico do Eclipse (Vaelgor)
export const ECLIPSE_RAID_SET = [
  {
    id: 'eclipse_blade', slot: 'staff', setId: 'eclipse',
    name: 'Lâmina do Eclipse de Vaelgor', icon: '⚔️', r: 4, tier: 4, plus: 5,
    color: '#dc2626', trim: '#fca5a5', rune: '#ef4444',
    stat: { dmg: 0.42, crit: 0.14 }
  },
  {
    id: 'eclipse_robe', slot: 'armor', setId: 'eclipse',
    name: 'Couraça da Cicatriz', icon: '🛡️', r: 4, tier: 4, plus: 5,
    color: '#2a0b12', plate: '#450a0a', trim: '#f87171', rune: '#ef4444',
    stat: { hp: 160, armor: 0.22 }
  },
  {
    id: 'eclipse_helm', slot: 'helm', setId: 'eclipse',
    name: 'Elmo do Devorador', icon: '👑', r: 4, tier: 4, plus: 5,
    color: '#2a0b12', plate: '#450a0a', trim: '#fca5a5', rune: '#ef4444',
    stat: { hp: 90, crit: 0.10 }
  },
  {
    id: 'eclipse_ring', slot: 'ring', setId: 'eclipse',
    name: 'Anel da Fenda Estelar', icon: '💍', r: 4, tier: 4, plus: 5,
    color: '#dc2626', trim: '#fde047', rune: '#ef4444',
    stat: { dmg: 0.22, mana: 0.25 }
  }
];

export function eclipseSetBonus(eq = {}) {
  let pieces = 0;
  for (const item of Object.values(eq || {})) {
    if (item && (item.setId === 'eclipse' || String(item.id || '').startsWith('eclipse_'))) {
      pieces++;
    }
  }
  if (pieces >= 4) {
    return { pieces, bossDmgMul: 1.35, maxHpBonus: 280, crimsonAura: true, label: 'Eclipse (4/4): +35% Dano em Chefes · +280 HP' };
  }
  if (pieces >= 2) {
    return { pieces, bossDmgMul: 1.18, maxHpBonus: 120, crimsonAura: false, label: 'Eclipse (2/4): +18% Dano em Chefes · +120 HP' };
  }
  return { pieces, bossDmgMul: 1.0, maxHpBonus: 0, crimsonAura: false, label: '' };
}

export function nextUnownedEclipsePiece(inv = [], eq = {}) {
  const owned = new Set();
  for (const it of (inv || [])) if (it?.id) owned.add(it.id);
  for (const it of Object.values(eq || {})) if (it?.id) owned.add(it.id);
  const missing = ECLIPSE_RAID_SET.find(p => !owned.has(p.id));
  return { ...(missing || ECLIPSE_RAID_SET[0]), uid: `eclipse_${Date.now()}_${Math.floor(Math.random() * 999)}` };
}

// #4 Telegraphs Variados por Tipo de Mob + Janela de Contra-Ataque
export const COUNTER_WINDOW = {
  durS: 2.2,
  dmgMul: 1.5
};

export function mobTelegraphProfile(species = '') {
  if (species === 'orc' || species === 'minotaur' || species === 'troll') {
    return { shape: 'cone', radius: 7.5, angle: 1.15, dur: 1.05, dmgMul: 1.35, label: 'Golpe Frontal' };
  }
  if (species === 'necro' || species === 'gargoyle' || species === 'abyss_demon') {
    return { shape: 'line', length: 16, width: 2.8, dur: 1.0, dmgMul: 1.25, label: 'Disparo Perfurante' };
  }
  return { shape: 'circle', radius: 5.5, dur: 1.25, dmgMul: 1.2, label: 'Impacto' };
}

// #5 Forja +1..+15 com Evolução Real da Arma (alcance, velocidade e aura visual)
export function forgeWeaponBonuses(plus = 0) {
  const p = Math.max(0, Math.min(15, Math.floor(plus || 0)));
  const rangeMul = +(1 + p * 0.025).toFixed(3); // até +37.5% alcance em +15
  const speedMul = +(1 - p * 0.02).toFixed(3);  // até -30% recarga em +15
  const auraTier = p >= 15 ? 3 : p >= 13 ? 2 : p >= 9 ? 1 : 0;
  const auraColor = ['#fde68a', '#f59e0b', '#a855f7', '#ef4444'][auraTier];
  return { plus: p, rangeMul, speedMul, auraTier, auraColor };
}

// #6 Seta Guia 3D no Chão + Rastreador de Boss
export function computeGuideTarget({ raidTrack = null, missionMarker = null, tracked = null, playerPos = { x: 0, z: 0 } } = {}) {
  const pick = raidTrack || tracked || missionMarker;
  if (!pick || !Number.isFinite(pick.x) || !Number.isFinite(pick.z)) return null;
  const dist = Math.hypot(pick.x - (playerPos.x || 0), pick.z - (playerPos.z || 0));
  if (dist < 8) return null;
  return {
    x: pick.x,
    z: pick.z,
    dist: Math.round(dist),
    label: pick.label || 'Objetivo',
    color: raidTrack ? '#ef4444' : '#facc15'
  };
}

// #7 Esquiva / Rolamento com Invulnerabilidade (i-frames) e Stamina
export const DODGE_CFG = {
  iframeS: 0.38,
  cdS: 2.2,
  impulse: 24,
  staminaCost: 25,
  maxStamina: 100,
  regenPerS: 18
};

export function canDodgeRoll({ stamina = 0, cd = 0 } = {}) {
  return cd <= 0 && stamina >= DODGE_CFG.staminaCost;
}

export function stepStamina(stamina = 100, dt = 0) {
  return Math.min(DODGE_CFG.maxStamina, Math.max(0, stamina + DODGE_CFG.regenPerS * Math.max(0, dt)));
}

// #8 Poções de Grupo, Totem de Cura e Ressurreição em Combate
export const GROUP_SUPPORT_CFG = {
  totemRadius: 10,
  totemDurS: 8.0,
  healPerTick: 14,
  tickS: 1.0,
  totemCdS: 28,
  reviveCastS: 3.0,
  reviveHpPct: 0.55
};

// #9 Pré-carregamento Inteligente de GLBs por Região + Trilha Dinâmica de Raide
export const REGION_GLB_PRELOAD = {
  valdoria: ['mob_wolf', 'mob_goblin', 'mob_skeleton', 'mob_orc', 'mob_knight'],
  borealis: ['mob_orc', 'mob_knight', 'mob_necromancer', 'mob_troll', 'mob_gargoyle'],
  tarkan: ['mob_gargoyle', 'mob_minotaur', 'mob_golem'],
  abyss: ['mob_golem', 'mob_demon', 'mob_wyvern']
};

export function musicMoodForPosition({ x = 0, z = 0, raidPos = { x: 590, z: -560 }, hasRaidBoss = false, hasWorldBoss = false } = {}) {
  const distRaid = Math.hypot(x - raidPos.x, z - raidPos.z);
  if (hasRaidBoss || distRaid <= 165) return 'raid';
  if (hasWorldBoss) return 'boss';
  return 'explore';
}

// #10 Mural de Raides e Quadro de Grupo na Vila de Valdória
export function formatRespawnTimer(sec = 0) {
  const s = Math.max(0, Math.ceil(sec || 0));
  if (s <= 0) return 'DISPONÍVEL';
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function buildRaidRecruitMessage({ bossName = 'Vaelgor, o Devorador de Estrelas', locationName = 'Cicatriz de Obsidiana', heroName = 'Herói', lv = 1 } = {}) {
  return `☠️ [RAIDE] ${heroName} (Nv ${lv}) recruta grupo para ${bossName} em ${locationName}!`;
}
