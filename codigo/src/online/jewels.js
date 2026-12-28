// Gemas (encaixar, tirar, juntar) e aparência (vestir o visual de outra peça). O servidor confere tudo: Zone.Jewels.cs.
// @imports-begin
import { online } from './state.js';
import { tr } from '../ui/i18n.js';
import { itemRow, mkBtn, mkEl, openPanel, redrawPanel } from './ui.js';
import { toast } from '../meta/achievements.js';
import { sound } from '../core/audio.js';
import { itemPic } from './item_art.js';
// @imports-end
const GRADE = ['', 'I', 'II', 'III'], SLOTS = { Weapon: '⚔️ Arma', Armor: '🛡️ Armadura', Gloves: '🧤 Luvas', Cloak: '🧥 Manto', Legs: '👖 Calça', Boots: '🥾 Botas' };
const act = (what, ...a) => online.act('Act', what, a), def = g => online.cat.gems?.find(x => x.id === String(g).split(':')[0]), grade = g => +String(g).split(':')[1] || 1;
export const gemName = g => { const d = def(g); return d ? `${d.icon} ${tr(d.name)} ${GRADE[grade(g)]}` : ''; };
export const gemText = g => { const d = def(g); return d ? `+${Math.round(d.v[grade(g) - 1] * 1000) / 10}% ${tr(d.text)}` : ''; };
export const fits = i => i.rar >= 2 && i.slot !== 'Legs' && i.slot !== 'Boots'; // a mesma regra do servidor
// linha pequena embaixo do item: a gema que está nele, ou o encaixe vazio
export function gemTag(row) { const i = online.cat.items[row[1]], g = row[4]; if (!fits(i)) return ''; const s = mkEl('small', g ? 'on-gem' : 'on-gem off', g ? `${gemName(g)} · ${gemText(g)}` : '◇ encaixe vazio'); if (g) s.style.color = def(g)?.color; return s; }
let pick = null;
export function openGems() {
  if (!online.me) return; pick = null; openPanel('💎 Joalheiro', b => {
    const me = online.me, own = me.gems || {}, C = online.cat.gemCost, near = [...Object.values(me.eq), ...me.bag].filter(r => fits(online.cat.items[r[1]]));
    b.append(mkEl('p', 'on-sum', `🪙 ${me.gold} · Toque numa gema e depois no item. Cada item raro ou melhor aceita uma.`), mkEl('h4', '', 'Seu estojo'));
    const grid = mkEl('div', 'on-gems'), keys = Object.keys(own).sort((x, y) => grade(y) - grade(x) || x.localeCompare(y));
    for (const g of keys) { const x = mkBtn('', () => { pick = pick === g ? null : g; redrawPanel(); }, `on-gembtn${pick === g ? ' on' : ''}`); x.append(mkEl('b', '', `${gemName(g)} ×${own[g]}`), mkEl('small', '', gemText(g))); x.style.borderColor = def(g).color; grid.append(x); } b.append(keys.length ? grid : mkEl('p', 'on-empty', 'Nenhuma ainda. Presas de caçada sempre deixam uma, chefes deixam às vezes, e monstros do nível 8 em diante, raramente.'));
    if (pick && own[pick] && grade(pick) < 3) { const cost = C.join[grade(pick)], x = mkBtn(`Juntar ${C.need} iguais em uma ${GRADE[grade(pick) + 1]} · ${cost} 🪙`, () => act('gem', 'join', '', pick), 'on-main'); x.disabled = own[pick] < C.need || me.gold < cost; b.append(x); }
    b.append(mkEl('h4', '', 'Seus itens')); if (!near.length) b.append(mkEl('p', 'on-empty', 'Você ainda não tem item raro.'));
    for (const r of near) { const [uid, id, plus, , g] = r, bs = []; if (pick && own[pick] && g !== pick) bs.push(mkBtn(g ? `Trocar · ${C.pull * grade(g)} 🪙` : 'Encaixar', () => { act('gem', 'set', uid, pick); })); else if (g) bs.push(mkBtn(`Tirar · ${C.pull * grade(g)} 🪙`, () => act('gem', 'pull', uid, ''))); const row = itemRow(online.cat.items[id], plus, ...bs); const t = gemTag(r); if (t) row.firstChild.append(t); b.append(row); }
    b.append(mkEl('h4', '', `Comprar grau I · ${C.buy} 🪙`)); const shop = mkEl('div', 'on-gems'); for (const d of online.cat.gems) { const g = d.id + ':1', x = mkBtn('', () => act('gem', 'buy', '', g), 'on-gembtn'); x.append(mkEl('b', '', gemName(g)), mkEl('small', '', gemText(g))); x.disabled = me.gold < C.buy; shop.append(x); } b.append(shop);
  });
}
export function onGem(g) { toast('💎 Você tem uma gema', `${gemName(g)} · ${gemText(g)}`); sound.perk(); }

// ---------- aparência ----------
export function openLooks() {
  if (!online.me) return; openPanel('👗 Aparência', b => {
    const me = online.me, ward = me.ward || []; b.append(mkEl('p', 'on-sum', 'Vista a peça mais forte com o visual da mais bonita. Toda peça que você já teve fica no guarda-roupa, mesmo vendida.'));
    for (const [slot, label] of Object.entries(SLOTS)) {
      const worn = me.eq[slot], now = me.look?.[slot] || '', list = ward.map(id => online.cat.items[id]).filter(i => i && String(i.slot) === String(slotKey(slot))); b.append(mkEl('h4', '', label)); if (!worn) { b.append(mkEl('p', 'on-empty', 'Vista alguma peça aqui para mudar o visual.')); continue; }
      const g = mkEl('div', 'on-gems'), none = mkBtn('', () => act('look', slot, ''), `on-gembtn${now ? '' : ' on'}`); none.append(itemPic(online.cat.items[worn[1]], me), mkEl('b', '', 'Visual da própria peça'), mkEl('small', '', online.cat.items[worn[1]].name)); g.append(none);
      for (const i of list) { if (i.id === worn[1]) continue; const x = mkBtn('', () => act('look', slot, i.id), `on-gembtn${now === i.id ? ' on' : ''}`), sw = mkEl('span', 'on-sw'); for (const c of [i.color, i.plate, i.trim]) { const k = mkEl('i'); k.style.background = c; sw.append(k); } x.append(itemPic(i, me), mkEl('b', '', i.name), sw); g.append(x); } b.append(g);
    }
  });
}
const slotKey = s => { const i = Object.values(online.cat.items).find(x => x.slot === s); return i ? s : ['Weapon', 'Armor', 'Gloves', 'Cloak', 'Legs', 'Boots'].indexOf(s); };
// lista de [id, reforço] que o corpo mostra
export const lookOf = me => Object.entries(me.eq).map(([slot, e]) => [me.look?.[slot] || e[1], e[2]]).concat(me.look?.Helm ? [['-elmo', 0]] : []);
