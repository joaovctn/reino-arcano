// Lógica pura do Combate Estilo Lineage 2 (v56.0):
// Tab-Target, Auto-Approach corpo a corpo (Guerreiro), Bow Gauge (Arqueiro), Cast Bar + Spiritshot (Magos).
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

export function stepL2AutoAttack({ classId = 'warrior', distToTarget = Infinity, targetAlive = false, hasManualMove = false, casting = false, atkReady = true } = {}) {
  if (!targetAlive) return { action: 'stop', reason: 'no_target' };
  const prof = l2ProfileForClass(classId);
  if (casting) return { action: 'casting', profile: prof };

  if (distToTarget > prof.range) {
    if (hasManualMove) return { action: 'wait_move', profile: prof };
    if (distToTarget <= prof.approachRange) return { action: 'approach', profile: prof };
    return { action: 'stop', reason: 'out_of_range' };
  }

  if (!atkReady) return { action: 'wait_cd', profile: prof };
  if (prof.castTime > 0) return { action: 'start_cast', profile: prof };
  return { action: 'melee_swing', profile: prof };
}
