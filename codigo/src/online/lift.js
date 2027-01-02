// Levantar o parceiro caído: a até 4 m de quem caiu aparece o botão; segurar por 3 s levanta (quem conta o tempo é o servidor, Zone.Revive.cs).
// @imports-begin
import { online } from './state.js';
import { S } from '../state.js';
import { tr } from '../ui/i18n.js';
import { MOBILE } from '../config.js';
import { banner } from '../ui/hud.js';
import { sound } from '../core/audio.js';
// @imports-end
// Levar um golpe interrompe. Para quem caiu, a tela "Você caiu" mostra que alguém está chegando.
const KEY = 'KeyR'; let btn = null, target = null, holding = false, frac = 0;
function send(on) { if (!target && on) return; holding = on; online.act('Act', 'lift', [String(target?.id ?? 0), on ? '1' : '0']); if (!on) paint(0); }
function paint(f) { frac = f; if (btn) btn.style.setProperty('--f', Math.round(f * 100) + '%'); }
function make() {
  btn = document.createElement('button'); btn.id = 'liftbtn'; btn.hidden = true; document.body.append(btn);
  btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); send(true); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(k, () => { if (holding) send(false); });
  btn.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => { if (e.code === KEY && !e.repeat && target && !holding && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) send(true); }); addEventListener('keyup', e => { if (e.code === KEY && holding) send(false); });
}
/** A cada quadro: quem é o caído mais perto (ou null). o: { id, name } */
export function liftNear(o) {
  if (!btn) make(); const show = !!o && !online.dead && !online.arena && !online.vale && !S.paused;
  if ((o?.id ?? 0) !== (target?.id ?? 0) || !show) { if (holding) send(false); target = show ? o : null; if (target) btn.textContent = tr('🤝 Levantar') + ' ' + target.name + (MOBILE ? '' : ' · ' + tr('segure R')); }
  btn.hidden = !show;
}
// o que o servidor conta
export function liftEvent(k, a, b) {
  if (k === 'lift') { paint(a ? b : 0); if (!a) holding = false; }
  else if (k === 'lifted') { const box = document.querySelector('#ondeath .on-box'); if (!box) return; let l = document.getElementById('onlifted'); if (!l) { l = document.createElement('p'); l.id = 'onlifted'; box.prepend(l); } l.hidden = b < 0; l.textContent = `🤝 ${a} ${tr('está levantando você')} · ${Math.round(Math.max(0, b) * 100)}%`; l.style.setProperty('--f', Math.round(Math.max(0, b) * 100) + '%'); }
  else if (k === 'up') { document.getElementById('ondeath')?.remove(); banner(`🤝 ${a} ${tr('levantou você')}`, 2.6); sound.shield(); }
}
export function clearLift() { target = null; holding = false; paint(0); if (btn) btn.hidden = true; }
export const liftState = () => ({ target: target?.id || 0, holding, frac, shown: !!btn && !btn.hidden });
