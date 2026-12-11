// Sistema de Equipamentos MMORPG v43.0 (puro, testável em Node sem WebGL):
// - 7 slots (6 visíveis em 3D no personagem: Arma/Cajado, Túnica/Armadura, Luvas/Manoplas,
//   Elmo/Capuz, Botas/Grevas, Capa [SEM ASAS] + Anel)
// - 6 tiers por nível (Nv 1, 5, 12, 20, 30, 42) + 6 raridades (Comum até Mítico)
// - Ferreiro +1 até +15 com Jóia da Bênção e Jóia da Alma (brilho crescente no modelo 3D!)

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

export const MMO_RARITY = [
  { id: 'comum',    name: 'Comum',    color: '#cbd5e1', beam: [0.8, 0.85, 0.95], mul: 1.0, sellGold: 35,  w: 48 },
  { id: 'incomum',  name: 'Incomum',  color: '#4ade80', beam: [0.3, 1.8, 0.6],   mul: 1.25, sellGold: 75,  w: 26 },
  { id: 'raro',     name: 'Raro',     color: '#60a5fa', beam: [0.3, 1.1, 2.8],   mul: 1.6, sellGold: 160, w: 15 },
  { id: 'epico',    name: 'Épico',    color: '#c084fc', beam: [1.8, 0.5, 3.2],   mul: 2.1, sellGold: 340, w: 7.5 },
  { id: 'lendario', name: 'Lendário', color: '#f59e0b', beam: [3.2, 2.0, 0.3],   mul: 2.8, sellGold: 720, w: 2.8 },
  { id: 'mitico',   name: 'Mítico',   color: '#ef4444', beam: [3.8, 0.4, 0.4],   mul: 3.6, sellGold: 1500, w: 0.7 }
];

// Tiers visuais por nível (cada tier muda cor, metal, runas e geometria 3D no personagem!)
export const GEAR_TIERS = [
  { tier: 0, reqLv: 1,  tag: 'Aprendiz',  color: '#3b352d', plate: '#47433e', trim: '#8c7a5b', rune: '#60a5fa', style: 'novice',   price: 90 },
  { tier: 1, reqLv: 5,  tag: 'Ferro',     color: '#2d3542', plate: '#525b6b', trim: '#b0b8c5', rune: '#38bdf8', style: 'iron',     price: 260 },
  { tier: 2, reqLv: 12, tag: 'Arcano',    color: '#251e40', plate: '#3f3863', trim: '#c89b3c', rune: '#a855f7', style: 'arcane',   price: 680 },
  { tier: 3, reqLv: 20, tag: 'Crepúsculo',color: '#38151b', plate: '#26181d', trim: '#e07a38', rune: '#f97316', style: 'crimson',  price: 1500 },
  { tier: 4, reqLv: 30, tag: 'Dracônico', color: '#1b2b27', plate: '#2a3d38', trim: '#e5b94c', rune: '#facc15', style: 'dragon',   price: 3400 },
  { tier: 5, reqLv: 42, tag: 'Obsidiana', color: '#111118', plate: '#1d1c29', trim: '#f59e0b', rune: '#ef4444', style: 'obsidian', price: 7200 }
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

export function createMmoItem(slot, tierIdx = 0, rar = 0, rnd = Math.random, plus = 0) {
  const s = MMO_SLOTS[slot] ? slot : MMO_SLOT_KEYS[Math.floor(rnd() * MMO_SLOT_KEYS.length)];
  const T = GEAR_TIERS[Math.max(0, Math.min(GEAR_TIERS.length - 1, tierIdx))];
  const R = MMO_RARITY[Math.max(0, Math.min(MMO_RARITY.length - 1, rar))];
  const baseV = +(R.mul * (1 + T.tier * 0.55) * (0.92 + rnd() * 0.16)).toFixed(2);
  return {
    id: 'm' + Math.floor(rnd() * 1e9).toString(36),
    slot: s,
    tier: T.tier,
    reqLv: T.reqLv,
    rar: Math.max(0, Math.min(MMO_RARITY.length - 1, rar)),
    plus: Math.max(0, Math.min(15, plus | 0)),
    name: TIER_NAMES[s][T.tier],
    v: baseV,
    color: T.color,
    plate: T.plate,
    trim: T.trim,
    rune: T.rune,
    style: T.style,
    mmo: true
  };
}

export function rollMmoItemForLevel(mobLv = 1, { slot = null, minRar = 0, rnd = Math.random } = {}) {
  const t = tierForLevel(mobLv);
  const rar = rollMmoRarity(rnd, minRar);
  return createMmoItem(slot, t.tier, rar, rnd, 0);
}

export function canEquipItem(it, playerLv = 1, isAdmin = false) {
  if (!it) return false;
  if (isAdmin) return true;
  return (playerLv || 1) >= (it.reqLv || 1);
}

// Valor efetivo com aprimoramento +1..+15 (+10% por nível de encantamento!)
export function effectivePower(it) {
  if (!it) return 0;
  return (it.v || 1) * (1 + (it.plus || 0) * 0.10);
}

export function itemDisplayName(it) {
  if (!it) return '';
  return (it.plus || 0) > 0 ? `${it.name} +${it.plus}` : it.name;
}

export function describeMmoItem(it) {
  if (!it) return '';
  const p = effectivePower(it);
  const lvTag = it.reqLv ? `Nv ${it.reqLv} · ` : '';
  if (it.slot === 'staff')  return `${lvTag}+${Math.round(p * 10)}% dano mágico`;
  if (it.slot === 'armor')  return `${lvTag}+${Math.round(p * 18)} vida · −${Math.min(35, Math.round(p * 4))}% dano sofrido`;
  if (it.slot === 'gloves') return `${lvTag}+${Math.round(p * 7)}% dano arcano · +${Math.min(25, Math.round(p * 2.5))}% crítico`;
  if (it.slot === 'helm')   return `${lvTag}+${Math.round(p * 10)} vida · +${Math.round(p * 8)}% mana/s`;
  if (it.slot === 'boots')  return `${lvTag}+${Math.min(30, Math.round(p * 3.5))}% velocidade · +${Math.round(p * 6)} vida`;
  if (it.slot === 'cloak')  return `${lvTag}+${Math.round(p * 12)} vida · −${Math.min(25, Math.round(p * 3.5))}% dano sofrido`;
  return `${lvTag}−${Math.min(30, Math.round(p * 4))}% custo mana · +${Math.round(p * 9)}% mana/s`;
}

// Soma todos os bônus dos 7 equipamentos equipados
export function mmoGearTotals(eq = {}) {
  let dmgPct = 0, hpFlat = 0, armorRed = 0, manaRegenPct = 0, costRed = 0, speedPct = 0, critPct = 0;
  for (const k of MMO_SLOT_KEYS) {
    const it = eq[k];
    if (!it) continue;
    const p = effectivePower(it);
    if (k === 'staff')  dmgPct += p * 0.10;
    if (k === 'armor')  { hpFlat += Math.round(p * 18); armorRed += Math.min(0.35, p * 0.04); }
    if (k === 'gloves') { dmgPct += p * 0.07; critPct += Math.min(0.25, p * 0.025); }
    if (k === 'helm')   { hpFlat += Math.round(p * 10); manaRegenPct += p * 0.08; }
    if (k === 'boots')  { speedPct += Math.min(0.30, p * 0.035); hpFlat += Math.round(p * 6); }
    if (k === 'cloak')  { hpFlat += Math.round(p * 12); armorRed += Math.min(0.25, p * 0.035); }
    if (k === 'ring')   { costRed += Math.min(0.30, p * 0.04); manaRegenPct += p * 0.09; }
  }
  return {
    dmgMul: 1 + dmgPct,
    hpFlat,
    armorMul: Math.max(0.35, 1 - armorRed),
    manaRegenMul: 1 + manaRegenPct,
    costMul: Math.max(0.45, 1 - costRed),
    speedMul: 1 + speedPct,
    critChance: Math.min(0.55, critPct)
  };
}

// ============================================================
// FERREIRO +1 ATÉ +15 (ESTILO MU ONLINE)
// ============================================================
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
  return {
    ok: true,
    success,
    from: cur,
    to: newPlus,
    cost: c
  };
}

// Especificação visual do brilho de encantamento +7..+15 no modelo 3D
export function enchantAuraSpec(plus = 0) {
  if (plus >= 13) return { active: true, color: '#ef4444', rgb: [4.2, 0.9, 0.6], ring: true, intensity: 1.0, label: 'Aura Mítica' };
  if (plus >= 11) return { active: true, color: '#f97316', rgb: [3.6, 1.5, 0.4], ring: true, intensity: 0.82, label: 'Aura Flamejante' };
  if (plus >= 9)  return { active: true, color: '#facc15', rgb: [3.4, 2.6, 0.5], ring: true, intensity: 0.68, label: 'Brilho Dourado' };
  if (plus >= 7)  return { active: true, color: '#38bdf8', rgb: [0.8, 2.4, 4.0], ring: false, intensity: 0.5, label: 'Brilho Safira' };
  return { active: false, color: null, rgb: null, ring: false, intensity: 0, label: '' };
}

// Loja de equipamentos por nível (Ouro)
export function merchantCatalog(playerLv = 1) {
  const maxTier = Math.min(GEAR_TIERS.length - 1, tierForLevel(playerLv).tier + 1);
  const out = [];
  for (let t = 0; t <= maxTier; t++) {
    const T = GEAR_TIERS[t];
    for (const slot of ['staff', 'armor', 'gloves', 'helm', 'boots', 'cloak']) {
      const it = createMmoItem(slot, t, t >= 3 ? 2 : t >= 1 ? 1 : 0, () => 0.5, 0);
      out.push({ item: it, goldPrice: Math.round(T.price * (slot === 'staff' || slot === 'armor' ? 1.25 : 0.9)) });
    }
  }
  return out;
}

// Kit Lendário +13 para testes rápidos na Conta ADM
export function adminLegendaryKit() {
  const eq = {};
  for (const s of MMO_SLOT_KEYS) eq[s] = createMmoItem(s, 4, 4, () => 0.5, 13);
  return eq;
}
