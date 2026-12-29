// Poder do mago: Despertar Arcano, maestria das magias e golpe perfeito.
// @imports-begin
import { meta, saveMeta } from '../meta/talents.js';
import { SPELL, camRight, flatForward, oldPower } from './spells.js';
import { toast } from '../meta/achievements.js';
import { S, mods, player, stats } from '../state.js';
import { banner, popNumber } from '../ui/hud.js';
import { CUTCOL, bigHit, inkFrame } from '../fx/impact.js';
import { camera } from '../core/engine.js';
import { rumble } from '../ui/feedback.js';
import { rand, rv } from '../core/math.js';
import { glow } from '../fx/particles.js';
import { cosItem } from '../meta/cosmetics.js';
import { handMats } from '../hand/handmesh.js';
import { V } from '../core/util.js';
import { epicMoment } from '../ui/highlights.js';
import { stat } from '../meta/stats.js';
import { groundY } from '../world/buildings.js';
import { isPerfectCut } from './slashcalc.js';
import { ignite, mark } from '../world/extras.js';
import { createFury } from './fury.js';
import { shockRing } from '../fx/spellfx.js';
import { trialGoal } from '../meta/trials.js';
import { online } from '../online/state.js';
// @imports-end
// DESPERTAR — a barra enche com os golpes que você acerta, pela FORÇA do golpe e não pelo número na tela: no nível 40 leva
//   o mesmo tempo que no 1 (antes era 1 ponto por 1 de dano, e um golpe do nível 20 já enchia tudo). Cheia:
//   X, voz "despertar" ou as duas mãos abertas paradas por 0,8 s. Por 8 s: magias sem custo,
//   recargas 3x mais rápidas, +50% de dano, aura dourada.
// MAESTRIA — cada lançamento conta (meta.mastery[id]). Níveis em 10/30/70/150/300 lançamentos;
//   cada nível: -4% de mana e -3% de recarga daquela magia. A barra de magias mostra as estrelas.
// GOLPE PERFEITO — corte com mais de 60% da largura da tela em menos de 0,3 s: crítico (pausa,
//   "PERFEITO!", +50% de cortes guardados para os melhores momentos).

export const awaken = { meter: 0, t: 0, dur: 8, k: 0 };
let awakenRingT = 0; // anel dourado aos pés do mago a cada 2 s durante o Despertar
// ---------- Fúria Arcana: vida abaixo de 25% → +50% de dano por 10 s ----------
export const fury = createFury();
export const furyOn = () => fury.on;
export const furyLeftS = () => Math.ceil(fury.leftMs(performance.now()) / 1000);
const STEPS = [10, 30, 70, 150, 300];
meta.mastery ??= {};
export const masteryLvl = id => { const n = meta.mastery[id] || 0; let l = 0; while (l < 5 && n >= STEPS[l]) l++; return l; };
export const masteryCost = id => (1 - .04 * masteryLvl(id)) * (awaken.t > 0 ? 0 : 1);
export const masteryCd = id => (1 - .03 * masteryLvl(id)) * (mods.cdMul || 1) / (awaken.t > 0 ? 3 : 1); // cdMul: Elixir da Tormenta (meta/professions.js)
// maestria também fortalece: +3% de dano por nível. O dano sabe o elemento, não a magia: vale a melhor magia daquele elemento
const KIND = { fire: ['meteor'], force: ['wave'], bolt: ['storm'], earth: ['quake', 'pillar', 'spikes', 'rockfall'], ice: ['ice'], nature: ['roots'], wind: ['tornado'], blade: ['slash'] };
export const masteryDmg = kind => ((meta.heroClass || 'mage') !== 'mage' ? 1 : 1 + .03 * Math.max(0, ...(KIND[kind] || []).map(masteryLvl)));
export function countCast(id, info = SPELL[id]) { // info: ícone e nome (as técnicas das outras classes também treinam)
  trialGoal('skill:' + id);
  if (!info) return;
  const before = masteryLvl(id); meta.mastery[id] = (meta.mastery[id] || 0) + 1;
  const after = masteryLvl(id);
  if (after > before) { toast(`⭐ ${info.icon} ${info.name}: maestria ${after}`, `+${after * 3}% de dano · −${after * 4}% de custo · −${after * 3}% de recarga`); saveMeta(); }
  else if (meta.mastery[id] % 20 === 0) saveMeta();
}
export function addFury(dmg) { if (awaken.t <= 0 && S.playing && oldPower()) { const was = awaken.meter < 100; awaken.meter = Math.min(100, awaken.meter + Math.min(.7, dmg / (mods.dmg || 1) * .035)); if (was && awaken.meter >= 100) banner('⚡ DESPERTAR pronto! Aperte X ou toque em 🌟 no menu ✨', 3); } }
export function tryAwaken() {
  if (!oldPower()) return false; // poder do mago, só no solo (magic/spells.js)
  if (awaken.t > 0 || awaken.meter < 100 || !S.playing) return false;
  awaken.meter = 0; awaken.t = awaken.dur; // o +50% de dano é aplicado no próprio golpe (damageEnemy), sem mexer em mods.dmg
  bigHit(camera.position.clone().add(flatForward().multiplyScalar(6)), 1, { size: 30, runeColor: [2.4, 1.8, .6] });
  banner('✨ DESPERTAR ARCANO! 8 s de poder máximo', 2.5); rumble(1, 400); stats.mp = stats.maxMp ?? 100;
  return true;
}
export function updatePower(dt) {
  // duas mãos abertas e paradas = despertar
  const both = S.hand?.gesture === 'open' && S.hand2?.gesture === 'open' && Math.hypot(S.hand.vel?.x || 0, S.hand.vel?.y || 0) < 1.2;
  awaken.hold = both ? (awaken.hold || 0) + dt : 0; if (awaken.hold > .8) { awaken.hold = 0; tryAwaken(); }
  if (awaken.t > 0) {
    awaken.t -= dt;
    if (Math.random() < .8) { const f = flatForward(), s = camRight(); for (let i = 0; i < 2; i++) { const a = rand(0, 7); glow.add(camera.position.x + f.x * 3 + s.x * Math.cos(a) * 2.2, camera.position.y - 1 + Math.sin(a) * 1.5, camera.position.z + f.z * 3 + s.z * Math.cos(a) * 2.2, 0, 2, 0, .5, .3, .06, [2.4, 1.8, .6], [.6, .3, .1], 1, 0, 0); } }
    awakenRingT -= dt; if (awakenRingT <= 0) { // anel duplo aos pés do mago: dourado por fora, branco por dentro, + brasas douradas subindo (elegante, sem exagero)
      awakenRingT = 2; const feet = V(player.x, groundY(player.x, player.z), player.z);
      shockRing(feet, [2.4, 1.8, .6], 1, 8, 1, .3); shockRing(feet, [3, 2.8, 1.6], 1, 5, .8, .35);
      for (let i = 0; i < 10; i++) { const a = rand(0, 7); glow.add(feet.x + Math.cos(a) * 2, feet.y + .5, feet.z + Math.sin(a) * 2, 0, rand(2, 4), 0, rand(.8, 1.4), .5, .1, [2.4, 1.8, .6], [.6, .3, .1], 1, 0, 0); }
    } // anel dourado aos pés do mago (polimento visual da Forma Arcana)
    if (awaken.t <= 0) banner('O despertar passou', 1.5);
  }
  awaken.k += ((awaken.t > 0 ? 1 : 0) - awaken.k) * Math.min(1, dt * 4);
  const fe = online.on ? null : fury.update(stats.hp / (stats.maxHp || 100), performance.now()); // no online o servidor não dá este bônus: não prometer. // Fúria Arcana: vida baixa → +50% de dano
  if (fe === 'activated') { banner('🔥 FÚRIA ARCANA! +50% de dano por 10 s', 3); rumble(1, 400); }
  if (fury.on && Math.random() < .8) { const f = flatForward(), s = camRight(); for (let i = 0; i < 2; i++) { const a = rand(0, 7); glow.add(camera.position.x + f.x * 3 + s.x * Math.cos(a) * 2.2, camera.position.y - 1 + Math.sin(a) * 1.5, camera.position.z + f.z * 3 + s.z * Math.cos(a) * 2.2, 0, 2, 0, .5, .3, .06, [2.4, .8, .2], [.6, .1, 0], 1, 0, 0); } } // aura vermelha/laranja enquanto a fúria dura
  updateElementHand(dt);
  if (!S.playing) { awaken.t = 0; awaken.meter = 0; }
}
// mão elemental: o bracelete brilha com a cor do elemento da última magia por 3 s
const ELEM = { meteor: [4, 1.4, .3], ice: [.8, 2.6, 4], storm: [2.2, 2.4, 5], quake: [2.4, 1.4, .5], roots: [1, 3.4, .8], wave: [2.2, 2.2, 2.6], tornado: [1.8, 2.4, 2.4], shield: [1.4, 2.4, 4], blink: [2.6, .9, 4], grab: [2.6, .9, 4], horizon: [2.4, 1.6, .5] };
const hand = { t: 0, col: [1, 1, 1] };
export function elementHand(id) { const c = id === 'slash' ? CUTCOL.rune.map(v => v * 2.2) : ELEM[id]; if (c) { hand.col = c; hand.t = 3; } }
function updateElementHand(dt) {
  const target = awaken.t > 0 ? [3, 2.2, .7] : hand.t > 0 ? hand.col : cosItem('rune').glow; hand.t -= dt;
  const c = handMats.rune.color, k = Math.min(1, dt * 6); c.setRGB(c.r + (target[0] - c.r) * k, c.g + (target[1] - c.g) * k, c.b + (target[2] - c.b) * k);
}
// cicatriz do corte: o plano do corte (quase vertical) cruza o chão numa linha à sua frente.
// Sempre deixa uma marca brilhante; no golpe perfeito ou no Despertar, a linha pega fogo de verdade.
export function cutScar(plane, burn) {
  const n = plane.normal; if (Math.abs(n.y) > .6) return; // corte deitado não toca o chão à frente
  const f = flatForward(); let dx = -n.z, dz = n.x; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  if (dx * f.x + dz * f.z < 0) { dx = -dx; dz = -dz; }
  for (let d = 4; d < 34; d += 2.5) {
    const x = camera.position.x + dx * d, z = camera.position.z + dz * d, y = groundY(x, z);
    mark(V(x, y, z), .9, burn ? 1 : .5);
    if (Math.random() < .5) glow.add(x, y + .2, z, rv(1), rand(1, 3), rv(1), rand(.4, .8), .3, .1, CUTCOL.rgb, [.8, .3, .05], 1, .3, 4);
    if (burn && (d | 0) % 5 === 0) ignite(x, z);
  }
}
// golpe perfeito: chamado pelo corte com o traço (pontos e tempo)
export function perfectCut(a, b, ms) {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  if (!isPerfectCut(len, innerWidth, ms)) return false;
  awaken.perfect = true; // o corte que vem logo em seguida deixa a fenda pegando fogo
  popNumber(camera.position.clone().add(flatForward().multiplyScalar(5)).add(V(0, .5, 0)), 'PERFEITO!', '#fde047');
  S.hitStop = Math.max(S.hitStop || 0, .12); inkFrame(.1); epicMoment(30, 'perfeito'); stat('perfect', 1); rumble(.8);
  return true;
}
