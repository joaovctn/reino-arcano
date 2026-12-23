// Interface do mundo online: missão, mochila, loja, conversa, queda e aviso de conexão.
// @imports-begin
import { online } from './state.js';
import { banner } from '../ui/hud.js';
// @imports-end
// Tudo que vem de outro jogador entra como texto puro (textContent), nunca como HTML; o resto é do catálogo do servidor.
const RAR = ['#cbd5e1', '#cbd5e1', '#86efac', '#7dd3fc', '#f0abfc'], SLOT = { Weapon: 'Arma', Armor: 'Armadura', Gloves: 'Luvas', Cloak: 'Capa' };
let root = null, panel = null, statusEl = null, logT = 0, chatOpen = false;
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const btn = (txt, fn, cls = '') => { const b = el('button', cls, txt); b.onclick = e => { e.stopPropagation(); fn(); }; return b; };

function ensure() {
  if (root) return root; root = el('div'); root.id = 'onlineui';
  const q = el('div', 'on-quest'); q.id = 'onquest'; const log = el('div', 'on-log'); log.id = 'onlog';
  const row = el('div', 'on-row'); const count = el('span', 'on-count'); count.id = 'oncount'; row.append(count, btn('💬', () => openChat(), 'on-chatbtn'));
  const f = el('form', 'on-chat'); f.id = 'onchat'; f.hidden = true; const inp = el('input'); inp.maxLength = 120; inp.placeholder = 'Fale com o reino…'; inp.enterKeyHint = 'send'; inp.setAttribute('aria-label', 'Mensagem'); f.append(inp); f.onsubmit = e => { e.preventDefault(); const t = inp.value.trim(); if (t) online.act('Chat', t); inp.value = ''; closeChat(); }; inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') closeChat(); }; inp.onblur = () => setTimeout(closeChat, 150);
  root.append(row, q, log, f); document.body.append(root);
  addEventListener('keydown', e => { if (!online.on || chatOpen || e.target?.tagName === 'INPUT') return; if (e.code === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); openChat(); } if (e.code === 'Escape' && panel) { e.stopImmediatePropagation(); closePanel(); } }, true);
  return root;
}
function openChat() { chatOpen = true; const f = document.getElementById('onchat'); f.hidden = false; if (document.pointerLockElement) document.exitPointerLock(); f.firstChild.focus(); }
function closeChat() { chatOpen = false; const f = document.getElementById('onchat'); if (f) f.hidden = true; }
export function feed(text, who = '') {
  ensure(); const log = document.getElementById('onlog'), l = el('div', who ? 'say' : ''); if (who) l.append(el('b', '', who + ': ')); l.append(String(text).slice(0, 160)); log.append(l); while (log.children.length > 5) log.firstChild.remove(); log.style.opacity = 1; logT = 9;
}
export function setOnlineStatus(t) { if (!statusEl) { statusEl = el('div', 'on-status'); document.body.append(statusEl); } statusEl.hidden = !t; statusEl.textContent = t ? '🌐 ' + t : ''; }
export function hideOnlineUi() { if (root) root.hidden = true; closePanel(); document.getElementById('ondeath')?.remove(); }
export function tickOnlineUi(dt) { if (logT > 0 && (logT -= dt) <= 0) document.getElementById('onlog').style.opacity = 0; const c = document.getElementById('oncount'), t = `🌐 ${online.count} no reino`; if (c && c.textContent !== t) c.textContent = t; if (!online.dead) document.getElementById('ondeath')?.remove(); }
export function renderOnlineUi() {
  ensure(); root.hidden = false; const me = online.me, q = document.getElementById('onquest'); q.replaceChildren();
  if (me.quest) { const d = online.cat.quests[me.quest.id]; q.append(el('b', '', `📜 ${d.name}`), el('span', '', me.quest.n < 0 ? 'Fale com o Capitão Varek, na praça' : me.quest.n >= me.quest.count ? '✅ Volte ao Capitão Varek' : `${me.quest.n} / ${me.quest.count}`)); } else q.append(el('b', '', '🏆 Todas as missões cumpridas'));
  if (panel) panel.redraw();
}

function closePanel() { panel?.el.remove(); panel = null; }
function openPanel(title, draw) {
  closePanel(); if (document.pointerLockElement) document.exitPointerLock(); const ov = el('div', 'on-ov'), box = el('div', 'on-box'), head = el('div', 'on-head'), body = el('div', 'on-body'); head.append(el('h3', '', title), btn('✕', closePanel, 'on-x')); box.append(head, body); ov.append(box); ov.onclick = e => { if (e.target === ov) closePanel(); }; document.body.append(ov);
  panel = { el: ov, redraw: () => { const y = body.scrollTop; body.replaceChildren(); draw(body); body.scrollTop = y; } }; panel.redraw();
}
const stat = i => [i.lv > 1 ? `Nv ${i.lv}` : '', i.atk ? `+${i.atk} ataque` : '', i.def ? `+${i.def} defesa` : '', i.hp ? `+${i.hp} vida` : ''].filter(Boolean).join(' · ');
function itemRow(i, ...bs) { const r = el('div', 'on-item'), t = el('div', 'on-it'); const n = el('b', '', `${i.icon} ${i.name}`); n.style.color = RAR[i.rar] || '#fff'; t.append(n, el('small', '', `${SLOT[i.slot]} · ${stat(i)}`)); r.append(t, ...bs); return r; }
export function openOnlineBag() {
  if (!online.me) return; openPanel('🎒 Mochila', b => {
    const me = online.me, cat = online.cat; b.append(el('p', 'on-sum', `Nível ${me.lv} · ⚔️ ${me.atk} · 🛡️ ${me.def} · ❤️ ${me.hpMax} · 🪙 ${me.gold}`));
    const pots = el('div', 'on-pots'); pots.append(btn(`🧪 Vida ×${me.pots[0]}`, () => online.act('Potion', 'hp')), btn(`💧 Mana ×${me.pots[1]}`, () => online.act('Potion', 'mp'))); b.append(pots);
    b.append(el('h4', '', 'Vestido')); const worn = Object.values(me.eq); if (!worn.length) b.append(el('p', 'on-empty', 'Nada equipado ainda.')); for (const [uid, id] of worn) b.append(itemRow(cat.items[id], btn('Tirar', () => online.act('Equip', uid))));
    b.append(el('h4', '', `Guardado (${me.bag.length}/${cat.bag})`)); if (!me.bag.length) b.append(el('p', 'on-empty', 'Cace monstros ou cumpra missões para conseguir equipamento.'));
    for (const [uid, id] of me.bag) { const i = cat.items[id], e = btn(me.lv >= i.lv ? 'Vestir' : `Nv ${i.lv}`, () => online.act('Equip', uid)); e.disabled = me.lv < i.lv; b.append(itemRow(i, e)); }
  });
}
export function openOnlineShop() {
  if (!online.me) return; openPanel('⚒️ Mercado de Valdória', b => {
    const me = online.me, cat = online.cat; b.append(el('p', 'on-sum', `🪙 ${me.gold} de ouro`)); const pots = el('div', 'on-pots'); pots.append(btn(`🧪 Vida · ${cat.potions[0]} 🪙 (${me.pots[0]})`, () => online.act('Buy', 'hp')), btn(`💧 Mana · ${cat.potions[1]} 🪙 (${me.pots[1]})`, () => online.act('Buy', 'mp'))); b.append(pots);
    b.append(el('h4', '', 'Comprar')); for (const i of Object.values(cat.items)) if (i.rar <= 2) { const e = btn(`${i.price * 2} 🪙`, () => online.act('Buy', i.id)); e.disabled = me.gold < i.price * 2; b.append(itemRow(i, e)); }
    b.append(el('h4', '', 'Vender')); if (!me.bag.length) b.append(el('p', 'on-empty', 'Sua mochila está vazia.')); for (const [uid, id] of me.bag) { const i = cat.items[id]; b.append(itemRow(i, btn(`Vender · ${Math.floor(i.price / 2)} 🪙`, () => online.act('Sell', uid)))); }
  });
}
export function openOnlineQuest() {
  if (!online.me) return; openPanel('📜 Capitão Varek', b => {
    const q = online.me.quest; if (!q) { b.append(el('p', 'on-sum', 'Você fez mais por Valdória do que um exército. Descanse, herói.')); return; }
    const d = online.cat.quests[q.id]; b.append(el('h4', '', d.name), el('p', '', d.text), el('p', 'on-sum', `Prêmio: ${d.xp} XP · ${d.gold} 🪙${d.item ? ' · ' + online.cat.items[d.item].icon + ' ' + online.cat.items[d.item].name : ''}`));
    if (q.n < 0) b.append(btn('Aceitar missão', () => online.act('Quest'), 'on-main')); else if (q.n >= q.count) b.append(btn('Receber prêmio', () => online.act('Quest'), 'on-main')); else b.append(el('p', 'on-empty', `Progresso: ${q.n} de ${q.count}`));
  });
}
// NPCs da praça: devolve true quando o mundo online assumiu a conversa
export function onlineNpc(id) { if (!online.on) return false; if (id === 'quest_captain') openOnlineQuest(); else if (id === 'blacksmith' || id === 'alchemist') openOnlineShop(); else banner('🌐 Este personagem ainda não atende no mundo online', 2.4); return true; }
export function showOnlineDeath(by) {
  closePanel(); document.getElementById('ondeath')?.remove(); if (document.pointerLockElement) document.exitPointerLock(); const o = el('div', 'on-ov'); o.id = 'ondeath'; const b = el('div', 'on-box on-dead'); b.append(el('h2', '', 'Você caiu'), el('p', '', `${by} venceu desta vez. Seu ouro e seus itens estão a salvo.`), btn('Renascer em Valdória', () => online.act('Respawn'), 'on-main')); o.append(b); document.body.append(o);
}
