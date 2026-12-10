// Cálculos puros do pacote de conteúdo v31.0 (sem three.js nem DOM — 100% testável no Node):
// #2 Bônus de Conjunto + Fusão · #3 Desafios da Arena · #4 Emotes da Praça · #5 Ato 2 no Deserto

// ---------- #2 Conjuntos de Equipamento (Set Bonuses) ----------
export const GEAR_SETS = {
  pyro: { id: 'pyro', name: 'Chama Real', icon: '🔥', bonus2: '+12% dano', bonus3: '+25% dano', dmg2: 1.12, dmg3: 1.25 },
  cryo: { id: 'cryo', name: 'Geada Eterna', icon: '❄️', bonus2: '−10% dano sofrido', bonus3: '−22% dano sofrido', armor2: 0.90, armor3: 0.78 },
  storm: { id: 'storm', name: 'Tempestade', icon: '⚡', bonus2: '+20% mana/s', bonus3: '+45% mana/s', mana2: 1.20, mana3: 1.45 },
  terra: { id: 'terra', name: 'Montanha', icon: '🪨', bonus2: '+30 vida máxima', bonus3: '+75 vida máxima', hp2: 30, hp3: 75 },
  arcane: { id: 'arcane', name: 'Arquimago', icon: '✨', bonus2: '−10% custo de mana', bonus3: '−22% custo de mana', cost2: 0.90, cost3: 0.78 }
};
export const GEAR_SET_IDS = Object.keys(GEAR_SETS);

export function activeSetBonuses(eq = {}) {
  const counts = {};
  for (const k of ['staff', 'ring', 'cloak']) {
    const s = eq?.[k]?.set;
    if (s && GEAR_SETS[s]) counts[s] = (counts[s] || 0) + 1;
  }
  const active = [];
  for (const [id, count] of Object.entries(counts)) {
    if (count >= 2) active.push({ set: GEAR_SETS[id], count });
  }
  return active;
}

// Fusão: 3 itens da mesma raridade (0=Comum→1=Raro, 1=Raro→2=Épico) viram 1 item da raridade acima
export function canFuse(inv = [], rar = 0) {
  if (rar < 0 || rar > 1) return false;
  return inv.filter(it => it && it.rar === rar).length >= 3;
}

export function fuseThreeItems(inv, rar, rollFn) {
  if (!canFuse(inv, rar)) return null;
  let removed = 0;
  const nextInv = [];
  for (const it of inv) {
    if (removed < 3 && it && it.rar === rar) { removed++; continue; }
    nextInv.push(it);
  }
  const crafted = rollFn(null, rar + 1);
  crafted.rar = rar + 1;
  nextInv.push(crafted);
  return { inv: nextInv, item: crafted };
}

// ---------- #3 Desafios Cronometrados da Arena ----------
export const ARENA_TRIALS = [
  { id: 'blitz', icon: '⚡', name: 'Caça Relâmpago', dur: 60, kind: 'kills', bronze: 5, silver: 10, gold: 16, desc: 'Derrote o máximo de inimigos em 60 s' },
  { id: 'survive', icon: '🛡️', name: 'Sobrevivência', dur: 75, kind: 'kills', bronze: 7, silver: 13, gold: 20, desc: 'Resista a ondas rápidas por 75 s' },
  { id: 'burst', icon: '💥', name: 'Explosão de Dano', dur: 45, kind: 'score', bronze: 400, silver: 900, gold: 1600, desc: 'Faça o máximo de pontos em 45 s' }
];

export function trialMedal(trial, val) {
  if (!trial || val < trial.bronze) return { tier: 0, label: 'Sem medalha', reward: 5 };
  if (val >= trial.gold) return { tier: 3, label: '🥇 Ouro', reward: 35 };
  if (val >= trial.silver) return { tier: 2, label: '🥈 Prata', reward: 20 };
  return { tier: 1, label: '🥉 Bronze', reward: 10 };
}

// ---------- #4 Emotes da Praça ----------
export const PLAZA_EMOTES = {
  wave: '👋',
  fire: '🔥',
  duel: '⚔️',
  party: '🎉'
};
export function sanitizeEmote(id) {
  return typeof id === 'string' && PLAZA_EMOTES[id] ? id : '';
}

// ---------- #5 Ato 2 da História: O Deserto de Areia Rubra ----------
export const DESERT_OBELISKS = [
  { id: 'ob1', x: 590, z: -85 },
  { id: 'ob2', x: 740, z: -65 },
  { id: 'ob3', x: 670, z: 115 }
];

export const ACT2_STEPS = [
  { id: 0, name: 'Patrulha das Dunas', goal: 6, desc: 'Derrote 6 guardiões das areias no Deserto' },
  { id: 1, name: 'Relíquias Enterradas', goal: 3, desc: 'Ative os 3 Obeliscos antigos no Deserto' },
  { id: 2, name: 'O Despertar do Colosso', goal: 1, desc: 'Derrote o Colosso das Areias' }
];

export function act2ObjectiveText(state) {
  if (!state?.active) return '';
  const st = ACT2_STEPS[state.step];
  if (!st) return '';
  return `🏜️ Ato 2 (${state.step + 1}/3): ${st.name} (${state.prog}/${st.goal})`;
}
