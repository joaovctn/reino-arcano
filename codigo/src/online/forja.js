// v169: a Forja ganhou o conserto ("Consertar tudo", um toque, com o custo escrito) e as receitas de topo, com o que falta e ONDE conseguir.
// @imports-begin
import { online } from './state.js';
import { player } from '../state.js';
import { brokenAll, durOf, durState, fixBill, fixHead, fixText, forjaOn, titanCoreLv, topRows, topShown, whereParts, wornState } from './forja_calc.js';
import { feed, itemRow, mkBtn, mkEl, redrawPanel } from './ui.js';
import { tr } from '../ui/i18n.js';
import { matsLine } from './craft.js';
import { banner } from '../ui/hud.js';
import { sound } from '../core/audio.js';
// @imports-end
// Só desenha o que o servidor mandou (catálogo "forja", me.dur, me.fix) e pede por act(): quem confere material, ouro e distância é Zone.Forja.cs.
const act = (what, ...a) => online.act('Act', what, a.map(String)), atShop = () => online.me.inst === 0 && Math.hypot(player.x, player.z) <= 26;
let tab = 'top', showAll = false, opened = null;

function repairBox(b) {
  const me = online.me, cat = online.cat, bill = fixBill(me, cat), w = wornState(me, cat), box = mkEl('div', `fj-fix${w.broke ? ' broke' : w.low ? ' low' : ''}`), d = cat.forja.dur, t = mkEl('div', 'on-it');
  if (!bill.n) t.append(mkEl('b', '', '🔧 Equipamento inteiro'));
  else { const h = fixHead(bill.n, { broke: brokenAll(me) }); t.append(mkEl('b', '', h.broke ? `💥 ${h.broke} ${tr(h.broke === 1 ? 'peça quebrada' : 'peças quebradas')}${h.worn ? ` · ${h.worn} ${tr(h.worn === 1 ? 'peça gasta' : 'peças gastas')}` : ''}` : `🔧 ${h.worn} ${tr(h.worn === 1 ? 'peça gasta' : 'peças gastas')}${w.worst < 100 ? ` · ${tr('a pior está em')} ${w.worst}%` : ''}`)); }
  t.append(mkEl('small', '', `${tr('Morrer gasta')} ${Math.round(d.death / d.max * 100)}% ${tr('de cada peça vestida. Peça quebrada continua vestida, mas vale metade até consertar.')} ${tr('Abaixo do nível')} ${d.freeLv}${tr(', na arena e no Vale nada gasta.')}`));
  box.append(t);
  if (bill.n) {
    const far = !atShop(), x = mkBtn(`🔧 ${tr('Consertar tudo')} · ${fixText(bill)}`, () => act('repair'), bill.ok && !far ? 'on-main fj-fixbtn' : 'fj-fixbtn'); x.disabled = far; box.append(x);
    if (far) t.append(mkEl('small', 'fj-warn', 'O ferreiro fica na praça de Valdória.')); else if (bill.poor) t.append(mkEl('small', 'fj-warn', 'O ouro não dá para tudo: o ferreiro conserta primeiro as peças vestidas mais gastas.'));
    else if (bill.lack.length) t.append(mkEl('small', 'fj-warn', `${tr('Peça de topo pede material da região dela no conserto. Falta')}: ${bill.lack.map(m => `${m.n - m.have} ${m.icon} ${tr(m.name)}`).join(', ')}`));
  }
  b.append(box);
}
function whereBox(c) {
  const box = mkEl('div', 'fj-where'); box.append(mkEl('b', '', `${c.icon} ${tr(c.name)} · ${c.miss > 0 ? tr(`falta ${c.miss}`) : tr('pronto')}${c.risk ? ` · ⚠️ ${tr('só em terra de risco')}` : ''}`));
  for (const w of c.where) { const [sym, name, lv, place] = whereParts(w), l = mkEl('small', '', `${sym} ${[name.startsWith('Chefe: ') ? `${tr('Chefe')}: ${tr(name.slice(7))}` : tr(name), tr(lv), tr(place)].filter(Boolean).join(' · ')}`); l.style.color = w.color; box.append(l); }
  if (c.id === 'nucleo_tita' && titanCoreLv(online.cat)) box.append(mkEl('small', 'fj-warn', `${tr('Só cai quando o Titã nasce no nível')} ${titanCoreLv(online.cat)} ${tr('ou mais (ele acompanha o nível de quem está no reino).')}`));
  if (c.risk) box.append(mkEl('small', 'fj-warn', 'Só cai lá dentro, com a incursão aberta. O que você apanha lá fica em risco até sair a pé ou guardar na sua fogueira.'));
  return box;
}
function recipeCard(r, me) {
  const card = mkEl('div', `fj-rec${r.ok ? ' ok' : ''}${r.far ? ' far' : ''}`), x = mkBtn(r.ok ? 'Fazer' : r.lacks ? 'Falta material' : 'Falta ouro', () => act('craft', r.id), r.ok ? 'on-main' : ''); x.disabled = !r.ok; card.dataset.r = r.id;
  const row = itemRow(r.item, 0, x), chips = mkEl('div', 'fj-chips'); if (r.far) row.firstChild.append(mkEl('small', 'fj-warn', `${tr('Você veste no nível')} ${r.item.lv}`));
  for (const c of r.cost) chips.append(mkEl('span', c.miss ? 'no' : 'ok', `${c.icon} ${c.have}/${c.need}`)); chips.append(mkEl('span', r.poor ? 'no' : 'ok', `🪙 ${r.gold}`));
  const open = opened === r.id, more = mkBtn(open ? '▴ Fechar' : '📍 Onde conseguir', () => { opened = open ? '' : r.id; redrawPanel(); }, 'fj-more'); chips.append(more); card.append(row, chips);
  if (open) { const list = mkEl('div', 'fj-wheres'); for (const c of r.cost) list.append(whereBox(c)); card.append(list); }
  return card;
}
function topTab(b) {
  const me = online.me, cat = online.cat, f = cat.forja, rows = topRows(me, cat), shown = topShown(rows, me.lv, showAll); if (opened === null) opened = shown.find(r => !r.ok && !r.far)?.id || shown.find(r => !r.ok)?.id || '';
  b.append(mkEl('p', 'on-empty', `${tr('A arma e a couraça mais fortes de cada região, do nível')} ${f.minLv} ${tr('em diante, não caem prontas: são feitas aqui. Cada uma pede material de duas regiões, o núcleo de um chefe e ouro.')}`));
  b.append(mkEl('p', 'on-empty', `${tr('Monstro comum deixa o material da região dele (cerca de 1 a cada')} ${Math.round(1 / f.chance)} ${tr('abates). O chefe sempre deixa o núcleo. Quem faz assina a peça.')}`));
  for (const r of shown) b.append(recipeCard(r, me));
  if (rows.length > shown.length || showAll) b.append(mkBtn(showAll ? 'Mostrar só as da minha faixa' : `${tr('Ver todas as receitas')} (${rows.length})`, () => { showAll = !showAll; redrawPanel(); }, 'fj-all'));
  b.append(mkEl('p', 'on-empty', `${matsLine(Object.keys(f.src))}  🪙 ${me.gold}`));
}
// chamado por openOnlineForge: desenha o conserto e as abas; devolve true quando a aba aberta é a das receitas (o resto da Forja não é desenhado)
export function forjaHead(b) {
  const cat = online.cat; if (!forjaOn(cat)) return false; b.parentNode.classList.add('on-fj'); repairBox(b);
  const tabs = mkEl('div', 'on-tabs'), n = topRows(online.me, cat).filter(r => r.ok).length;
  tabs.append(mkBtn(`🔨 ${tr('Receitas de topo')}${n ? ` (${n})` : ''}`, () => { tab = 'top'; redrawPanel(); }, tab === 'top' ? 'on' : ''), mkBtn('⚒️ Reforçar e encantar', () => { tab = 'plus'; redrawPanel(); }, tab === 'plus' ? 'on' : '')); b.append(tabs);
  if (tab !== 'top') return false; topTab(b); return true;
}
export const forjaOpenTop = () => { tab = 'top'; opened = null; };
// "dur" do servidor: uma peça vestida cruzou os 25% ou quebrou
export function durEvent(kind, id, pct) {
  const i = online.cat?.items?.[id]; if (!i) return; const name = `${i.icon} ${tr(i.name)}`;
  if (kind === 'broke') { const t = `💥 ${name} ${tr('quebrou: vale metade até consertar na Forja')}`; banner(t, 6); feed(t); sound.crumble?.(); } else { const t = `🔧 ${name}: ${tr('durabilidade em')} ${pct}%. ${tr('Conserte na Forja.')}`; banner(t, 4.5); feed(t); }
  redrawPanel();
}
export function repairEvent(n, gold, skip) {
  banner(`🔧 ${n} ${tr(n === 1 ? 'peça consertada' : 'peças consertadas')} · −${gold} 🪙`, 3); sound.shieldWall(); if (skip) feed(`🔧 ${skip} ${tr(skip === 1 ? 'peça ficou sem conserto: faltou ouro ou material' : 'peças ficaram sem conserto: faltou ouro ou material')}`); redrawPanel();
}
// ficha da peça na mochila: a linha de durabilidade (só aparece quando a peça está gasta)
/** v172: a mesma etiqueta a partir da % (anúncio do mercado, oferta de troca): "durabilidade N%", ou "QUEBRADA" em vermelho. Peça inteira: nada. */
export function wearTag(p) { if (p === undefined || p === null || p >= 100) return null; return mkEl('small', `it-dur ${durState(p, online.cat)}`, p <= 0 ? `💥 ${tr('QUEBRADA')} · ${tr('vale metade até consertar')}` : `🔧 ${tr('durabilidade')} ${p}%`); }
export const wearOn = (row, p) => { const t = wearTag(p); if (t) row.firstChild.append(t); return row; };
export function durTag(uid) { const me = online.me, p = durOf(me, uid); if (p >= 100) return null; return mkEl('small', `it-dur ${durState(p, online.cat)}`, p <= 0 ? `💥 ${tr('Quebrada: vale metade até consertar')}` : `🔧 ${tr('Durabilidade')} ${p}%`); }
// presente pelo correio: os materiais de monstro e os núcleos que eu carrego
export function giftMats(b, send) {
  const me = online.me, cat = online.cat; if (!forjaOn(cat)) return; const own = Object.keys(cat.forja.src).filter(k => me.mats?.[k] > 0); if (!own.length) return;
  b.append(mkEl('h4', '', 'Materiais'));
  for (const k of own) {
    const m = cat.mats[k], r = mkEl('div', 'on-item'), t = mkEl('div', 'on-it'), inp = mkEl('input', 'on-input fj-n'); inp.type = 'number'; inp.min = 1; inp.max = me.mats[k]; inp.value = me.mats[k]; inp.inputMode = 'numeric'; inp.onkeydown = e => e.stopPropagation();
    t.append(mkEl('b', '', `${m.icon} ${tr(m.name)} ×${me.mats[k]}`)); r.append(t, inp, mkBtn('Enviar', () => { const n = Math.floor(+inp.value); if (n > 0) send(`mat:${k}:${Math.min(n, me.mats[k])}`); })); b.append(r);
  }
}
