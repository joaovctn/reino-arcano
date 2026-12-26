// Lógica pura do Combate Estilo Lineage 2 (v56.0):
// Alvo do 🎯 (Arqueiro), Bow Gauge (Arqueiro), Cast Bar + Spiritshot (Magos).
// Sem Three.js / DOM — 100% testável no Node.

export const L2_COMBAT_PROFILES = {
  warrior: {
    id: 'warrior',
    style: 'melee',
    range: 3.6,
    approachRange: 34,
    swingDur: 0.34,
    comboSteps: 3,
    castTime: 0,
    shotColor: '#fde047',
    shotName: 'Soulshot'
  },
  archer: {
    id: 'archer',
    style: 'ranged_bow',
    range: 36,
    approachRange: 44,
    swingDur: 0.38,
    comboSteps: 1,
    castTime: 0.34,
    shotColor: '#4ade80',
    shotName: 'Soulshot'
  },
  dark_mage: {
    id: 'dark_mage',
    style: 'caster',
    range: 34,
    approachRange: 42,
    swingDur: 0.36,
    comboSteps: 1,
    castTime: 0.40,
    shotColor: '#c084fc',
    shotName: 'Blessed Spiritshot'
  },
  mage: {
    id: 'mage',
    style: 'caster',
    range: 34,
    approachRange: 42,
    swingDur: 0.36,
    comboSteps: 1,
    castTime: 0.38,
    shotColor: '#38bdf8',
    shotName: 'Blessed Spiritshot'
  }
};

export function l2ProfileForClass(classId = 'mage') {
  return L2_COMBAT_PROFILES[classId] || L2_COMBAT_PROFILES.mage;
}

// Apenas o Arqueiro usa trava de alvo (ALVO / anel 3D) para atacar;
// Guerreiro golpeia livremente à frente, e Mago mantém a mira no chão.
export function classUsesTargetLock(classId = 'mage') {
  return classId === 'archer';
}
