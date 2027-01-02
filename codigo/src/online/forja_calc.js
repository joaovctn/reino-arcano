// v169: item forte se fabrica; item gasta e quebra. Quem decide tudo é o servidor (WorldData.Forja.cs → catálogo "forja", receitas com "top",
// @imports-begin
import { threatOf } from './threat_calc.js';
// @imports-end
// ficha com "dur" e "fix"); aqui ficam só a LEITURA e os textos. Sem three nem DOM: os testes do Node leem este arquivo.

export const forjaOn = cat => !!cat?.forja?.fams?.length;
// ---------- durabilidade ----------
// me.dur só traz as peças gastas ({ uid: % }); o que não está lá está inteiro. 0 = quebrada.
export const durOf = (me, uid) => me?.dur?.[uid] ?? 100;
export const durLowAt = cat => Math.round((cat?.forja?.dur?.low ?? 250) / (cat?.forja?.dur?.max ?? 1000) * 100);
// 'ok' · 'low' (abaixo de 25%) · 'broke'
export const durState = (pct, cat) => pct <= 0 ? 'broke' : pct < durLowAt(cat) ? 'low' : 'ok';
// as peças vestidas que pedem atenção: { low, broke, worst } (worst = a menor durabilidade vestida, 100 se nada está gasto)
export function wornState(me, cat) {
  let low = 0, broke = 0, worst = 100; for (const row of Object.values(me?.eq || {})) { const p = durOf(me, row[0]); if (p < worst) worst = p; const s = durState(p, cat); if (s === 'broke') broke++; else if (s === 'low') low++; }
  return { low, broke, worst };
}
// a conta do "Consertar tudo" que o servidor mandou: me.fix = [ouro, peças, { material: n }]
export function fixBill(me, cat) {
  const [gold = 0, n = 0, mats = {}] = me?.fix || [], need = Object.entries(mats).map(([k, q]) => ({ id: k, n: q, have: me?.mats?.[k] || 0, icon: cat?.mats?.[k]?.icon || '', name: cat?.mats?.[k]?.name || k }));
  return { gold, n, need, ok: n > 0 && (me?.gold || 0) >= gold && need.every(m => m.have >= m.n), poor: (me?.gold || 0) < gold, lack: need.filter(m => m.have < m.n) };
}
// o título do conserto: quebradas e gastas SEPARADAS (v172: a quebrada era contada de novo entre as gastas)
// quantas peças quebradas há ao todo, vestidas ou na mochila (me.dur traz as duas; a conta do conserto também)
export const brokenAll = me => Object.values(me?.dur || {}).filter(p => p <= 0).length;
export const fixHead = (n, w) => ({ broke: Math.min(w?.broke || 0, n || 0), worn: Math.max(0, (n || 0) - (w?.broke || 0)) });
// queda fora de partida, a partir do nível de proteção e com peça vestida: quanto cada peça vestida acabou de perder, em % (0 = esta queda não gasta)
export function deathWear(me, cat) { const d = cat?.forja?.dur; if (!d || !me || me.pvp || me.place === 'arena' || me.place === 'vale' || (me.lv || 1) < d.freeLv || !Object.keys(me.eq || {}).length) return 0; return Math.round(d.death / d.max * 100); }
// núcleo do Titã: só cai quando o Titã nasceu neste nível ou acima (0 = servidor antigo, sem a regra)
export const titanCoreLv = cat => cat?.forja?.titanCoreLv || 0;
export const fixText = bill => [`${bill.gold} 🪙`, ...bill.need.map(m => `${m.n} ${m.icon}`)].join(' + ');

// ---------- de onde vem cada material ----------
const regionName = (id, cat) => (cat?.regions || []).find(r => r.id === id)?.name || '';
// linhas de "onde conseguir": [{ text, color, sym, boss }]. A cor é a mesma régua de perigo do bestiário, pelo MEU nível.
export function matWhere(id, cat, myLv) {
  const s = cat?.forja?.src?.[id], out = []; if (!s) return out;
  if (s.boss) {
    const th = s.bossLv ? threatOf(s.bossLv, myLv, cat) : null;
    out.push({ boss: true, name: s.bossName || '', lv: s.bossLv || 0, region: regionName(s.bossAt, cat), hint: s.hint || '', color: th?.color || '#fde68a', sym: th?.sym || '★' });
    return out;
  }
  // cada espécie vem pronta do servidor: [id, nome, nível de, nível até, região]; nível 0 = acompanha o meu (monstros da noite)
  for (const [, name, lv, lvTo, reg] of s.from || []) {
    const th = lv ? threatOf(lv, myLv, cat) : threatOf(myLv, myLv, cat);
    out.push({ boss: false, name, lv, lvTo, region: s.area || regionName(reg, cat), hint: reg ? '' : s.hint || '', color: th.color, sym: th.sym }); // v170: material de terra de risco diz a ÁREA, não a região inteira
  }
  return out;
}
const lvText = w => !w.lv ? 'no seu nível' : w.lv === w.lvTo || !w.lvTo ? `nível ${w.lv}` : `níveis ${w.lv}–${w.lvTo}`;
// as partes de uma linha, para a tela traduzir cada uma: [símbolo, nome, nível, lugar]
export const whereParts = w => [w.sym, w.boss ? (w.name ? 'Chefe: ' + w.name : w.hint) : w.name, w.boss && !w.lv ? '' : lvText(w), w.region || (w.boss && !w.name ? '' : w.hint)];
export const whereText = w => whereParts(w).filter(Boolean).join(' · ').replace(' · ', ' ');

// ---------- receitas de topo ----------
// uma linha por receita: { id, item, fam, cost: [{ id, icon, name, need, have, miss, core, risk, where }], gold, poor, ok, lacks, far }
export function topRows(me, cat) {
  if (!forjaOn(cat) || !me) return []; const items = cat.items || {}, out = [];
  for (const r of cat.recipes || []) {
    if (!r.top) continue; const item = items[r.item]; if (!item) continue; const fam = cat.forja.fams.find(f => f.weapon === r.item || f.armor === r.item);
    const cost = Object.entries(r.cost).map(([k, need]) => { const have = me.mats?.[k] || 0, s = cat.forja.src?.[k]; return { id: k, icon: cat.mats?.[k]?.icon || '', name: cat.mats?.[k]?.name || k, need, have, miss: Math.max(0, need - have), core: !!s?.boss, risk: !!s?.risk, where: matWhere(k, cat, me.lv) }; });
    cost.sort((a, b) => a.core - b.core || b.need - a.need); const poor = (me.gold || 0) < r.gold, lacks = cost.filter(c => c.miss > 0).length;
    out.push({ id: r.id, item, fam: fam?.id || '', cost, gold: r.gold, poor, lacks, ok: !poor && !lacks, far: item.lv > (me.lv || 1) });
  }
  return out.sort((a, b) => a.item.lv - b.item.lv || (a.item.slot === 'Weapon' ? -1 : 1));
}
// as receitas que cabem na tela de quem está jogando: as da faixa dele para baixo e a próxima faixa acima (all = todas)
export function topShown(rows, myLv, all) {
  if (all) return rows; const next = rows.find(r => r.item.lv > myLv)?.item.lv, keep = rows.filter(r => r.item.lv <= myLv || r.item.lv === next);
  return keep.slice(-6); // três faixas: a de cima, a minha e a de baixo
}
// missão que entregava peça de topo entrega material: "20 🧊 gelo eterno"
export function questMats(q, cat) { const m = q?.mats; if (!m || m.length < 2) return ''; const d = cat?.mats?.[m[0]]; return d ? `${m[1]} ${d.icon} ${d.name}` : ''; }
