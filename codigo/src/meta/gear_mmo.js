// Sistema de Equipamentos MMORPG v47.0 (puro, testável em Node sem WebGL):
// @imports-begin
import { softArmor, softBonus } from '../enemies/tactics_calc.js';
import { enchantSum } from './enchant_calc.js';
import { LEGENDS } from './legends_calc.js';
// @imports-end
// - 7 slots (6 visíveis em 3D: Arma [Cajado / Espada+Escudo / Grimório+Orbe], Túnica, Luvas, Elmo, Botas, Capa [SEM ASAS] + Anel)
// - 6 tiers por nível (Nv 1..42) + 6 raridades (Comum até Mítico)
// - Ferreiro +1 até +15 com Jóia da Bênção e Jóia da Alma (brilho 3D)
// - Engaste de Gemas (Sockets: Rubi, Safira, Topázio, Ônix, Esmeralda — mudam a cor das runas em 3D!)
// - Bônus de Conjunto por Tier (2 / 4 / 6 peças completas com aura 3D discreta sem asas!)

export const MMO_SLOTS = {
  staff:  { icon: '🪄', label: 'Arma' },
  armor:  { icon: '🛡️', label: 'Túnica' },
  gloves: { icon: '🧤', label: 'Luvas' },
  helm:   { icon: '🪖', label: 'Elmo' },
  boots:  { icon: '🥾', label: 'Botas' },
  cloak:  { icon: '🧥', label: 'Capa' },
  ring:   { icon: '💍', label: 'Anel' }
};

export const MMO_SLOT_KEYS = Object.keys(MMO_SLOTS);

// #1: 3 estilos físicos de arma em 3D no slot de Arma
export const WEAPON_STYLES = {
  staff:        { id: 'staff',        icon: '🪄', label: 'Cajado Gótico',     dmgMul: 1.0,  armorRed: 0,    costRed: 0,    manaBonus: 0,    hpBonus: 0 },
  sword_shield: { id: 'sword_shield', icon: '⚔️', label: 'Espada + Escudo',   dmgMul: 0.92, armorRed: 0.14, costRed: 0,    manaBonus: 0,    hpBonus: 24 },
  grimoire_orb: { id: 'grimoire_orb', icon: '📖', label: 'Grimório + Orbe',   dmgMul: 0.96, armorRed: 0,    costRed: 0.18, manaBonus: 0.16, hpBonus: 0 }
};
export const WEAPON_STYLE_KEYS = Object.keys(WEAPON_STYLES);

// #2: 5 Gemas engastáveis (Sockets) — mudam fisicamente a cor das runas em 3D!
// v59.8: catálogo ÚNICO (havia um segundo em endgame_calc.js, e a mesma gema somava nos dois caminhos). Os
// valores cumprem o que as duas telas prometiam, aplicados uma vez só, em mmoGearTotals.
export const MMO_GEMS = {
  ruby:     { id: 'ruby',     icon: '🔴', name: 'Rubi Flamejante',   color: '#ef4444', dmgPct: 0.10, desc: '+10% dano' },
  sapphire: { id: 'sapphire', icon: '🔵', name: 'Safira Glacial',    color: '#38bdf8', manaPct: 0.15, costRed: 0.05, desc: '+15% mana/s · −5% custo' },
  topaz:    { id: 'topaz',    icon: '🟡', name: 'Topázio Voltaico',  color: '#facc15', critPct: 0.05, speedPct: 0.03, desc: '+5% crítico · +3% vel.' },
  onyx:     { id: 'onyx',     icon: '🟣', name: 'Ônix Vampírico',    color: '#a855f7', vamp: 3, dmgPct: 0.03, critPct: 0.06, desc: '+6% crítico · +3 cura/abate · +3% dano' },
  emerald:  { id: 'emerald',  icon: '🟢', name: 'Esmeralda de Vigor',color: '#22c55e', hpFlat: 80, armorRed: 0.04, desc: '+80 vida · −4% dano sofrido' }
};
export const MMO_GEM_KEYS = Object.keys(MMO_GEMS);

export const MMO_RARITY = [
  { id: 'comum',    name: 'Comum',    color: '#cbd5e1', beam: [0.8, 0.85, 0.95], mul: 1.0, sellGold: 35,  w: 48, sockets: 0 },
  { id: 'incomum',  name: 'Incomum',  color: '#4ade80', beam: [0.3, 1.8, 0.6],   mul: 1.25, sellGold: 75,  w: 26, sockets: 0 },
  { id: 'raro',     name: 'Raro',     color: '#60a5fa', beam: [0.3, 1.1, 2.8],   mul: 1.6, sellGold: 160, w: 15, sockets: 1 },
  { id: 'epico',    name: 'Épico',    color: '#c084fc', beam: [1.8, 0.5, 3.2],   mul: 2.1, sellGold: 340, w: 7.5, sockets: 2 },
  { id: 'lendario', name: 'Lendário', color: '#f59e0b', beam: [3.2, 2.0, 0.3],   mul: 2.8, sellGold: 720, w: 2.8, sockets: 3 },
  { id: 'mitico',   name: 'Mítico',   color: '#ef4444', beam: [3.8, 0.4, 0.4],   mul: 3.6, sellGold: 1500, w: 0.7, sockets: 3 }
];

export function socketsForRarity(rar = 0) {
  return MMO_RARITY[Math.max(0, Math.min(MMO_RARITY.length - 1, rar | 0))]?.sockets || 0;
}

export const GEAR_TIERS = [
  { tier: 0, reqLv: 1,  tag: 'Aprendiz',   color: '#3b352d', plate: '#47433e', trim: '#8c7a5b', rune: '#60a5fa', style: 'novice',   price: 90 },
  { tier: 1, reqLv: 5,  tag: 'Ferro',      color: '#2d3542', plate: '#525b6b', trim: '#b0b8c5', rune: '#38bdf8', style: 'iron',     price: 260 },
  { tier: 2, reqLv: 12, tag: 'Arcano',     color: '#251e40', plate: '#3f3863', trim: '#c89b3c', rune: '#a855f7', style: 'arcane',   price: 680 },
  { tier: 3, reqLv: 20, tag: 'Crepúsculo', color: '#38151b', plate: '#26181d', trim: '#e07a38', rune: '#f97316', style: 'crimson',  price: 1500 },
  { tier: 4, reqLv: 30, tag: 'Dracônico',  color: '#1b2b27', plate: '#2a3d38', trim: '#e5b94c', rune: '#facc15', style: 'dragon',   price: 3400 },
  { tier: 5, reqLv: 42, tag: 'Obsidiana',  color: '#111118', plate: '#1d1c29', trim: '#f59e0b', rune: '#ef4444', style: 'obsidian', price: 7200 }
];

const TIER_NAMES = {
  staff:  ['Cajado de Carvalho', 'Cajado de Ferro Rúnico', 'Bastão de Safira Arcana', 'Cetro do Crepúsculo', 'Cajado Dracônico', 'Cetro Imperial de Obsidiana'],
  armor:  ['Túnica de Aprendiz', 'Veste de Couro e Ferro', 'Couraça Arcana Rúnica', 'Armadura do Crepúsculo', 'Armadura Dracônica', 'Armadura de Obsidiana'],
  gloves: ['Luvas de Linho', 'Braçadeiras de Ferro', 'Manoplas do Fluxo Arcano', 'Manoplas de Brasa', 'Manoplas Dracônicas', 'Manoplas do Soberano'],
  helm:   ['Capuz de Aprendiz', 'Elmo Leve de Ferro', 'Diadema Arcano', 'Elmo Sombrio com Chifres', 'Coroa Dracônica', 'Elmo Imperial de Obsidiana'],
  boots:  ['Botas de Pano', 'Botas de Couro Reforçado', 'Grevas Arcanas', 'Botas do Crepúsculo', 'Grevas Dracônicas', 'Botas de Obsidiana'],
  cloak:  ['Capa de Viajante', 'Manto de Ferro', 'Manto Real Arcano', 'Capa Carmesim', 'Manto do Dragão', 'Manto da Eternidade'],
  ring:   ['Anel de Cobre', 'Anel de Prata', 'Anel do Fluxo', 'Anel Carmesim', 'Selo Dracônico', 'Anel da Eternidade']
};

const WEAPON_STYLE_NAMES = {
  sword_shield: ['Lâmina e Escudo de Aprendiz', 'Espada e Escudo de Ferro', 'Lâmina Rúnica Arcana', 'Espada do Crepúsculo', 'Espada e Égide Dracônica', 'Lâmina Imperial de Obsidiana'],
  grimoire_orb: ['Grimório de Aprendiz', 'Códice de Ferro e Orbe', 'Grimório do Fluxo Arcano', 'Tomo do Crepúsculo', 'Grimório Dracônico', 'Grimório do Abismo']
};

export function tierForLevel(lv = 1) {
  let out = GEAR_TIERS[0];
  for (const t of GEAR_TIERS) if ((lv || 1) >= t.reqLv) out = t;
  return out;
}

export function rollMmoRarity(rnd = Math.random, minRar = 0) {
  let r = rnd() * 100, i = 0;
  for (; i < MMO_RARITY.length - 1 && r > MMO_RARITY[i].w; i++) r -= MMO_RARITY[i].w;
  return Math.max(minRar, i);
}

export function createMmoItem(slot, tierIdx = 0, rar = 0, rnd = Math.random, plus = 0, opts = {}) {
  const s = MMO_SLOTS[slot] ? slot : MMO_SLOT_KEYS[Math.floor(rnd() * MMO_SLOT_KEYS.length)];
  const T = GEAR_TIERS[Math.max(0, Math.min(GEAR_TIERS.length - 1, tierIdx))];
  const rIdx = Math.max(0, Math.min(MMO_RARITY.length - 1, rar));
  const R = MMO_RARITY[rIdx];
  const baseV = +(R.mul * (1 + T.tier * 0.55) * (0.92 + rnd() * 0.16)).toFixed(2);
  let weaponStyle = null;
  let name = TIER_NAMES[s][T.tier];
  if (s === 'staff') {
    weaponStyle = WEAPON_STYLES[opts.weaponStyle] ? opts.weaponStyle : WEAPON_STYLE_KEYS[Math.floor(rnd() * WEAPON_STYLE_KEYS.length)];
    if (weaponStyle !== 'staff') name = WEAPON_STYLE_NAMES[weaponStyle][T.tier];
  }
  const sockets = socketsForRarity(rIdx);
  return {
    id: 'm' + Math.floor(rnd() * 1e9).toString(36),
    slot: s,
    weaponStyle,
    tier: T.tier,
    reqLv: T.reqLv,
    rar: rIdx,
    plus: Math.max(0, Math.min(15, plus | 0)),
    sockets,
    gems: [],
    name,
    v: baseV,
    color: T.color,
    plate: T.plate,
    trim: T.trim,
    rune: T.rune,
    style: T.style,
    mmo: true
  };
}

export function rollMmoItemForLevel(mobLv = 1, { slot = null, minRar = 0, rnd = Math.random, weaponStyle = null } = {}) {
  const t = tierForLevel(mobLv);
  const rar = rollMmoRarity(rnd, minRar);
  return createMmoItem(slot, t.tier, rar, rnd, 0, { weaponStyle });
}

export function canEquipItem(it, playerLv = 1, isAdmin = false) {
  if (!it) return false;
  if (isAdmin) return true;
  return (playerLv || 1) >= (it.reqLv || 1);
}

export function effectivePower(it) {
  if (!it) return 0;
  return (it.v || 1) * (1 + (it.plus || 0) * 0.10);
}

export function itemDisplayName(it) {
  if (!it) return '';
  return (it.plus || 0) > 0 ? `${it.name} +${it.plus}` : it.name;
}

export function itemRuneColor(it) {
  if (!it) return null;
  const g0 = Array.isArray(it.gems) && it.gems.length ? MMO_GEMS[it.gems[0]] : null;
  return g0 ? g0.color : (it.rune || null);
}

export function socketGem(item, gemId, gemBag = {}) {
  if (!item || !MMO_GEMS[gemId]) return { ok: false, reason: 'invalid' };
  const maxS = item.sockets ?? socketsForRarity(item.rar || 0);
  item.gems ??= [];
  if (item.gems.length >= maxS) return { ok: false, reason: 'full' };
  if ((gemBag[gemId] || 0) < 1) return { ok: false, reason: 'no_gem' };
  gemBag[gemId]--;
  item.gems.push(gemId);
  return { ok: true, gem: MMO_GEMS[gemId], filled: item.gems.length, max: maxS };
}

export function describeMmoItem(it) { return it?.leg && LEGENDS[it.leg] ? `${describeBase(it)} · ✦ ${LEGENDS[it.leg].text}` : describeBase(it); }
function describeBase(it) {
  if (!it) return '';
  const p = effectivePower(it);
  const lvTag = it.reqLv ? `Nv ${it.reqLv} · ` : '';
  const maxS = it.sockets ?? socketsForRarity(it.rar || 0);
  const gTag = maxS > 0 ? ` · ${'◆'.repeat((it.gems || []).length)}${'◇'.repeat(Math.max(0, maxS - (it.gems || []).length))}` : '';
  if (it.slot === 'staff') {
    const ws = WEAPON_STYLES[it.weaponStyle] || WEAPON_STYLES.staff;
    const extra = ws.id === 'sword_shield' ? ' · 🛡️ −14% dano' : ws.id === 'grimoire_orb' ? ' · 📖 −18% mana' : '';
    return `${lvTag}+${Math.round(p * 10 * ws.dmgMul)}% dano mágico${extra}${gTag}`;
  }
  if (it.slot === 'armor')  return `${lvTag}+${Math.round(p * 9)} vida · −${Math.min(35, Math.round(p * 4))}% dano sofrido${gTag}`;
  if (it.slot === 'gloves') return `${lvTag}+${Math.round(p * 7)}% dano arcano · +${Math.min(25, Math.round(p * 2.5))}% crítico${gTag}`;
  if (it.slot === 'helm')   return `${lvTag}+${Math.round(p * 5)} vida · +${Math.round(p * 8)}% mana/s${gTag}`;
  if (it.slot === 'boots')  return `${lvTag}+${Math.min(30, Math.round(p * 3.5))}% velocidade · +${Math.round(p * 3)} vida${gTag}`;
  if (it.slot === 'cloak')  return `${lvTag}+${Math.round(p * 6)} vida · −${Math.min(25, Math.round(p * 3.5))}% dano sofrido${gTag}`;
  return `${lvTag}−${Math.min(30, Math.round(p * 4))}% custo mana · +${Math.round(p * 9)}% mana/s${gTag}`;
}

// #6: Bônus de Conjunto por Tier (2 / 4 / 6 peças do mesmo tier!)
export function activeMmoSetBonuses(eq = {}) {
  const counts = new Map();
  for (const k of MMO_SLOT_KEYS) {
    const it = eq[k];
    if (!it || typeof it.tier !== 'number') continue;
    counts.set(it.tier, (counts.get(it.tier) || 0) + 1);
  }
  const active = [];
  for (const [tier, count] of counts.entries()) {
    if (count < 2) continue;
    const T = GEAR_TIERS[tier];
    if (!T) continue;
    const rank = count >= 6 ? 6 : count >= 4 ? 4 : 2;
    const scale = 1 + tier * 0.2;
    const bonus = rank === 6
      ? { dmgPct: +(0.28 * scale).toFixed(2), hpFlat: Math.round(90 * scale), armorRed: 0.16, critPct: 0.10, aura: T.rune }
      : rank === 4
        ? { dmgPct: +(0.16 * scale).toFixed(2), hpFlat: Math.round(45 * scale), armorRed: 0.10, critPct: 0.04, aura: null }
        : { dmgPct: +(0.08 * scale).toFixed(2), hpFlat: Math.round(18 * scale), armorRed: 0.04, critPct: 0, aura: null };
    active.push({ tier, tag: T.tag, count, rank, color: T.rune, bonus });
  }
  return active.sort((a, b) => b.rank - a.rank || b.tier - a.tier);
}

// Soma todos os bônus dos 7 equipamentos + estilo da arma + Gemas engastadas + Conjuntos 2/4/6!
export function mmoGearTotals(eq = {}) {
  let dmgPct = 0, hpFlat = 0, armorRed = 0, manaRegenPct = 0, costRed = 0, speedPct = 0, critPct = 0, vamp = 0;
  for (const k of MMO_SLOT_KEYS) {
    const it = eq[k];
    if (!it) continue;
    const p = effectivePower(it);
    if (k === 'staff') {
      const ws = WEAPON_STYLES[it.weaponStyle] || WEAPON_STYLES.staff;
      dmgPct += p * 0.10 * ws.dmgMul;
      armorRed += ws.armorRed;
      costRed += ws.costRed;
      manaRegenPct += ws.manaBonus;
      hpFlat += ws.hpBonus;
    }
    if (k === 'armor')  { hpFlat += Math.round(p * 9); armorRed += Math.min(0.35, p * 0.04); }
    if (k === 'gloves') { dmgPct += p * 0.07; critPct += Math.min(0.25, p * 0.025); }
    if (k === 'helm')   { hpFlat += Math.round(p * 5); manaRegenPct += p * 0.08; }
    if (k === 'boots')  { speedPct += Math.min(0.30, p * 0.035); hpFlat += Math.round(p * 3); }
    if (k === 'cloak')  { hpFlat += Math.round(p * 6); armorRed += Math.min(0.25, p * 0.035); }
    if (k === 'ring')   { costRed += Math.min(0.30, p * 0.04); manaRegenPct += p * 0.09; }
    // Gemas engastadas no item
    for (const gid of (it.gems || [])) {
      const g = MMO_GEMS[gid];
      if (!g) continue;
      if (g.dmgPct) dmgPct += g.dmgPct;
      if (g.manaPct) manaRegenPct += g.manaPct;
      if (g.costRed) costRed += g.costRed;
      if (g.critPct) critPct += g.critPct;
      if (g.speedPct) speedPct += g.speedPct;
      if (g.hpFlat) hpFlat += g.hpFlat;
      if (g.armorRed) armorRed += g.armorRed;
      if (g.vamp) vamp += g.vamp;
    }
  }
  // Encantamentos (meta/enchant_calc.js)
  dmgPct += enchantSum(eq, 'forca'); armorRed += enchantSum(eq, 'muralha'); critPct += enchantSum(eq, 'precisao'); manaRegenPct += enchantSum(eq, 'fluxo'); speedPct += enchantSum(eq, 'agilidade'); vamp += enchantSum(eq, 'sede');
  // Bônus de Conjuntos (2 / 4 / 6 peças do mesmo tier)
  const sets = activeMmoSetBonuses(eq);
  for (const s of sets) {
    dmgPct += s.bonus.dmgPct;
    hpFlat += s.bonus.hpFlat;
    armorRed += s.bonus.armorRed;
    critPct += s.bonus.critPct;
  }
  const fullSet = sets.find(s => s.rank === 6) || null;
  return {
    dmgMul: 1 + softBonus(dmgPct), // v66: soma com rendimento decrescente. Um conjunto mítico dava ×8,7 de dano e 70% de defesa
    hpFlat,
    armorMul: softArmor(armorRed),
    manaRegenMul: 1 + softBonus(manaRegenPct),
    costMul: Math.max(0.40, 1 - costRed),
    speedMul: Math.min(1.55, 1 + speedPct),
    critChance: Math.min(0.65, critPct),
    vamp,
    hpPct: enchantSum(eq, 'vigor'),
    goldPct: enchantSum(eq, 'ouro'),
    fullSet
  };
}

// FERREIRO +1 ATÉ +15 (ESTILO MU ONLINE)
export function upgradeCost(plus = 0) {
  const next = (plus | 0) + 1;
  const jewel = next <= 6 ? 'bless' : 'soul';
  const gold = Math.round(60 * Math.pow(1.38, next - 1));
  const rate = next <= 3 ? 1.0 : next <= 6 ? 0.85 : next <= 9 ? 0.72 : next <= 12 ? 0.58 : 0.45;
  return { next, jewel, jewelCount: next >= 12 ? 2 : 1, gold, rate };
}

export function tryUpgradeItem(item, wallet = { gold: 0, bless: 0, soul: 0 }, rnd = Math.random) {
  if (!item) return { ok: false, reason: 'no_item' };
  const cur = item.plus || 0;
  if (cur >= 15) return { ok: false, reason: 'max' };
  const c = upgradeCost(cur);
  if ((wallet.gold || 0) < c.gold) return { ok: false, reason: 'no_gold', cost: c };
  if ((wallet[c.jewel] || 0) < c.jewelCount) return { ok: false, reason: 'no_jewel', cost: c };
  const success = rnd() <= c.rate;
  const newPlus = success ? cur + 1 : (cur >= 10 ? cur - 1 : cur);
  return { ok: true, success, from: cur, to: newPlus, cost: c };
}

export function enchantAuraSpec(plus = 0) {
  if (plus >= 13) return { active: true, color: '#ef4444', rgb: [4.2, 0.9, 0.6], ring: true, intensity: 1.0, label: 'Aura Mítica' };
  if (plus >= 11) return { active: true, color: '#f97316', rgb: [3.6, 1.5, 0.4], ring: true, intensity: 0.82, label: 'Aura Flamejante' };
  if (plus >= 9)  return { active: true, color: '#facc15', rgb: [3.4, 2.6, 0.5], ring: true, intensity: 0.68, label: 'Brilho Dourado' };
  if (plus >= 7)  return { active: true, color: '#38bdf8', rgb: [0.8, 2.4, 4.0], ring: false, intensity: 0.5, label: 'Brilho Safira' };
  return { active: false, color: null, rgb: null, ring: false, intensity: 0, label: '' };
}

export function merchantCatalog(playerLv = 1) {
  const maxTier = Math.min(GEAR_TIERS.length - 1, tierForLevel(playerLv).tier + 1);
  const out = [];
  for (let t = 0; t <= maxTier; t++) {
    const T = GEAR_TIERS[t];
    // Inclui os 3 tipos de arma (Cajado, Espada+Escudo e Grimório+Orbe) na loja!
    for (const ws of WEAPON_STYLE_KEYS) {
      const it = createMmoItem('staff', t, t >= 3 ? 2 : t >= 1 ? 1 : 0, () => 0.5, 0, { weaponStyle: ws });
      out.push({ item: it, goldPrice: Math.round(T.price * 1.25) });
    }
    for (const slot of ['armor', 'gloves', 'helm', 'boots', 'cloak']) {
      const it = createMmoItem(slot, t, t >= 3 ? 2 : t >= 1 ? 1 : 0, () => 0.5, 0);
      out.push({ item: it, goldPrice: Math.round(T.price * (slot === 'armor' ? 1.25 : 0.9)) });
    }
  }
  return out;
}

export function adminLegendaryKit(weaponStyle = 'staff') {
  const eq = {};
  for (const s of MMO_SLOT_KEYS) eq[s] = createMmoItem(s, 4, 4, () => 0.5, 13, s === 'staff' ? { weaponStyle } : {});
  return eq;
}
