// Interface do mundo online: missão, mochila, loja, conversa, queda e aviso de conexão.
// @imports-begin
import { online } from './state.js';
import { banner } from '../ui/hud.js';
import { drawBounty, openCrypt, openOnlineForge, openOnlineTravel, openRealmMenu, tickRealm } from './realm.js';
import { closeFightCard, fightCard } from '../ui/fight_card.js';
import { enchantText } from '../meta/enchant_calc.js';
import { drawTrial, travelButton, trialNow } from './frost.js';
import { player } from '../state.js';
import { facLine, openBank, openFinder } from './social2.js';
import { drawSets, rideLine, setLine } from './deeds.js';
import { drawTale, taleLine } from './tales.js';
import { HORIZON_UNKNOWN, TALES_AFTER, chronicle, horizonTold } from './chronicle.js';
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
import { elixirRow, openMarket, signed } from './trade.js';
import { openOnlineShop } from './bag.js';
import { toggleMeter } from './fight_hud.js';
import { bountyLine, openTracker, shownRow, starOn } from './tracker.js';
import { openChat, sayTo } from './chat.js';
import { campBack } from './camp.js';
import { deathWear, questMats } from './forja_calc.js';
import { riskDeathBox } from './risk.js';
import { riskAreaAt } from './risk_calc.js';
import { traitCss } from './feel_calc.js';
// @imports-end
// Tudo que vem de outro jogador entra como texto puro (textContent), nunca como HTML; o resto é do catálogo do servidor.
export const RAR = ['#cbd5e1', '#cbd5e1', '#86efac', '#7dd3fc', '#f0abfc', '#ffb35a'], SLOT = { Weapon: 'Arma', Armor: 'Armadura', Gloves: 'Luvas', Cloak: 'Capa', Legs: 'Calça', Boots: 'Botas' };
let root = null, panel = null, statusEl = null, logT = 0, chatOpen = false;
export const mkEl = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
// v173: prévia PARADA do traço visual de uma variação ou de um caminho (feel_calc.js): uma pastilha com a cor e o sinal, e o que se vai ver
export function traitChip(t, label = true) { const e = mkEl('em', 'trait'), i = mkEl('i', 'trait-dot', t.icon); i.style.background = traitCss(t); i.style.color = t.color; e.append(i); if (label) e.append(mkEl('span', 'trait-txt', `${tr('Visual')}: ${tr(t.text || (t.subtle ? 'toque discreto de cor no acerto' : ''))}`)); e.dataset.trait = t.shape; return e; }
export const mkBtn = (txt, fn, cls = '') => { const b = mkEl('button', cls, txt); b.onclick = e => { e.stopPropagation(); fn(); }; return b; };

const chatBtn = () => { const b = mkBtn('💬', () => openChat(), 'on-chatbtn'); b.id = 'onchatbtn'; b.setAttribute('aria-label', 'Conversa'); return b; };
function ensure() {
  if (root) return root; root = mkEl('div'); root.id = 'onlineui';
  const q = mkEl('div', 'on-quest'); q.id = 'onquest'; const log = mkEl('div', 'on-log'); log.id = 'onlog';
  const row = mkEl('div', 'on-row'); const count = mkEl('span', 'on-count'); count.id = 'oncount'; row.append(count, chatBtn(), mkBtn('📊', toggleMeter, 'on-chatbtn on-mt')); row.lastChild.id = 'onmtbtn'; // o ⚜️ saiu daqui: a mesma lista está no ☰ (no computador, a tecla L continua abrindo) row.lastChild.hidden = true; row.lastChild.setAttribute('aria-label', 'Dano do grupo');
  const f = mkEl('form', 'on-chat'); f.id = 'onchat'; f.hidden = true; const inp = mkEl('input'); inp.maxLength = 120; inp.placeholder = 'Fale com o reino…'; inp.enterKeyHint = 'send'; inp.setAttribute('aria-label', 'Mensagem'); f.append(inp); f.onsubmit = e => { e.preventDefault(); const t = inp.value.trim(); if (t) sayTo(t); inp.value = ''; closeChat(); }; inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') closeChat(); }; inp.onblur = () => setTimeout(closeChat, 150);
  const pt = mkEl('div', 'on-party'); pt.id = 'onparty'; const evb = mkEl('div', 'on-event'); evb.id = 'onevent'; root.append(row, evb, q, pt, log, f); document.body.append(root);
  addEventListener('keydown', e => { if (!online.on || chatOpen || e.target?.tagName === 'INPUT') return; if (e.code === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); openOnlineChat(); } if (e.code === 'Escape' && panel) { e.stopImmediatePropagation(); closePanel(); } }, true);
  return root;
}
export function openOnlineChat() { chatOpen = true; const f = document.getElementById('onchat'); f.hidden = false; if (document.pointerLockElement) document.exitPointerLock(); f.firstChild.focus(); }
function closeChat() { chatOpen = false; const f = document.getElementById('onchat'); if (f) f.hidden = true; }
export function feed(text, who = '') {
  ensure(); const log = document.getElementById('onlog'), l = mkEl('div', who ? 'say' : ''); if (who) l.append(mkEl('b', '', who + ': ')); l.append(String(text).slice(0, 160)); log.append(l); while (log.children.length > 5) log.firstChild.remove(); log.style.opacity = 1; logT = 9; xpLine = null; return l;
}
// experiência seguida soma na mesma linha: sete lobos viram um número, não sete avisos
let xpLine = null;
export function feedXp(n) { if (xpLine?.el.isConnected && performance.now() - xpLine.at < 7000) { xpLine.n += n; xpLine.k++; xpLine.at = performance.now(); xpLine.el.textContent = `+${xpLine.n} XP · ${xpLine.k} seguidos`; document.getElementById('onlog').style.opacity = 1; logT = 9; return; } const el = feed(`+${n} XP`); xpLine = { el, n, k: 1, at: performance.now() }; }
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
  const goal = mkEl('span', 'on-goal'); goal.id = 'ongoal'; goalSig = '';
  if (shownRow('main') && me.quest) { const d = online.cat.quests[me.quest.id]; q.append(mkEl('b', '', `📜 ${d.name}`), mkEl('span', '', me.quest.n >= 0 && me.quest.n < me.quest.count ? `${me.quest.n} / ${me.quest.count}` : '')); } else if (shownRow('main')) q.append(mkEl('b', '', '🏆 Todas as missões cumpridas'));
  q.append(goal); drawGoal(); for (const [id, line] of [['bounty', bountyLine], ['fac', facLine], ['trial', trialNow], ['tale', taleLine], ['ride', rideLine]]) { const t = shownRow(id) && line(); if (t) q.append(mkEl('span', starOn(id) ? 'on-starred' : '', t)); }
  const far = mkEl('span', 'on-far'); far.id = 'onfar'; q.append(far); qolRows(q);
  redrawPanel();
}

export const panelOpen = () => !!panel;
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
// a história até aqui, para quem pulou ou esqueceu
export function openChronicle() {
  openPanel('📖 O que já aconteceu', b => { let ch = 0; for (const x of chronicle(online.cat.quests, online.me?.quest?.id)) { if (x.chapter !== ch) { ch = x.chapter; b.append(mkEl('p', 'on-chap', `Capítulo ${ch} · ${online.cat.chapters?.[ch - 1] || ''}`)); } const t = mkEl('div', 'on-tell'); t.append(mkEl('small', '', x.name), document.createTextNode(tr(x.text))); b.append(t); }
    b.append(mkEl('p', 'on-chap', `🏔️ ${tr('O que se vê no horizonte')}`)); for (const h of horizonTold(online.cat.quests, online.me?.quest?.id)) { const t = mkEl('div', 'on-tell' + (h.known ? '' : ' on-untold')); t.append(mkEl('small', '', `${h.icon} ${tr(h.name)} · ${tr(h.where)}`), document.createTextNode(tr(h.known ? h.text : HORIZON_UNKNOWN))); b.append(t); } });
}
export function openOnlineQuest() {
  if (!online.me) return; openPanel('📜 Capitão Varek', b => { b.append(mkBtn('📌 O que fica na tela', openTracker, 'on-pin'));
    const q = online.me.quest; const past = chronicle(online.cat.quests, q?.id); if (online.tell && TALES_AFTER[online.tell]) { const t = mkEl('div', 'on-tell'); t.append(mkEl('small', '', 'Capitão Varek conta'), document.createTextNode(tr(TALES_AFTER[online.tell]))); b.append(t); }
    if (past.length) setTimeout(() => { if (!b.isConnected || b.querySelector('.on-past')) return; const x = mkBtn('📖 O que já aconteceu', openChronicle, 'on-past'); b.append(x); });
    if (!q) { b.append(mkEl('p', 'on-sum', 'Você fez mais por Valdória do que um exército. Descanse, herói.')); drawTrial(b); drawTale(b); drawBounty(b); return; }
    const d = online.cat.quests[q.id], ch = online.cat.choices?.[q.mob.split(':')[1]], ask = q.mob.startsWith('choice:') && ch;
    if (d.chapter) b.append(mkEl('p', 'on-chap', `Capítulo ${d.chapter} · ${online.cat.chapters?.[d.chapter - 1] || ''}`)); b.append(mkEl('h4', '', d.name), mkEl('p', '', d.text), mkEl('p', 'on-sum', `Prêmio: ${d.xp} XP · ${d.gold} 🪙${d.item ? ' · ' + online.cat.items[d.item].icon + ' ' + online.cat.items[d.item].name : ''}${d.mats ? ' · ' + questMats(d, online.cat) : ''}`));
    if (q.n < 0) { const low = online.me.lv < (d.minLv || 1); if (low && online.goal?.text) b.append(mkEl('p', 'on-sum', online.goal.text)); const x = mkBtn(low ? `Começa no nível ${d.minLv}` : 'Aceitar missão', () => online.act('Quest'), 'on-main'); x.disabled = low; b.append(x); }
    else if (q.n >= q.count) b.append(mkBtn('Receber prêmio', () => online.act('Quest'), 'on-main'));
    else if (ask) { const key = q.mob.slice(7), row = mkEl('div', 'on-paths'); for (const [k, name, text] of [['a', ch.a, ch.aText], ['b', ch.b, ch.bText]]) { const x = mkBtn('', () => { if (x.dataset.sure) online.act('Act', 'choose', [key, k]); else { x.dataset.sure = 1; x.append(mkEl('small', 'on-perk', 'Toque de novo para confirmar. Não dá para voltar atrás.')); } }, 'on-path'); x.append(mkEl('b', '', name), mkEl('small', '', text)); row.append(x); } b.append(row, mkEl('p', 'on-empty', key === 'nomes' ? 'Esta escolha é só sua. Ela muda como a cidade trata você, para sempre.' : 'A cidade segue a maioria dos heróis do reino.')); }
    else { b.append(mkEl('p', 'on-empty', `Progresso: ${q.n} de ${q.count}`)); const g = online.goal; if (g?.text) b.append(mkEl('p', 'on-sum', g.text)); const x = g?.go && goButton(g.go); if (x) b.append(x); }
    if (d.chapter === 4 || online.me.lv >= online.cat.frostLv) { const x = travelButton(); if (x) b.append(x); } if (online.me.lv >= (online.cat.swampLv || 99)) { const x = bogButton(); if (x) b.append(x); } if (online.me.lv >= (online.cat.skyLv || 999)) { const x = skyButton(); if (x) b.append(x); } drawTrial(b); drawTale(b); drawBounty(b);
  });
}
// NPCs da praça: devolve true quando o mundo online assumiu a conversa
export function onlineNpc(id) { if (!online.on) return false; if (id === 'quest_captain') openOnlineQuest(); else if (id === 'blacksmith') openOnlineForge(); else if (id === 'alchemist') openOnlineShop(); else if (id === 'mage_master') openSkills(); else if (id === 'account_vault') openBank(); else if (id === 'raid_board') openFinder(); else if (id === 'gatekeeper') openOnlineTravel(); else if (id === 'relic_merchant') openMarket(); else banner('Ele não tem nada para você agora', 2); return true; }
const deathBar = (...bs) => { const r = mkEl('div', 'on-deadbar'); r.append(...bs); return r; };
const campButton = () => { const c = campBack(); return c ? [mkBtn(`🔥 Renascer na fogueira · ${c.d} m`, () => online.act('Act', 'camp', ['back']))] : []; };
const nearButton = () => { const c = 10 + online.me.lv * 6, x = mkBtn(`Renascer perto daqui · ${c} 🪙`, () => online.act('RespawnNear')); x.disabled = online.me.gold < c || !!riskAreaAt(online.cat, player.x, player.z, 66); /* v170: em terra de risco (e a 60 m dela) o servidor não vende a volta */ return x; };
export function showOnlineDeath(by) {
  closePanel(); document.getElementById('ondeath')?.remove(); if (document.pointerLockElement) document.exitPointerLock(); const o = mkEl('div', 'on-ov'); o.id = 'ondeath'; const b = mkEl('div', 'on-box on-dead'); const rk = riskDeathBox(); /* v170: caiu em terra de risco: o que ficou no espólio e o prazo */ b.append(mkEl('h2', '', 'Você caiu'), mkEl('p', '', !by ? tr('Você caiu enquanto estava sem conexão.') + (rk ? '' : ' ' + tr('Seu ouro e seus itens estão a salvo.')) : rk ? `${by} venceu desta vez.` : `${by} venceu desta vez. Seu ouro e seus itens estão a salvo.`), /* v172: sem nome = caiu com a conexão fora (em luta, na terra de risco): o servidor só avisa a queda na volta */ ...(deathWear(online.me, online.cat) ? [mkEl('p', 'on-deadwear', `🔧 ${tr('Cada peça vestida perdeu')} ${deathWear(online.me, online.cat)}% ${tr('de durabilidade. O conserto é na Forja, na praça.')}`)] : []), ...(rk ? [rk] : []), ...(online.lastFight ? [fightCard(online.lastFight)] : []), deathBar(...(online.me?.inst ? [] : campButton()), mkBtn(online.me?.inst ? 'Renascer na entrada' : online.cat?.post && online.me?.lv >= online.cat.frostLv && player.x < -300 && player.z < -440 ? 'Renascer no Posto da Geada' : player.x > 1100 ? 'Renascer no Cais do Vento' : online.me?.lv >= (online.cat?.swampLv || 999) && player.x > 420 && player.z > 560 ? 'Renascer nas Palafitas' : 'Renascer em Valdória', () => online.act('Respawn'), 'on-main') /* v170: o botão diz onde o servidor acorda o herói (Zone.Revive): com espólio no chão, importa saber de onde se volta */, ...(online.me?.inst || !online.me ? [] : [nearButton()]))); o.append(b); online.lastFight = null; document.body.append(o);
}
