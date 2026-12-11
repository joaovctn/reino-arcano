// 5 Reinos / Mapas Conectados do MMORPG v46.0 + Bônus de Grupo (100% puro, testável em Node):
// 1. Vale de Valdória (Nv 1–14) — Cidade Segura + campos iniciais
// 2. Terras Gélidas de Borealis (Nv 12–24) — neve perpétua, Trolls e Chefe Glacius
// 3. Deserto de Tarkan Rubro (Nv 22–34) — calor intenso, Minotauros e Chefe Khepri
// 4. Abismo de Obsidiana (Nv 34–50) — cinzas vulcânicas, Demônios e Chefe Ignis
// 5. Torre Perdida (Nv 10–50) — masmorra de andares com loot elevado

export const MMO_REALMS = [
  {
    id: 'valdoria',
    icon: '🏰',
    name: 'Vale de Valdória',
    minLv: 1,
    maxLv: 14,
    reqLv: 1,
    weather: 'clear',
    dayTime: 0.38,
    fogTint: null,
    bossName: 'Krag & Malakor',
    desc: 'Terras centrais com a Zona Segura de Valdória, lobos, goblins, esqueletos e orcs.',
    dungeon: false
  },
  {
    id: 'borealis',
    icon: '❄️',
    name: 'Terras Gélidas de Borealis',
    minLv: 12,
    maxLv: 24,
    reqLv: 10,
    weather: 'snow',
    dayTime: 0.56,
    fogTint: '#7da1c4',
    bossName: 'Glacius, Titã de Borealis',
    desc: 'Montanhas congeladas dominadas por Cavaleiros Amaldiçoados, Necromantes e Trolls de Gelo.',
    dungeon: false
  },
  {
    id: 'tarkan',
    icon: '🏜️',
    name: 'Deserto de Tarkan Rubro',
    minLv: 22,
    maxLv: 34,
    reqLv: 20,
    weather: 'clear',
    dayTime: 0.48,
    fogTint: '#b87442',
    bossName: 'Khepri, Faraó de Tarkan',
    desc: 'Dunas escaldantes guardadas por Gárgulas, Minotauros e Elementais de Magma.',
    dungeon: false
  },
  {
    id: 'abyss',
    icon: '🌋',
    name: 'Abismo de Obsidiana',
    minLv: 34,
    maxLv: 50,
    reqLv: 30,
    weather: 'storm',
    dayTime: 0.84,
    fogTint: '#451218',
    bossName: 'Ignis, Soberano do Abismo',
    desc: 'Território vulcânico sombrio repleto de Demônios Abissais e Wyverns Anciões.',
    dungeon: false
  },
  {
    id: 'lost_tower',
    icon: '🗼',
    name: 'Torre Perdida (Masmorra)',
    minLv: 10,
    maxLv: 50,
    reqLv: 8,
    weather: 'clear',
    dayTime: 0.88,
    fogTint: '#1b1429',
    bossName: 'Guardiões dos Andares',
    desc: 'Masmorra infinita de andares fechados com alta chance de Jóias e Livros de Magia.',
    dungeon: true
  }
];

export const MMO_REALM_IDS = MMO_REALMS.map(r => r.id);

export function realmById(id) {
  return MMO_REALMS.find(r => r.id === id) || MMO_REALMS[0];
}

export function canTravelRealm(realmId, playerLv = 1, isAdmin = false) {
  const r = realmById(realmId);
  if (!r) return false;
  if (isAdmin) return true;
  return (playerLv || 1) >= r.reqLv;
}

export function partyXpMultiplier(connectedPeersCount = 0) {
  return connectedPeersCount > 0 ? 1.15 : 1.0;
}
