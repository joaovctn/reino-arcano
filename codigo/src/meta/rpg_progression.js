// Progressão Real MMORPG v44.0 (100% puro, testável em Node sem WebGL):
// - Atributos manuais (INT, SAB, VIT, AGI) com +3 pontos por nível
// - Livros de Magia (comprados no Mestre Arcano ou dropados de chefes)
// - Evolução de Classe (Nv 15 Especialização → Nv 30 Classe Mestre)
// - Loja de Poções (HP/MP P/M/G + Pergaminho de Retorno para Valdória)
// - Cadeia de 12 Missões MMORPG (Nv 1 até Nv 45) com recompensas em XP, Ouro, Jóias e Equipamentos

export const DEFAULT_ATTRS = Object.freeze({ int: 5, sab: 5, vit: 5, agi: 5 });
export const ATTR_POINTS_PER_LEVEL = 3;

export const ATTR_INFO = [
  { id: 'int', icon: '🔥', short: 'INT', name: 'Inteligência', desc: '+2,5% de dano por ponto' },
  { id: 'sab', icon: '💧', short: 'SAB', name: 'Sabedoria', desc: '+3% de mana, Foco ou Fúria por segundo e −1,2% de custo por ponto' },
  { id: 'vit', icon: '❤️', short: 'VIT', name: 'Vitalidade', desc: '+10 vida máx. e −0,8% dano sofrido por ponto' },
  { id: 'agi', icon: '⚡', short: 'AGI', name: 'Agilidade', desc: '+1% velocidade e +0,8% crítico por ponto' }
];

export function computeAttrBonuses(raw = {}) {
  const a = {
    int: Math.max(0, (raw.int ?? DEFAULT_ATTRS.int) - DEFAULT_ATTRS.int),
    sab: Math.max(0, (raw.sab ?? DEFAULT_ATTRS.sab) - DEFAULT_ATTRS.sab),
    vit: Math.max(0, (raw.vit ?? DEFAULT_ATTRS.vit) - DEFAULT_ATTRS.vit),
    agi: Math.max(0, (raw.agi ?? DEFAULT_ATTRS.agi) - DEFAULT_ATTRS.agi)
  };
  return {
    dmgMul: 1 + a.int * 0.025,
    manaRegenMul: 1 + a.sab * 0.03,
    costMul: Math.max(0.55, 1 - a.sab * 0.012),
    hpFlat: a.vit * 10,
    armorMul: Math.max(0.55, 1 - a.vit * 0.008),
    speedMul: Math.min(1.45, 1 + a.agi * 0.01),
    critBonus: Math.min(0.35, a.agi * 0.008)
  };
}

// ============================================================
// LIVROS DE MAGIA (COMPRADOS NO MESTRE ARCANO OU DROPADOS)
// ============================================================
export const SPELLBOOKS = [
  { id: 'book_wave',     spellId: 'wave',     icon: '💨', name: 'Livro: Onda de Choque',     reqLv: 2,  goldPrice: 110,  desc: 'Desbloqueia Onda de Choque sem gastar ponto de grimório' },
  { id: 'book_shield',   spellId: 'shield',   icon: '🛡️', name: 'Livro: Escudo Arcano',      reqLv: 2,  goldPrice: 110,  desc: 'Desbloqueia Escudo Arcano para bloquear e refletir ataques' },
  { id: 'book_ice',      spellId: 'ice',      icon: '❄️', name: 'Livro: Nevasca Glacial',    reqLv: 3,  goldPrice: 200,  desc: 'Desbloqueia Nevasca para congelar monstros e dragões' },
  { id: 'book_slash',    spellId: 'slash',    icon: '⚔️', name: 'Livro: Lâmina do Vento',    reqLv: 3,  goldPrice: 240,  desc: 'Desbloqueia o Corte arcano de precisão' },
  { id: 'book_roots',    spellId: 'roots',    icon: '🌿', name: 'Livro: Raízes Prisioneiras',reqLv: 4,  goldPrice: 320,  desc: 'Prende bandos de inimigos no chão' },
  { id: 'book_blink',    spellId: 'blink',    icon: '✨', name: 'Livro: Passo Astral',       reqLv: 4,  goldPrice: 350,  desc: 'Teleporta instantaneamente para o ponto mirado' },
  { id: 'book_tornado',  spellId: 'tornado',  icon: '🌪️', name: 'Livro: Ciclone Furioso',    reqLv: 5,  goldPrice: 480,  desc: 'Invoca um tornado que suga monstros no caminho' },
  { id: 'book_pillar',   spellId: 'pillar',   icon: '🪨', name: 'Livro: Pilar de Pedra',     reqLv: 6,  goldPrice: 620,  desc: 'Ergue um pilar de rocha sob inimigos' },
  { id: 'book_quake',    spellId: 'quake',    icon: '🌋', name: 'Livro: Terremoto',          reqLv: 7,  goldPrice: 820,  desc: 'Rasga o solo em ondas sísmicas devastadoras' },
  { id: 'book_spikes',   spellId: 'spikes',   icon: '⛰️', name: 'Livro: Espinhos da Terra',  reqLv: 8,  goldPrice: 980,  desc: 'Lança espinhos de pedra em linha reta' },
  { id: 'book_meteor',   spellId: 'meteor',   icon: '☄️', name: 'Livro: Meteoro Carmesim',   reqLv: 9,  goldPrice: 1300, desc: 'Invoca um meteoro flamejante do céu' },
  { id: 'book_rockfall', spellId: 'rockfall', icon: '🌑', name: 'Livro: Chuva de Pedras',    reqLv: 10, goldPrice: 1650, desc: 'Chuva contínua de rochedos sobre uma área' },
  { id: 'book_grab',     spellId: 'grab',     icon: '🌀', name: 'Livro: Telecinese Arcana',  reqLv: 11, goldPrice: 1950, desc: 'Ergue e arremessa monstros com a força da mente' }
];

export function canBuySpellbook(book, { gold = 0, level = 1, ownedSpells = [], books = [], isAdmin = false } = {}) {
  if (!book) return false;
  if (ownedSpells.includes(book.spellId) || books.includes(book.id)) return false;
  if (!isAdmin && level < book.reqLv) return false;
  return gold >= book.goldPrice;
}

export function canLearnSpellbook(book, { level = 1, ownedSpells = [], isAdmin = false } = {}) {
  if (!book) return false;
  if (ownedSpells.includes(book.spellId)) return false;
  return isAdmin || level >= book.reqLv;
}

export function randomSpellbookForLevel(mobLv = 1, rnd = Math.random) {
  const pool = SPELLBOOKS.filter(b => b.reqLv <= Math.max(3, mobLv + 2));
  if (!pool.length) return SPELLBOOKS[0];
  return pool[Math.floor(rnd() * pool.length)];
}

// ============================================================
// EVOLUÇÃO DE CLASSE (NV 1 → NV 15 ESPECIALIZAÇÃO → NV 30 MESTRE)
// ============================================================
export const CLASS_EVOLUTIONS = [
  { id: 'apprentice', tier: 0, reqLv: 1, parent: null, icon: '🧙', name: 'Aprendiz Arcano', desc: 'Iniciante da Ordem de Valdória', bonus: {} },
  // Tier 1 (Nv 15)
  { id: 'archmage',      tier: 1, reqLv: 15, parent: 'apprentice', icon: '🔥', name: 'Arquimago Elemental',  desc: '+22% dano mágico · +15% mana/s', bonus: { dmgMul: 1.22, manaRegenMul: 1.15 } },
  { id: 'necromancer',   tier: 1, reqLv: 15, parent: 'apprentice', icon: '💀', name: 'Necromante Sombrio',   desc: '+18% dano mágico · +4 cura por abate', bonus: { dmgMul: 1.18, vamp: 4 } },
  { id: 'arcane_knight', tier: 1, reqLv: 15, parent: 'apprentice', icon: '⚔️', name: 'Cavaleiro Arcano',     desc: '+90 vida · −15% dano sofrido · +10% dano', bonus: { hpFlat: 90, armorMul: 0.85, dmgMul: 1.10 } },
  { id: 'cleric',        tier: 1, reqLv: 15, parent: 'apprentice', icon: '✨', name: 'Clérigo de Valdória',  desc: '+60 vida · +30% mana/s · −15% custo mana', bonus: { hpFlat: 60, manaRegenMul: 1.30, costMul: 0.85 } },
  // Tier 2 Classe Mestre (Nv 30)
  { id: 'elem_sovereign',      tier: 2, reqLv: 30, parent: 'archmage',      icon: '🌋', name: 'Soberano Elemental',    desc: '+45% dano · +25% mana/s · +10% crítico', bonus: { dmgMul: 1.45, manaRegenMul: 1.25, critBonus: 0.10 } },
  { id: 'death_lord',          tier: 2, reqLv: 30, parent: 'necromancer',   icon: '👑', name: 'Senhor da Morte',       desc: '+38% dano · +8 cura por abate · +80 vida', bonus: { dmgMul: 1.38, vamp: 8, hpFlat: 80 } },
  { id: 'runic_grandknight',   tier: 2, reqLv: 30, parent: 'arcane_knight', icon: '🛡️', name: 'Grão-Cavaleiro Rúnico', desc: '+200 vida · −25% dano sofrido · +22% dano', bonus: { hpFlat: 200, armorMul: 0.75, dmgMul: 1.22 } },
  { id: 'valdorian_archangel', tier: 2, reqLv: 30, parent: 'cleric',        icon: '☀️', name: 'Arcanjo de Valdória',   desc: '+140 vida · +50% mana/s · −25% custo · +18% dano', bonus: { hpFlat: 140, manaRegenMul: 1.50, costMul: 0.75, dmgMul: 1.18 } }
];

export function classEvolutionById(id) {
  return CLASS_EVOLUTIONS.find(c => c.id === id) || CLASS_EVOLUTIONS[0];
}

// O bônus de cada evolução é o mesmo; o nome é da classe do herói. Um guerreiro virava "Arquimago Elemental".
const EVO_NAMES = {
  warrior: { apprentice: ['🗡️', 'Recruta de Valdória', 'Primeiros golpes na muralha'], archmage: ['⚔️', 'Campeão da Lâmina'], necromancer: ['🩸', 'Cavaleiro Sangrento'], arcane_knight: ['🛡️', 'Guardião de Ferro'], cleric: ['✨', 'Templário de Valdória'], elem_sovereign: ['🔥', 'Mestre de Armas'], death_lord: ['👑', 'Senhor da Guerra'], runic_grandknight: ['🏰', 'Baluarte de Valdória'], valdorian_archangel: ['☀️', 'Paladino da Aurora'] },
  archer: { apprentice: ['🏹', 'Batedor de Valdória', 'Olhos e ouvidos da muralha'], archmage: ['🎯', 'Atirador Implacável'], necromancer: ['🩸', 'Caçador de Sangue'], arcane_knight: ['🌲', 'Guarda da Mata'], cleric: ['🍃', 'Andarilho Sereno'], elem_sovereign: ['🌠', 'Mestre Arqueiro'], death_lord: ['👑', 'Senhor da Caçada'], runic_grandknight: ['🛡️', 'Sentinela Antiga'], valdorian_archangel: ['🦅', 'Asa da Alvorada'] },
  dark_mage: { apprentice: ['🌑', 'Iniciado do Abismo', 'Primeiros pactos proibidos'], archmage: ['🔥', 'Bruxo Voraz'], necromancer: ['💀', 'Necromante Sombrio'], arcane_knight: ['⛓️', 'Carrasco do Abismo'], cleric: ['🕯️', 'Profeta das Cinzas'], elem_sovereign: ['🌋', 'Arauto da Ruína'], death_lord: ['👑', 'Senhor da Morte'], runic_grandknight: ['🗿', 'Soberano de Ossos'], valdorian_archangel: ['🌘', 'Oráculo do Vazio'] }
};
export function classEvolutionFor(id, heroClass = 'mage') {
  const c = classEvolutionById(id), n = EVO_NAMES[heroClass]?.[c.id]; if (!n) return c;
  return { ...c, icon: n[0], name: n[1], desc: n[2] || c.desc.replace(' mágico', '').replaceAll('mana/s', 'recurso/s').replace('custo mana', 'custo') };
}

export function availableEvolutions(currentId = 'apprentice', level = 1, isAdmin = false) {
  const cur = classEvolutionById(currentId);
  return CLASS_EVOLUTIONS.filter(c => c.parent === cur.id && (isAdmin || level >= c.reqLv));
}

export function classEvolutionBonuses(id = 'apprentice') {
  const b = classEvolutionById(id).bonus || {};
  return {
    dmgMul: b.dmgMul || 1,
    manaRegenMul: b.manaRegenMul || 1,
    costMul: b.costMul || 1,
    hpFlat: b.hpFlat || 0,
    armorMul: b.armorMul || 1,
    vamp: b.vamp || 0,
    critBonus: b.critBonus || 0
  };
}

// ============================================================
// POÇÕES DE VIDA, MANA E PERGAMINHO DE RETORNO À CIDADE
// ============================================================
export const MMO_POTIONS = [
  { id: 'hp_s',        icon: '🧪', name: 'Poção de Vida P',       goldPrice: 25,  kind: 'hp',     amount: 40,  desc: 'Recupera +40 HP instantaneamente' },
  { id: 'hp_m',        icon: '❤️', name: 'Poção de Vida M',       goldPrice: 65,  kind: 'hp',     amount: 95,  desc: 'Recupera +95 HP instantaneamente' },
  { id: 'hp_l',        icon: '🩸', name: 'Elixir de Vida G',      goldPrice: 160, kind: 'hp',     amount: 220, desc: 'Recupera +220 HP instantaneamente' },
  { id: 'mp_s',        icon: '💧', name: 'Poção de Mana P',       goldPrice: 25,  kind: 'mp',     amount: 45,  desc: 'Recupera +45 MP instantaneamente' },
  { id: 'mp_m',        icon: '🔷', name: 'Poção de Mana M',       goldPrice: 65,  kind: 'mp',     amount: 90,  desc: 'Recupera +90 MP instantaneamente' },
  { id: 'town_portal', icon: '📜', name: 'Pergaminho de Retorno', goldPrice: 45,  kind: 'portal', amount: 1,   desc: 'Teleporta de volta à Zona Segura de Valdória' }
];

export function calcPotionEffect(potionId, cur = { hp: 50, maxHp: 100, mp: 50 }) {
  const p = MMO_POTIONS.find(x => x.id === potionId);
  if (!p) return null;
  if (p.kind === 'hp') return { kind: 'hp', hp: Math.min(cur.maxHp || 100, (cur.hp || 0) + p.amount), mp: cur.mp || 0 };
  if (p.kind === 'mp') return { kind: 'mp', hp: cur.hp || 0, mp: Math.min(100, (cur.mp || 0) + p.amount) };
  return { kind: 'portal', x: 0, z: 12 };
}

// ============================================================
// CADEIA DE 12 MISSÕES MMORPG (CAPITÃO VAREK — NV 1 ATÉ NV 45)
// ============================================================
export const MMO_QUESTS = [
  { id: 'q01_wolves',    reqLv: 1,  title: 'Lobos nos Arredores',      desc: 'Derrote 5 Lobos, Javalis ou Gosmas fora dos portões de Valdória.', targets: ['wolf', 'boar', 'slime', 'acid_slime', 'slimelet'], count: 5,  xp: 75,   gold: 140,  jewel: 'bless', gearTier: 0 },
  { id: 'q02_goblins',   reqLv: 3,  title: 'Emboscada Goblin',         desc: 'Derrote 6 Goblins ou Arqueiros nas estradas do vale.',            targets: ['goblin', 'archer', 'bandit'],                     count: 6,  xp: 140,  gold: 240,  jewel: 'bless', gearTier: 0 },
  { id: 'q03_undead',    reqLv: 6,  title: 'Cripta dos Ossos',         desc: 'Derrote 8 Esqueletos ou Bandidos nas ruínas.',                     targets: ['skeleton', 'bandit', 'bat'],                      count: 8,  xp: 260,  gold: 400,  jewel: 'bless', gearTier: 1 },
  { id: 'q04_spiders',   reqLv: 9,  title: 'Ninho da Floresta Negra',  desc: 'Derrote 8 Aranhas Sombrias ou Xamãs.',                             targets: ['spider', 'shaman', 'assassin'],                   count: 8,  xp: 390,  gold: 580,  jewel: 'bless', gearTier: 1 },
  { id: 'q05_orcs',      reqLv: 12, title: 'Vanguarda Orc',            desc: 'Derrote 10 Orcs Guerreiros ou Cavaleiros.',                        targets: ['orc', 'knight', 'warden'],                        count: 10, xp: 560,  gold: 850,  jewel: 'soul',  gearTier: 2 },
  { id: 'q06_krag',      reqLv: 14, title: 'Caçada ao Chefe do Vale',  desc: 'Derrote 1 Chefe de Mundo ou Golem Gigante.',                       targets: ['boss', 'golem', 'krag'], bossOnly: true,          count: 1,  xp: 820,  gold: 1300, jewel: 'soul',  gearTier: 2 },
  { id: 'q07_cursed',    reqLv: 16, title: 'Ordem Amaldiçoada',        desc: 'Derrote 10 Cavaleiros Amaldiçoados ou Necromantes.',               targets: ['cursed_knight', 'necro', 'specter'],              count: 10, xp: 1050, gold: 1650, jewel: 'soul',  gearTier: 3 },
  { id: 'q08_trolls',    reqLv: 20, title: 'Trolls de Borealis',       desc: 'Derrote 8 Trolls de Gelo ou Elementais de Gelo.',                  targets: ['troll', 'eice', 'gargoyle'],                      count: 8,  xp: 1450, gold: 2200, jewel: 'soul',  gearTier: 3 },
  { id: 'q09_minotaur',  reqLv: 25, title: 'Fúria de Tarkan',          desc: 'Derrote 8 Minotauros ou Gárgulas no Deserto Rubro.',               targets: ['minotaur', 'gargoyle', 'efire'],                  count: 8,  xp: 1950, gold: 3100, jewel: 'soul',  gearTier: 4 },
  { id: 'q10_magma',     reqLv: 30, title: 'Coração de Magma',         desc: 'Derrote 10 Elementais de Magma ou Tempestade.',                    targets: ['magma_elem', 'efire', 'estorm'],                  count: 10, xp: 2600, gold: 4200, jewel: 'soul',  gearTier: 4 },
  { id: 'q11_demons',    reqLv: 36, title: 'Legião do Abismo',         desc: 'Derrote 10 Demônios Abissais nas terras de obsidiana.',            targets: ['abyss_demon', 'elder_wyvern'],                    count: 10, xp: 3600, gold: 5800, jewel: 'soul',  gearTier: 5 },
  { id: 'q12_ignis',     reqLv: 42, title: 'Soberano do Abismo',       desc: 'Derrote 2 Chefes de Mundo ou Dragões Anciões.',                    targets: ['dragon', 'elder_wyvern', 'boss'], bossOnly: true, count: 2,  xp: 5500, gold: 9000, jewel: 'soul',  gearTier: 5 }
];

export function questStatus(q, state = { active: {}, done: [] }, playerLv = 1, isAdmin = false) {
  if (!q) return 'locked';
  if ((state.done || []).includes(q.id)) return 'done';
  if (q.id in (state.active || {})) {
    return (state.active[q.id] || 0) >= q.count ? 'ready' : 'active';
  }
  return (isAdmin || playerLv >= q.reqLv) ? 'available' : 'locked';
}

export function advanceQuestKill(state = { active: {}, done: [] }, enemyType, isBoss = false) {
  const updated = [];
  if (!state?.active) return updated;
  for (const q of MMO_QUESTS) {
    if (!(q.id in state.active)) continue;
    if ((state.active[q.id] || 0) >= q.count) continue;
    const match = (q.bossOnly && isBoss) || (q.targets || []).includes(enemyType);
    if (!match) continue;
    state.active[q.id] = Math.min(q.count, (state.active[q.id] || 0) + 1);
    updated.push({ quest: q, count: state.active[q.id], ready: state.active[q.id] >= q.count });
  }
  return updated;
}
