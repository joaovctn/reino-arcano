// Equipamento — o sorteio puro (raridade, valor, nome), sem inventário nem cena.
// meta/gear.js aplica (guarda no inventário, mostra o toast). Puro para testar no Node.
export const RARITY = [
  { id: 'comum', name: 'Comum', color: '#cbd5e1', mul: 1, sell: 2, w: 70 },
  { id: 'raro', name: 'Raro', color: '#60a5fa', mul: 1.8, sell: 5, w: 25 },
  { id: 'epico', name: 'Épico', color: '#c084fc', mul: 2.8, sell: 12, w: 5 }
];
const NAMES = {
  staff: ['Cajado de Carvalho', 'Bastão Rúnico', 'Cetro Estelar'],
  ring: ['Anel de Prata', 'Anel do Fluxo', 'Anel do Arquimago'],
  cloak: ['Capa de Viajante', 'Manto do Crepúsculo', 'Manto do Dragão']
};
const CLOAKS = ['#2f5a3a', '#3b2a6b', '#7c2d12', '#1e3a8a', '#4a044e', '#0f766e'];
const RINGS = [['#c8ccd4', .2], ['#e0a93b', .25], ['#e11d48', .3]];
export const SLOT = { staff: '🪄', ring: '💍', cloak: '🧥' };
export { CLOAKS, RINGS };
// raridade pelo sorteio: 0–70 comum, 70–95 raro, 95–100 épico; forceRare só sobe o piso
export function rollRarity(rnd, forceRare = 0) {
  let r = rnd() * 100, ri = 0;
  for (; ri < 2 && r > RARITY[ri].w; ri++) r -= RARITY[ri].w;
  return Math.max(ri, forceRare);
}
export const rollValue = (rar, rnd) => +(RARITY[rar].mul * (.8 + rnd() * .4)).toFixed(2);
import { GEAR_SETS, GEAR_SET_IDS } from './content31calc.js';
export function rollItem(slot, rnd = Math.random, forceRare = 0) {
  slot ??= ['staff', 'ring', 'cloak'][Math.floor(rnd() * 3)];
  const ri = rollRarity(rnd, forceRare);
  const it = { id: Math.random().toString(36).slice(2, 9), slot, rar: ri, name: NAMES[slot][ri], v: rollValue(ri, rnd) };
  if (slot === 'cloak') it.color = CLOAKS[Math.floor(rnd() * CLOAKS.length)];
  it.set = GEAR_SET_IDS[Math.floor((rnd() ?? Math.random()) * GEAR_SET_IDS.length) % GEAR_SET_IDS.length];
  return it;
}
export const describe = it => {
  const base = it.slot === 'staff' ? `+${Math.round(it.v * 8)}% dano` : it.slot === 'ring' ? `−${Math.round(it.v * 6)}% custo · +${Math.round(it.v * 10)}% mana/s` : `+${Math.round(it.v * 12)} vida · −${Math.round(it.v * 5)}% dano sofrido`;
  const s = it.set && GEAR_SETS[it.set];
  return s ? `${base} · ${s.icon} ${s.name}` : base;
};
