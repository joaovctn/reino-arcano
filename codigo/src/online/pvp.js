// v171: PvP equilibrado na tela. Placar da temporada, balanço medido e o aviso de poder nivelado. Quem conta tudo é o servidor (Zone.Arena.cs, WorldData.Pvp.cs).
// @imports-begin
import { online } from './state.js';
import { CLS_LABEL, LEAGUES, SEASON, balView, boardView, repeatNote } from './season_calc.js';
import { feed, mkBtn, mkEl, openPanel, redrawPanel } from './ui.js';
import { armById } from '../meta/arms_calc.js';
import { tr } from '../ui/i18n.js';
import { openArena } from './realm.js';
// @imports-end
// Nada daqui fica na tela durante a luta: são dois painéis que se abrem pela Arena, e uma linha no registro quando a partida começa.
const clsIcon = c => ({ mage: '🧙', warrior: '⚔️', archer: '🏹', dark_mage: '💀' })[c] || '⚔️', MEDAL = ['🥇', '🥈', '🥉'];
let board = null, bal = null, leveled = 0;
const act = (...a) => online.act('Act', 'arena', a), P = () => online.cat?.pvp || SEASON, divs = () => online.cat?.pvp?.div || LEAGUES;
const line = (title, sub, cls = '') => { const r = mkEl('div', 'on-item' + (cls ? ' ' + cls : '')), t = mkEl('div', 'on-it'); t.append(mkEl('b', '', title)); if (sub) t.append(mkEl('small', '', sub)); r.append(t); return r; };
const divOf = id => divs().find(d => d[3] === id) || divs()[1], armName = (cls, id) => { const a = armById(cls, id); return `${a.icon || clsIcon(cls)} ${tr(a.label || id)}`; };
/** O que o servidor manda: "leveled" ao entrar numa partida, "top" e "bal" quando um painel pede. */
export function onPvp(what, a, b, c, d) {
  if (what === 'leveled') {
    leveled = a | 0; feed(innerWidth < 700 ? `⚖️ ${tr('Poder nivelado')}` : `⚖️ ${tr('Poder nivelado')}: ${tr('aqui nível e equipamento não contam. Valem a classe, a arma, os caminhos e as variações que você escolheu.')}`); // v172: em tela estreita (em pé) a frase inteira tomava 8 linhas do registro; a explicação completa está no painel da Arena
    if (b === 0) feed(`🤝 ${tr('Vocês já se enfrentaram demais hoje: esta partida não vale pontos.')}`); else if (b > 0 && b < 1) feed(`🤝 ${tr('Luta repetida contra o mesmo adversário: hoje ela vale metade dos pontos.')}`);
  } else if (what === 'top') { board = boardView(a, b, c); board.pod = d || []; redrawPanel(); } else if (what === 'bal') { bal = balView(a, b, c, d); redrawPanel(); }
}
/** "⚔️ Rodada 1" ganha o aviso curto na primeira rodada; depois disso a tela de luta fica como sempre foi. */
export const leveledNote = round => round === 1 && leveled ? ` · ⚖️ ${tr('poder nivelado')}` : '';
export function openSeason() {
  if (!online.me) return; board = null; act('top'); openPanel('🏆 Placar da temporada', b => {
    if (!board) { b.append(mkEl('p', 'on-empty', 'Carregando…')); return; } const me = board.me, d = divOf(me.div), need = Math.max(0, P().min - me.played);
    b.append(mkEl('p', 'on-sum', `Temporada ${board.season || 1} · acaba em ${board.left} dia(s)`), mkEl('p', 'on-empty', 'Cada temporada dura 28 dias. No fim, quem lutou o bastante leva o título da liga em que terminou (só aparência) e todos voltam para perto de 1000 pontos.'));
    b.append(line(`${d[1]} ${tr('Liga')} ${tr(d[2])} · ${me.elo} ${tr('pontos')}`, me.played ? `${me.pos ? `${me.pos}º ${tr('no placar')}` : tr('ainda fora do placar')} · ${me.w} ${tr('vitórias')} · ${me.l} ${tr('derrotas')}${need ? ` · ${tr('faltam')} ${need} ${tr('lutas para valer o título')}` : ''}` : tr('Você ainda não lutou nesta temporada.'), 'on-mine'));
    if (board.pod.length) b.append(mkEl('p', 'on-sum', `👑 ${tr('Pódio da última temporada')}: ${board.pod.map(q => `${MEDAL[q[0] - 1]} ${q[1]}`).join('  ')}`));
    b.append(mkEl('h4', '', 'Os melhores da temporada')); if (!board.top.length) b.append(mkEl('p', 'on-empty', 'Ninguém lutou nesta temporada ainda.'));
    for (const r of board.top) { const q = divOf(r.div); b.append(line(`${MEDAL[r.pos - 1] || r.pos + 'º'} ${clsIcon(r.cls)} ${r.name}`, `${q[1]} ${tr(q[2])} · ${r.elo} ${tr('pontos')} · ${r.w} ${tr('vitórias')} · ${r.l} ${tr('derrotas')}`, r.me ? 'on-mine' : '')); }
    b.append(mkEl('h4', '', 'Ligas')); b.append(mkEl('p', 'on-empty', divs().map(q => `${q[1]} ${tr(q[2])} ${q[0]}+`).join('  ·  ')));
    const rp = repeatNote(P()); b.append(mkEl('p', 'on-empty', `Só vale ponto luta contra outro jogador. Contra o mesmo adversário valem as ${rp.total} primeiras lutas do dia (as ${rp.half} últimas pela metade). Sair no meio conta como derrota.`));
    b.append(mkBtn('⚖️ Balanço da temporada', openBalance), mkBtn('⬅️ Arena', openArena));
  });
}
export function openBalance() {
  if (!online.me) return; bal = null; act('bal'); openPanel('⚖️ Balanço da temporada', b => {
    if (!bal) { b.append(mkEl('p', 'on-empty', 'Carregando…')); return; } const few = n => `${tr('poucos dados')} (${n}/${bal.min})`;
    b.append(mkEl('p', 'on-sum', `Partidas 1 contra 1 que valeram ponto: ${bal.total} · a temporada acaba em ${bal.left} dia(s)`), mkEl('p', 'on-empty', `Dentro da arena o poder é nivelado, então aqui aparece quanto cada classe vence de verdade. A taxa só aparece com ${bal.min} partidas ou mais.`));
    b.append(mkEl('h4', '', 'Vitórias por classe')); for (const c of bal.cls) b.append(line(`${clsIcon(c.id)} ${tr(CLS_LABEL[c.id] || c.id)}`, c.pct ? `${c.pct} ${tr('de vitórias')} · ${c.n} ${tr('partidas contra outras classes')}` : few(c.n)));
    b.append(mkEl('h4', '', 'Confrontos')); if (!bal.pairs.length) b.append(mkEl('p', 'on-empty', 'Nenhuma partida contada nesta temporada ainda.'));
    for (const p of bal.pairs) b.append(line(`${clsIcon(p.a)} ${tr(CLS_LABEL[p.a] || p.a)} × ${clsIcon(p.b)} ${tr(CLS_LABEL[p.b] || p.b)}`, p.need ? few(p.n) : `${p.mirror ? '' : `${p.pct} × ${p.rest} · `}${p.n} ${tr('partidas')} · ${p.secs} s ${tr('em média')}${p.dmg ? ` · ${tr('vidas tiradas')} ${p.dmg[0]} × ${p.dmg[1]}` : ''}${p.cc ? ` · ${tr('controle')} ${p.cc[0]} s × ${p.cc[1]} s` : ''}`));
    if (bal.arms.length) { b.append(mkEl('h4', '', 'Por tipo de arma')); for (const a of bal.arms) b.append(line(armName(a.cls, a.id), a.pct ? `${a.pct} ${tr('de vitórias')} · ${a.n} ${tr('partidas')}` : few(a.n))); }
    b.append(mkBtn('🏆 Placar da temporada', openSeason), mkBtn('⬅️ Arena', openArena));
  });
}
