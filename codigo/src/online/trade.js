// Mercado com leilão, oficina com profissões, elixires e a sede do clã. As contas são do servidor (Zone.Trade.cs).
// @imports-begin
import { online } from './state.js';
import { closePanel, itemRow, mkBtn, mkEl, openPanel, redrawPanel, withEnc } from './ui.js';
import { banner } from '../ui/hud.js';
import { toast } from '../meta/achievements.js';
import { sound } from '../core/audio.js';
import { matsLine } from './craft.js';
import { player } from '../state.js';
import { tr } from '../ui/i18n.js';
import { durOf, forjaOn } from './forja_calc.js';
import { forjaOpenTop, wearOn } from './forja.js';
import { openOnlineForge } from './realm.js';
// @imports-end
const act = (...a) => online.act('Act', a[0], a.slice(1).map(String)), item = id => online.cat.items[id], txt = (c, t) => mkEl('p', c, t);
const field = (type, ph, val = '') => { const i = mkEl('input', 'on-input'); i.type = type; i.placeholder = ph; i.value = val; if (type === 'number') { i.min = 0; i.inputMode = 'numeric'; } i.onkeydown = e => e.stopPropagation(); return i; };
const pick = (opts, val) => { const s = mkEl('select', 'on-input'); for (const [v, t] of opts) { const o = document.createElement('option'); o.value = v; o.textContent = tr(t); s.append(o); } s.value = val; s.onkeydown = e => e.stopPropagation(); return s; };
// quem fez a peça: aparece embaixo do nome, em qualquer lista
export const signed = (row, by) => { if (by) row.firstChild.append(mkEl('small', 'on-by', `✍️ Feito por ${by}`)); return row; };

// ---------- mercado e leilão ----------
let rows = [], got = 0, tab = 'venda', slot = '', sales = {};
export function onMarket(r) { rows = r || []; got = performance.now(); redrawPanel(); }
export function onSales(id, list) { sales[id] = list || []; redrawPanel(); }
export const timeLeft = s => s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor(s % 3600 / 60)} min` : s >= 60 ? `${Math.floor(s / 60)} min` : `${Math.max(0, Math.ceil(s))} s`;
// resumo do histórico: do mais barato ao mais caro e a média
export const saleStats = l => l.length ? { n: l.length, min: Math.min(...l.map(s => s[1])), max: Math.max(...l.map(s => s[1])), avg: Math.round(l.reduce((a, s) => a + s[1], 0) / l.length) } : null;
function histBtn(id) { return mkBtn('📈', () => { sales.open = sales.open === id ? '' : id; if (sales.open) act('market', 'hist', id); redrawPanel(); }); }
function histBox(id) {
  const l = sales[id], d = mkEl('div', 'on-hist'); if (!l) { d.append(mkEl('small', '', '…')); return d; } const s = saleStats(l); if (!s) { d.append(mkEl('small', '', 'Nenhuma venda ainda: você faz o preço.')); return d; }
  const bars = mkEl('div', 'on-bars'); for (const [, p, plus] of l) { const b = mkEl('i'); b.style.height = `${Math.max(8, p / s.max * 100)}%`; b.title = `${p}${plus ? ` (+${plus})` : ''}`; bars.append(b); } d.append(bars, mkEl('small', '', `${s.n} vendas · de ${s.min} a ${s.max} · média ${s.avg} 🪙`)); return d;
}
export function openMarket() {
  if (!online.me) return; act('market', 'list'); const tick = setInterval(() => { if (tab === 'leilao') { for (const e of document.querySelectorAll('[data-end]')) e.textContent = `⏳ ${timeLeft(+e.dataset.end - (performance.now() - got) / 1000)}`; } }, 1000), again = setInterval(() => { if (online.on) act('market', 'list'); }, 8000);
  openPanel('🏷️ Mercado', b => {
    const me = online.me, tabs = mkEl('div', 'on-tabs'); for (const [k, t] of [['venda', '🏷️ À venda'], ['leilao', '🔨 Leilões'], ['vender', '💰 Vender'], ['meus', '📦 Meus']]) tabs.append(mkBtn(t, () => { tab = k; redrawPanel(); }, tab === k ? 'on' : '')); b.append(tabs, txt('on-sum', `🪙 ${me.gold} · O reino fica com ${online.city?.[0] === 'a' ? 2 : 5}% de cada venda.`));
    if (tab === 'vender') { sellTab(b, me); return; }
    if (tab !== 'meus') { const f = mkEl('div', 'on-pots'); for (const [k, t] of [['', 'Tudo'], ['Weapon', '⚔️'], ['Armor', '🛡️'], ['Gloves', '🧤'], ['Cloak', '🧥'], ['Legs', '👖'], ['Boots', '🥾']]) f.append(mkBtn(t, () => { slot = k; redrawPanel(); }, slot === k ? 'on-main' : '')); b.append(f); }
    const list = rows.filter(r => item(r[2]) && (tab === 'meus' ? r[5] || r[10] : (tab === 'leilao') === (r[8] >= 0) && (!slot || item(r[2]).slot === slot))); if (tab === 'leilao') list.sort((x, y) => x[8] - y[8]);
    if (!list.length) b.append(txt('on-empty', tab === 'leilao' ? 'Nenhum leilão aberto. Abra o primeiro em 💰 Vender.' : tab === 'meus' ? 'Você não tem anúncios nem lances.' : 'Nenhum anúncio ainda. Seja o primeiro.'));
    for (const [id, who, it, plus, price, own, enc, by, end, bid, mine, bidder, buy, next, wear] of list) {
      const r = wearOn(signed(withEnc(itemRow(item(it), plus), enc), by), wear), t = r.firstChild; /* v172: o anúncio diz a durabilidade (o servidor manda a % no fim da linha) */ t.append(mkEl('small', '', `Vendedor: ${who}`)); const bs = mkEl('div', 'on-col');
      if (end < 0) { const x = mkBtn(own ? 'Retirar' : `${price} 🪙`, () => act('market', own ? 'cancel' : 'buy', id), own ? '' : 'on-main'); x.disabled = !own && me.gold < price; bs.append(x); }
      else {
        const e = mkEl('small', 'on-end', `⏳ ${timeLeft(end)}`); e.dataset.end = end; t.append(e, mkEl('small', mine ? 'on-up' : '', bid ? mine ? `O maior lance é seu: ${bid} 🪙` : `Maior lance: ${bid} 🪙 de ${bidder}` : `Lance mínimo: ${price} 🪙`));
        if (own) { if (!bid) bs.append(mkBtn('Retirar', () => act('market', 'cancel', id))); } else { if (!mine) { const i = field('number', 'Lance', next); i.classList.add('on-price'); const x = mkBtn('🔨 Lance', () => act('market', 'bid', id, Math.floor(+i.value) || next), 'on-main'); x.disabled = me.gold < next; bs.append(i, x); } if (buy) { const x = mkBtn(`Arrematar ${buy}`, () => act('market', 'bid', id, buy)); x.disabled = me.gold + (mine ? bid : 0) < buy; bs.append(x); } }
      }
      bs.append(histBtn(it)); r.append(bs); b.append(r); if (sales.open === it) b.append(histBox(it));
    }
  }, () => { clearInterval(tick); clearInterval(again); });
}
let selling = null;
function sellTab(b, me) {
  if (!me.bag.length) { b.append(txt('on-empty', 'Sua mochila está vazia.')); return; }
  for (const [uid, id, plus, enc, , by, lock] of me.bag) { if (lock) continue;
    const base = Math.max(1, Math.round(item(id).price * (1 + plus * .3))), r = signed(withEnc(itemRow(item(id), plus, mkBtn(selling === uid ? '▲' : 'Vender', () => { selling = selling === uid ? null : uid; if (selling) { sales.open = id; act('market', 'hist', id); } redrawPanel(); })), enc), by); wearOn(r, durOf(me, uid)); b.append(r); if (selling !== uid) continue;
    const box = mkEl('div', 'on-sell'), p = field('number', 'Preço', base); box.append(histBox(id)); const one = mkEl('div', 'on-two'); one.append(p, mkBtn('🏷️ Preço fixo', () => { const v = Math.floor(+p.value); if (v > 0) { act('market', 'sell', uid, v); selling = null; } }, 'on-main')); box.append(mkEl('b', '', 'Venda direta'), one);
    const min = field('number', 'Lance mínimo', Math.max(1, Math.round(base * .5))), buy = field('number', 'Arremate (opcional)'), h = pick((online.cat.aucH || [1, 6, 24]).map(x => [x, `${x} h`]), 6), two = mkEl('div', 'on-two'); two.append(min, h, buy); box.append(mkEl('b', '', 'Leilão'), two, mkBtn('🔨 Abrir leilão', () => { const m = Math.floor(+min.value), y = Math.floor(+buy.value) || 0; if (m > 0 && (!y || y >= m)) { act('market', 'auction', uid, m, h.value, y); selling = null; tab = 'leilao'; } }, 'on-main'), mkEl('small', '', 'Abrir custa 2% do lance mínimo. Sem lance, o item volta para você.')); b.append(box);
  }
}
export function onAuc(what, id, v) { const n = item(id)?.name || ''; if (what === 'out') { toast('🔨 Superaram seu lance', `${n}: ${v} 🪙`); sound.banner(); } else if (what === 'bid') toast('🔨 Lance no seu leilão', `${n}: ${v} 🪙`); else if (what === 'won') { banner(`🔨 Você arrematou ${n} por ${v}`, 3); sound.win(); } else if (what === 'sold') { banner(`🪙 Leilão vendido: ${n} por ${v}`, 3); sound.perk(); } else toast('🔨 Leilão sem lances', `${n} voltou para você`); }

// ---------- oficina e profissões ----------
export const jobLv = (pts, at) => 1 + at.filter(n => pts >= n).length;
let bench = 'ferreiro';
export function openWorkshop() {
  if (!online.me) return; openPanel('🛠️ Oficina', b => {
    const me = online.me, cat = online.cat, at = cat.jobAt || [], jobs = cat.jobs || [], tabs = mkEl('div', 'on-tabs'); for (const j of jobs) tabs.append(mkBtn(`${j.icon} ${tr(j.name)}`, () => { bench = j.id; redrawPanel(); }, bench === j.id ? 'on' : '')); b.append(tabs, txt('on-sum', `${matsLine()}  🪙 ${me.gold}`)); const J = jobs.find(j => j.id === bench), pts = me.jobs?.[bench] || 0, lv = jobLv(pts, at), from = lv > 1 ? at[lv - 2] : 0, to = at[lv - 1];
    if (J) { const h = mkEl('div', 'on-job'), bar = mkEl('i', 'on-jobbar'), f = mkEl('i'); f.style.width = `${to ? (pts - from) / (to - from) * 100 : 100}%`; bar.append(f); h.append(mkEl('b', '', `${tr(J.name)} · nível ${lv}`), mkEl('small', '', J.text), bar, mkEl('small', '', to ? `${pts - from} / ${to - from} para o nível ${lv + 1}` : 'Mestre: nível máximo')); b.append(h); }
    if (bench === 'ferreiro' && forjaOn(cat)) b.append(mkBtn('🔨 Receitas de topo: na Forja', () => { forjaOpenTop(); openOnlineForge(); }, 'fj-go'));
    for (const r of cat.recipes.filter(r => !r.top && (r.job || 'ferreiro') === bench).sort((x, y) => x.need - y.need)) {
      const it = r.item && item(r.item), low = lv < r.need, cost = Object.entries(r.cost).map(([k, n]) => `${cat.mats[k].icon} ${me.mats[k] || 0}/${n}`).join('  ') + (r.gold ? `  🪙 ${r.gold}` : ''), ok = !low && me.gold >= r.gold && Object.entries(r.cost).every(([k, n]) => (me.mats[k] || 0) >= n), x = mkBtn(low ? `🔒 Nível ${r.need}` : 'Fazer', () => act('craft', r.id), ok ? 'on-main' : ''); x.disabled = !ok; let row;
      if (it) row = itemRow(it, 0, x); else { row = mkEl('div', 'on-item'); const t = mkEl('div', 'on-it'), e = cat.elixirs?.find(q => q.id === r.id); t.append(mkEl('b', '', `${r.icon} ${tr(r.name)}`)); if (e) t.append(mkEl('small', '', `${tr(e.text)} · você tem ${me.elix?.[r.id] || 0}`)); if (r.id.startsWith('gema')) t.append(mkEl('small', '', 'uma gema sorteada entre as seis')); row.append(t, x); } row.firstChild.append(mkEl('small', '', `${cost}  ·  +${r.pts} ⭐`)); if (low) row.classList.add('off'); b.append(row);
    }
    b.append(txt('on-empty', 'Colha pedras, ervas e lenha pelo mapa. O que você faz leva o seu nome, mesmo depois de vendido.'));
  });
}
export function onJob(id, lv) { const j = online.cat.jobs?.find(x => x.id === id); banner(`${j?.icon || '⭐'} ${tr(j?.name || '')}: nível ${lv}!`, 3); sound.win(); }
export function elixirRow(b) { // na mochila
  const me = online.me, own = (online.cat.elixirs || []).filter(e => me.elix?.[e.id] || me.brew?.[e.id]); if (!own.length) return; const r = mkEl('div', 'on-pots'); for (const e of own) { const on = me.brew?.[e.id], x = mkBtn(`${e.icon} ${tr(e.name)} ×${me.elix?.[e.id] || 0}${on ? ' ✔' : ''}`, () => act('elixir', e.id)); x.title = tr(e.text); x.disabled = !me.elix?.[e.id]; r.append(x); } b.append(r);
}
export function onElixir(id) { const e = online.cat.elixirs?.find(x => x.id === id); if (!e) return; banner(`${e.icon} ${tr(e.name)}: ${tr(e.text)}`, 3); sound.perk(); }

// ---------- sede do clã ----------
const town = () => !online.me.inst && Math.hypot(player.x, player.z) < 78;
export function hallSection(b, c) {
  if (c.hall === undefined) return; const me = online.me, inside = me.house?.hall > 0 && me.house.inside; b.append(mkEl('h4', '', c.hall ? `🏰 Sede do clã · nível ${c.hall}` : '🏰 Sede do clã'), txt('on-sum', c.hall ? `Bônus de todos: +${c.hall * 2}% de experiência e ouro · ${c.trophies} troféus na parede` : 'Um salão só do clã, erguido com a doação de todos. Cada nível dá 2% de experiência e ouro a cada membro.'));
  if (c.hall) { const e = mkBtn(inside ? '🚪 Sair da sede' : town() ? '🏰 Entrar na sede' : 'A porta fica na praça', () => { online.act('Act', inside ? 'home' : 'hall', [inside ? 'leave' : 'enter']); closePanel(); }, 'on-main'); e.disabled = !inside && !town(); b.append(e);
    const g = mkEl('div', 'on-job'), bar = mkEl('i', 'on-jobbar'), f = mkEl('i'), done = c.hunt >= c.goal; f.style.width = `${Math.min(100, c.hunt / c.goal * 100)}%`; bar.append(f); g.append(mkEl('b', '', '🎯 Meta da semana'), mkEl('small', '', `Chefes derrotados pelo clã: ${c.hunt} / ${c.goal}`), bar); const p = mkBtn(c.paid ? '✔ Prêmio recebido' : '🎁 Receber prêmio', () => act('hall', 'prize'), 'on-main'); p.disabled = !done || !!c.paid; g.append(p); b.append(g); }
  if (c.next) { const M = online.cat.mats, need = [['gold', '🪙', c.fund, c.next.gold, me.gold], ...['ferro', 'madeira', 'essencia'].filter(k => c.next[k]).map(k => [k, M[k]?.icon || k, c.mats?.[k] || 0, c.next[k], me.mats[k] || 0])]; b.append(mkEl('h4', '', `Cofre para o nível ${c.hall + 1}`));
    for (const [k, ic, has, want, own] of need) { const r = mkEl('div', 'on-item'), t = mkEl('div', 'on-it'), bar = mkEl('i', 'on-jobbar'), f = mkEl('i'); f.style.width = `${Math.min(100, has / want * 100)}%`; bar.append(f); t.append(mkEl('b', '', `${ic} ${has} / ${want}`), bar); const i = field('number', '0', Math.min(own, Math.max(0, want - has))); i.classList.add('on-price'); const x = mkBtn('Doar', () => { const n = Math.floor(+i.value); if (n > 0) act('hall', 'give', k, n); }); x.disabled = !own || !(town() || inside); r.append(t, i, x); b.append(r); }
    if (c.owner) { const ok = need.every(n => n[2] >= n[3]), x = mkBtn(c.hall ? '🔨 Ampliar a sede' : '🔨 Erguer a sede', () => act('hall', 'build'), 'on-main'); x.disabled = !ok; b.append(x); } }
  if (c.gave?.length) { b.append(mkEl('h4', '', 'Quem mais doou')); c.gave.forEach(([n, v], i) => { const r = mkEl('div', 'on-item'), t = mkEl('div', 'on-it'); t.append(mkEl('b', '', `${['🥇', '🥈', '🥉'][i] || `${i + 1}º`} ${n}`), mkEl('small', '', `${v} 🪙`)); r.append(t); b.append(r); }); }
}
export function onHall(what, a, b) { if (what === 'in') { banner(`🏰 Sede de ${b}`, 3); sound.perk(); } else if (what === 'built') { banner(`🏰 A sede de ${b} chegou ao nível ${a}!`, 4); sound.win(); } else if (what === 'gave') { sound.pickup(); } else if (what === 'prize') { banner('🎁 Prêmio da semana do clã', 2.6); sound.win(); } }
