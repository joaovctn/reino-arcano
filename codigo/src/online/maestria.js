// v168: tela "Maestria" — todos os tipos de arma da minha classe lado a lado (o que está na mão em destaque), a barra de cada um,
// @imports-begin
import { online } from './state.js';
import { lang, tr } from '../ui/i18n.js';
import { skillName } from './world.js';
import { feed, mkBtn, mkEl, openPanel, redrawPanel, traitChip } from './ui.js';
import { mstCards, mstOn, mstPending, mstUpText } from './maestria_calc.js';
import { armById } from '../meta/arms_calc.js';
import { banner } from '../ui/hud.js';
import { sound } from '../core/audio.js';
import { SPELL } from '../magic/spells.js';
import { modTrait } from './feel_calc.js';
// @imports-end
// o próximo marco e as variações escolhidas. Só desenha o que o servidor mandou e pede a escolha por act(): Zone.Maestria.cs confere.
const act = (...a) => online.act('Act', 'mst', a.map(String));
let sure = '', rowX = 0;
// o Mago usa os feitiços do jogo (SPELL), como a árvore de habilidades; skillName não conhece todos (escudo, horizonte)
const techName = id => { const s = online.me?.cls === 'mage' ? SPELL[id] : null; if (s) return `${s.icon} ${tr(s.name)}`; const n = skillName(id), i = n.indexOf(' '); return i > 0 ? `${n.slice(0, i)} ${tr(n.slice(i + 1))}` : tr(n); }; // o nome vai para a tradução SEM o ícone na frente ("🗡️ Corte Pesado" inteiro não acha entrada)
const nextLine = n => !n ? '🏆 ' + tr('Todos os marcos alcançados') : n.choice ? `${tr('Próximo marco')}: ${tr('Nv')} ${n.at} · ${tr('escolha de variação')} (${techName(n.skill)})` : `${tr('Próximo marco')}: ${tr('Nv')} ${n.at} · ${tr(n.text)}`;
function card(c, me, cat) {
  const d = mkEl('div', `mst-card${c.cur ? ' on' : ''}${c.locked ? ' shut' : ''}${c.armor ? ' arm' : ''}`), h = mkEl('div', 'mst-h'), bar = mkEl('div', 'mst-bar'), fill = mkEl('u'); d.dataset.t = c.id;
  h.append(mkEl('i', '', c.icon), mkEl('b', '', c.label), mkEl('em', '', `${tr('Nv')} ${c.lv}`)); fill.style.width = Math.round(c.pct * 100) + '%'; bar.append(fill);
  d.append(h); if (c.cur) d.append(mkEl('span', 'mst-tag', 'Em uso')); else if (c.armor) d.append(mkEl('span', 'mst-tag' + (c.on ? '' : ' off'), `${c.worn}/${cat.mst.armorMin} ${tr('peças vestidas')}`)); else if (c.locked) d.append(mkEl('span', 'mst-tag off', `🔒 ${tr('Nível')} ${c.locked}`));
  d.append(bar, mkEl('small', 'mst-n', c.top ? tr('Nível máximo') : `${c.into} / ${c.need} ${tr('pontos')}`), mkEl('p', 'mst-next', nextLine(c.next)));
  if (c.owned.length) d.append(mkEl('small', 'mst-own', `✦ ${c.owned.map(([k, v]) => `${lang.cur === 'en' ? v : v.replace('.', ',')} ${tr(k)}`).join(' · ')}`));
  if (c.armor) { d.append(mkEl('small', 'mst-note', `${tr('Treina junto com a arma enquanto você veste')} ${cat.mst.armorMin} ${tr('peças ou mais (peito, luvas, capa, calça, botas).')}`)); return d; }
  for (const k of c.choices) {
    const box = mkEl('div', `mst-ch${k.open ? '' : ' shut'}${k.open && !k.picked ? ' wait' : ''}`), two = mkEl('div', 'mst-two'); box.append(mkEl('b', 'mst-cht', `${k.open ? '' : '🔒 '}${tr('Nv')} ${k.at} · ${techName(k.skill)}`));
    for (const o of k.opts) {
      const id = `${c.id}:${k.at}:${o.key}`, is = k.picked === o.key, swap = !!k.picked && !is, x = mkBtn('', () => { if (swap && sure !== id) { sure = id; redrawPanel(); return; } sure = ''; act('pick', c.id, k.at, o.key); }, `mst-opt${is ? ' on' : ''}`);
      x.append(mkEl('b', '', `${is ? '✔' : o.key === 'a' ? '◆' : '◇'} ${tr(o.name)}`), mkEl('small', '', o.text)); { const t = modTrait(o.id); if (t) x.append(traitChip(t)); } /* v173: o que esta variação muda no DESENHO da técnica */ if (swap && k.open) x.append(mkEl('span', '', sure === id ? 'Toque de novo para confirmar' : `${tr('Trocar por')} ${cat.mst.swap} 🪙`));
      x.disabled = !k.open || is || swap && me.gold < cat.mst.swap; two.append(x);
    }
    box.append(two); d.append(box);
  }
  return d;
}
export function openMaestria() {
  const cat = online.cat; if (!online.me || !mstOn(cat)) return; sure = ''; rowX = 0; openPanel('⚜️ Maestria', b => {
    b.parentNode.classList.add('on-mst'); const me = online.me, m = cat.mst, left = mstPending(me, cat);
    b.append(mkEl('p', 'on-empty', `${tr('Lutar com um tipo de arma treina aquele tipo. Monstro cinza não rende; no seu nível rende')} ${m.kill[2]} ${tr('pontos, perigoso rende mais e chefe vale')} ×${m.boss}.${m.arena ? ` ${tr('Vitória paga na arena rende')} ${m.arena} ${tr('pontos')}.` : ''}`));
    b.append(mkEl('p', 'on-empty', `${tr('Nos níveis')} ${m.choiceAt.join(', ')} ${tr('você escolhe uma variação de uma técnica: a primeira escolha é de graça, trocar custa')} ${m.swap} 🪙. ${tr('Na arena e no Vale os bônus de número não valem; as variações valem.')}`));
    if (left) b.append(mkEl('p', 'on-sum mst-left', left === 1 ? '⚜️ 1 variação esperando a sua escolha' : `⚜️ ${left} ${tr('variações esperando a sua escolha')}`));
    const row = mkEl('div', 'mst-row'); for (const c of mstCards(me, cat)) row.append(card(c, me, cat)); b.append(row); row.scrollLeft = rowX; row.onscroll = () => { rowX = row.scrollLeft; }; /* redesenhar (chegou ponto, escolhi) não devolve a fila ao começo */
  });
}
// subiu de maestria (evento "mst" do servidor): aviso curto; num marco com escolha, aviso demorado, som e o número dourado no botão ✨
export function mstEvent(track, lv, pick) {
  const cat = online.cat, me = online.me; if (!me || !mstOn(cat)) return; const name = track === cat.mst.armor ? tr('Armadura') : tr(armById(me.cls, track).label), up = mstUpText(track, lv, cat);
  if (pick) { const t = `⚜️ ${tr('Maestria')} ${lv} · ${name} — ${tr('escolha uma variação em ✨ Maestria')}`; banner(t, 7); feed(t); sound.perk(); } // o aviso da tela é um só e outro pode passar por cima: a linha no registro e o número no ✨ ficam
  else banner(`⚜️ ${name} · ${tr('maestria')} ${lv}${up ? ` · ${tr(up)}` : ''}`, up ? 3.2 : 2.2);
  redrawPanel();
}
