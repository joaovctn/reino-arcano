// Cálculos puros de progressão (v29.0): Culinária na fogueira, Títulos, Boss Rush e Presets de Build.
// Sem three.js nem DOM — 100% testável no Node.

// #16 Receitas de culinária na fogueira (buffs de 180 s)
export const COOK_RECIPES = [
  { id: 'stew', icon: '🍲', name: 'Ensopado de Fogo', cost: 2, herb: 'red', dur: 180, desc: '+25% de dano por 3 min', buff: { dmg: 1.25 } },
  { id: 'soup', icon: '🥣', name: 'Sopa Ágil', cost: 2, herb: 'green', dur: 180, desc: '+30% de velocidade por 3 min', buff: { speed: 1.3 } },
  { id: 'tea', icon: '🍵', name: 'Chá Glacial', cost: 2, herb: 'blue', dur: 180, desc: '+25% de armadura por 3 min', buff: { armor: 0.25 } },
  { id: 'feast', icon: '🍗', name: 'Banquete Real', cost: 3, herb: 'any', dur: 180, desc: '+40% regeneração de mana por 3 min', buff: { mana: 1.4 } }
];

// #17 Títulos desbloqueáveis
export const TITLES = [
  { id: 'apprentice', name: 'Aprendiz Arcano', check: () => true },
  { id: 'slayer', name: 'Caçador de Dragões', check: (m, st) => (st?.dragons || 0) >= 1 },
  { id: 'explorer', name: 'Explorador das Torres', check: (m) => (m?.towers?.length || 0) >= 3 },
  { id: 'scholar', name: 'Sábio das Ruínas', check: (m) => (m?.ruins?.length || 0) >= 3 },
  { id: 'chef', name: 'Mestre Cuca', check: (m) => (m?.cooked || 0) >= 3 },
  { id: 'rush', name: 'Lenda do Boss Rush', check: (m) => (m?.bossRushBest || 0) > 0 },
  { id: 'sand', name: 'Herói das Areias', check: (m) => !!m?.act2Done },
  { id: 'lorekeeper', name: 'Guardião da Memória', check: (m) => (m?.lore?.length || 0) >= 12 }
];

export function unlockedTitles(meta, stats) {
  return TITLES.filter(t => t.check(meta, stats));
}

export function titleLabel(id) {
  return TITLES.find(t => t.id === id)?.name || TITLES[0].name;
}

// #19 Ordem dos chefes do Boss Rush
export const BOSS_RUSH_ORDER = ['dragon', 'lich', 'kraken', 'boss'];

// #20 Presets de Build (3 slots: classe + equipamento + barra de magias)
export function savePresetSlot(presets, slot, meta) {
  const next = Array.isArray(presets) ? [...presets] : [null, null, null];
  if (slot < 0 || slot > 2) return next;
  next[slot] = {
    cls: meta.cls ?? null,
    eq: meta.eq ? JSON.parse(JSON.stringify(meta.eq)) : {},
    hotbar: Array.isArray(meta.hotbar) ? [...meta.hotbar] : null,
    hotbar2: !!meta.hotbar2
  };
  return next;
}

export function applyPresetSlot(presets, slot, meta) {
  const p = presets?.[slot];
  if (!p) return false;
  meta.cls = p.cls ?? null;
  if (p.eq) meta.eq = JSON.parse(JSON.stringify(p.eq));
  if (Array.isArray(p.hotbar)) meta.hotbar = [...p.hotbar];
  meta.hotbar2 = !!p.hotbar2;
  return true;
}
