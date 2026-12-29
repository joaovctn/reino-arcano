// Lógica pura das 4 Classes Jogáveis MMORPG (v55.0):
// Mago Arcano, Guerreiro (1 Espada / 2 Espadas / Espada+Escudo), Arqueiro (Arco inicial fraco) e Mago das Trevas.
// Sem Three.js / DOM — 100% testável no Node.

export const WARRIOR_STANCES = [
  { id: 'sword_1h',     icon: '🗡️', label: '1 Espada',         dmgMul: 1.0,  armorMul: 1.0,  cdMul: 1.0  },
  { id: 'dual_sword',   icon: '⚔️', label: '2 Espadas',        dmgMul: 1.15, armorMul: 1.05, cdMul: 0.82 },
  { id: 'sword_shield', icon: '🛡️', label: 'Espada + Escudo',  dmgMul: 0.94, armorMul: 0.82, cdMul: 1.0  },
  { id: 'axe_2h',       icon: '🪓', label: 'Machado de 2 mãos', dmgMul: 1.1, armorMul: 1.03, cdMul: 1.28, hit: 1.3, reach: .6, cone: -.15 },
  { id: 'spear',        icon: '🔱', label: 'Lança',            dmgMul: 1.05, armorMul: 1.0, cdMul: 1.04, hit: 1.02, reach: 2, cone: .72 },
  { id: 'greatsword',   lv: 5, icon: '🗡️', label: 'Montante',        dmgMul: 1.06, armorMul: 1.02, cdMul: 1.18, hit: 1.22, reach: 1.1, cone: -.05 },
  { id: 'hammer',       lv: 12, icon: '🔨', label: 'Martelo de guerra', dmgMul: 1.08, armorMul: .97, cdMul: 1.45, hit: 1.5, reach: .3, cone: 0 },
  { id: 'katana',       lv: 20, icon: '🌸', label: 'Lâmina curva',     dmgMul: 1.1, armorMul: 1.06, cdMul: .8, hit: .96, reach: .5, cone: .55 }
];

export const HERO_CLASSES = [
  {
    id: 'mage',
    name: 'Mago Arcano',
    icon: '🧙',
    role: 'Dano Elemental & Controle',
    weaponStyle: 'staff',
    starterWeaponName: 'Cajado de Aprendiz',
    resourceName: 'Mana',
    resourceColor: '#38bdf8',
    accent: '#60a5fa',
    passive: '+15% Dano Mágico · +20% Regeneração de Mana',
    desc: 'Domina Fogo, Gelo, Raio e o Corte Arcano com cajado rúnico e feitiços de destruição em massa.',
    bonuses: { dmgMul: 1.15, hpMul: 1.0, armorMul: 1.0, speedMul: 1.0, critBonus: 0.05, manaRegenMul: 1.2, lifeSteal: 0 },
    basicAttack: { id: 'basic_arcane', name: 'Raio de Cajado', icon: '🪄', cd: 550, desc: 'Disparo arcano básico.' },
    skills: [
      // as magias de verdade da barra do mago (o texto daqui aparece na escolha de classe; antes citava magias que não existem)
      { id: 'storm', name: 'Tempestade', icon: '⚡', cd: 300, cost: 5, key: '5', desc: 'Segure: raios caem onde você mira e saltam entre inimigos.' },
      { id: 'wave', name: 'Onda de choque', icon: '💥', cd: 2200, cost: 28, key: '2', desc: 'Empurra e derruba todos em volta.' },
      { id: 'ice', name: 'Nevasca', icon: '❄️', cd: 300, cost: 14, key: '6', desc: 'Sopro gelado: deixa lento, fere e congela.' },
      { id: 'slash', name: 'Corte dimensional', icon: '🤏', cd: 350, cost: 12, key: 'I', desc: 'Traço que parte ao meio quem não aguenta o golpe.' },
      { id: 'meteor', name: 'Meteoro', icon: '☄️', cd: 2200, cost: 35, key: '1', desc: 'Invoca um meteoro flamejante em área.' }
    ],
    buyableSkills: []
  },
  {
    id: 'warrior',
    name: 'Guerreiro',
    icon: '⚔️',
    role: 'Tanque & Combate Corpo a Corpo',
    weaponStyle: 'sword_1h',
    starterWeaponName: 'Espada Enferrujada',
    resourceName: 'Fúria',
    resourceColor: '#ef4444',
    accent: '#f87171',
    passive: '+35% Vida Máx · +25% Armadura · Alterna 1 Espada / 2 Espadas / Escudo',
    desc: 'Começa com uma espada simples e pode alternar entre 1 Espada, 2 Espadas ou Espada + Escudo.',
    bonuses: { dmgMul: 1.12, hpMul: 1.35, armorMul: 1.25, speedMul: 1.04, critBonus: 0.08, manaRegenMul: 1.0, lifeSteal: 0.04 },
    basicAttack: { id: 'basic_sword', name: 'Golpe de Espada', icon: '🗡️', cd: 420, desc: 'Bate com a espada nos inimigos à frente e gera Fúria.' },
    skills: [
      { id: 'heavy_cleave', name: 'Corte Pesado', icon: '🪓', cd: 1400, cost: 0, gain: 18, key: '1', desc: 'Golpe em arco que corta inimigos à frente e gera Fúria.' },
      { id: 'heroic_charge', name: 'Investida Heroica', icon: '🦬', cd: 4500, cost: 15, key: '2', desc: 'Avança 14 m esmagando e atordoando inimigos no caminho.' },
      { id: 'whirlwind', name: 'Redemoinho de Aço', icon: '🌪️', cd: 5500, cost: 25, key: '3', desc: 'Gira a lâmina em 360° cortando tudo em volta.' },
      { id: 'shield_wall', name: 'Muralha do Escudo', icon: '🛡️', cd: 9000, cost: 20, key: '4', desc: 'Reduz 60% do dano por 5 s e chama os inimigos em volta para você.' },
      { id: 'seismic_slam', name: 'Terremoto da Espada', icon: '🌋', cd: 8000, cost: 35, key: '5', desc: 'Crava a lâmina no chão e lança onda sísmica devastadora. Segure 2,4 s: Ruptura do Mundo.' }
    ],
    buyableSkills: [
      { id: 'war_flame_blade', name: 'Lâmina Flamejante', icon: '🔥', price: 180, cd: 5000, cost: 20, desc: 'Explode à frente e deixa os inimigos em chamas.' },
      { id: 'war_war_cry', name: 'Grito de Guerra', icon: '📣', price: 260, cd: 9500, cost: 0, gain: 35, desc: '+20% de dano por 8 s, +35 de Fúria, cura 20% da vida e atordoa quem está perto.' }
    ],
    supreme: { id: 'war_judgment', name: 'Juízo de Ferro', icon: '⚖️', cd: 32000, cost: 45, desc: 'Uma espada do tamanho de uma torre cai do céu: esmaga e atordoa todos na área.' },
    supreme2: { id: 'war_titan', name: 'Titã de Ferro', icon: '🔨', cd: 48000, cost: 55, desc: 'Um titã se ergue do chão atrás dos inimigos e desce o martelo três vezes.' }
  },
  {
    id: 'archer',
    name: 'Arqueiro',
    icon: '🏹',
    role: 'Precisão, Crítico & Mobilidade',
    weaponStyle: 'bow',
    starterWeaponName: 'Arco Curto de Madeira',
    resourceName: 'Foco',
    resourceColor: '#22c55e',
    accent: '#4ade80',
    passive: '+20% Chance de Crítico · +18% Velocidade · Foco veloz',
    desc: 'Começa com um arco simples de madeira. Dispara flechas precisas, perfurantes e chuva de flechas.',
    bonuses: { dmgMul: 1.10, hpMul: 0.95, armorMul: 0.95, speedMul: 1.18, critBonus: 0.20, manaRegenMul: 1.65, lifeSteal: 0 },
    basicAttack: { id: 'basic_arrow', name: 'Lançar Flecha', icon: '🏹', cd: 550, desc: 'Dispara uma flecha na direção da mira e gera Foco. A terceira de cada série é a mais forte.' },
    skills: [
      { id: 'rapid_shot', name: 'Disparo Rápido', icon: '🎯', cd: 900, cost: 6, key: '1', desc: 'Rajada de 3 flechas rápidas com alto crítico.' },
      { id: 'piercing_arrow', name: 'Flecha Perfurante', icon: '🌠', cd: 3800, cost: 18, key: '2', desc: 'Flecha energética que atravessa todos em linha reta. Segure 2,4 s: Flecha do Sol.' },
      { id: 'arrow_rain', name: 'Chuva de Flechas', icon: '🌧️', cd: 6500, cost: 28, key: '3', desc: 'Faz chover flechas numa grande área marcada.' },
      { id: 'evasive_leap', name: 'Salto com Armadilha', icon: '🪤', cd: 5500, cost: 16, key: '4', desc: 'Salta para trás e deixa no chão uma armadilha que congela quem pisar.' },
      { id: 'eagle_eye', name: 'Olho de Águia', icon: '🦅', cd: 12000, cost: 22, key: '5', desc: '+45% Crítico e +25% Velocidade por 7 s.' }
    ],
    buyableSkills: [
      { id: 'arc_poison_arrow', name: 'Flecha Envenenada', icon: '🧪', price: 180, cd: 4200, cost: 14, desc: 'Envenena: tira vida por 5 s e deixa o alvo lento.' },
      { id: 'arc_wind_step', name: 'Passo do Vento', icon: '💨', price: 260, cd: 7000, cost: 18, desc: 'Avanço ágil que restaura Foco e dispara 5 flechas em leque.' }
    ],
    supreme: { id: 'arc_hunt', name: 'Caçada Celeste', icon: '🌌', cd: 32000, cost: 40, desc: 'Uma flecha acende uma constelação, e as estrelas caem em levas sobre quem estiver embaixo.' },
    supreme2: { id: 'arc_dragon', name: 'Dragão de Luz', icon: '🐉', cd: 48000, cost: 55, desc: 'A flecha vira um dragão: ele se enrola nos inimigos, sobe e mergulha.' }
  },
  {
    id: 'dark_mage',
    name: 'Mago das Trevas',
    icon: '☠️',
    role: 'Magia Negra, Dreno & Necromancia',
    weaponStyle: 'grimoire_orb',
    starterWeaponName: 'Grimório Rasgado',
    resourceName: 'Mana Negra',
    resourceColor: '#a855f7',
    accent: '#c084fc',
    passive: '+18% Roubo de Vida · Invoca Esqueletos Aliados',
    desc: 'Feiticeiro proibido do Abismo. Drena almas, lança maldições sombrias e ergue mortos-vivos aliados.',
    bonuses: { dmgMul: 1.18, hpMul: 1.02, armorMul: 1.0, speedMul: 1.02, critBonus: 0.10, manaRegenMul: 1.25, lifeSteal: 0.18 },
    basicAttack: { id: 'basic_shadow', name: 'Esfera Sombria', icon: '🌑', cd: 600, desc: 'Esfera de magia negra que restaura Mana Negra. A terceira de cada série estoura em quem estiver perto.' },
    skills: [
      { id: 'shadow_lance', name: 'Lança Sombria', icon: '🟣', cd: 1200, cost: 10, key: '1', desc: 'Amaldiçoa: o alvo fica lento, leva +15% de dano e causa 15% menos.' },
      { id: 'soul_drain', name: 'Dreno de Alma', icon: '🦇', cd: 3800, cost: 18, key: '2', desc: 'Rouba energia vital dos inimigos à frente e cura você.' },
      { id: 'raise_dead', name: 'Erguer Mortos', icon: '💀', cd: 10000, cost: 30, key: '3', desc: 'Invoca até 3 Esqueletos aliados 3D para lutar por você.' },
      { id: 'abyss_pit', name: 'Poço do Abismo', icon: '🕳️', cd: 7500, cost: 26, key: '4', desc: 'Abre um vórtice sombrio que puxa e consome inimigos.' },
      { id: 'shadow_nova', name: 'Nova das Trevas', icon: '👁️', cd: 8500, cost: 34, key: '5', desc: 'Explosão de trevas que aplica lentidão e dano massivo. Segure 2,4 s: Eclipse.' }
    ],
    buyableSkills: [
      { id: 'dk_abyss_chains', name: 'Correntes do Abismo', icon: '⛓️', price: 200, cd: 6500, cost: 22, desc: 'Prende e atordoa inimigos em área com correntes sombrias.' },
      { id: 'dk_necro_pact', name: 'Pacto Necrótico', icon: '🪦', price: 300, cd: 11000, cost: 15, desc: 'Restaura 40% da Vida e ergue um Esqueleto Aliado imediatamente.' }
    ],
    supreme: { id: 'dk_reaper', name: 'Ceifa Eterna', icon: '🌘', cd: 32000, cost: 45, desc: 'O Ceifador se levanta atrás dos inimigos, passa a foice duas vezes e traz as almas para você.' },
    supreme2: { id: 'dk_gate', name: 'Portão dos Ossos', icon: '🚪', cd: 48000, cost: 55, desc: 'Um portão de crânios se abre e as mãos do outro lado puxam quem estiver perto.' }
  }
];

export const HERO_CLASS_BY_ID = Object.fromEntries(HERO_CLASSES.map(c => [c.id, c]));

export function heroClassById(id) {
  return HERO_CLASS_BY_ID[id] || HERO_CLASSES[0];
}

// tudo o que a classe sabe fazer, sem o golpe básico
export const allSkills = c => [...c.skills, ...(c.buyableSkills || []), ...(c.supreme ? [c.supreme] : []), ...(c.supreme2 ? [c.supreme2] : [])];

export function heroAvatarAssetForClass(classId = 'mage') {
  const map = {
    mage: 'hero',
    warrior: 'royal_guard',
    archer: 'mob_archer',
    dark_mage: 'hero_dark_mage'
  };
  return map[classId] || 'hero';
}

export function warriorStanceById(id) {
  return WARRIOR_STANCES.find(s => s.id === id) || WARRIOR_STANCES[0];
}

export function nextWarriorStance(currentId) {
  const idx = WARRIOR_STANCES.findIndex(s => s.id === currentId);
  return WARRIOR_STANCES[(idx + 1) % WARRIOR_STANCES.length];
}

export function starterWeaponForClass(classId, warriorStance = 'sword_1h') {
  const cls = heroClassById(classId);
  const ws = cls.id === 'warrior' ? warriorStanceById(warriorStance).id : cls.weaponStyle;
  return {
    id: 'starter_' + cls.id,
    slot: 'staff', v: 1,
    name: cls.starterWeaponName,
    tier: 0,
    rar: 0,
    weaponStyle: ws,
    plus: 0
  };
}

export function heroClassBonuses(id = 'mage') {
  return { ...heroClassById(id).bonuses };
}

export function classSkillById(classId, skillId) {
  const cls = heroClassById(classId);
  return cls.skills.find(s => s.id === skillId)
    || (cls.buyableSkills || []).find(s => s.id === skillId)
    || (cls.supreme?.id === skillId ? cls.supreme : cls.supreme2?.id === skillId ? cls.supreme2 : null)
    || (cls.basicAttack?.id === skillId ? cls.basicAttack : null)
    || cls.skills[0];
}

// força de cada técnica em relação a um golpe comum (os mesmos números do mundo online, WorldData.cs)
const MULTS = {
    // Básicos
    basic_arcane: 0.9, basic_sword: 1.05, basic_arrow: 0.95, basic_shadow: 1.0,
    // Mago (online; no solo as forças ficam em SPELL_DMG, magic/spells.js)
    meteor: 2.8, wave: 1.6, storm: .55, ice: .35, slash: 1.7,
    // Guerreiro
    heavy_cleave: 1.65, heroic_charge: 1.85, whirlwind: 2.3, shield_wall: 0, seismic_slam: 3.1,
    war_flame_blade: 2.45, war_war_cry: 0.9, war_judgment: 6.4, war_titan: 3.6,
    // Arqueiro
    rapid_shot: 1.45, piercing_arrow: 2.25, arrow_rain: 2.6, evasive_leap: 1.35, eagle_eye: 0,
    arc_poison_arrow: 2.1, arc_wind_step: 1.75, arc_hunt: 1.15, arc_dragon: 2.5,
    // Mago das Trevas
    shadow_lance: 1.6, soul_drain: 1.9, raise_dead: 0.9, abyss_pit: 2.4, shadow_nova: 3.0,
    dk_abyss_chains: 1.95, dk_necro_pact: 0, dk_reaper: 3.2, dk_gate: 2
};
export const VS_MONSTER = { archer: 1.45, dark_mage: 1.28 }; // contra monstro (servidor: Data.Hunt)
export const classSkillMul = id => MULTS[id] ?? 1.5;
export function calcClassSkillDamage(classId, skillId, baseDmg = 10, critRoll = 0.99) {
  const cls = heroClassById(classId);
  const m = classSkillMul(skillId);
  const critChance = (cls.bonuses.critBonus || 0) + (skillId === 'piercing_arrow' ? 0.15 : 0);
  const isCrit = critRoll < critChance;
  const raw = baseDmg * m * (cls.bonuses.dmgMul || 1) * (isCrit ? 1.85 : 1);
  return { dmg: Math.round(raw), isCrit };
}
