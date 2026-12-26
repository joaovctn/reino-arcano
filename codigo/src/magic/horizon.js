// Corte do Horizonte: as duas mãos em pinça ao mesmo tempo (ou segurar R), carregar e soltar.
// @imports-begin
import { SPELL, camRight, castCd, cd, costOf, flatForward, notifyCast, now0, ready, slash, spend } from './spells.js';
import { S, mods, player, stats } from '../state.js';
import { chargeSet, chargeStart, chargeStop, inkFrame, runeBurst } from '../fx/impact.js';
import { camera } from '../core/engine.js';
import { rv } from '../core/math.js';
import { glow } from '../fx/particles.js';
import { spellPop } from '../ui/feedback.js';
import { damageEnemy, enemies } from '../enemies/enemies.js';
import { punch } from '../fx/spellfx.js';
import { lockedMsg } from '../world/ancient.js';
import { epicMoment } from '../ui/highlights.js';
import { formFx } from './mage_forms.js';
import { V } from '../core/util.js';
import { groundY } from '../world/buildings.js';
import { online } from '../online/state.js';
import { isLocked } from '../meta/grimoire.js';
// @imports-end
// Reaproveita o Corte dimensional: um traço que atravessa a tela inteira na altura dos olhos vira
// um plano quase horizontal passando pela câmera. Tudo que ele atravessa até 170 m é cortado
// (casas, torres, árvores, inimigos). Os chefões levam dano extra, porque não partem ao meio.
// Por que "duas pinças" e não "X com os braços": com as mãos cruzadas uma tampa a outra na câmera
// e o rastreador perde ou troca as mãos. Duas pinças são estáveis e ninguém faz sem querer.

export const horizon = { on: false, t: 0, need: 1.2 };

export function updateHorizon(dt, holding) {
  if (horizon.lockT > 0) { horizon.lockT -= dt; if (holding) return; } // não repete o aviso a cada quadro
  if (holding && !horizon.on) {
    if (!ready('horizon')) return;
    if (online.on ? isLocked('horizon') : lockedMsg('horizon')) { horizon.lockT = 2; return; } // solo: santuário antigo; online: nível do herói
    if (stats.mp < costOf('horizon')) { spend('horizon'); return; } // mostra o aviso de mana
    horizon.on = true; horizon.t = 0; chargeStart();
  }
  if (!horizon.on) return;
  if (holding) {
    horizon.t += dt; const k = Math.min(1, horizon.t / horizon.need);
    chargeSet(k);
    // linha dourada se formando no horizonte, da sua frente para os lados
    const f = flatForward(), side = camRight(), y = camera.position.y - .2;
    for (let i = 0; i < 3; i++) {
      const s = rv(1) * 30 * k, d = 8 + Math.random() * 6;
      glow.add(camera.position.x + f.x * d + side.x * s, y, camera.position.z + f.z * d + side.z * s, 0, 0, 0, .35, .25, .05, [2.2, 1.5, .5], [.8, .4, .1], 1, 0, 0);
    }
    if (k >= 1 && !horizon.full) { horizon.full = true; spellPop('🌅', 'Pronto: solte!', false); }
    return;
  }
  // soltou
  horizon.on = false; chargeStop();
  const full = horizon.t >= horizon.need; horizon.full = false;
  if (!full) { spellPop('🌅', 'Carregue até brilhar', false); return; }
  if (!spend('horizon')) return;
  cd.horizon = now0() + castCd('horizon'); notifyCast('horizon');
  const W = innerWidth, y = innerHeight * .52;
  const f = flatForward(), was = new Map(enemies.filter(e => e.alive).map(e => [e, e.hp]));
  slash({ x: -W * .1, y }, { x: W * 1.1, y }, 20); // no máximo 20 objetos: cada corte duplica o objeto e cria física
  // chefões: dano extra em quem estiver no leque da frente
 // (e quem é baixo: a lâmina passa na altura dos olhos e ia por cima de lobo e goblin)
  for (const e of enemies) if (e.alive && !e.huge && was.get(e) === e.hp) {
    const dx = e.pos.x - player.x, dz = e.pos.z - player.z, d = Math.hypot(dx, dz) || 1;
    if (d < 60 && (dx * f.x + dz * f.z) / d > .5) damageEnemy(e, 45 * (mods.sdmg?.horizon || 1) * mods.dmg, player, 0, true);
  }
  for (const e of enemies) if (e.alive && e.huge) {
    const dx = e.pos.x - camera.position.x, dz = e.pos.z - camera.position.z, d = Math.hypot(dx, dz);
    if (d < 170 && (dx * f.x + dz * f.z) / (d || 1) > .3) damageEnemy(e, 45 * (mods.sdmg?.horizon || 1) * mods.dmg * (e.type === 'titan' ? 3 : 1), camera.position, 0, true); // Titã: golpe final, dano triplo
  }
  formFx('horizon', V(player.x, groundY(player.x, player.z), player.z), f); epicMoment(50, 'Horizonte'); inkFrame(.1); S.shake = Math.max(S.shake, 1); punch(.03, .9);
  runeBurst(camera.position.clone().addScaledVector(f, 20), { size: 22, life: .7 }); // o selo enorme tapava o corte por mais de um segundo
}
