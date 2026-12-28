// Lógica pura do Motor de Assets 3D Semi-Realista (Estilo WoW / Diablo — v50.0 Fase A1).
// Sem Three.js / DOM — 100% testável no Node.

export const ASSET_STYLE = 'semi-realistic-wow-diablo';

export const ASSET_CATALOG = [
  // Personagens & NPCs
  { id: 'hero', cat: 'characters', label: '🧙 Herói Principal', targetHeight: 1.92, animated: true, path: 'assets/characters/hero.glb' },
  { id: 'npc_blacksmith', cat: 'characters', label: '🔨 Ferreiro Borin', targetHeight: 1.95, animated: true, path: 'assets/characters/npc_blacksmith.glb' },
  { id: 'npc_mage', cat: 'characters', label: '📚 Mestre Arcano Eldrin', targetHeight: 1.9, animated: true, path: 'assets/characters/npc_mage.glb' },
  { id: 'npc_alchemist', cat: 'characters', label: '🧪 Alquimista Lyra', targetHeight: 1.82, animated: true, path: 'assets/characters/npc_alchemist.glb' },
  { id: 'npc_captain', cat: 'characters', label: '⚔️ Capitão Varek', targetHeight: 1.98, animated: true, path: 'assets/characters/npc_captain.glb' },
  { id: 'npc_gatekeeper', cat: 'characters', label: '🌀 Guardiã Selene', targetHeight: 1.88, animated: true, path: 'assets/characters/npc_gatekeeper.glb' },
  { id: 'npc_raid_board', cat: 'characters', label: '☠️ Mestre de Raides', targetHeight: 2.04, animated: true, path: 'assets/characters/royal_guard.glb' },
  { id: 'npc_account_vault', cat: 'characters', label: '📦 Guardião do Cofre', targetHeight: 1.94, animated: true, path: 'assets/characters/npc_blacksmith.glb' },
  { id: 'npc_relic_merchant', cat: 'characters', label: '🛒 Mercador de Relíquias', targetHeight: 1.96, animated: true, path: 'assets/enemies/necromancer.glb' },
  { id: 'hero_dark_mage', cat: 'characters', label: '☠️ Herói · Mago das Trevas', targetHeight: 1.98, animated: true, path: 'assets/enemies/necromancer.glb' },
  { id: 'npc_elder', cat: 'characters', label: '🧙 Mestre Aldric', targetHeight: 1.92, animated: true, path: 'assets/characters/hero.glb' },
  { id: 'royal_guard', cat: 'characters', label: '🛡️ Guarda Real de Valdória', targetHeight: 2.05, animated: true, path: 'assets/characters/royal_guard.glb' },

  // Armas 3D (soquete nas mãos)
  { id: 'weapon_staff', cat: 'weapons', label: '🪄 Cajado Gótico', targetHeight: 2.1, animated: false, path: 'assets/weapons/staff.glb' },
  { id: 'weapon_sword', cat: 'weapons', label: '⚔️ Espada Rúnica', targetHeight: 1.35, animated: false, path: 'assets/weapons/sword.glb' },
  { id: 'weapon_shield', cat: 'weapons', label: '🛡️ Escudo Blindado', targetHeight: 0.95, animated: false, path: 'assets/weapons/shield.glb' },
  { id: 'weapon_grimoire', cat: 'weapons', label: '📖 Grimório Flutuante', targetHeight: 0.55, animated: false, path: 'assets/weapons/grimoire.glb' },
  { id: 'weapon_orb', cat: 'weapons', label: '🔮 Orbe Arcano', targetHeight: 0.35, animated: false, path: 'assets/weapons/orb.glb' },

  // Montarias
  { id: 'mount_warhorse', cat: 'mounts', label: '🐴 Cavalo de Guerra Blindado', targetHeight: 2.2, animated: true, path: 'assets/mounts/warhorse.glb' },
  { id: 'mount_dark_steed', cat: 'mounts', label: '🖤 Corcel Sombrio de Aço', targetHeight: 2.3, animated: true, path: 'assets/mounts/dark_steed.glb' },
  { id: 'mount_fenrir', cat: 'mounts', label: '🐺 Fenrir de Obsidiana', targetHeight: 2.35, animated: true, path: 'assets/mounts/fenrir.glb' },
  { id: 'mount_palfrey', cat: 'mounts', label: '🐎 Palafrém Cinzento', targetHeight: 2.15, animated: true, path: 'assets/mounts/palfrey.glb' },
  { id: 'mount_bear', cat: 'mounts', label: '🐻 Urso Couraçado', targetHeight: 2.0, animated: true, path: 'assets/mounts/bear.glb' },
  { id: 'mount_nightmare', cat: 'mounts', label: '🔥 Pesadelo', targetHeight: 2.35, animated: true, path: 'assets/mounts/nightmare.glb' },
  { id: 'mount_stag', cat: 'mounts', label: '🦌 Cervo do Véu', targetHeight: 3.0, animated: true, path: 'assets/mounts/stag.glb' },
  { id: 'mount_dragon', cat: 'mounts', label: '🐉 Dragão Montável', targetHeight: 5.2, animated: true, path: 'assets/mounts/dragon.glb' },

  // Monstros & Chefes de Mundo
  { id: 'mob_wolf', cat: 'enemies', label: '🐺 Lobo Cinzento', targetHeight: 1.2, animated: true, path: 'assets/enemies/wolf.glb' },
  { id: 'mob_boar', cat: 'enemies', label: '🐗 Javali Selvagem', targetHeight: 1.15, animated: true, path: 'assets/enemies/boar.glb' },
  { id: 'mob_slime', cat: 'enemies', label: '🟢 Gosma Ácida', targetHeight: 1.1, animated: true, path: 'assets/enemies/slime.glb' },
  { id: 'mob_goblin', cat: 'enemies', label: '👺 Goblin Saqueador', targetHeight: 1.35, animated: true, path: 'assets/enemies/goblin.glb' },
  { id: 'mob_treasure_goblin', cat: 'enemies', label: '💰 Goblin do Tesouro', targetHeight: 1.5, animated: true, path: 'assets/enemies/treasure_goblin.glb' },
  { id: 'mob_skeleton', cat: 'enemies', label: '💀 Esqueleto Guerreiro', targetHeight: 1.9, animated: true, path: 'assets/enemies/skeleton.glb' },
  { id: 'mob_bandit', cat: 'enemies', label: '🗡️ Bandido das Ruínas', targetHeight: 1.9, animated: true, path: 'assets/enemies/bandit.glb' },
  { id: 'mob_archer', cat: 'enemies', label: '🏹 Arqueiro Patrulheiro', targetHeight: 1.9, animated: true, path: 'assets/enemies/archer.glb' },
  { id: 'mob_spider', cat: 'enemies', label: '🕷️ Aranha Sombria', targetHeight: 1.4, animated: false, path: 'assets/enemies/spider.glb' },
  { id: 'mob_shaman', cat: 'enemies', label: '🔮 Xamã / Guardião Anúbis', targetHeight: 2.1, animated: true, path: 'assets/enemies/shaman.glb' },
  { id: 'mob_orc', cat: 'enemies', label: '👹 Orc Brutamontes', targetHeight: 2.35, animated: true, path: 'assets/enemies/orc.glb' },
  { id: 'mob_cursed_knight', cat: 'enemies', label: '⚔️ Cavaleiro Amaldiçoado', targetHeight: 2.2, animated: true, path: 'assets/enemies/cursed_knight.glb' },
  { id: 'mob_necromancer', cat: 'enemies', label: '☠️ Necromante / Espectro', targetHeight: 2.0, animated: true, path: 'assets/enemies/necromancer.glb' },
  { id: 'mob_troll', cat: 'enemies', label: '🧌 Troll das Cavernas', targetHeight: 2.8, animated: true, path: 'assets/enemies/troll.glb' },
  { id: 'mob_frost_troll', cat: 'enemies', label: '❄️ Yeti / Troll de Gelo', targetHeight: 2.85, animated: true, path: 'assets/enemies/frost_troll.glb' },
  { id: 'mob_gargoyle', cat: 'enemies', label: '🦇 Gárgula / Morcego Abissal', targetHeight: 2.2, animated: false, path: 'assets/enemies/gargoyle.glb' },
  { id: 'mob_minotaur', cat: 'enemies', label: '🐂 Minotauro de Tarkan', targetHeight: 2.95, animated: true, path: 'assets/enemies/minotaur.glb' },
  { id: 'mob_magma_elem', cat: 'enemies', label: '🔥 Elemental de Magma', targetHeight: 2.8, animated: true, path: 'assets/enemies/magma_elem.glb' },
  { id: 'mob_golem', cat: 'enemies', label: '🗿 Golem Rúnico de Pedra', targetHeight: 3.1, animated: true, path: 'assets/enemies/golem.glb' },
  { id: 'mob_zombie', cat: 'enemies', label: '🧟 Zumbi das Catacumbas', targetHeight: 1.85, animated: true, path: 'assets/enemies/zombie.glb' },
  { id: 'mob_werewolf', cat: 'enemies', label: '🐺 Lobisomem Sombrio', targetHeight: 2.3, animated: true, path: 'assets/enemies/werewolf.glb' },
  { id: 'mob_abyss_demon', cat: 'enemies', label: '😈 Demônio Abissal', targetHeight: 3.1, animated: true, path: 'assets/enemies/abyss_demon.glb' },
  { id: 'mob_wyvern', cat: 'enemies', label: '🐲 Wyvern / Dragão Ancião', targetHeight: 3.8, animated: false, path: 'assets/mounts/dragon.glb' },
  { id: 'boss_world', cat: 'enemies', label: '👑 Chefe de Mundo / Colosso', targetHeight: 5.2, animated: true, path: 'assets/enemies/world_boss.glb' },

  // Construções, Vilas & Castelo
  { id: 'bld_house_timber', cat: 'buildings', label: '🏠 Casa Medieval Enxaimel', targetHeight: 6.5, animated: false, path: 'assets/buildings/house_timber.glb' },
  { id: 'bld_house_stone', cat: 'buildings', label: '🏘️ Casa de Pedra', targetHeight: 6.8, animated: false, path: 'assets/buildings/house_timber.glb' },
  { id: 'bld_house_big', cat: 'buildings', label: '🏛️ Taverna / Mansão', targetHeight: 9.8, animated: false, path: 'assets/buildings/house_big.glb' },
  { id: 'bld_tower', cat: 'buildings', label: '🗼 Torre de Vigia', targetHeight: 16.0, animated: false, path: 'assets/buildings/tower.glb' },
  { id: 'bld_keep', cat: 'buildings', label: '🏰 Castelo Central (PBR Pedra)', targetHeight: 24.0, animated: false, path: 'assets/buildings/keep.glb' },
  { id: 'bld_well', cat: 'buildings', label: '⛲ Fonte / Poço Medieval', targetHeight: 3.4, animated: false, path: 'assets/buildings/well.glb' },
  { id: 'bld_windmill', cat: 'buildings', label: '🌬️ Moinho de Vento', targetHeight: 17.5, animated: false, path: 'assets/buildings/windmill.glb' },

  // Árvores, Rochas & Natureza dos Biomas
  { id: 'tree_oak', cat: 'nature', label: '🌳 Carvalho Realista', targetHeight: 8.5, animated: false, path: 'assets/nature/tree_oak.glb' },
  { id: 'tree_pine', cat: 'nature', label: '🌲 Pinheiro Nórdico', targetHeight: 10.5, animated: false, path: 'assets/nature/tree_pine.glb' },
  { id: 'tree_birch', cat: 'nature', label: '🌿 Árvore Rubra / Retorcida', targetHeight: 10.0, animated: false, path: 'assets/nature/tree_birch.glb' },
  { id: 'rock_boulder', cat: 'nature', label: '🪨 Rocha Esculpida', targetHeight: 2.2, animated: false, path: 'assets/nature/rock.glb' },
  { id: 'prop_barrel', cat: 'nature', label: '🛢️ Barril Medieval', targetHeight: 1.1, animated: false, path: 'assets/nature/barrel.glb' },
  { id: 'prop_crate', cat: 'nature', label: '📦 Caixa de Madeira', targetHeight: 0.95, animated: false, path: 'assets/nature/crate.glb' }
];

export const ASSET_BY_ID = Object.fromEntries(ASSET_CATALOG.map(a => [a.id, a]));

// Mapeia IDs legados/alternativos de inimigos para o asset .glb correspondente
export const ASSET_ALIASES = {
  mob_elder_wyvern: 'mob_wyvern',
  mob_dragon: 'mob_wyvern',
  mob_necro: 'mob_necromancer',
  mob_specter: 'mob_necromancer',
  mob_wraith: 'mob_necromancer',
  mob_knight: 'mob_cursed_knight',
  mob_warden: 'mob_cursed_knight',
  mob_assassin: 'mob_bandit',
  mob_bat: 'mob_gargoyle',
  mob_harpy: 'mob_gargoyle',
  mob_eice: 'mob_frost_troll',
  mob_efire: 'mob_magma_elem',
  mob_estorm: 'mob_necromancer',
  mob_boss: 'boss_world',
  mob_lich: 'mob_necromancer',
  mob_titan: 'boss_world',
  mob_acid_slime: 'mob_slime',
  mob_wild_nightmare: 'mount_nightmare',
  mob_wild_fenrir: 'mount_fenrir',
  mob_wild_stag: 'mount_stag',
  mob_wild_dragon: 'mount_dragon',
  mob_storm_wolf: 'mob_werewolf',
  mob_sky_golem: 'mob_golem',
  mob_high_wyvern: 'mob_wyvern',
  mob_ash_lord: 'mob_magma_elem',
  mob_drowned: 'mob_zombie',
  mob_hag: 'mob_necromancer',
  mob_kingsguard: 'mob_cursed_knight',
  mob_nameless: 'mob_cursed_knight',
  mob_devourer: 'mob_abyss_demon',
  mob_lost_soul: 'mob_zombie'
};

export function resolveAssetId(id) {
  return ASSET_ALIASES[id] || id;
}

// Paletas PBR Semi-Realistas (World of Warcraft + Diablo IV) por Bioma:
// Controlam o HDRI procedural (PMREM), exposição, reflexo metálico e tonalidade atmosférica!
export const BIOME_PBR_PRESETS = {
  valdoria: {
    id: 'valdoria',
    label: 'Valdória (Fantasia Clássica)',
    skyTop: '#244775',
    skyMid: '#7fa7cc',
    skyHorizon: '#e5c697',
    groundBounce: '#2f3a24',
    sunColor: '#ffe4b5',
    sunIntensity: 4.5,
    rimColor: '#88b4e6',
    exposure: 0.72,
    envIntensity: 1.05,
    stoneTint: '#cfc6b8',
    roofTint: '#963f2f',
    foliageTint: '#838c68',
    pineTint: '#7f9080'
  },
  borealis: {
    id: 'borealis',
    label: 'Borealis (Norte Congelado)',
    skyTop: '#162845',
    skyMid: '#56789c',
    skyHorizon: '#c5dceb',
    groundBounce: '#6c8094',
    sunColor: '#d9ecff',
    sunIntensity: 3.8,
    rimColor: '#7dd3fc',
    exposure: 0.70,
    envIntensity: 1.25,
    stoneTint: '#bfd0e0',
    roofTint: '#59748f',
    foliageTint: '#b8d4e8',
    pineTint: '#8cb0cc'
  },
  tarkan: {
    id: 'tarkan',
    label: 'Tarkan (Deserto Rubro)',
    skyTop: '#3e3352',
    skyMid: '#b56e43',
    skyHorizon: '#f2be7a',
    groundBounce: '#753f22',
    sunColor: '#ffd089',
    sunIntensity: 5.2,
    rimColor: '#fb923c',
    exposure: 0.74,
    envIntensity: 1.15,
    stoneTint: '#d4a373',
    roofTint: '#9c4c2a',
    foliageTint: '#9e7442',
    pineTint: '#7a5934'
  },
  abyss: {
    id: 'abyss',
    label: 'Abismo (Inferno de Obsidiana)',
    skyTop: '#120810',
    skyMid: '#3d141c',
    skyHorizon: '#8c2818',
    groundBounce: '#33110e',
    sunColor: '#ff7b3b',
    sunIntensity: 4.8,
    rimColor: '#ef4444',
    exposure: 0.65,
    envIntensity: 1.1,
    stoneTint: '#5b525c',
    roofTint: '#401820',
    foliageTint: '#3d2226',
    pineTint: '#2b181c'
  }
};

export function biomePbrPreset(realmId) {
  return BIOME_PBR_PRESETS[realmId] || BIOME_PBR_PRESETS.valdoria;
}

// Versão da construção pela distância. A folga (6%) evita ficar trocando quando se anda bem no limite.
export function buildingLod(d, cur = -1, quality = 1) {
  const [near, far] = [[20, 60], [32, 95], [48, 140]][quality] || [32, 95];
  const n = near * (cur === 0 ? 1.06 : 1), f = far * (cur >= 0 && cur <= 1 ? 1.06 : 1);
  return d < n ? 0 : d < f ? 1 : 2;
}

// Normaliza qualquer bounding box .glb para altura exata (m) com pés apoiados em y = 0
export function computeNormalizeTransform(boxSize, boxMin, targetHeight = 2.0) {
  const h = Math.max(0.001, Number(boxSize?.y) || 1);
  const scale = targetHeight / h;
  const cx = (Number(boxMin?.x) || 0) + (Number(boxSize?.x) || 0) * 0.5;
  const cz = (Number(boxMin?.z) || 0) + (Number(boxSize?.z) || 0) * 0.5;
  const minY = Number(boxMin?.y) || 0;
  return {
    scale,
    offsetX: (-cx * scale) || 0,
    offsetY: (-minY * scale) || 0,
    offsetZ: (-cz * scale) || 0
  };
}

// Mapeia nomes de animações de Mixamo, Quaternius, Meshy, Tripo e Blender para ações padrão do motor
const CLIP_PATTERNS = {
  idle: [/idle/i, /stand/i, /breath/i, /wait/i],
  walk: [/walk/i, /patrol/i, /stroll/i],
  run: [/run/i, /sprint/i, /gallop/i, /charge/i, /jog/i],
  attack: [/attack/i, /slash/i, /sword/i, /punch/i, /bite/i, /swing/i, /strike/i, /melee/i],
  cast: [/cast/i, /spell/i, /magic/i, /channel/i, /shoot/i, /attack/i],
  hit: [/hit/i, /hurt/i, /damage/i, /flinch/i, /impact/i],
  die: [/die/i, /death/i, /dead/i, /fall/i], glide: [/glide/i]
};

export function matchClipName(clipNames = [], action = 'idle') {
  const patterns = CLIP_PATTERNS[action] || [];
  for (const re of patterns) {
    const hit = clipNames.find(n => typeof n === 'string' && re.test(n));
    if (hit) return hit;
  }
  return action === 'idle' && clipNames.length ? clipNames[0] : null;
}

// Mapeia ossos padrão Mixamo / Rigify / Quaternius / UE para encaixar armas/elmo/capa em tempo real
// Padrões ancorados no fim ($) evitam casar dedos como "mixamorig:RightHandMiddle4"!
const BONE_PATTERNS = {
  rightHand: [/(^|[:._-])righthand$/i, /hand[._-]?r$/i, /r[._-]?hand$/i, /wrist[._-]?r$/i, /righthand$/i],
  leftHand: [/(^|[:._-])lefthand$/i, /hand[._-]?l$/i, /l[._-]?hand$/i, /wrist[._-]?l$/i, /lefthand$/i],
  head: [/(^|[:._-])head$/i, /head$/i, /neck$/i],
  back: [/(^|[:._-])spine2$/i, /spine2$/i, /spine_03$/i, /spine_02$/i, /spine1$/i, /upperchest$/i, /chest$/i, /torso$/i]
};

export function matchBoneName(boneNames = [], slot = 'rightHand') {
  const patterns = BONE_PATTERNS[slot] || [];
  for (const re of patterns) {
    const hit = boneNames.find(n => typeof n === 'string' && re.test(n));
    if (hit) return hit;
  }
  return null;
}

// Sanitiza manifest.json (somente caminhos relativos seguros dentro de assets/)
const SAFE_PATH = /^assets\/[a-zA-Z0-9/_-]+\.(glb|gltf|webp|png|jpg|jpeg)$/i;
const SAFE_HEX = /^#[0-9a-fA-F]{3,8}$/;

export function sanitizeManifest(raw) {
  const out = { style: ASSET_STYLE, models: {}, textures: {} };
  if (!raw || typeof raw !== 'object') return out;
  if (raw.models && typeof raw.models === 'object') {
    for (const [id, entry] of Object.entries(raw.models)) {
      const path = typeof entry === 'string' ? entry : entry?.path;
      if (typeof path === 'string' && SAFE_PATH.test(path) && !path.includes('..')) {
        const clean = {
          path,
          targetHeight: Number.isFinite(entry?.targetHeight) ? Math.max(0.2, Math.min(80, entry.targetHeight)) : (ASSET_BY_ID[id]?.targetHeight || 2),
          rotY: Number.isFinite(entry?.rotY) ? entry.rotY : 0,
          scaleMul: Number.isFinite(entry?.scaleMul) ? Math.max(0.1, Math.min(10, entry.scaleMul)) : 1
        };
        if (typeof entry?.tint === 'string' && SAFE_HEX.test(entry.tint)) clean.tint = entry.tint;
        if (typeof entry?.emissive === 'string' && SAFE_HEX.test(entry.emissive)) clean.emissive = entry.emissive;
        if (Number.isFinite(entry?.emissiveIntensity)) clean.emissiveIntensity = Math.max(0, Math.min(5, entry.emissiveIntensity));
        if (Number.isFinite(entry?.gain)) clean.gain = Math.max(.1, Math.min(4, entry.gain)); // clareia a textura além do que a cor sozinha consegue
        if (typeof entry?.animLib === 'string' && SAFE_PATH.test(entry.animLib) && !entry.animLib.includes('..')) clean.animLib = entry.animLib;
        out.models[id] = clean;
      }
    }
  }
  if (raw.textures && typeof raw.textures === 'object') {
    for (const [matKey, texObj] of Object.entries(raw.textures)) {
      if (!texObj || typeof texObj !== 'object') continue;
      const clean = {};
      for (const mapName of ['map', 'normalMap', 'roughnessMap']) {
        const p = texObj[mapName];
        if (typeof p === 'string' && SAFE_PATH.test(p) && !p.includes('..')) clean[mapName] = p;
      }
      if (Object.keys(clean).length) out.textures[matKey] = clean;
    }
  }
  return out;
}
