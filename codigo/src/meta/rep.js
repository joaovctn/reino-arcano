// Reputação com facções (item 7) + Mercador do dia (item 13).
// @imports-begin
import { meta, saveMeta } from './talents.js';
import { toast } from './achievements.js';
import { sound } from '../core/audio.js';
import { region } from '../world/regions.js';
import { RARITY } from './gear.js';
// @imports-end
import { rollItem as rollCalc } from './gearcalc.js'; // a versão com semente (a do gear.js usa Math.random)
import { RANKS, rankFor, seeded } from './repcalc.js'; // contas puras (testáveis no Node)
//
// REPUTAÇÃO: três facções. Cada uma sobe com coisas que você já faz no jogo:
//   🏘️ Vila      → pedidos da vila entregues (+30) e inimigos derrotados perto da vila (+1)
//   🌲 Floresta  → inimigos derrotados na Floresta Antiga (+2), guardião da floresta (+150)
//   🐸 Pântano   → inimigos derrotados no Pântano Sombrio (+2), guardião do pântano (+150)
// Cada patamar (Amigável, Honrado, Reverenciado, Exaltado) dá 10 💎 e:
//   - Vila: 5% de desconto no Mercador por patamar;
//   - Floresta/Pântano: a partir de Honrado, o Mercador oferece um manto épico daquela facção.
//
// MERCADOR DO DIA: as ofertas mudam uma vez por dia. Para todo mundo ver as mesmas ofertas no mesmo dia
// (e para não dar para "rolar de novo" recarregando a página), o sorteio usa um gerador de números
// com SEMENTE = a data (AAAAMMDD). Mesma semente → mesma sequência → mesmas ofertas.

export const FACTIONS = {
  vila: { icon: '🏘️', name: 'Vila' },
  forest: { icon: '🌲', name: 'Floresta' },
  swamp: { icon: '🐸', name: 'Pântano' },
};
meta.rep ??= { vila: 0, forest: 0, swamp: 0 };
export const rankOf = id => rankFor(meta.rep[id] || 0);
export const rankName = i => RANKS[i][1];
export const nextAt = i => RANKS[i + 1]?.[0] ?? null;
export function addRep(id, n) {
  if (!FACTIONS[id] || !n) return;
  const before = rankOf(id); meta.rep[id] = (meta.rep[id] || 0) + n; const after = rankOf(id);
  if (after > before) { meta.crystals += 10 * (after - before); toast(`${FACTIONS[id].icon} ${FACTIONS[id].name}: ${rankName(after)}!`, '+10 💎 · veja o Diário (.)'); sound.pickup(); }
  saveMeta();
}
// chamado quando um inimigo morre (enemies.js, junto com regionKill)
export function repKill(e) {
  const r = region.cur?.id;
  if (e.regionBoss === 'forest' || e.regionBoss === 'swamp') addRep(e.regionBoss, 150);
  else if (r === 'forest' || r === 'swamp') addRep(r, 2);
  else if (Math.hypot(e.pos.x, e.pos.z) < 180) addRep('vila', 1);
}
export const repClaim = () => addRep('vila', 30); // pedido da vila entregue

// ---------- mercador ----------
const dayKey = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
// mulberry32: gerador pequeno e conhecido; com a mesma semente, sempre a mesma sequência
export const discount = () => 1 - .05 * rankOf('vila');
export function shopOffers(day = dayKey()) {
  const rnd = seeded(day), out = [];
  for (let i = 0; i < 3; i++) { const it = rollCalc(null, rnd, 1); it.id = `shop${day}-${i}`; out.push({ it, price: RARITY[it.rar].sell * 4 }); }
  for (const f of ['forest', 'swamp']) if (rankOf(f) >= 2) {
    const it = { id: `shop${day}-${f}`, slot: 'cloak', rar: 2, name: f === 'forest' ? 'Manto da Floresta' : 'Manto do Pântano', v: 3, color: f === 'forest' ? '#166534' : '#3f6212' };
    out.push({ it, price: 50, faction: f });
  }
  return out.map(o => ({ ...o, price: Math.max(1, Math.round(o.price * discount())) }));
}
export function buyOffer(id) {
  const day = dayKey(); meta.shop ??= {}; if (meta.shop.day !== day) meta.shop = { day, bought: [] };
  const o = shopOffers(day).find(x => x.it.id === id);
  if (!o || meta.shop.bought.includes(id)) return 'sold';
  if (meta.crystals < o.price) return 'poor';
  if (meta.inv.length >= 24) return 'full';
  meta.crystals -= o.price; meta.inv.push({ ...o.it, id: Math.random().toString(36).slice(2, 9) }); meta.shop.bought.push(id); saveMeta(); sound.pickup();
  return 'ok';
}
export const boughtToday = id => meta.shop?.day === dayKey() && meta.shop.bought.includes(id);
