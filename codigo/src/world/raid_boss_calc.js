// Chefe de Raide em Grupo & Guardiões da Cicatriz de Obsidiana (v59.2)
// 100% puro, sem Three.js / DOM — testável no Node.

export const VAELGOR_RAID = {
  id: 'vaelgor',
  realm: 'valdoria',
  name: 'Vaelgor, o Devorador de Estrelas',
  shortName: 'Vaelgor (Grupo)',
  locationName: 'Cicatriz de Obsidiana',
  x: 590,
  z: -560,
  monolithX: 552,
  monolithZ: -522,
  lv: 55,
  species: 'abyss_demon',
  hp: 300000,
  dmg: 145,
  speed: 4.9,
  scale: 2.85,
  aggroR: 44,
  leashR: 92,
  respawnS: 300,
  xp: 8500,
  gold: 12000,
  crystals: 50,
  loreTitle: 'A Queda da Cicatriz de Obsidiana',
  loreSubtitle: 'Extremo Nordeste de Valdória · Território de Raide em Grupo',
  loreText:
    'Antes mesmo da Pedra das Marés existir, algo antigo caiu do firmamento e abriu uma ferida de vidro negro nos confins do nordeste. Os cinco Arquimagos não conseguiram destruir Vaelgor — apenas o acorrentaram sob sete obeliscos de obsidiana, drenando sua fome por eras. Quando a Ruptura partiu o céu, as correntes estalaram. Hoje, seus Arautos vigiam a Cicatriz de Obsidiana, e o próprio Devorador desperta faminto de almas. Nenhum herói solitário sobreviveu ao seu golpe; apenas um grupo unido pode quebrar sua couraça abissal.'
};

// Inimigos de elite exclusivos para combate em grupo que guardam o caminho até Vaelgor
export const RAID_GROUP_GUARDS = [
  { id: 'scar_colossus_1', realm: 'valdoria', name: 'Colosso da Cicatriz', lv: 53, species: 'minotaur',      x: 525, z: -495, hp: 85000, dmg: 110, speed: 4.4, scale: 1.85, aggroR: 32, leashR: 65, respawnS: 120, xp: 2400, gold: 3200 },
  { id: 'scar_colossus_2', realm: 'valdoria', name: 'Colosso da Cicatriz', lv: 53, species: 'minotaur',      x: 545, z: -515, hp: 85000, dmg: 110, speed: 4.4, scale: 1.85, aggroR: 32, leashR: 65, respawnS: 120, xp: 2400, gold: 3200 },
  { id: 'rift_herald_1',   realm: 'valdoria', name: 'Arauto da Fenda',     lv: 52, species: 'cursed_knight', x: 562, z: -575, hp: 65000, dmg: 95,  speed: 4.7, scale: 1.65, aggroR: 34, leashR: 72, respawnS: 105, xp: 1900, gold: 2500 },
  { id: 'rift_herald_2',   realm: 'valdoria', name: 'Arauto da Fenda',     lv: 52, species: 'cursed_knight', x: 618, z: -540, hp: 65000, dmg: 95,  speed: 4.7, scale: 1.65, aggroR: 34, leashR: 72, respawnS: 105, xp: 1900, gold: 2500 },
  { id: 'rift_herald_3',   realm: 'valdoria', name: 'Arauto da Fenda',     lv: 52, species: 'cursed_knight', x: 598, z: -592, hp: 65000, dmg: 95,  speed: 4.7, scale: 1.65, aggroR: 34, leashR: 72, respawnS: 105, xp: 1900, gold: 2500 }
];

// Couraça Abissal de Raide: reduz drasticamente o dano de jogadores sozinhos,
// premiando grupos de 2 ou 3+ heróis cooperando!
export function raidDamageMultiplier(partySize = 1) {
  const n = Math.max(1, Math.floor(partySize || 1));
  if (n >= 3) return 1.0;
  if (n === 2) return 0.80;
  return 0.55;
}

export function raidBossPhase(hp, maxHp) {
  const ratio = maxHp > 0 ? Math.max(0, hp / maxHp) : 0;
  if (ratio <= 0.30) {
    return { phase: 3, name: 'Cataclisma Estelar', telegraphDmg: 168, telegraphR: 10.5, telegraphDur: 1.08, telegraphCd: 3.4, doubleStrike: true };
  }
  if (ratio <= 0.65) {
    return { phase: 2, name: 'Fúria da Fenda', telegraphDmg: 140, telegraphR: 9.5, telegraphDur: 1.18, telegraphCd: 4.2, doubleStrike: true };
  }
  return { phase: 1, name: 'Despertar Sombrio', telegraphDmg: 115, telegraphR: 8.5, telegraphDur: 1.30, telegraphCd: 5.2, doubleStrike: false };
}

export function isRemoteRaidLocation(x = VAELGOR_RAID.x, z = VAELGOR_RAID.z) {
  return Math.hypot(x, z) >= 700;
}
