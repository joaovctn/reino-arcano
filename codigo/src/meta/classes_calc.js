// Lógica pura das 4 Classes Jogáveis MMORPG (v53.0 — Onda 1):
// Mago Arcano, Guerreiro, Arqueiro e Mago das Trevas (Magia Negra).
// Sem Three.js / DOM — 100% testável no Node.

export const HERO_CLASSES = [
  {
    id: 'mage',
    name: 'Mago Arcano',
    icon: '🧙',
    role: 'Dano Elemental & Controle',
    weaponStyle: 'staff',
    resourceName: 'Mana',
    resourceColor: '#38bdf8',
    accent: '#60a5fa',
    passive: '+15% Dano Mágico · +20% Regeneração de Mana',
    desc: 'Domina Fogo, Gelo, Raio e o Corte Arcano com cajado rúnico e feitiços de destruição em massa.',
    bonuses: { dmgMul: 1.15, hpMul: 1.0, armorMul: 1.0, speedMul: 1.0, critBonus: 0.05, manaRegenMul: 1.2, lifeSteal: 0 },
    skills: [
      { id: 'arcane_bolt', name: 'Rajada Arcana', icon: '✨', cd: 1200, cost: 8, key: '1', desc: 'Dispara 3 mísseis arcanos teleguiados.' },
      { id: 'meteor', name: 'Meteoro', icon: '☄️', cd: 2800, cost: 28, key: '2', desc: 'Invoca um meteoro flamejante em área.' },
      { id: 'frost_nova', name: 'Nova Glacial', icon: '❄️', cd: 5500, cost: 24, key: '3', desc: 'Congela todos os inimigos ao redor.' },
      { id: 'chain_lightning', name: 'Relâmpago', icon: '⚡', cd: 4000, cost: 22, key: '4', desc: 'Raio em cadeia que salta entre inimigos.' },
      { id: 'arcane_shield', name: 'Barreira Arcana', icon: '🔮', cd: 9000, cost: 20, key: '5', desc: 'Escudo mágico que absorve impactos.' }
    ]
  },
  {
    id: 'warrior',
    name: 'Guerreiro',
    icon: '⚔️',
    role: 'Tanque & Combate Corpo a Corpo',
    weaponStyle: 'sword_shield',
    resourceName: 'Fúria',
    resourceColor: '#ef4444',
    accent: '#f87171',
    passive: '+35% Vida Máx · +25% Armadura · Gera Fúria ao lutar',
    desc: 'Vanguarda blindada com Espada e Escudo. Esmaga hordas de perto e bloqueia golpes de chefes.',
    bonuses: { dmgMul: 1.12, hpMul: 1.35, armorMul: 1.25, speedMul: 1.04, critBonus: 0.08, manaRegenMul: 1.0, lifeSteal: 0.04 },
    skills: [
      { id: 'heavy_cleave', name: 'Corte Pesado', icon: '⚔️', cd: 1400, cost: 0, gain: 18, key: '1', desc: 'Golpe em arco que corta inimigos à frente e gera Fúria.' },
      { id: 'heroic_charge', name: 'Investida Heroica', icon: '💨', cd: 4500, cost: 15, key: '2', desc: 'Avança 14 m esmagando e atordoando inimigos no caminho.' },
      { id: 'whirlwind', name: 'Redemoinho de Aço', icon: '🌀', cd: 5500, cost: 25, key: '3', desc: 'Gira a espada em 360° cortando tudo em volta.' },
      { id: 'shield_wall', name: 'Muralha do Escudo', icon: '🛡️', cd: 9000, cost: 20, key: '4', desc: 'Reduz 60% do dano por 5 s e reflete golpes.' },
      { id: 'seismic_slam', name: 'Terremoto da Espada', icon: '💥', cd: 8000, cost: 35, key: '5', desc: 'Crava a lâmina no chão e lança onda sísmica devastadora.' }
    ]
  },
  {
    id: 'archer',
    name: 'Arqueiro',
    icon: '🏹',
    role: 'Precisão, Crítico & Mobilidade',
    weaponStyle: 'sword_shield',
    resourceName: 'Foco',
    resourceColor: '#22c55e',
    accent: '#4ade80',
    passive: '+20% Chance de Crítico · +18% Velocidade · Foco veloz',
    desc: 'Patrulheiro ágil de longa distância. Dispara flechas perfurantes, chuva de flechas e armadilhas.',
    bonuses: { dmgMul: 1.10, hpMul: 0.95, armorMul: 0.95, speedMul: 1.18, critBonus: 0.20, manaRegenMul: 1.65, lifeSteal: 0 },
    skills: [
      { id: 'rapid_shot', name: 'Disparo Rápido', icon: '🏹', cd: 900, cost: 6, key: '1', desc: 'Rajada de 3 flechas rápidas com alto crítico.' },
      { id: 'piercing_arrow', name: 'Flecha Perfurante', icon: '🎯', cd: 3800, cost: 18, key: '2', desc: 'Flecha energética que atravessa todos em linha reta.' },
      { id: 'arrow_rain', name: 'Chuva de Flechas', icon: '🌧️', cd: 6500, cost: 28, key: '3', desc: 'Faz chover 18 flechas numa grande área marcada.' },
      { id: 'evasive_leap', name: 'Salto Evasivo', icon: '❄️', cd: 5500, cost: 16, key: '4', desc: 'Salta para trás deixando uma armadilha congelante.' },
      { id: 'eagle_eye', name: 'Olho de Águia', icon: '🦅', cd: 12000, cost: 22, key: '5', desc: '+45% Crítico e +25% Velocidade por 7 s.' }
    ]
  },
  {
    id: 'dark_mage',
    name: 'Mago das Trevas',
    icon: '☠️',
    role: 'Magia Negra, Dreno & Necromancia',
    weaponStyle: 'grimoire_orb',
    resourceName: 'Mana Negra',
    resourceColor: '#a855f7',
    accent: '#c084fc',
    passive: '+18% Roubo de Vida · Invoca Esqueletos Aliados',
    desc: 'Feiticeiro proibido do Abismo. Drena almas, lança maldições sombrias e ergue mortos-vivos aliados.',
    bonuses: { dmgMul: 1.18, hpMul: 1.02, armorMul: 1.0, speedMul: 1.02, critBonus: 0.10, manaRegenMul: 1.25, lifeSteal: 0.18 },
    skills: [
      { id: 'shadow_lance', name: 'Lança Sombria', icon: '🟣', cd: 1200, cost: 10, key: '1', desc: 'Projétil de magia negra que amaldiçoa o alvo.' },
      { id: 'soul_drain', name: 'Dreno de Alma', icon: '🩸', cd: 3800, cost: 18, key: '2', desc: 'Rouba energia vital dos inimigos à frente e cura você.' },
      { id: 'raise_dead', name: 'Erguer Mortos', icon: '💀', cd: 10000, cost: 30, key: '3', desc: 'Invoca até 3 Esqueletos aliados 3D para lutar por você.' },
      { id: 'abyss_pit', name: 'Poço do Abismo', icon: '🕳️', cd: 7500, cost: 26, key: '4', desc: 'Abre um vórtice sombrio que puxa e consome inimigos.' },
      { id: 'shadow_nova', name: 'Nova das Trevas', icon: '🌑', cd: 8500, cost: 34, key: '5', desc: 'Explosão de trevas que aplica medo e dano massivo.' }
    ]
  }
];

export const HERO_CLASS_BY_ID = Object.fromEntries(HERO_CLASSES.map(c => [c.id, c]));

export function heroClassById(id) {
  return HERO_CLASS_BY_ID[id] || HERO_CLASSES[0];
}

export function heroClassBonuses(id = 'mage') {
  return { ...heroClassById(id).bonuses };
}

export function classSkillById(classId, skillId) {
  const cls = heroClassById(classId);
  return cls.skills.find(s => s.id === skillId) || cls.skills[0];
}

export function calcClassSkillDamage(classId, skillId, baseDmg = 10, critRoll = 0.99) {
  const cls = heroClassById(classId);
  const mults = {
    // Mago
    arcane_bolt: 1.2, meteor: 2.8, frost_nova: 1.5, chain_lightning: 2.0, arcane_shield: 0,
    // Guerreiro
    heavy_cleave: 1.65, heroic_charge: 1.85, whirlwind: 2.3, shield_wall: 0, seismic_slam: 3.1,
    // Arqueiro
    rapid_shot: 1.45, piercing_arrow: 2.25, arrow_rain: 2.6, evasive_leap: 1.35, eagle_eye: 0,
    // Mago das Trevas
    shadow_lance: 1.6, soul_drain: 1.9, raise_dead: 0.9, abyss_pit: 2.4, shadow_nova: 3.0
  };
  const m = mults[skillId] ?? 1.5;
  const critChance = (cls.bonuses.critBonus || 0) + (skillId === 'piercing_arrow' ? 0.15 : 0);
  const isCrit = critRoll < critChance;
  const raw = baseDmg * m * (cls.bonuses.dmgMul || 1) * (isCrit ? 1.85 : 1);
  return { dmg: Math.round(raw), isCrit };
}
