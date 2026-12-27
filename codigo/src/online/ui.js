// Interface do mundo online: missão, mochila, loja, conversa, queda e aviso de conexão.
// @imports-begin
import { online } from './state.js';
import { banner } from '../ui/hud.js';
import { drawBounty, openCrypt, openOnlineForge, openRealmMenu, tickRealm } from './realm.js';
import { closeFightCard, fightCard } from '../ui/fight_card.js';
import { enchantText } from '../meta/enchant_calc.js';
import { drawTrial, travelButton, trialNow } from './frost.js';
import { player } from '../state.js';
import { facLine, openBank, openFinder } from './social2.js';
import { drawSets, setLine } from './deeds.js';
import { drawTale, taleLine } from './tales.js';
import { TALES_AFTER, chronicle } from './chronicle.js';
import { tr } from '../ui/i18n.js';
import { bagTools, gainTag, qolRows, qolTick } from './qol.js';
import { sortBag } from './qol_calc.js';
import { openSkills } from './skill_board.js';
import { skyIcon } from './react.js';
import { gemTag, openGems, openLooks } from './jewels.js';
import { bogButton, fateOf } from './swamp.js';
import { skyButton } from './sky_isles.js';
import { placeName } from './inside.js';
import { openKits } from './kits.js';
import { elixirRow, signed } from './trade.js';
// @imports-end
// Tudo que vem de outro jogador entra como texto puro (textContent), nunca como HTML; o resto é do catálogo do servidor.
export const RAR = ['#cbd5e1', '#cbd5e1', '#86efac', '#7dd3fc', '#f0abfc', '#ffb35a'], SLOT = { Weapon: 'Arma', Armor: 'Armadura', Gloves: 'Luvas', Cloak: 'Capa' };
let root = null, panel = null, statusEl = null, logT = 0, chatOpen = false;
export const mkEl = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
export const mkBtn = (txt, fn, cls = '') => { const b = mkEl('button', cls, txt); b.onclick = e => { e.stopPropagation(); fn(); }; return b; };

function ensure() {
  if (root) return root; root = mkEl('div'); root.id = 'onlineui';
  const q = mkEl('div', 'on-quest'); q.id = 'onquest'; const log = mkEl('div', 'on-log'); log.id = 'onlog';
  const row = mkEl('div', 'on-row'); const count = mkEl('span', 'on-count'); count.id = 'oncount'; row.append(count, mkBtn('💬', () => openOnlineChat(), 'on-chatbtn'), mkBtn('⚜️', () => openRealmMenu(), 'on-chatbtn'));
  const f = mkEl('form', 'on-chat'); f.id = 'onchat'; f.hidden = true; const inp = mkEl('input'); inp.maxLength = 120; inp.placeholder = 'Fale com o reino…'; inp.enterKeyHint = 'send'; inp.setAttribute('aria-label', 'Mensagem'); f.append(inp); f.onsubmit = e => { e.preventDefault(); const t = inp.value.trim(); if (t) online.act('Chat', t); inp.value = ''; closeChat(); }; inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') closeChat(); }; inp.onblur = () => setTimeout(closeChat, 150);
  const pt = mkEl('div', 'on-party'); pt.id = 'onparty'; const evb = mkEl('div', 'on-event'); evb.id = 'onevent'; root.append(row, evb, q, pt, log, f); document.body.append(root);
  addEventListener('keydown', e => { if (!online.on || chatOpen || e.target?.tagName === 'INPUT') return; if (e.code === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); openOnlineChat(); } if (e.code === 'Escape' && panel) { e.stopImmediatePropagation(); closePanel(); } }, true);
  return root;
}
export function openOnlineChat() { chatOpen = true; const f = document.getElementById('onchat'); f.hidden = false; if (document.pointerLockElement) document.exitPointerLock(); f.firstChild.focus(); }
function closeChat() { chatOpen = false; const f = document.getElementById('onchat'); if (f) f.hidden = true; }
export function feed(text, who = '') {
  ensure(); const log = document.getElementById('onlog'), l = mkEl('div', who ? 'say' : ''); if (who) l.append(mkEl('b', '', who + ': ')); l.append(String(text).slice(0, 160)); log.append(l); while (log.children.length > 5) log.firstChild.remove(); log.style.opacity = 1; logT = 9;
}
export function setOnlineStatus(t) { if (!statusEl) { statusEl = mkEl('div', 'on-status'); document.body.append(statusEl); } statusEl.hidden = !t; statusEl.textContent = t ? '🌐 ' + t : ''; }
export function hideOnlineUi() { if (root) root.hidden = true; closePanel(); closeFightCard(); document.getElementById('ondeath')?.remove(); }
export function tickOnlineUi(dt) { qolTick(dt); if (logT > 0 && (logT -= dt) <= 0) document.getElementById('onlog').style.opacity = 0; const c = document.getElementById('oncount'), t = `${skyIcon()} 🌐 ${online.count} no reino`.trim(); if (c && c.textContent !== t) c.textContent = t; if (!online.dead) document.getElementById('ondeath')?.remove(); tickRealm(dt); }
let goalSig = '';
// a frase e o botão da etapa atual: missão que se resolve num menu ganha o botão ali mesmo
const goButton = go => { const [k, id] = go.split(':'); return k === 'run' ? mkBtn(id === 'heroica' ? '💀 Escolher a masmorra' : id === 'catedral' ? '🔔 Entrar na Catedral' : id === 'raiz' ? '🐍 Entrar na Raiz Afogada' : id === 'carcaca' ? '🫀 Entrar na Carcaça' : id === 'trono' ? '👑 Entrar na Sala do Trono' : id === 'fornalha' ? '🌋 Entrar na Fornalha' : '🕯️ Entrar na Cripta', () => { if (id === 'heroica') { openCrypt(); return; } online.act('Act', 'crypt', ['enter', id]); closePanel(); }, 'on-go') : k === 'frost' ? mkBtn('❄️ Ir aos Picos Gelados', () => { online.act('Act', 'travel', ['picos']); closePanel(); }, 'on-go') : k === 'sky' ? mkBtn('🌌 Subir às Ilhas do Céu', () => { online.act('Act', 'travel', ['ceu']); closePanel(); }, 'on-go') : k === 'bog' ? mkBtn('🐸 Ir ao Pântano Sombrio', () => { online.act('Act', 'travel', ['pantano']); closePanel(); }, 'on-go') : null; };
export function drawGoal() { const g = online.goal, box = document.getElementById('ongoal'); if (!box) return; const s = g ? g.text + '|' + (g.go || '') : ''; if (s === goalSig && box.firstChild) return; goalSig = s; box.replaceChildren(); if (!g) return; box.append(mkEl('span', '', g.text)); const b = g.go && goButton(g.go); if (b) box.append(b); }
export function renderOnlineUi() {
  ensure(); root.hidden = false; const me = online.me, q = document.getElementById('onquest'); q.replaceChildren(); q.hidden = me.inst !== 0 && me.place === 'casa';
  if (me.inst) { q.append(mkEl('b', '', placeName())); const goal = mkEl('span', 'on-goal'); goal.id = 'ongoal'; q.append(goal); goalSig = ''; drawGoal(); qolRows(q); redrawPanel(); return; } // lá dentro interessa o lugar, não a missão de fora
  if (me.quest) { const d = online.cat.quests[me.quest.id]; q.append(mkEl('b', '', `📜 ${d.name}`), mkEl('span', '', me.quest.n >= 0 && me.quest.n < me.quest.count ? `${me.quest.n} / ${me.quest.count}` : '')); const goal = mkEl('span', 'on-goal'); goal.id = 'ongoal'; q.append(goal); goalSig = ''; } else q.append(mkEl('b', '', '🏆 Todas as missões cumpridas'));
  if (me.bounty.mob) q.append(mkEl('span', '', `🎯 ${online.cat.mobs.find(m => m.id === me.bounty.mob)?.name}: ${me.bounty.n >= me.bounty.count ? '✅' : `${me.bounty.n} / ${me.bounty.count}`}`)); const fl = facLine(); drawGoal(); if (fl) q.append(mkEl('span', '', fl)); const tn = trialNow(); if (tn) q.append(mkEl('span', '', tn)); const tl = taleLine(); if (tl) q.append(mkEl('span', '', tl)); const far = mkEl('span', 'on-far'); far.id = 'onfar'; q.append(far); qolRows(q);
  redrawPanel();
}

export function closePanel() { const p = panel; panel = null; p?.el.remove(); p?.onClose?.(); }
export function redrawPanel() { if (panel && !panel.el.contains(document.activeElement?.closest?.('input'))) panel.redraw(); } // não redesenha enquanto você digita: apagaria o texto
export function openPanel(title, draw, onClose = null) {
  closePanel(); if (document.pointerLockElement) document.exitPointerLock(); const ov = mkEl('div', 'on-ov'), box = mkEl('div', 'on-box'), head = mkEl('div', 'on-head'), body = mkEl('div', 'on-body'); head.append(mkEl('h3', '', title), mkBtn('✕', closePanel, 'on-x')); box.append(head, body); ov.append(box); ov.onclick = e => { if (e.target === ov) closePanel(); }; document.body.append(ov);
  panel = { el: ov, onClose, redraw: () => { const y = body.scrollTop; body.replaceChildren(); draw(body); body.scrollTop = y; } }; panel.redraw();
}
export const itemStat = i => [i.lv > 1 ? `Nv ${i.lv}` : '', i.atk ? `+${i.atk} ataque` : '', i.def ? `+${i.def} defesa` : '', i.hp ? `+${i.hp} vida` : ''].filter(Boolean).join(' · ');
export function itemRow(i, plus, ...bs) { const r = mkEl('div', 'on-item'), t = mkEl('div', 'on-it'); const n = mkEl('b', '', `${i.icon} ${i.name}${plus ? ` +${plus}` : ''}`); n.style.color = RAR[i.rar] || '#fff'; t.append(n, mkEl('small', '', `${SLOT[i.slot]} · ${itemStat(i)}`), ...(i.perk ? [mkEl('small', 'on-perk', `✦ ${i.perk}`)] : []), ...[setLine(i.id)].filter(Boolean)); r.append(t, ...bs); return r; }
export const enchantDefs = () => Object.fromEntries((online.cat?.enchants || []).map(e => [e.id, e]));
export const withEnc = (row, enc) => { if (enc?.length) row.firstChild.append(...enc.map(e => mkEl('small', 'on-enc', enchantText(e, enchantDefs())))); return row; };
export function openOnlineBag() {
  if (!online.me) return; openPanel('🎒 Mochila', b => {
    const me = online.me, cat = online.cat; b.append(mkEl('p', 'on-sum', `Nível ${me.lv} · ⚔️ ${me.atk} · 🛡️ ${me.def} · ❤️ ${me.hpMax} · 🪙 ${me.gold}`)); bagTools(b);
    const pots = mkEl('div', 'on-pots'); pots.append(mkBtn(`🧪 Vida ×${me.pots[0]}`, () => online.act('Potion', 'hp')), mkBtn(`💧 Mana ×${me.pots[1]}`, () => online.act('Potion', 'mp'))); b.append(pots); elixirRow(b);
    b.append(mkEl('h4', '', 'Vestido')); const worn = Object.values(me.eq); if (!worn.length) b.append(mkEl('p', 'on-empty', 'Nada equipado ainda.')); for (const row of worn) { const [uid, id, plus, enc] = row, r = withEnc(itemRow(cat.items[id], plus, mkBtn('Tirar', () => online.act('Equip', uid))), enc); r.firstChild.append(gemTag(row)); b.append(signed(r, row[5])); } { const w = mkEl('div', 'on-pots'); w.append(mkBtn('💎 Gemas', openGems), mkBtn('👗 Aparência', openLooks), mkBtn('🎽 Conjuntos', openKits)); b.append(w); }
    drawSets(b); b.append(mkEl('h4', '', `Guardado (${me.bag.length}/${cat.bag})`)); if (!me.bag.length) b.append(mkEl('p', 'on-empty', 'Cace monstros ou cumpra missões para conseguir equipamento.'));
    for (const row of sortBag(me.bag, cat)) { const [uid, id, plus, enc] = row, i = cat.items[id], e = mkBtn(me.lv >= i.lv ? 'Vestir' : `Nv ${i.lv}`, () => online.act('Equip', uid)); e.disabled = me.lv < i.lv; const r = withEnc(itemRow(i, plus, e), enc); r.firstChild.append(gainTag(row), row[4] ? gemTag(row) : ''); b.append(signed(r, row[5])); }
  });
}
const potCost = i => Math.ceil(online.cat.potions[i] * (online.city?.[1] === 'b' ? .7 : 1) * (fateOf() === 'a' ? .7 : 1)); // a mesma conta do servidor
export function openOnlineShop() {
  if (!online.me) return; openPanel('⚒️ Mercado de Valdória', b => {
    const me = online.me, cat = online.cat; b.append(mkEl('p', 'on-sum', `🪙 ${me.gold} de ouro`)); const pots = mkEl('div', 'on-pots'); pots.append(mkBtn(`🧪 Vida · ${potCost(0)} 🪙 (${me.pots[0]})`, () => online.act('Buy', 'hp')), mkBtn(`💧 Mana · ${potCost(1)} 🪙 (${me.pots[1]})`, () => online.act('Buy', 'mp'))); b.append(pots);
    b.append(mkEl('h4', '', 'Comprar')); for (const i of Object.values(cat.items)) if (i.rar <= 2) { const e = mkBtn(`${i.price * 2} 🪙`, () => online.act('Buy', i.id)); e.disabled = me.gold < i.price * 2; b.append(itemRow(i, 0, e)); }
    b.append(mkEl('h4', '', 'Vender')); if (!me.bag.length) b.append(mkEl('p', 'on-empty', 'Sua mochila está vazia.')); for (const [uid, id, plus, enc] of me.bag) { const i = cat.items[id]; b.append(withEnc(itemRow(i, plus, mkBtn(`Vender · ${Math.floor(i.price / 2)} 🪙`, () => online.act('Sell', uid))), enc)); }
  });
}
// a história até aqui, para quem pulou ou esqueceu
export function openChronicle() {
  openPanel('📖 O que já aconteceu', b => { let ch = 0; for (const x of chronicle(online.cat.quests, online.me?.quest?.id)) { if (x.chapter !== ch) { ch = x.chapter; b.append(mkEl('p', 'on-chap', `Capítulo ${ch} · ${online.cat.chapters?.[ch - 1] || ''}`)); } const t = mkEl('div', 'on-tell'); t.append(mkEl('small', '', x.name), document.createTextNode(tr(x.text))); b.append(t); } });
}
export function openOnlineQuest() {
  if (!online.me) return; openPanel('📜 Capitão Varek', b => {
    const q = online.me.quest; const past = chronicle(online.cat.quests, q?.id); if (online.tell && TALES_AFTER[online.tell]) { const t = mkEl('div', 'on-tell'); t.append(mkEl('small', '', 'Capitão Varek conta'), document.createTextNode(tr(TALES_AFTER[online.tell]))); b.append(t); }
    if (past.length) setTimeout(() => { if (!b.isConnected || b.querySelector('.on-past')) return; const x = mkBtn('📖 O que já aconteceu', openChronicle, 'on-past'); b.append(x); });
    if (!q) { b.append(mkEl('p', 'on-sum', 'Você fez mais por Valdória do que um exército. Descanse, herói.')); drawTrial(b); drawTale(b); drawBounty(b); return; }
    const d = online.cat.quests[q.id], ch = online.cat.choices?.[q.mob.split(':')[1]], ask = q.mob.startsWith('choice:') && ch;
    if (d.chapter) b.append(mkEl('p', 'on-chap', `Capítulo ${d.chapter} · ${online.cat.chapters?.[d.chapter - 1] || ''}`)); b.append(mkEl('h4', '', d.name), mkEl('p', '', d.text), mkEl('p', 'on-sum', `Prêmio: ${d.xp} XP · ${d.gold} 🪙${d.item ? ' · ' + online.cat.items[d.item].icon + ' ' + online.cat.items[d.item].name : ''}`));
    if (q.n < 0) { const low = online.me.lv < (d.minLv || 1); if (low && online.goal?.text) b.append(mkEl('p', 'on-sum', online.goal.text)); const x = mkBtn(low ? `Começa no nível ${d.minLv}` : 'Aceitar missão', () => online.act('Quest'), 'on-main'); x.disabled = low; b.append(x); }
    else if (q.n >= q.count) b.append(mkBtn('Receber prêmio', () => online.act('Quest'), 'on-main'));
    else if (ask) { const key = q.mob.slice(7), row = mkEl('div', 'on-paths'); for (const [k, name, text] of [['a', ch.a, ch.aText], ['b', ch.b, ch.bText]]) { const x = mkBtn('', () => { if (x.dataset.sure) online.act('Act', 'choose', [key, k]); else { x.dataset.sure = 1; x.append(mkEl('small', 'on-perk', 'Toque de novo para confirmar. Não dá para voltar atrás.')); } }, 'on-path'); x.append(mkEl('b', '', name), mkEl('small', '', text)); row.append(x); } b.append(row, mkEl('p', 'on-empty', key === 'nomes' ? 'Esta escolha é só sua. Ela muda como a cidade trata você, para sempre.' : 'A cidade segue a maioria dos heróis do reino.')); }
    else { b.append(mkEl('p', 'on-empty', `Progresso: ${q.n} de ${q.count}`)); const g = online.goal; if (g?.text) b.append(mkEl('p', 'on-sum', g.text)); const x = g?.go && goButton(g.go); if (x) b.append(x); }
    if (d.chapter === 4 || online.me.lv >= online.cat.frostLv) { const x = travelButton(); if (x) b.append(x); } if (online.me.lv >= (online.cat.swampLv || 99)) { const x = bogButton(); if (x) b.append(x); } if (online.me.lv >= (online.cat.skyLv || 999)) { const x = skyButton(); if (x) b.append(x); } drawTrial(b); drawTale(b); drawBounty(b);
  });
}
// NPCs da praça: devolve true quando o mundo online assumiu a conversa
export function onlineNpc(id) { if (!online.on) return false; if (id === 'quest_captain') openOnlineQuest(); else if (id === 'blacksmith') openOnlineForge(); else if (id === 'alchemist') openOnlineShop(); else if (id === 'mage_master') openSkills(); else if (id === 'account_vault') openBank(); else if (id === 'raid_board') openFinder(); else banner('🌐 Este personagem ainda não atende no mundo online', 2.4); return true; }
const deathBar = (...bs) => { const r = mkEl('div', 'on-deadbar'); r.append(...bs); return r; };
const nearButton = () => { const c = 10 + online.me.lv * 6, x = mkBtn(`Renascer perto daqui · ${c} 🪙`, () => online.act('RespawnNear')); x.disabled = online.me.gold < c; return x; };
export function showOnlineDeath(by) {
  closePanel(); document.getElementById('ondeath')?.remove(); if (document.pointerLockElement) document.exitPointerLock(); const o = mkEl('div', 'on-ov'); o.id = 'ondeath'; const b = mkEl('div', 'on-box on-dead'); b.append(mkEl('h2', '', 'Você caiu'), mkEl('p', '', `${by} venceu desta vez. Seu ouro e seus itens estão a salvo.`), ...(online.lastFight ? [fightCard(online.lastFight)] : []), deathBar(mkBtn(online.me?.inst ? 'Renascer na entrada' : online.cat?.post && online.me?.lv >= online.cat.frostLv && player.x < -300 && player.z < -440 ? 'Renascer no Posto da Geada' : 'Renascer em Valdória', () => online.act('Respawn'), 'on-main'), ...(online.me?.inst || !online.me ? [] : [nearButton()]))); o.append(b); online.lastFight = null; document.body.append(o);
}
