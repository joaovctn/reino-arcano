// Lógica pura de Guildas, Brasões e Cerco ao Castelo Real (v49.0 — Onda C #8).
// Sem Three.js / DOM — 100% testável no Node.
import { levelPower } from './skill_tree.js';

export const GUILD_CRESTS = [
  { id: 'lion', name: 'Leão Dourado', icon: '🦁' },
  { id: 'dragon', name: 'Dragão Ancião', icon: '🐉' },
  { id: 'sword', name: 'Lâmina Real', icon: '⚔️' },
  { id: 'crown', name: 'Coroa Imperial', icon: '👑' },
  { id: 'wolf', name: 'Lobo do Norte', icon: '🐺' },
  { id: 'phoenix', name: 'Fênix Rubra', icon: '🔥' }
];

export const GUILD_COLORS = [
  { id: 'crimson', name: 'Carmesim Real', hex: '#7f1d1d', accent: '#f59e0b' },
  { id: 'cobalt', name: 'Azul Valdória', hex: '#1e3a8a', accent: '#38bdf8' },
  { id: 'emerald', name: 'Verde Floresta', hex: '#14532d', accent: '#4ade80' },
  { id: 'violet', name: 'Púrpura Arcana', hex: '#4c1d95', accent: '#c084fc' },
  { id: 'bronze', name: 'Bronze Antigo', hex: '#78350f', accent: '#facc15' },
  { id: 'obsidian', name: 'Obsidiana', hex: '#18181b', accent: '#ef4444' }
];

export const SIEGE_CFG = {
  duration: 240,
  fortressX: 0,
  fortressZ: -182,
  outerGateZ: -156,
  innerGateZ: -172,
  crownZ: -188,
  crownRadius: 6.5,
  crownHoldS: 15,
  dailyTaxGold: 600
};

export function guildXpNeed(lv = 1) {
  const L = Math.max(1, Math.floor(lv || 1));
  return 200 + (L - 1) * 180;
}

export function guildPassives(lv = 1) {
  const L = Math.max(0, Math.min(10, Math.floor(lv || 0)));
  return {
    xpMul: +(1 + L * 0.04).toFixed(2),
    goldMul: +(1 + L * 0.05).toFixed(2),
    dropBonus: +(L * 0.03).toFixed(2)
  };
}

export function createGuildCalc({ name = 'Ordem Arcana', tag = 'ARC', crest = 'lion', color = 'crimson' } = {}) {
  const cleanName = String(name || 'Ordem Arcana').replace(/[<>\r\n\t]/g, '').trim().slice(0, 20) || 'Ordem Arcana';
  const cleanTag = String(tag || 'ARC').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) || 'ARC';
  const validCrest = GUILD_CRESTS.some(c => c.id === crest) ? crest : 'lion';
  const validColor = GUILD_COLORS.some(c => c.id === color) ? color : 'crimson';
  return {
    name: cleanName,
    tag: cleanTag,
    crest: validCrest,
    color: validColor,
    level: 1,
    xp: 0,
    lord: false,
    lastTaxDay: ''
  };
}

export function donateGuildCalc(guild, goldAmount = 200) {
  if (!guild) return null;
  const g = { ...guild };
  const xpGain = Math.max(10, Math.round(goldAmount * 0.5));
  g.xp = (g.xp || 0) + xpGain;
  let leveled = false;
  while ((g.level || 1) < 10 && g.xp >= guildXpNeed(g.level || 1)) {
    g.xp -= guildXpNeed(g.level || 1);
    g.level = (g.level || 1) + 1;
    leveled = true;
  }
  return { guild: g, xpGain, leveled };
}

export function createSiegeState(lv = 15) {
  const L = Math.max(1, Math.floor(lv || 1));
  return {
    on: true,
    stage: 'outer_gate', // 'outer_gate' | 'inner_gate' | 'crown' | 'won' | 'lost'
    timeLeft: SIEGE_CFG.duration,
    lv: L,
    outerHp: Math.round((620 + L * 45) * levelPower(L)),
    innerHp: Math.round((740 + L * 50) * levelPower(L)),
    crownProgress: 0,
    crownGoal: SIEGE_CFG.crownHoldS
  };
}

export function stepSiegeState(st, dt, insideCrownRing = false) {
  if (!st || !st.on || st.stage === 'won' || st.stage === 'lost') return st;
  st.timeLeft = Math.max(0, st.timeLeft - Math.max(0, dt));
  if (st.stage === 'outer_gate' && st.outerHp <= 0) {
    st.outerHp = 0;
    st.stage = 'inner_gate';
  }
  if (st.stage === 'inner_gate' && st.innerHp <= 0) {
    st.innerHp = 0;
    st.stage = 'crown';
  }
  if (st.stage === 'crown') {
    if (insideCrownRing) {
      st.crownProgress = Math.min(st.crownGoal, st.crownProgress + Math.max(0, dt));
    } else {
      st.crownProgress = Math.max(0, st.crownProgress - Math.max(0, dt) * 0.35);
    }
    if (st.crownProgress >= st.crownGoal) {
      st.stage = 'won';
      return st;
    }
  }
  if (st.timeLeft <= 0) {
    st.stage = 'lost';
  }
  return st;
}
