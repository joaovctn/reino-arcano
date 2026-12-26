// Contas puras das facilidades do mundo online (v79). Sem tela e sem rede: testadas no Node.
// Força de um item para COMPARAR (não é regra de dano): ataque, defesa e vida na mesma régua, com a forja e os encantos.
export function itemScore(i, plus = 0, enc = []) { if (!i) return 0; const k = 1 + plus * .08; return Math.round(((i.atk || 0) * 1.6 + (i.def || 0) * 1.3 + (i.hp || 0) * .22) * k * 10 + (enc?.length || 0) * 25 + (i.perk ? 60 : 0)) / 10; }
const worth = (r, cat) => itemScore(cat.items[r[1]], r[2], r[3]);
export const wornIn = (me, slot, cat) => Object.values(me.eq).find(r => cat.items[r[1]]?.slot === slot) || null;
// diferença em relação ao que está vestido naquele lugar (>0 é melhor)
export function gain(me, row, cat) { const i = cat.items[row[1]], w = wornIn(me, i.slot, cat); return Math.round((worth(row, cat) - (w ? worth(w, cat) : 0)) * 10) / 10; }
// melhor peça que dá para vestir em cada lugar
export function bestSwaps(me, cat) { const best = {}; for (const r of me.bag) { const i = cat.items[r[1]]; if (!i || i.lv > me.lv) continue; const g = gain(me, r, cat); if (g > .4 && g > (best[i.slot]?.g || 0)) best[i.slot] = { uid: r[0], id: r[1], g }; } return Object.values(best); }
// o que pode ir embora sem dó: comum ou incomum, sem forja, sem encanto, sem poder, e pior do que o vestido
export function junk(me, cat) { return me.bag.filter(r => { const i = cat.items[r[1]]; return i && i.rar <= 1 && !i.perk && !r[2] && !r[3]?.length && wornIn(me, i.slot, cat) && gain(me, r, cat) <= 0; }); }
export const junkGold = (rows, cat) => rows.reduce((s, r) => s + Math.floor(cat.items[r[1]].price / 2), 0);
export const sortBag = (rows, cat) => rows.slice().sort((a, b) => cat.items[b[1]].rar - cat.items[a[1]].rar || worth(b, cat) - worth(a, cat) || (a[0] < b[0] ? -1 : 1));
// ritmo da sessão: minutos até o próximo nível, ou null enquanto não dá para saber
export function eta(xp, need, gained, secs) { if (secs < 60 || gained <= 0) return null; return Math.max(1, Math.ceil((need - xp) / (gained / secs) / 60)); }
// caminhada até a missão: se emperrou numa parede, contorna por um lado e, se não der, pelo outro
export function steer(s, dx, dz, moved, dt) {
  const L = Math.hypot(dx, dz) || 1; s.t = (s.t || 0) + dt; s.gone = (s.gone || 0) + moved;
  if (s.t > .5) { if (s.gone / s.t < 3 && !(s.side > 0)) { s.sign = -(s.sign || -1); s.side = 1.1 + (s.tries = (s.tries || 0) + 1) * .35; } else if (s.gone / s.t > 6) s.tries = 0; s.t = s.gone = 0; }
  s.side = Math.max(0, (s.side || 0) - dt); const a = s.side > 0 ? 1.25 * s.sign : 0, c = Math.cos(a), n = Math.sin(a), x = dx / L, z = dz / L; return { x: x * c - z * n, z: x * n + z * c, stuck: (s.tries || 0) > 7 };
}
