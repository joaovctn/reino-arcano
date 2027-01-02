// Mochila em grade, mercado da praça e coleção de equipamentos.
// @imports-begin
import * as THREE from 'three';
import { online } from './state.js';
import { player } from '../state.js';
import { RAR, enchantDefs, feed, itemRow, itemStat, mkBtn, mkEl, openPanel, redrawPanel, withEnc } from './ui.js';
import { RARITY_NAME, SLOT_NAME, itemPic, itemSvg } from './item_art.js';
import { tr } from '../ui/i18n.js';
import { gain, sortBag } from './qol_calc.js';
import { bagTools, gainTag, sessionLine } from './qol.js';
import { enchantText } from '../meta/enchant_calc.js';
import { gemTag, openGems, openLooks } from './jewels.js';
import { heroShot, keepPortrait } from './hero_shot.js';
import { openKits } from './kits.js';
import { elixirRow } from './trade.js';
import { drawSets } from './deeds.js';
import { fateOf } from './swamp.js';
import { sound } from '../core/audio.js';
import { decal, later } from '../fx/classfx.js';
import { V } from '../core/util.js';
import { groundY } from '../world/buildings.js';
import { beam, shockRing } from '../fx/spellfx.js';
import { openArsenal } from '../ui/arsenal.js';
import { durOf, durState, forjaOn } from './forja_calc.js';
import { durTag } from './forja.js';
import { matsLine } from './craft.js';
// @imports-end
// Aqui só se mostra e se pede: quem confere dono, preço, espaço e cadeado é o servidor.
const act = (...a) => online.act('Act', a[0], a.slice(1).map(String)), SLOTS = ['Weapon', 'Armor', 'Gloves', 'Cloak', 'Legs', 'Boots'];
let pick = '', kind = '', shopTab = 'buy', shopKind = '', shot = null;
export const sellGold = (i, plus = 0) => Math.floor(Math.floor(i.price / 2) * (1 + plus * .15)); // a mesma conta do servidor
const rows = () => [...Object.values(online.me.eq), ...online.me.bag], near = () => online.me.inst === 0 && Math.hypot(player.x, player.z) <= 26;
function tile(row, on, fn) {
  const i = online.cat.items[row[1]], me = online.me, x = mkBtn('', fn, `it r${i.rar}${on ? ' on' : ''}${me.lv < i.lv ? ' low' : ''}`), p = itemPic(i, me);  x.append(p); x.setAttribute('aria-label', tr(i.name)); // desenho nosso, sem texto de fora
  if (row[2]) x.append(mkEl('i', 'it-plus', `+${row[2]}`)); if (row[6]) x.append(mkEl('i', 'it-lock', '🔒')); if (row[4]) x.append(mkEl('i', 'it-gem', '💎')); if (row[3]?.length) x.append(mkEl('i', 'it-enc', '✨'.repeat(row[3].length)));
  if (!worn(row[0]) && me.lv >= i.lv && gain(me, row, online.cat) > .4) x.append(mkEl('i', 'it-up', '▲')); const ds = durState(durOf(me, row[0]), online.cat); if (ds !== 'ok') { x.classList.add('dur-' + ds); x.append(mkEl('i', 'it-dur', ds === 'broke' ? '💥' : '🔧')); } return x;
}
const worn = uid => Object.values(online.me.eq).some(e => e[0] === uid);
const filters = (now, set) => { const t = mkEl('div', 'on-tabs it-tabs'); for (const k of ['', ...SLOTS]) t.append(mkBtn(k ? SLOT_NAME[k] : 'Tudo', () => { set(k); redrawPanel(); }, now === k ? 'on' : '')); return t; };
// a ficha da peça tocada: o que ela é, o que muda e o que dá para fazer
function sheet(row) {
  const me = online.me, [uid, id, plus, enc, gem, by, lock] = row, i = online.cat.items[id], on = worn(uid), d = mkEl('div', `it-sheet r${i.rar}`), head = mkEl('div', 'it-head'), t = mkEl('div', 'on-it'); const pic = itemPic(i, me); 
  t.append(mkEl('b', '', `${tr(i.name)}${plus ? ` +${plus}` : ''}`), mkEl('small', 'it-rar', `${tr(RARITY_NAME[i.rar] || RARITY_NAME[1])} · ${tr(SLOT_NAME[i.slot])}`), mkEl('small', '', itemStat(i))); if (i.perk) t.append(mkEl('small', 'on-perk', `✦ ${tr(i.perk)}`)); head.append(pic, t); d.append(head);
  const more = mkEl('div', 'on-it'); if (!on) more.append(gainTag(row)); if (enc?.length) more.append(...enc.map(e => mkEl('small', 'on-enc', enchantText(e, enchantDefs())))); const g = gemTag(row); if (g) more.append(g); if (by) more.append(mkEl('small', 'on-by', `✍️ Feito por ${by}`)); const dt = durTag(uid); if (dt) more.append(dt); d.append(more);
  const w = mkEl('div', 'on-pots'), e = mkBtn(on ? 'Tirar' : me.lv >= i.lv ? 'Vestir' : `Abre no nível ${i.lv}`, () => online.act('Equip', uid), on ? '' : 'on-main'); e.disabled = !on && me.lv < i.lv; w.append(e);
  if (row.length > 6) w.append(mkBtn(lock ? '🔒 Abrir cadeado' : '🔓 Pôr cadeado', () => act('lock', uid)));
  if (!on && near()) { const s = mkBtn(`Vender · ${sellGold(i, plus)} 🪙`, () => { if ((i.rar >= 3 || plus) && !s.dataset.sure) { s.dataset.sure = 1; s.textContent = tr('Confirmar a venda'); return; } online.act('Sell', uid); }); s.disabled = !!lock; w.append(s); } d.append(w); return d;
}
export function openOnlineBag() {
  if (!online.me) return; pick = ''; shot = document.createElement('canvas'); shot.className = 'it-hero'; const took = heroShot(shot); if (!took) shot = null; else keepPortrait(shot);
  openPanel('🎒 Mochila', b => {
    const me = online.me, cat = online.cat, all = rows(); b.parentElement.classList.add('on-bagbox'); let sel = all.find(r => r[0] === pick); const wrap = mkEl('div', 'it-wrap'), left = mkEl('div', 'it-left'), right = mkEl('div', 'it-right');
    const doll = mkEl('div', 'it-doll'); if (shot) doll.append(shot); for (const s of SLOTS) { const r = me.eq[s], cell = r ? tile(r, r[0] === pick, () => choose(r[0])) : mkEl('div', 'it none', ''); if (!r) cell.append(mkEl('small', '', SLOT_NAME[s])); cell.classList.add('s-' + s); doll.append(cell); } left.append(doll);
    left.append(mkEl('p', 'on-sum it-stats', `⚔️ ${me.atk}  🛡️ ${me.def}  ❤️ ${me.hpMax}  🪙 ${me.gold}`)); const pots = mkEl('div', 'on-pots'); pots.append(mkBtn(`🧪 ×${me.pots[0]}`, () => online.act('Potion', 'hp')), mkBtn(`💧 ×${me.pots[1]}`, () => online.act('Potion', 'mp')), ...(me.eq.Armor ? [mkBtn(me.look?.Helm ? '🪖 Mostrar elmo' : '🪖 Esconder elmo', () => act('look', 'Helm', me.look?.Helm ? '' : 'off'))] : []), mkBtn('⚔️ Arsenal', openArsenal), mkBtn('💎 Gemas', openGems), mkBtn('👗 Aparência', openLooks), mkBtn('🎽 Conjuntos', openKits), mkBtn(`📚 Coleção ${me.ward.length}/${Object.keys(cat.items).length}`, openAlbum)); left.append(pots); elixirRow(left); const ml = forjaOn(cat) ? matsLine(Object.keys(cat.forja.src)) : ''; if (ml) left.append(mkEl('p', 'on-empty it-mats', `${tr('Materiais')}: ${ml}`));
    right.append(filters(kind, k => { kind = k; })); const list = sortBag(me.bag, cat).filter(r => !kind || cat.items[r[1]].slot === kind), grid = mkEl('div', 'it-grid'); if (!sel) bagTools(right); for (const r of list) grid.append(tile(r, r[0] === pick, () => choose(r[0]))); if (!kind) for (let n = me.bag.length; n < cat.bag; n++) grid.append(mkEl('div', 'it void')); right.append(grid);
    if (!me.bag.length) right.append(mkEl('p', 'on-empty', 'Cace monstros ou cumpra missões para conseguir equipamento.')); if (sel) right.prepend(sheet(sel)); else right.append(mkEl('p', 'on-empty', `${me.bag.length} de ${cat.bag} espaços · toque numa peça para ver o que ela muda`)); const ses = sessionLine(); if (ses) left.append(mkEl('p', 'on-empty', ses)); const sets = mkEl('div'); drawSets(sets); wrap.append(left, right); b.append(wrap, sets);
  });
}
/** Trocou de roupa com a mochila aberta: a foto acompanha. As peças chegam aos poucos, por isso mais de uma foto. */
export function retake() { for (const t of [.35, 1.1, 2.6]) later(t, () => { if (shot?.isConnected && heroShot(shot)) keepPortrait(shot); }); }
function choose(uid) { pick = pick === uid ? '' : uid; redrawPanel(); if (pick) document.querySelector('.it-sheet')?.scrollIntoView({ block: 'nearest' }); }

// ---------- mercado ----------
const potCost = i => Math.ceil(online.cat.potions[i] * (online.city?.[1] === 'b' ? .7 : 1) * (fateOf() === 'a' ? .7 : 1)); // a mesma conta do servidor
export function openOnlineShop() {
  if (!online.me) return; openPanel('⚒️ Mercado de Valdória', b => {
    const me = online.me, cat = online.cat, tabs = mkEl('div', 'on-tabs'); for (const [k, n] of [['buy', 'Comprar'], ['sell', 'Vender'], ['back', `Recomprar${me.sold?.length ? ` (${me.sold.length})` : ''}`]]) tabs.append(mkBtn(n, () => { shopTab = k; redrawPanel(); }, shopTab === k ? 'on' : '')); b.append(mkEl('p', 'on-sum', `🪙 ${me.gold} de ouro`), tabs);
    const line = (row, btn) => { const i = cat.items[row[1]], r = withEnc(itemRow(i, row[2], btn), row[3]), p = itemPic(i, me, `it-pic small r${i.rar}`); r.prepend(p); r.classList.add('it-line'); return r; };
    if (shopTab === 'buy') {
      const pots = mkEl('div', 'on-pots'); pots.append(mkBtn(`🧪 Vida · ${potCost(0)} 🪙 (${me.pots[0]})`, () => online.act('Buy', 'hp')), mkBtn(`💧 Mana · ${potCost(1)} 🪙 (${me.pots[1]})`, () => online.act('Buy', 'mp'))); b.append(pots, filters(shopKind, k => { shopKind = k; }));
      const list = Object.values(cat.items).filter(i => i.rar <= 2 && (!shopKind || i.slot === shopKind)).map(i => ({ i, row: ['', i.id, 0, []], g: gain(me, ['', i.id, 0, []], cat) })).sort((x, y) => (y.g > .4 && y.i.lv <= me.lv) - (x.g > .4 && x.i.lv <= me.lv) || x.i.lv - y.i.lv); // o que melhora o seu herói vem primeiro
      for (const { i, row, g } of list) { const e = mkBtn(`${i.price * 2} 🪙`, () => online.act('Buy', i.id)); e.disabled = me.gold < i.price * 2; const r = line(row, e); r.querySelector('.on-it').append(me.lv < i.lv ? mkEl('small', 'on-down', `Você usa no nível ${i.lv}`) : g > .4 ? mkEl('small', 'on-up', `▲ ${g} que o vestido`) : ''); b.append(r); }
    } else if (shopTab === 'sell') {
      bagTools(b); if (!me.bag.length) b.append(mkEl('p', 'on-empty', 'Sua mochila está vazia.')); for (const row of sortBag(me.bag, cat).reverse()) { const i = cat.items[row[1]], x = mkBtn(row[6] ? '🔒' : `${sellGold(i, row[2])} 🪙`, () => online.act('Sell', row[0])); x.disabled = !!row[6]; const r = line(row, x); r.querySelector('.on-it').append(gainTag(row)); b.append(r); }
    } else { b.append(mkEl('p', 'on-empty', 'Vendeu sem querer? As últimas 8 peças voltam pelo mesmo preço, até você sair do jogo.')); for (const s of me.sold || []) { const x = mkBtn(`${s[4]} 🪙`, () => act('buyback', s[0])); x.disabled = me.gold < s[4]; b.append(line(s, x)); } if (!me.sold?.length) b.append(mkEl('p', 'on-empty', 'Nada para recomprar.')); }
  });
}

// ---------- coleção ----------
export function openAlbum() {
  if (!online.me) return; openPanel('📚 Coleção', b => {
    const me = online.me, cat = online.cat, own = new Set(me.ward), items = Object.values(cat.items), at = cat.album || [], got = at.filter(n => own.size >= n).length, next = at[got]; b.parentElement.classList.add('on-bagbox');
    b.append(mkEl('p', 'on-sum', `${own.size} de ${items.length} peças · bônus de +${got}% de vida, ataque e defesa`)); const bar = mkEl('span', 'on-jobbar'), f = mkEl('i'); f.style.width = `${Math.min(100, own.size / (at[at.length - 1] || items.length) * 100)}%`; bar.append(f); b.append(bar, mkEl('p', 'on-empty', next ? `Faltam ${next - own.size} para o próximo marco. Toda peça que já passou pela sua mão conta para sempre, mesmo vendida.` : 'Todos os marcos cumpridos. Que coleção!'));
    for (const s of SLOTS) { const list = items.filter(i => i.slot === s).sort((x, y) => x.lv - y.lv), g = mkEl('div', 'it-grid'); b.append(mkEl('h4', '', `${tr(SLOT_NAME[s])} · ${list.filter(i => own.has(i.id)).length}/${list.length}`)); for (const i of list) { const has = own.has(i.id), c = mkEl('div', `it al r${i.rar}${has ? '' : ' miss'}`), p = itemPic(i, me);  c.append(p, mkEl('small', '', has ? tr(i.name) : `Nv ${i.lv}`)); g.append(c); } b.append(g); }
  });
}

// ---------- achado raro ----------
const waiting = []; let shown = 0;
export function lootFound(id) {
  const i = online.cat?.items[id]; if (!i) return; feed(`Você obteve ${i.icon} ${tr(i.name)}`); if (i.rar < 3) { sound.pickup(); return; }
  sound.perk(); if (i.rar >= 4) later(.25, () => sound.win()); const p = V(player.x, groundY(player.x, player.z), player.z), c = new THREE.Color(RAR[i.rar]), col = [c.r * 2.4, c.g * 2.4, c.b * 2.4]; beam(p, col.map(v => v * .35), i.rar >= 4 ? 24 : 14, 1.6, i.rar >= 4 ? .32 : .18); shockRing(p, col, .5, i.rar >= 4 ? 6 : 3.4, .7, .3); decal('rune', p, i.rar >= 4 ? 3 : 2, 1.8, RAR[i.rar]); waiting.push(i); if (!shown) nextLoot();
}
function nextLoot() {
  const i = waiting.shift(); shown = i ? 1 : 0; if (!i || !online.me) { shown = 0; return; } document.getElementById('onloot')?.remove(); const c = mkEl('div', `on-loot r${i.rar}`), p = itemPic(i, online.me), t = mkEl('div', ''); c.id = 'onloot';  t.append(mkEl('small', '', tr(RARITY_NAME[i.rar])), mkEl('b', '', tr(i.name)), mkEl('small', '', itemStat(i))); c.append(p, t); document.body.append(c); setTimeout(() => { c.remove(); nextLoot(); }, i.rar >= 4 ? 4200 : 3000);
}
