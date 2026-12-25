// Lógica pura da Instância Castelo de Sangue (v48.0 — Onda B #4):
// Ponte suspensa com cronômetro de 3 min, ondas densas, Portão de Obsidiana e Estátua de Cristal.
// Sem Three.js / DOM — 100% testável no Node.
import { levelPower } from '../meta/skill_tree.js';

export const BLOOD_CASTLE = {
  y: 140,
  xMin: -7.5,
  xMax: 7.5,
  zMin: -4,
  zMax: 138,
  gateZ: 92,
  statueZ: 124,
  duration: 180,
  waveTarget: 10
};

export function insideBloodCastleBridge(x, z) {
  return x >= BLOOD_CASTLE.xMin - 2 && x <= BLOOD_CASTLE.xMax + 2 &&
    z >= BLOOD_CASTLE.zMin - 2 && z <= BLOOD_CASTLE.zMax + 2;
}

export function createBloodCastleState(lv = 10) {
  const L = Math.max(1, Math.floor(lv || 1));
  const gateMaxHp = Math.round((520 + L * 42) * levelPower(L)); // acompanha o dano do herói (meta/skill_tree.js)
  const statueMaxHp = Math.round((420 + L * 36) * levelPower(L));
  return {
    on: true,
    stage: 'bridge', // 'bridge' | 'gate' | 'statue' | 'won' | 'lost'
    timeLeft: BLOOD_CASTLE.duration,
    lv: L,
    waveKills: 0,
    waveTarget: BLOOD_CASTLE.waveTarget,
    gateHp: gateMaxHp,
    gateMaxHp,
    statueHp: statueMaxHp,
    statueMaxHp,
    endTimer: 0
  };
}

export function stepBloodCastleState(st, dt) {
  if (!st || !st.on) return st;
  if (st.stage === 'won' || st.stage === 'lost') {
    st.endTimer = Math.max(0, (st.endTimer || 0) - Math.max(0, dt));
    return st;
  }
  st.timeLeft = Math.max(0, st.timeLeft - Math.max(0, dt));
  if (st.stage === 'bridge' && st.waveKills >= st.waveTarget) {
    st.stage = 'gate';
  }
  if (st.stage === 'gate' && st.gateHp <= 0) {
    st.gateHp = 0;
    st.stage = 'statue';
  }
  if (st.stage === 'statue' && st.statueHp <= 0) {
    st.statueHp = 0;
    st.stage = 'won';
    st.endTimer = 7.5;
    return st;
  }
  if (st.timeLeft <= 0) {
    st.stage = 'lost';
    st.endTimer = 4.0;
  }
  return st;
}

export function bloodCastleReward(lv = 10) {
  const L = Math.max(1, Math.floor(lv || 1));
  return {
    gold: 750 + L * 65,
    xp: 550 + L * 48,
    bless: 2,
    soul: 2,
    gems: 2,
    gearCount: 3
  };
}

export function clampBloodCastlePos(p, gateAlive = true) {
  p.x = Math.max(BLOOD_CASTLE.xMin + 1.0, Math.min(BLOOD_CASTLE.xMax - 1.0, p.x));
  const maxZ = gateAlive ? BLOOD_CASTLE.gateZ - 2.4 : BLOOD_CASTLE.zMax - 3.5;
  p.z = Math.max(BLOOD_CASTLE.zMin + 2.0, Math.min(maxZ, p.z));
  return p;
}
