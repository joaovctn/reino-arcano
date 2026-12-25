// Ecossistema Vivo de Monstros MMORPG v45.0 (100% puro, testável em Node sem WebGL):
// - 16 espécies adultas de Nv 1 até Nv 48 (passivos e agressivos)
// - Territórios fixos de caça por mapa/reino com respawn de 18–30 s
// - 5 Chefes de Mundo nomeados em arenas fixas
// - IA pura de Aggro, Leash (retorno ao território) e Streaming por distância

// Vida pensada para o herói do MESMO nível, com a árvore de técnicas feita e sem equipamento bom, precisar de 1,5 a 4 s
// (medido com as quatro classes; ver docs/COMBATE.md). Antes, até o nível 10 tudo caía em um golpe.
export const MMO_MOBS = {
  wolf:          { id: 'wolf',          name: 'Lobo Cinzento',        lv: 1,  hp: 80,   dmg: 7,  speed: 5.4, xp: 14,  gold: 16,  passive: true,  aggroR: 12, leashR: 48 },
  boar:          { id: 'boar',          name: 'Javali Selvagem',      lv: 2,  hp: 110,   dmg: 9,  speed: 4.9, xp: 20,  gold: 22,  passive: true,  aggroR: 12, leashR: 48 },
  acid_slime:    { id: 'acid_slime',    name: 'Gosma Ácida',          lv: 3,  hp: 140,   dmg: 11, speed: 3.6, xp: 26,  gold: 28,  passive: true,  aggroR: 13, leashR: 45 },
  goblin:        { id: 'goblin',        name: 'Goblin Saqueador',     lv: 4,  hp: 190,   dmg: 14, speed: 5.2, xp: 34,  gold: 38,  passive: false, aggroR: 22, leashR: 55 },
  bandit:        { id: 'bandit',        name: 'Bandido da Estrada',   lv: 6,  hp: 320,   dmg: 18, speed: 5.0, xp: 48,  gold: 54,  passive: false, aggroR: 24, leashR: 58 },
  skeleton:      { id: 'skeleton',      name: 'Esqueleto Guerreiro',  lv: 8,  hp: 500,  dmg: 22, speed: 4.8, xp: 64,  gold: 70,  passive: false, aggroR: 25, leashR: 60 },
  spider:        { id: 'spider',        name: 'Aranha Sombria',       lv: 10, hp: 760,  dmg: 27, speed: 5.6, xp: 82,  gold: 90,  passive: false, aggroR: 26, leashR: 62 },
  orc:           { id: 'orc',           name: 'Orc Brutamontes',      lv: 12, hp: 1100,  dmg: 33, speed: 4.3, xp: 110, gold: 125, passive: false, aggroR: 28, leashR: 65 },
  cursed_knight: { id: 'cursed_knight', name: 'Cavaleiro Amaldiçoado',lv: 15, hp: 1700,  dmg: 42, speed: 4.4, xp: 150, gold: 170, passive: false, aggroR: 30, leashR: 68 },
  necro:         { id: 'necro',         name: 'Necromante Sombrio',   lv: 17, hp: 1900,  dmg: 46, speed: 3.4, xp: 185, gold: 210, passive: false, aggroR: 34, leashR: 70 },
  troll:         { id: 'troll',         name: 'Troll de Gelo',        lv: 20, hp: 3400,  dmg: 60, speed: 3.6, xp: 240, gold: 280, passive: false, aggroR: 30, leashR: 72 },
  gargoyle:      { id: 'gargoyle',      name: 'Gárgula de Basalto',   lv: 23, hp: 4700,  dmg: 72, speed: 5.5, xp: 300, gold: 350, passive: false, aggroR: 34, leashR: 75 },
  minotaur:      { id: 'minotaur',      name: 'Minotauro de Tarkan',  lv: 27, hp: 7000,  dmg: 90, speed: 4.6, xp: 400, gold: 470, passive: false, aggroR: 34, leashR: 78 },
  magma_elem:    { id: 'magma_elem',    name: 'Elemental de Magma',   lv: 32, hp: 10000,  dmg: 112, speed: 4.0, xp: 540, gold: 640, passive: false, aggroR: 36, leashR: 80 },
  abyss_demon:   { id: 'abyss_demon',   name: 'Demônio Abissal',      lv: 38, hp: 14500, dmg: 140, speed: 5.0, xp: 760, gold: 920, passive: false, aggroR: 38, leashR: 85 },
  elder_wyvern:  { id: 'elder_wyvern',  name: 'Wyvern Ancião',        lv: 44, hp: 20000, dmg: 172, speed: 7.5, xp: 1100,gold: 1350,passive: false, aggroR: 44, leashR: 95 }
};

export const MMO_MOB_IDS = Object.keys(MMO_MOBS);

// Territórios fixos de caça por Reino (monstros moram nos campos, nunca somem do nada!)
export const REALM_ZONES = [
  // === VALE DE VALDÓRIA (Nv 1–14) ===
  { id: 'val_wolves_n',   realm: 'valdoria', x: 0,    z: 92,   r: 22, mobId: 'wolf',          count: 4, respawnS: 18 },
  { id: 'val_boars_e',    realm: 'valdoria', x: 95,   z: 24,   r: 22, mobId: 'boar',          count: 4, respawnS: 18 },
  { id: 'val_slimes_w',   realm: 'valdoria', x: -96,  z: 18,   r: 20, mobId: 'acid_slime',    count: 4, respawnS: 20 },
  { id: 'val_goblins_s',  realm: 'valdoria', x: 18,   z: -108, r: 26, mobId: 'goblin',        count: 5, respawnS: 20 },
  { id: 'val_bandits_ne', realm: 'valdoria', x: 165,  z: 145,  r: 28, mobId: 'bandit',        count: 4, respawnS: 22 },
  { id: 'val_crypt_nw',   realm: 'valdoria', x: -185, z: 160,  r: 30, mobId: 'skeleton',      count: 5, respawnS: 22 },
  { id: 'val_spiders_sw', realm: 'valdoria', x: -210, z: -175, r: 30, mobId: 'spider',        count: 5, respawnS: 24 },
  { id: 'val_orcs_se',    realm: 'valdoria', x: 245,  z: -210, r: 34, mobId: 'orc',           count: 5, respawnS: 25 },
  { id: 'val_cursed_far', realm: 'valdoria', x: -285, z: 395,  r: 30, mobId: 'cursed_knight', count: 4, respawnS: 28 },

  // === TERRAS GÉLIDAS DE BOREALIS (Nv 12–24) ===
  { id: 'bor_wolves',     realm: 'borealis', x: 0,    z: 105,  r: 26, mobId: 'orc',           count: 4, respawnS: 20 },
  { id: 'bor_cursed',     realm: 'borealis', x: 120,  z: -60,  r: 28, mobId: 'cursed_knight', count: 4, respawnS: 22 },
  { id: 'bor_necro',      realm: 'borealis', x: -135, z: 85,   r: 28, mobId: 'necro',         count: 4, respawnS: 24 },
  { id: 'bor_trolls_n',   realm: 'borealis', x: 60,   z: 215,  r: 32, mobId: 'troll',         count: 4, respawnS: 26 },
  { id: 'bor_gargoyles',  realm: 'borealis', x: -210, z: -165, r: 34, mobId: 'gargoyle',      count: 4, respawnS: 28 },

  // === DESERTO DE TARKAN RUBRO (Nv 22–34) ===
  { id: 'tar_gargoyles',  realm: 'tarkan',   x: 95,   z: 75,   r: 28, mobId: 'gargoyle',      count: 4, respawnS: 22 },
  { id: 'tar_minotaur_1', realm: 'tarkan',   x: -115, z: 110,  r: 30, mobId: 'minotaur',      count: 4, respawnS: 25 },
  { id: 'tar_minotaur_2', realm: 'tarkan',   x: 165,  z: -135, r: 32, mobId: 'minotaur',      count: 5, respawnS: 26 },
  { id: 'tar_magma',      realm: 'tarkan',   x: -210, z: -180, r: 34, mobId: 'magma_elem',    count: 4, respawnS: 28 },

  // === ABISMO DE OBSIDIANA (Nv 34–50) ===
  { id: 'aby_magma',      realm: 'abyss',    x: 105,  z: 80,   r: 30, mobId: 'magma_elem',    count: 5, respawnS: 24 },
  { id: 'aby_demons_w',   realm: 'abyss',    x: -130, z: 95,   r: 32, mobId: 'abyss_demon',   count: 5, respawnS: 26 },
  { id: 'aby_demons_s',   realm: 'abyss',    x: 40,   z: -175, r: 34, mobId: 'abyss_demon',   count: 5, respawnS: 28 },
  { id: 'aby_wyverns',    realm: 'abyss',    x: 210,  z: 190,  r: 38, mobId: 'elder_wyvern',  count: 3, respawnS: 30 }
];

// 5 Chefes de Mundo fixos em suas arenas (respawn 90 s após derrotados)
export const WORLD_BOSSES_MMO = [
  { id: 'krag',    realm: 'valdoria', name: 'Krag, Rei Goblin',         lv: 8,  species: 'orc',          x: 26,   z: -245, hpMul: 9, xpMul: 9, dmgMul: .75, scale: 1.85, respawnS: 90 },
  { id: 'malakor', realm: 'valdoria', name: 'Malakor, Senhor da Cripta',lv: 16, species: 'cursed_knight',x: -360, z: 360,  hpMul: 12, xpMul: 10, scale: 1.9,  respawnS: 105 },
  { id: 'glacius', realm: 'borealis', name: 'Glacius, Titã de Borealis',lv: 24, species: 'troll',        x: 0,    z: 310,  hpMul: 16, xpMul: 11, scale: 2.0,  respawnS: 120 },
  { id: 'khepri',  realm: 'tarkan',   name: 'Khepri, Faraó de Tarkan',  lv: 34, species: 'minotaur',     x: 0,    z: -290, hpMul: 18, xpMul: 12, scale: 2.0,  respawnS: 120 },
  { id: 'ignis',   realm: 'abyss',    name: 'Ignis, Soberano do Abismo',lv: 45, species: 'abyss_demon',  x: 0,    z: 320,  hpMul: 17, xpMul: 14, scale: 2.2,  respawnS: 150 }
];

export function zonesForRealm(realmId = 'valdoria') {
  return REALM_ZONES.filter(z => z.realm === realmId);
}

export function worldBossesForRealm(realmId = 'valdoria') {
  return WORLD_BOSSES_MMO.filter(b => b.realm === realmId);
}

// xpMul separado de hpMul: chefe com mais vida é luta mais longa, não fábrica de experiência
export function mobStatsForSpecies(speciesId, extraHpMul = 1, xpMul = extraHpMul) {
  const sp = MMO_MOBS[speciesId] || MMO_MOBS.wolf;
  return {
    id: sp.id,
    name: sp.name,
    lv: sp.lv,
    hp: Math.round(sp.hp * extraHpMul * 10) / 10,
    dmg: sp.dmg,
    speed: sp.speed,
    xp: Math.round(sp.xp * xpMul),
    gold: Math.round(sp.gold * xpMul),
    passive: sp.passive,
    aggroR: sp.aggroR,
    leashR: sp.leashR
  };
}

export function shouldAggro({ passive = false, attacked = false, distToPlayer = 999, aggroR = 20, playerInSafeZone = false } = {}) {
  if (playerInSafeZone) return false;
  if (attacked) return true;
  if (passive) return false;
  return distToPlayer <= aggroR;
}

export function shouldLeash({ pos = { x: 0, z: 0 }, home = { x: 0, z: 0 }, leashR = 60, playerInSafeZone = false } = {}) {
  if (playerInSafeZone) return true;
  const d = Math.hypot((pos.x || 0) - (home.x || 0), (pos.z || 0) - (home.z || 0));
  return d > leashR;
}

export function zoneNeedsSpawn({ distToPlayer = 999, aliveCount = 0, targetCount = 4, pendingTimers = 0, streamInR = 135 } = {}) {
  if (distToPlayer > streamInR) return 0;
  return Math.max(0, targetCount - aliveCount - pendingTimers);
}
