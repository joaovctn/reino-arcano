// Quadro de grupos, facções e baú da conta no mundo online. Cada painel só mostra o que o servidor mandou e faz pedidos.
// @imports-begin
import { online } from './state.js';
import { feed, itemRow, mkBtn, mkEl, openPanel, redrawPanel, withEnc } from './ui.js';
import { sound } from '../core/audio.js';
import { banner } from '../ui/hud.js';
import { tr } from '../ui/i18n.js';
import { FAC_RANKS, facBar } from './factions_calc.js';
// @imports-end
const act = (what, ...a) => online.act('Act', what, a.map(String)), ico = c => ({ mage: '🧙', warrior: '⚔️', archer: '🏹', dark_mage: '☠️' })[c] || '🧝'; let finds = [], bank = null, war = { pts: {}, win: '', days: 0 }, open = '', askT = 0;
const row = (title, sub, ...bs) => { const r = mkEl('div', 'on-item'), t = mkEl('div', 'on-it'); t.append(mkEl('b', '', title)); if (sub) t.append(mkEl('small', '', sub)); r.append(t, ...bs); return r; };
const shut = () => { open = ''; };
export function tickBoards(dt) { if (!open || !online.on || (askT -= dt) > 0) return; askT = 4; if (open === 'finds') act('find', 'list'); else act('fac', 'info'); } // o quadro muda enquanto você olha

// ---------- procurar grupo ----------
export function onFinds(rows) { finds = rows || []; redrawPanel(); }
export function onFound(id, names, n) { const d = online.cat.finds.find(f => f.id === id); sound.perk(); banner(`👥 Grupo formado · ${n} heróis`, 3.2); feed(`${d.icon} ${tr(d.name)}: ${names}. ${tr(d.where)}.`); act('find', 'list'); }
export function openFinder() {
  if (!online.me) return; act('find', 'list'); openPanel('🔎 Procurar grupo', b => {
    const me = online.me, lead = !(online.party || []).some(m => m[8]); b.append(mkEl('p', 'on-sum', 'Escolha o que quer fazer. Se alguém procura o mesmo, vocês viram grupo na hora; senão, seu nome entra no quadro.'));
    if (me.seek) { const d = online.cat.finds.find(f => f.id === me.seek); b.append(row(`${d.icon} ${d.name}`, 'Procurando… pode continuar jogando.', ...(lead ? [mkBtn('Parar', () => act('find', 'leave'))] : []))); }
    if (!lead) b.append(mkEl('p', 'on-empty', 'Só o líder procura gente para o grupo.'));
    b.append(mkEl('h4', '', 'O que você quer fazer?')); for (const d of online.cat.finds) { const n = finds.filter(f => f[1] === d.id && f[5] !== 2).length, x = mkBtn(me.lv < d.lv ? `Nv ${d.lv}` : 'Procurar', () => act('find', 'join', d.id), n ? 'on-main' : ''); x.disabled = me.lv < d.lv || !lead || me.seek === d.id; b.append(row(`${d.icon} ${d.name}`, `${tr(d.where)}${n ? ` · ${n} no quadro` : ''}`, x)); }
    b.append(mkEl('h4', '', 'No quadro agora')); if (!finds.length) b.append(mkEl('p', 'on-empty', 'Ninguém procurando neste momento. Seja o primeiro.'));
    for (const [id, a, name, cls, lv, st, sec] of finds) { const d = online.cat.finds.find(f => f.id === a), x = mkBtn(st === 2 ? 'Seu grupo' : 'Entrar', () => act('find', 'enter', id)); x.disabled = st !== 1; b.append(row(`${d.icon} ${name} · ${cls.map(ico).join('')}`, `${tr(d.name)} · ${cls.length}/${a === 'raide' ? online.cat.partyMax || 8 : 4} · ${tr('Nível')} ${lv} · ${Math.max(1, Math.round(sec / 60))} min`, x)); }
  }, shut); open = 'finds'; askT = 4;
}

// ---------- facções ----------
export function onFac(pts, win, days) { war = { pts: pts || {}, win, days }; redrawPanel(); }
export function onFacUp(id, r) { const f = online.cat.factions.find(q => q.id === id); if (!f) return; sound.win(); banner(r < 0 ? `${f.icon} Você jurou lealdade: ${tr(f.name)}` : `${f.icon} ${tr(f.name)}: ${tr(FAC_RANKS[r])}`, 3.6); }
export function openFactions(first = '') {
  if (!online.me) return; act('fac', 'info'); openPanel('⚔️ Facções', b => {
    const me = online.me, F = me.fac, cat = online.cat, top = Math.max(1, ...Object.values(war.pts)); b.append(mkEl('p', 'on-sum', 'Cace os inimigos de uma facção para ganhar o respeito dela. Só a facção jurada dá a bênção, as tarefas e o respeito em dobro.'));
    b.append(mkEl('p', 'on-empty', `A mais ativa da semana ganha +10% de experiência em combate na seguinte. Faltam ${war.days} dia(s).`)); const win = cat.factions.find(f => f.id === war.win); if (win) b.append(mkEl('p', 'on-sum', `👑 ${tr('Venceu a semana passada')}: ${tr(win.name)}`));
    for (const f of [...cat.factions].sort((x, y) => (y.id === (first || F.id)) - (x.id === (first || F.id)))) {
      const mine = F.id === f.id, rep = F.rep[f.id] || 0, q = facBar(rep), box = mkEl('div', 'on-fac' + (mine ? ' on' : '')); box.style.setProperty('--fac', f.color); box.append(mkEl('b', '', `${f.icon} ${f.name}`), mkEl('i', '', `“${tr(f.motto)}”`), mkEl('small', '', `${f.lead} · ${tr(f.perk)}`));
      const bar = mkEl('div', 'on-facbar'), fill = mkEl('span'); fill.style.width = q.k * 100 + '%'; bar.append(fill); box.append(mkEl('small', '', `${tr(FAC_RANKS[q.r])} · ${rep}${q.next ? ` / ${q.next}` : ''}`), bar, mkEl('small', '', `${tr('Inimigos')}: ${f.foes.map(id => tr(cat.mobs.find(m => m.id === id).name)).join(', ')}`), mkEl('small', '', `${tr('Pontos da semana')}: ${war.pts[f.id] || 0}${(war.pts[f.id] || 0) === top && war.pts[f.id] ? ' 👑' : ''}`));
      if (!mine) { const low = me.lv < cat.facLv, x = mkBtn(low ? `Nv ${cat.facLv}` : F.id ? `Jurar lealdade · ${cat.facSwap} 🪙` : 'Jurar lealdade', () => { if (F.id && !x.dataset.sure) { x.dataset.sure = 1; x.textContent = 'Confirmar?'; return; } act('fac', 'pledge', f.id); }); x.disabled = low || F.id && me.gold < cat.facSwap; box.append(x); }
      else {
        const m = cat.mobs.find(o => o.id === F.mob), done = m && F.n >= (F.need || cat.facNeed), t = mkBtn(done ? 'Receber' : m ? `${tr(m.name)} · ${F.n}/${F.need || cat.facNeed}` : F.left > 0 ? `${tr('Pegar tarefa')} (${F.left})` : 'Sem tarefas novas hoje. Volte amanhã.', () => act('fac', 'task'), done ? 'on-main' : ''); t.disabled = m ? !done : F.left <= 0; box.append(t);
        [[f.itemA, 2, cat.facPrice[0]], [f.itemB, 4, cat.facPrice[1]]].forEach(([id, need, price]) => { const x = mkBtn(q.r < need ? tr(FAC_RANKS[need]) : `${price} 🪙`, () => act('fac', 'buy', id)); x.disabled = q.r < need || me.gold < price; box.append(itemRow(cat.items[id], 0, x)); });
      } b.append(box);
    }
  }, shut); open = 'fac'; askT = 4;
}
export function facLine() { const F = online.me?.fac; if (!F?.mob) return ''; const m = online.cat.mobs.find(o => o.id === F.mob); const need = F.need || online.cat.facNeed; /* v172: o servidor manda quanto ESTA tarefa pede (menos, para monstro que só existe em terra de risco) */ return `⚔️ ${tr(m.name)}: ${F.n >= need ? '✅' : `${F.n} / ${need}`}`; }

// ---------- baú da conta ----------
export function onBank(items, gold, size, grow) { bank = { items, gold, size, grow }; redrawPanel(); }
export function openBank() {
  if (!online.me) return; act('bank', 'open'); openPanel('📦 Baú da conta', b => {
    if (!bank) return; const me = online.me, cat = online.cat; b.append(mkEl('p', 'on-sum', 'Seus quatro heróis usam o mesmo baú. Guarde aqui o que serve para outra classe.'));
    const g = mkEl('input', 'on-input'); g.type = 'number'; g.min = 0; g.inputMode = 'numeric'; g.placeholder = 'Quanto?'; g.maxLength = 9; g.onkeydown = e => e.stopPropagation(); const w = mkEl('div', 'on-two'), mv = s => { const v = Math.floor(+g.value); if (v > 0) { act('bank', 'gold', s * v); g.value = ''; g.blur(); } }; w.append(g, mkBtn('Guardar', () => mv(1)), mkBtn('Retirar', () => mv(-1))); b.append(mkEl('p', '', `🪙 ${tr('No baú')}: ${bank.gold} · ${tr('Com você')}: ${me.gold}`), w);
    b.append(mkEl('h4', '', `No baú (${bank.items.length}/${bank.size})`)); if (!bank.items.length) b.append(mkEl('p', 'on-empty', 'O baú está vazio.')); for (const [uid, id, plus, enc] of bank.items) { const x = mkBtn('Retirar', () => act('bank', 'take', uid)); x.disabled = me.bag.length >= cat.bag; b.append(withEnc(itemRow(cat.items[id], plus, x), enc)); }
    if (bank.grow) { const x = mkBtn(`+10 espaços · ${bank.grow} 🪙`, () => act('bank', 'grow')); x.disabled = me.gold < bank.grow; b.append(x); }
    b.append(mkEl('h4', '', `Na mochila (${me.bag.length}/${cat.bag})`)); if (!me.bag.length) b.append(mkEl('p', 'on-empty', 'Sua mochila está vazia.')); for (const [uid, id, plus, enc] of me.bag) { const x = mkBtn('Guardar', () => act('bank', 'put', uid)); x.disabled = bank.items.length >= bank.size; b.append(withEnc(itemRow(cat.items[id], plus, x), enc)); }
  });
}
