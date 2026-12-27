// Na luta, o que não ajuda a lutar fica quase transparente; volta sozinho quando a briga acaba, ou por 4 s quando você toca.
// @imports-begin
import { S, stats } from '../state.js';
import { settings } from '../core/settings.js';
// @imports-end
export const FIGHT_HOLD = 5; // segundos sem apanhar nem acertar para a luta "acabar"
export const fighting = now => now - Math.max(stats.lastHurt || 0, S.lastBlow || 0) < FIGHT_HOLD * 1000;
let on = false, wake = 0;
export function tickCalmHud() {
  const now = performance.now(), want = settings.hudCalm !== false && S.playing && !S.paused && fighting(now) && now > wake;
  if (want !== on) { on = want; document.body.classList.toggle('in-fight', on); }
}
export const CALM = '#onquest,#compass,#oncount,#onlog,.on-chatbtn,#quickbar,#photobtn,#clipbtn,#soloquest,#toast,#mageed,#unitframe'; // tem de ser a mesma lista do style.css
if (typeof document !== 'undefined') document.addEventListener('pointerdown', e => { if (on && e.target.closest?.(CALM)) { wake = performance.now() + 4000; tickCalmHud(); } }, true);
