// História de classe com escolha: o quadro no Capitão Varek, a linha na tela, a estrela e o final.
// @imports-begin
import { closePanel, mkBtn, mkEl, redrawPanel } from './ui.js';
import { online } from './state.js';
import { tr } from '../ui/i18n.js';
import { onlineGoal } from '../meta/quest_path_calc.js';
import { player } from '../state.js';
import { sound } from '../core/audio.js';
import { banner } from '../ui/hud.js';
// @imports-end
const KEY = 'reino-segue-historia'; let follow = false; try { follow = localStorage.getItem(KEY) === '1'; } catch { /* sem armazenamento: começa desligado */ }
const setFollow = v => { follow = v; try { localStorage.setItem(KEY, v ? '1' : ''); } catch { /* vale até fechar */ } redrawPanel(); };
const VAREK = { x: 10, z: -8 }, act = (...a) => online.act('Act', 'tale', a);
const waiting = t => t.step === 3 || t.step === 4 && t.n >= t.count;
// para onde a estrela aponta quando a pessoa pediu para seguir a história em vez da missão principal
export function taleGoal() {
  const t = online.me?.tale; if (!follow || !t || t.step < 1 || t.step > 4) return null; if (waiting(t)) return { ...VAREK, text: `📖 ${tr('Fale com o Capitão Varek')}` };
  if (t.goal.startsWith('go:')) { const [x, z] = t.goal.slice(3).split(',').map(Number); return { x, z, text: `📖 ${tr(t.now)}` }; }
  const [k] = t.goal.split(':'); if (k === 'skill' || k === 'job') return null; const g = onlineGoal({ id: '', mob: t.goal, n: t.n, count: t.count }, online.cat, { me: player, lv: 99, titan: online.titan, free: i => !(online.nd || []).includes(i), minute: new Date().getUTCMinutes(), bossUp: () => true }); return g ? { ...g, text: `📖 ${tr(t.now)}` } : null;
}
export function taleLine() { const t = online.me?.tale; if (!t || t.step < 1 || t.step > 4) return ''; return waiting(t) ? `📖 ${tr(t.name)}: ${tr('volte ao Capitão Varek')}` : `📖 ${tr(t.now)}${t.count > 1 ? `: ${t.n} / ${t.count}` : ''}`; }
export function drawTale(b) {
  const me = online.me, t = me?.tale; if (!t) return; b.append(mkEl('h4', '', `📖 ${tr(t.name)}`));
  if (t.step === 5) { b.append(mkEl('p', 'on-end', t.end)); return; } if (t.step === 0) { const x = mkBtn(me.lv >= t.lv ? 'Ouvir a história' : `Começa no nível ${t.lv}`, () => act(), 'on-main'); x.disabled = me.lv < t.lv; b.append(mkEl('p', '', t.intro), x); return; }
  if (t.step === 3) {
    const row = mkEl('div', 'on-paths'); for (const [k, [name, text]] of [['a', t.a], ['b', t.b]]) { const x = mkBtn('', () => { if (x.dataset.sure) act(k); else { x.dataset.sure = 1; x.append(mkEl('small', 'on-perk', 'Toque de novo para confirmar. Não dá para voltar atrás.')); } }, 'on-path'); x.append(mkEl('b', '', name), mkEl('small', '', text)); row.append(x); }
    b.append(mkEl('p', '', t.ask), row); return;
  }
  b.append(mkEl('p', '', t.intro), mkEl('p', 'on-sum', taleLine())); if (waiting(t)) b.append(mkBtn('Ouvir o final', () => act(), 'on-main')); else b.append(mkBtn(follow ? '⭐ A estrela segue a história' : '☆ Fazer a estrela seguir a história', () => setFollow(!follow)));
}
export function onTale(what, a, b) {
  if (what === 'end') { closePanel(); const o = mkEl('div', 'on-ov'), c = mkEl('div', 'on-box on-tale'); o.id = 'taleend'; c.append(mkEl('small', '', '📖 Fim da história'), mkEl('h2', '', a), mkEl('p', '', b), mkEl('span', 'on-sum', '+6000 XP · +2000 🪙 · +20 ✨'), mkBtn('Continuar', () => o.remove(), 'on-main')); o.append(c); document.body.append(o); if (document.pointerLockElement) document.exitPointerLock(); sound.win(); return; }
  sound.perk(); if (what === 'choice') banner('📖 A escolha é sua: volte ao Capitão Varek', 4); else if (what === 'ready') banner('📖 Volte ao Capitão Varek para ouvir o final', 4); else banner(`📖 ${tr(a)}`, 4);
}
