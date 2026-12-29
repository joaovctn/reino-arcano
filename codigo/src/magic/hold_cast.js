// Segurar o botão da técnica: ela carrega por níveis e sai quando você solta. Tempos e forças em charge.js; no online quem confere é o servidor (Zone.Comfort.cs).
// @imports-begin
import { S, player, stats } from '../state.js';
import { online } from '../online/state.js';
import { castClassSkill, classState, getActiveHeroClass, lockedAt, skillCost } from './class_skills.js';
import { V } from '../core/util.js';
import { groundY } from '../world/buildings.js';
import { rv } from '../core/math.js';
import { flashLight, glow } from '../fx/particles.js';
import { decal, dome } from '../fx/classfx.js';
import { shockRing } from '../fx/spellfx.js';
import { nz, sound, tn } from '../core/audio.js';
import { rumble, spellPop } from '../ui/feedback.js';
import { CLASS_CHARGE, PEAK, affordable, chargeLevel, maxLevel } from './charge.js';
import { humStart, humStop } from '../core/samples.js';
// @imports-end
const COL = { warrior: ['#ffb35a', [4, 2.2, .7]], archer: ['#b9e36a', [1.8, 3.6, .8]], mage: ['#7dd3fc', [.9, 2.4, 4.4]], dark_mage: ['#b06bff', [2.2, .8, 4.2]] };
export const held = { id: null, src: null, t: 0, lv: 0 };
export const mageHold = { t: 0 }; // segundos que o Mago está segurando (a magia dele é de spells.js)
export const canHold = id => online.on ? !['arena', 'vale'].includes(online.me?.place) && (online.cat?.holds || []).includes(id) : CLASS_CHARGE.includes(id);
// começa a segurar; devolve false quando esta técnica não carrega (aí ela sai na hora, como sempre)
export function holdDown(sk, src) {
  if (!canHold(sk.id) || classState.cast || online.dead || player.soar || online.locked?.(sk.id) || performance.now() < (classState.cooldowns[sk.id] || 0) || stats.mp < skillCost(sk)) return false;
  if (!online.on && lockedAt(getActiveHeroClass().id, sk.id)) return false;
  Object.assign(held, { id: sk.id, src, t: 0, at: performance.now(), lv: 0, cost: skillCost(sk) }); if (online.on) online.act('Act', 'hold', [sk.id]); if (getActiveHeroClass().id === 'archer') sound.bowDraw?.(); humStart(); return true;
}
export function holdUp(src) { if (!held.id || held.src !== src) return false; const { id, cost } = held, lv = affordable(chargeLevel(performance.now() - held.at, id), cost, stats.mp); held.id = null; humStop(); if (lv) burstOut(Math.min(2, lv)); castClassSkill(id, lv); return true; }
export function holdDrop() { if (held.id) humStop(); held.id = null; }
const colors = cls => COL[cls] || COL.mage;
// a onda que sai junto com a técnica carregada (também para o amigo que você vê carregar)
export function burstOut(lv, at = null, cls = getActiveHeroClass().id) {
  const p = at || V(player.x, groundY(player.x, player.z), player.z), [hex, c] = colors(cls); shockRing(p, c, 1, 5 + lv * 5, .5, .35); decal('rune', p, 2.4 + lv * 1.6, .8, hex); if (lv > 1) { dome(p, 7, .4, hex, { burst: true }); flashLight(p.clone().add(V(0, 2, 0)), hex, 420, .35); }
  if (!at) { S.shake = Math.max(S.shake, .25 * lv); rumble(.3 * lv, 60 * lv); } tn(.5, { type: 'triangle', f0: 200 * lv, f1: 60, gain: .16 * lv }); nz(.4, { f0: 1800, f1: 200, gain: .12 * lv });
}
export function tickHold() { // conta no relógio, não por quadro: no celular lento a carga demorava mais na tela do que no servidor
  if (!held.id) return; if (!S.playing || S.paused || online.dead || player.rollT > 0) { holdDrop(); return; }
  held.t = (performance.now() - held.at) / 1000; const lv = chargeLevel(held.t * 1000, held.id), up = lv > held.lv; if (up) { held.lv = lv; if (lv === maxLevel(held.id)) sound.chargeFull(), spellPop(...(PEAK[held.id] || ['⚡', 'Carga máxima!'])); } chargeAura(held.lv, up);
  if (held.t > 9) holdUp(held.src); // o servidor esquece a carga depois de 12 s
}
// a força sendo puxada para o corpo; `up` = acabou de subir de nível
export function chargeAura(lv, up) {
  const [, c] = colors(getActiveHeroClass().id), gy = groundY(player.x, player.z);
  if (up) { shockRing(V(player.x, gy, player.z), c, .6, 2.6 + lv, .35, .25); tn(.22, { type: 'triangle', f0: 380 + lv * 240, f1: 620 + lv * 340, gain: .16 }); rumble(.25, 35); }
  for (let i = 0; i < 1 + lv; i++) { const a = Math.random() * 6.283, r = 1.5 + Math.random(); glow.add(player.x + Math.cos(a) * r, gy + .3 + Math.random() * 1.8, player.z + Math.sin(a) * r, -Math.cos(a) * r * 2.4, rv(.4), -Math.sin(a) * r * 2.4, .4, .22 + lv * .08, .04, c, c.map(v => v * .2), 1, 0, 0); } // a força é puxada para dentro
}
export const holdSlow = () => held.id && held.t > .2 || mageHold.t > .2 ? .55 : 1; // carregando, anda devagar
// a pose de quem está juntando força: a arma fica armada até você soltar (player.js). O Arqueiro estica o arco de verdade (`draw`)
export function holdPose() {
  const t = held.id ? held.t : mageHold.t; if (t < .12) return null; const k = Math.min(1, (t - .12) * 4), shake = t > 1.1 ? Math.sin(t * 42) * .006 : 0, c = getActiveHeroClass().id;
  if (c === 'archer') return { draw: Math.min(1, t / .8) };
  if (c === 'warrior') return { move: held.id === 'seismic_slam' ? 'slam' : held.id === 'whirlwind' ? 'guard' : 'swing0', u: .24 * k + shake };
  return { move: c === 'mage' ? 'staffcast' : 'raise', u: .4 * k + shake };
}
