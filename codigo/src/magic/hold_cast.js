// Segurar o botão da técnica: ela carrega em três níveis e sai quando você solta. Quem confere o tempo é o servidor (Zone.Comfort.cs).
// @imports-begin
import { S, player, stats } from '../state.js';
import { online } from '../online/state.js';
import { castClassSkill, classState, getActiveHeroClass, skillCost } from './class_skills.js';
import { V } from '../core/util.js';
import { groundY } from '../world/buildings.js';
import { rv } from '../core/math.js';
import { flashLight, glow } from '../fx/particles.js';
import { decal, dome } from '../fx/classfx.js';
import { shockRing } from '../fx/spellfx.js';
import { nz, tn } from '../core/audio.js';
import { rumble } from '../ui/feedback.js';
// @imports-end
export const HOLD_AT = [.45, 1.1]; // segundos para o 2º e o 3º nível (os mesmos do servidor)
export const holdLevel = secs => secs >= HOLD_AT[1] ? 2 : secs >= HOLD_AT[0] ? 1 : 0;
const COL = { warrior: ['#ffb35a', [4, 2.2, .7]], archer: ['#b9e36a', [1.8, 3.6, .8]], mage: ['#7dd3fc', [.9, 2.4, 4.4]], dark_mage: ['#b06bff', [2.2, .8, 4.2]] };
export const held = { id: null, src: null, t: 0, lv: 0 };
export const mageHold = { t: 0 }; // segundos que o Mago está segurando (a magia dele é de spells.js)
export const canHold = id => online.on && !['arena', 'vale'].includes(online.me?.place) && (online.cat?.holds || []).includes(id);
// começa a segurar; devolve false quando esta técnica não carrega (aí ela sai na hora, como sempre)
export function holdDown(sk, src) {
  if (!canHold(sk.id) || classState.cast || online.dead || player.soar || online.locked?.(sk.id) || performance.now() < (classState.cooldowns[sk.id] || 0) || stats.mp < skillCost(sk)) return false;
  Object.assign(held, { id: sk.id, src, t: 0, lv: 0 }); online.act('Act', 'hold', [sk.id]); return true;
}
export function holdUp(src) { if (!held.id || held.src !== src) return false; const { id, lv } = held; held.id = null; if (lv) burstOut(lv); castClassSkill(id); return true; }
export function holdDrop() { held.id = null; }
const colors = cls => COL[cls] || COL.mage;
// a onda que sai junto com a técnica carregada (também para o amigo que você vê carregar)
export function burstOut(lv, at = null, cls = getActiveHeroClass().id) {
  const p = at || V(player.x, groundY(player.x, player.z), player.z), [hex, c] = colors(cls); shockRing(p, c, 1, 5 + lv * 5, .5, .35); decal('rune', p, 2.4 + lv * 1.6, .8, hex); if (lv > 1) { dome(p, 7, .4, hex, { burst: true }); flashLight(p.clone().add(V(0, 2, 0)), hex, 420, .35); }
  if (!at) { S.shake = Math.max(S.shake, .25 * lv); rumble(.3 * lv, 60 * lv); } tn(.5, { type: 'triangle', f0: 200 * lv, f1: 60, gain: .16 * lv }); nz(.4, { f0: 1800, f1: 200, gain: .12 * lv });
}
export function tickHold(dt) {
  if (!held.id) return; if (!S.playing || S.paused || online.dead || !online.on || player.rollT > 0) { holdDrop(); return; }
  held.t += dt; const lv = holdLevel(held.t), up = lv > held.lv; if (up) held.lv = lv; chargeAura(held.lv, up);
}
// a força sendo puxada para o corpo; `up` = acabou de subir de nível
export function chargeAura(lv, up) {
  const [, c] = colors(getActiveHeroClass().id), gy = groundY(player.x, player.z);
  if (up) { shockRing(V(player.x, gy, player.z), c, .6, 2.6 + lv, .35, .25); tn(.22, { type: 'triangle', f0: 380 + lv * 240, f1: 620 + lv * 340, gain: .16 }); rumble(.25, 35); }
  for (let i = 0; i < 1 + lv; i++) { const a = Math.random() * 6.283, r = 1.5 + Math.random(); glow.add(player.x + Math.cos(a) * r, gy + .3 + Math.random() * 1.8, player.z + Math.sin(a) * r, -Math.cos(a) * r * 2.4, rv(.4), -Math.sin(a) * r * 2.4, .4, .22 + lv * .08, .04, c, c.map(v => v * .2), 1, 0, 0); } // a força é puxada para dentro
}
export const holdSlow = () => held.id && held.t > .2 || mageHold.t > .2 ? .55 : 1; // carregando, anda devagar
