// Lógica pura das 10 Melhorias de Endgame, Progressão e Mundo Vivo (v59.6)
// Sem Three.js / DOM — 100% testável no Node.

// #1 Subclasses no Nível 20 (estilo Lineage II)
export const SUBCLASS_REQ_LV = 20;

export const SUBCLASSES = {
  // Guerreiro
  paladin: {
    id: 'paladin', baseClass: 'warrior', icon: '🛡️', name: 'Paladino',
    role: 'Tanque Sagrado',
    passive: '-20% dano recebido e cura ao provocar inimigos',
    ultName: 'Égide Sagrada', ultIcon: '✨', ultCdS: 32,
    bonuses: { dmgMul: 1.06, armorMul: 0.80, critBonus: 0.02, lifeSteal: 0.04 }
  },
  gladiator: {
    id: 'gladiator', baseClass: 'warrior', icon: '⚔️', name: 'Gladiador',
    role: 'Duelista Brutal',
    passive: '+22% dano físico e +8% chance de crítico',
    ultName: 'Tempestade de Lâminas', ultIcon: '🌪️', ultCdS: 28,
    bonuses: { dmgMul: 1.22, armorMul: 0.96, critBonus: 0.08, lifeSteal: 0 }
  },
  // Arqueiro
  hawkeye: {
    id: 'hawkeye', baseClass: 'archer', icon: '🦅', name: 'Atirador de Elite',
    role: 'Sniper Crítico',
    passive: '+18% crítico e flechas perfuram mais longe',
    ultName: 'Tiro Orbital', ultIcon: '🌠', ultCdS: 30,
    bonuses: { dmgMul: 1.18, armorMul: 1.0, critBonus: 0.18, lifeSteal: 0 }
  },
  shadow_hunter: {
    id: 'shadow_hunter', baseClass: 'archer', icon: '🐍', name: 'Caçador Sombrio',
    role: 'Veneno & Mobilidade',
    passive: '+16% dano em alvos envenenados e +8% roubo de vida',
    ultName: 'Chuva Fantasma', ultIcon: '🏹', ultCdS: 26,
    bonuses: { dmgMul: 1.16, armorMul: 0.95, critBonus: 0.10, lifeSteal: 0.08 }
  },
  // Mago Arcano
  archmage: {
    id: 'archmage', baseClass: 'mage', icon: '🔮', name: 'Arquimago',
    role: 'Explosão Arcana',
    passive: '+25% dano arcano em todas as magias',
    ultName: 'Juízo Arcano', ultIcon: '☄️', ultCdS: 32,
    bonuses: { dmgMul: 1.25, armorMul: 1.0, critBonus: 0.08, lifeSteal: 0 }
  },
  elementalist: {
    id: 'elementalist', baseClass: 'mage', icon: '⚡', name: 'Elementalista',
    role: 'Mestre das Reações',
    passive: '+30% poder em reações elementais e controle',
    ultName: 'Convergência Elemental', ultIcon: '🌀', ultCdS: 30,
    bonuses: { dmgMul: 1.18, armorMul: 0.92, critBonus: 0.12, lifeSteal: 0 }
  },
  // Mago das Trevas
  death_lord: {
    id: 'death_lord', baseClass: 'dark_mage', icon: '💀', name: 'Necromante Supremo',
    role: 'Senhor dos Mortos',
    passive: '+14% roubo de vida e legião reforçada',
    ultName: 'Legião dos Mortos', ultIcon: '🪦', ultCdS: 34,
    bonuses: { dmgMul: 1.14, armorMul: 0.92, critBonus: 0.05, lifeSteal: 0.14 }
  },
  abyss_warlock: {
    id: 'abyss_warlock', baseClass: 'dark_mage', icon: '🌑', name: 'Bruxo Abissal',
    role: 'Destruição Sombria',
    passive: '+26% dano sombrio e maldições devastadoras',
    ultName: 'Colapso do Abismo', ultIcon: '🕳️', ultCdS: 30,
    bonuses: { dmgMul: 1.26, armorMul: 1.0, critBonus: 0.10, lifeSteal: 0.05 }
  }
};

export function subclassesForClass(classId = 'mage') {
  return Object.values(SUBCLASSES).filter(s => s.baseClass === classId);
}

export function subclassById(id) {
  return (id && SUBCLASSES[id]) || null;
}

export function canChooseSubclass(level = 1, isAdmin = false) {
  return Boolean(isAdmin || (level || 1) >= SUBCLASS_REQ_LV);
}

export function subclassCombatBonuses(subId) {
  const s = subclassById(subId);
  return s ? s.bonuses : { dmgMul: 1.0, armorMul: 1.0, critBonus: 0, lifeSteal: 0 };
}

// #2 Sistema de Gemas e Engastes (Sockets)
export const GEM_TYPES = {
  ruby:     { id: 'ruby',     icon: '♦️', name: 'Rubi Carmesim',     color: '#ef4444', statLabel: '+10% Dano',     dmg: 0.10, hp: 0,  crit: 0,    mana: 0 },
  sapphire: { id: 'sapphire', icon: '🔷', name: 'Safira Arcana',     color: '#38bdf8', statLabel: '+15% Mana',     dmg: 0,    hp: 0,  crit: 0,    mana: 0.15 },
  emerald:  { id: 'emerald',  icon: '💚', name: 'Esmeralda Vital',   color: '#4ade80', statLabel: '+80 Vida Máx',  dmg: 0,    hp: 80, crit: 0,    mana: 0 },
  onyx:     { id: 'onyx',     icon: '🖤', name: 'Ônix Abissal',      color: '#a855f7', statLabel: '+6% Crítico',   dmg: 0,    hp: 0,  crit: 0.06, mana: 0 }
};

export const GEM_IDS = Object.keys(GEM_TYPES);

export function maxSocketsForRarity(r = 0) {
  if (r >= 4) return 2;
  if (r >= 2) return 1;
  return 0;
}

export function aggregateGemBonuses(eq = {}) {
  const out = { dmg: 0, hp: 0, crit: 0, mana: 0, count: 0 };
  for (const item of Object.values(eq || {})) {
    if (!item || !Array.isArray(item.gems)) continue;
    for (const gid of item.gems) {
      const g = GEM_TYPES[gid];
      if (!g) continue;
      out.dmg += g.dmg;
      out.hp += g.hp;
      out.crit += g.crit;
      out.mana += g.mana;
      out.count++;
    }
  }
  return out;
}

// #3 Baú Compartilhado da Conta (entre os 4 Heróis do Salão)
export const VAULT_MAX_SLOTS = 24;

export function vaultKeyForAccount(user = 'guest') {
  const clean = String(user || 'guest').toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'guest';
  return `reino-vault-v1:${clean}`;
}

export function depositVaultItem(vault = [], item) {
  if (!item || vault.length >= VAULT_MAX_SLOTS) return { ok: false, vault };
  const copy = { ...item, vaultUid: item.vaultUid || item.uid || `v_${Date.now()}_${Math.floor(Math.random() * 9999)}` };
  return { ok: true, vault: [...vault, copy], item: copy };
}

export function withdrawVaultItem(vault = [], vaultUid) {
  const idx = vault.findIndex(x => (x.vaultUid || x.uid) === vaultUid);
  if (idx < 0) return { ok: false, vault, item: null };
  const item = vault[idx];
  const next = vault.slice(0, idx).concat(vault.slice(idx + 1));
  return { ok: true, vault: next, item };
}

// #4 Combos Sinérgicos entre Classes em Grupo (Cross-Class Combos)
export const CROSS_COMBOS = {
  poison_rupture: { id: 'poison_rupture', name: '🩸 RUPTURA CRÍTICA!',    dmgMul: 1.85, color: '#ef4444' },
  abyss_shatter:  { id: 'abyss_shatter',  name: '❄️ ESTILHAÇO ABISSAL!',  dmgMul: 2.00, color: '#38bdf8' },
  storm_execute:  { id: 'storm_execute',  name: '⚡ JUÍZO SOMBRIO!',      dmgMul: 1.75, color: '#c084fc' }
};

export function resolveCrossClassCombo({ poisoned = false, frozen = false, cursed = false } = {}, hitKind = '') {
  if (poisoned && hitKind === 'blade') return CROSS_COMBOS.poison_rupture;
  if (frozen && hitKind === 'shadow') return CROSS_COMBOS.abyss_shatter;
  if (cursed && (hitKind === 'storm' || hitKind === 'bolt')) return CROSS_COMBOS.storm_execute;
  return null;
}

// #5 Bestiário Vivo com Maestria de Caça & Tabela de Drops
export const BESTIARY_TIERS = [
  { kills: 25,  bonus: 0.05, label: 'I' },
  { kills: 100, bonus: 0.10, label: 'II' },
  { kills: 250, bonus: 0.15, label: 'III' }
];

export function bestiaryMasteryFor(kills = 0) {
  const k = Math.max(0, Math.floor(kills || 0));
  let tier = 0, bonus = 0, label = '—', nextKills = BESTIARY_TIERS[0].kills;
  for (let i = 0; i < BESTIARY_TIERS.length; i++) {
    if (k >= BESTIARY_TIERS[i].kills) {
      tier = i + 1;
      bonus = BESTIARY_TIERS[i].bonus;
      label = BESTIARY_TIERS[i].label;
      nextKills = BESTIARY_TIERS[i + 1]?.kills || null;
    }
  }
  return { kills: k, tier, label, bonusMul: +(1 + bonus).toFixed(2), nextKills };
}

export function dropTableForSpecies(speciesId = 'wolf') {
  const tables = {
    wolf:          ['Pele Cinzenta (60%)', 'Poção Menor (20%)', 'Esmeralda (4%)'],
    goblin:        ['Ouro Saqueado (75%)', 'Arma Comum (25%)', 'Rubi (6%)'],
    orc:           ['Ferro Bruto (55%)', 'Equipamento Incomum (30%)', 'Rubi (10%)'],
    cursed_knight: ['Essência Sombria (50%)', 'Armadura Rara (28%)', 'Ônix (12%)'],
    necro:         ['Pó Arcano (60%)', 'Grimório Raro (25%)', 'Safira (14%)'],
    troll:         ['Cristal Glacial (55%)', 'Arma Épica (18%)', 'Esmeralda (15%)'],
    minotaur:      ['Chifre de Tarkan (60%)', 'Machado Épico (22%)', 'Rubi (16%)'],
    abyss_demon:   ['Núcleo Abissal (65%)', 'Equipamento Épico (32%)', 'Ônix (20%)'],
    elder_wyvern:  ['Escama Ancestral (70%)', 'Relíquia Épica (38%)', 'Safira/Ônix (24%)']
  };
  return tables[speciesId] || ['Ouro (70%)', 'Equipamento (22%)', 'Gema Rara (8%)'];
}

// #6 Masmorra de Raide Instanciada: Cripta do Eclipse (3 salas)
export const ECLIPSE_CRYPT_STAGES = [
  { stage: 1, name: 'Sala I · Guarda das Cinzas',  species: 'cursed_knight', count: 4, hpMul: 3.5, dmgMul: 1.35, bossName: 'Sentinela das Cinzas' },
  { stage: 2, name: 'Sala II · Runas da Fenda',    species: 'minotaur',      count: 3, hpMul: 4.0, dmgMul: 1.45, bossName: 'Carcereiro da Fenda' },
  { stage: 3, name: 'Sala III · Eco de Vaelgor',   species: 'abyss_demon',   count: 1, hpMul: 9.0, dmgMul: 1.75, bossName: 'Eco de Vaelgor (Chefe da Cripta)' }
];

export function cryptStageByIndex(idx = 0) {
  return ECLIPSE_CRYPT_STAGES[idx] || null;
}

// #7 Eventos Globais de Invasão (Generais de Vaelgor)
export const INVASION_CFG = {
  intervalS: 600,
  buffDurS: 900,
  xpGoldMul: 1.20,
  rewardCrystals: 30,
  rewardGold: 4500
};

export const INVASION_GENERALS = [
  { id: 'vorgath', name: 'Vorgath, General da Fenda',   species: 'orc',           lv: 35, hp: 16500, dmg: 85, x: 0,   z: -95 },
  { id: 'malvorn', name: 'Malvorn, Arauto das Cinzas',  species: 'cursed_knight', lv: 42, hp: 22000, dmg: 98, x: 92,  z: 0 },
  { id: 'xylar',   name: 'Xylar, Senhor do Eclipse',    species: 'abyss_demon',   lv: 48, hp: 28000, dmg: 115, x: -92, z: 0 }
];

export function invasionBuffMultiplier(buffEndMs = 0, nowMs = Date.now()) {
  return nowMs < (buffEndMs || 0) ? INVASION_CFG.xpGoldMul : 1.0;
}

// #8 Clima Extremo com Bônus/Penalidade Tática
export function weatherCombatModifiers({ weatherKind = 'clear', hitKind = '', bloodMoon = false } = {}) {
  let dmgMul = 1.0, enemySpeedMul = 1.0, epicDropMul = 1.0, label = '';
  if (weatherKind === 'storm' || weatherKind === 'rain') {
    if (hitKind === 'storm' || hitKind === 'bolt') { dmgMul *= 1.25; label = '⚡ Tempestade (+25% Raio)'; }
  } else if (weatherKind === 'snow') {
    enemySpeedMul = 0.85;
    if (hitKind === 'ice') { dmgMul *= 1.25; label = '❄️ Nevasca (+25% Gelo)'; }
  }
  if (bloodMoon) {
    epicDropMul = 2.0;
    label = label || '🩸 Lua de Sangue (2× Drop Épico)';
  }
  return { dmgMul: +dmgMul.toFixed(2), enemySpeedMul, epicDropMul, label };
}

// #9 Mercado Dinâmico do Reino (rotação determinística a cada 15 minutos)
export const MARKET_CATALOG = [
  { id: 'mkt_ruby',       icon: '♦️', name: 'Rubi Carmesim',                 kind: 'gem',    gemId: 'ruby',     price: 1200, desc: 'Engaste: +10% Dano permanente na peça.' },
  { id: 'mkt_sapphire',   icon: '🔷', name: 'Safira Arcana',                 kind: 'gem',    gemId: 'sapphire', price: 1100, desc: 'Engaste: +15% Mana/Recarga permanente.' },
  { id: 'mkt_emerald',    icon: '💚', name: 'Esmeralda Vital',               kind: 'gem',    gemId: 'emerald',  price: 1150, desc: 'Engaste: +80 Vida Máxima permanente.' },
  { id: 'mkt_onyx',       icon: '🖤', name: 'Ônix Abissal',                  kind: 'gem',    gemId: 'onyx',     price: 1400, desc: 'Engaste: +6% Crítico permanente.' },
  { id: 'mkt_forgesafe',  icon: '📜', name: 'Pergaminho de Proteção de Forja', kind: 'scroll', price: 2200, desc: 'Protege sua arma de quebrar/rebaixar na forja +10..+15.' },
  { id: 'mkt_group_elix', icon: '🧪', name: 'Elixir de Raide em Grupo',      kind: 'elixir', price: 900,  desc: 'Restaura 100% HP/Mana e concede +20% Dano por 60s.' }
];

export function rotatingMarketStock(nowMs = Date.now()) {
  const bucket = Math.floor(nowMs / (15 * 60 * 1000));
  const start = bucket % MARKET_CATALOG.length;
  const out = [];
  for (let i = 0; i < 4; i++) {
    out.push(MARKET_CATALOG[(start + i) % MARKET_CATALOG.length]);
  }
  return { bucket, items: out };
}

// #10 Barra Discreta de Stamina
export function staminaBarPct(stamina = 100, maxStamina = 100) {
  if (maxStamina <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((stamina / maxStamina) * 100)));
}
