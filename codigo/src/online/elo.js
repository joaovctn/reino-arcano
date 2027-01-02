// Elo da dupla: enche lutando junto (o servidor conta, Zone.Bond.cs). Cheio nos dois e a até 14 m, um toque dispara a técnica conjunta do par de classes.
// @imports-begin
import { online } from './state.js';
import { tr } from '../ui/i18n.js';
import { MOBILE } from '../config.js';
import { S, player } from '../state.js';
import { sound } from '../core/audio.js';
import { feed } from './ui.js';
import { V, distXZ } from '../core/util.js';
import { groundY } from '../world/buildings.js';
import { drawBond } from './react.js';
import { banner, popNumber } from '../ui/hud.js';
// @imports-end
// Mora no mesmo lugar do botão de levantar: os dois nunca aparecem juntos (levantar tem a vez).
export const BOND_NAMES = { aco: 'MURALHA DE AÇO', chuva: 'CHUVA SOBRE O ESCUDO', tempestade: 'LÂMINA TEMPESTADE', abismo: 'CAVALEIRO DO ABISMO', ceu: 'CÉU DE FLECHAS', cometa: 'FLECHA COMETA', cacada: 'CAÇADA SOMBRIA', convergencia: 'CONVERGÊNCIA', eclipse: 'ECLIPSE ARCANO', pacto: 'PACTO DE SANGUE' };
const KEY = 'KeyR'; let btn = null, v = 0, mate = 0, mateName = '', pair = '', lifting = false, told = false;
const ready = () => v >= 100 && mate > 0;
function fire() { if (ready() && !lifting && !online.dead) online.act('Act', 'elo', []); }
function make() {
  btn = document.createElement('button'); btn.id = 'bondbtn'; btn.hidden = true; document.body.append(btn);
  btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); fire(); }); btn.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => { if (e.code === KEY && !e.repeat && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) fire(); });
}
function paint() {
  if (!btn) make(); const on = ready(); btn.classList.toggle('on', on); btn.style.setProperty('--f', Math.min(100, v) + '%');
  btn.textContent = on ? `🔗 ${tr(BOND_NAMES[pair] || 'TÉCNICA CONJUNTA')}${MOBILE ? '' : ' · ' + tr('tecla R')}` : v >= 100 ? `🔗 ${tr('Elo cheio')}` : `🔗 ${v}%`;
}
/** A cada quadro: some quando o botão de levantar está na tela, no duelo, morto ou com o menu aberto. */
export function eloFrame(liftShown) { lifting = liftShown; if (!btn && v <= 0) return; if (!btn) make(); btn.hidden = v <= 0 || liftShown || online.dead || !!online.arena || !!online.vale || S.paused; }
// o que o servidor conta
export function eloEvent(k, a, b, c, d, e) {
  if (k === 'bond') { const was = ready(); v = a | 0; mate = b | 0; mateName = c || ''; pair = d || ''; paint(); if (ready() && !was) { sound.shield?.(); if (!told) { told = true; feed(`🔗 ${tr('Elo cheio com')} ${mateName}: ${tr('toque no botão do elo para a técnica conjunta')}`); } } }
  else if (k === 'elo') { const p = V(b, groundY(b, c), c); if (distXZ(p, player) > 70) return; drawBond(a, p); const mine = d === online.pid || e === online.pid; S.shake = Math.max(S.shake, mine ? .7 : .4); sound.shockwave?.(); if (mine) banner(`🔗 ${tr(BOND_NAMES[a] || a)}`, 2.4); else popNumber(p.clone().setY(p.y + 3), `🔗 ${tr(BOND_NAMES[a] || a)}!`, '#fde047'); }
  else if (k === 'duo' && a) { popNumber(a.pos.clone().add(V(0, a.height + 2, 0)), `🔗 ${tr('GOLPE COMBINADO')}!`, '#fde047'); if (b === online.pid || c === online.pid) S.shake = Math.max(S.shake, .3); }
}
export function clearElo() { v = 0; mate = 0; mateName = ''; pair = ''; lifting = false; if (btn) { btn.hidden = true; btn.classList.remove('on'); } }
export const eloState = () => ({ v, mate, pair, ready: ready(), shown: !!btn && !btn.hidden, text: btn?.textContent || '' });
