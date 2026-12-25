// Gestos do herói: só o corpo fala, sem efeito no combate. No mundo online o servidor repassa a quem está perto.
// @imports-begin
import { S, player, stats } from '../state.js';
import { mmoMount } from '../world/mmo_mounts.js';
import { heroMove } from '../magic/class_skills.js';
import { online } from '../online/state.js';
import { coop, sendEmote } from '../net/coop.js';
import { popNumber } from './hud.js';
import { V } from '../core/util.js';
import { groundY } from '../world/buildings.js';
// @imports-end
export const GESTURES = [
  { icon: '👋', text: 'Saudar', move: 'g_saudar', dur: 1.9 }, { icon: '🙌', text: 'Vitória', move: 'g_vitoria', dur: 2.2 }, { icon: '😈', text: 'Provocar', move: 'g_provocar', dur: 1.8 }, { icon: '🙇', text: 'Reverência', move: 'g_reverencia', dur: 2.2 },
  { icon: '👉', text: 'Apontar', move: 'g_apontar', dur: 1.8 }, { icon: '✊', text: 'Jurar', move: 'g_jurar', dur: 2.2 }, { icon: '🕯️', text: 'Luto', move: 'g_luto', dur: 3.2 }, { icon: '😄', text: 'Rir', move: 'g_rir', dur: 2 }
];
let menu = null, nextAt = 0;
export function playGesture(n) {
  const G = GESTURES[n]; if (!G || !S.playing || S.paused || performance.now() < nextAt || (stats.hp <= 0)) return false; if (player.attackAnimT > 0 || mmoMount.on) return false;
  nextAt = performance.now() + 1500; heroMove(G.move, G.dur); if (online.on) online.act('Act', 'gest', [String(n)]); else if (coop.on) sendEmote(Math.min(n, 5)); popNumber(V(player.x, groundY(player.x, player.z) + 2.6, player.z), G.icon, '#ffe9b0'); return true;
}
export function toggleGestureMenu() {
  if (menu) { menu.remove(); menu = null; return; } menu = document.createElement('div'); menu.id = 'gestmenu';
  GESTURES.forEach((g, i) => { const b = document.createElement('button'); b.textContent = `${g.icon} ${g.text}`; b.addEventListener('pointerdown', ev => { ev.preventDefault(); ev.stopPropagation(); toggleGestureMenu(); playGesture(i); }); menu.append(b); }); document.body.append(menu);
}
export function tickGestures() { if (menu && !S.playing) toggleGestureMenu(); }
