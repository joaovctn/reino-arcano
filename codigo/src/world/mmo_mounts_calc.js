// Progressão pura de Montarias Blindadas de Chão + Habilidade Investida (v48.0 — Onda B #7).
// Sem Three.js / DOM — 100% testável no Node.

export const MMO_MOUNTS = [
  {
    id: 'warhorse',
    name: 'Cavalo de Guerra Blindado',
    icon: '🐴',
    reqLv: 10,
    price: 800,
    speedMul: 1.7,
    chargeDmg: 28,
    chargeCd: 6,
    coopCode: 3,
    bodyColor: '#3a2c22',
    armorColor: '#5c6678',
    trimColor: '#c89b3c',
    runeColor: '#ef4444',
    desc: 'Corcel de aço forjado em Valdória. +70% vel. e Investida Blindada.'
  },
  {
    id: 'dark_steed',
    name: 'Corcel Sombrio de Aço',
    icon: '🖤',
    reqLv: 22,
    price: 2400,
    speedMul: 2.0,
    chargeDmg: 48,
    chargeCd: 5.5,
    coopCode: 4,
    bodyColor: '#171923',
    armorColor: '#2d3145',
    trimColor: '#a855f7',
    runeColor: '#c084fc',
    desc: 'Garanhão encouraçado de runas sombrias. +100% vel. e Investida Arcana.'
  },
  {
    id: 'fenrir',
    name: 'Fenrir de Obsidiana',
    icon: '🐺',
    reqLv: 35,
    price: 0,
    quest: true,
    speedMul: 2.4,
    chargeDmg: 78,
    chargeCd: 5,
    coopCode: 5,
    bodyColor: '#141118',
    armorColor: '#241c24',
    trimColor: '#f59e0b',
    runeColor: '#ff6b1a',
    desc: 'Fera mítica blindada de obsidiana e brasas. +140% vel. e Investida Sísmica. Só aceita quem já derrotou o dragão.'
  }
];

export const MMO_MOUNT_BY_ID = Object.fromEntries(MMO_MOUNTS.map(m => [m.id, m]));
export const mmoMountById = id => MMO_MOUNT_BY_ID[id] || null;
export const mmoMountByCode = code => MMO_MOUNTS.find(m => m.coopCode === code) || null;

export function canBuyMmoMount(id, lv = 1, gold = 0, owned = [], adm = false, feat = false) {
  const m = mmoMountById(id);
  if (!m) return { ok: false, reason: 'invalid' };
  if (owned.includes(id)) return { ok: false, reason: 'owned' };
  if (!adm && lv < m.reqLv) return { ok: false, reason: 'level', reqLv: m.reqLv };
  if (!adm && m.quest && !feat) return { ok: false, reason: 'quest' };
  if (!adm && gold < m.price) return { ok: false, reason: 'gold', price: m.price };
  return { ok: true, mount: m };
}

export function chargeDamageFor(id, dmgMul = 1) {
  const m = mmoMountById(id);
  if (!m) return 0;
  return Math.round(m.chargeDmg * Math.max(0.5, dmgMul || 1));
}
