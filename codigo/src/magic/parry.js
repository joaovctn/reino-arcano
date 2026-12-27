// Aparar no tempo certo: tecla G, botão da barra ou, no mago, levantar o Escudo na hora do golpe.
// @imports-begin
import { S, mods, player, stats } from '../state.js';
import { online } from '../online/state.js';
import { mmoMount } from '../world/mmo_mounts.js';
import { banner, popNumber } from '../ui/hud.js';
import { PARRY, canParry } from '../meta/enchant_calc.js';
import { heroMove } from './class_skills.js';
import { sound } from '../core/audio.js';
import { V, distXZ } from '../core/util.js';
import { glow, sparks } from '../fx/particles.js';
import { rv } from '../core/math.js';
import { groundY } from '../world/buildings.js';
import { shockRing } from '../fx/spellfx.js';
import { rumble } from '../ui/feedback.js';
import { isPerfectParry } from './combat29calc.js';
import { combat29 } from './combat29.js';
import { raidSys } from '../world/raid_systems.js';
import { withKind } from './spells.js';
import { damageEnemy } from '../enemies/enemies.js';
import { applyFx, bossLike } from '../enemies/status_calc.js';
import { trialGoal } from '../meta/trials.js';
import { meta } from '../meta/talents.js';
// @imports-end
export const parry = { t: 0, cd: 0, riposte: 0 };
const GOLD = '#ffd36b';
export function parryPress() {
  if (!S.playing || S.paused || online.dead || mmoMount.on || parry.cd > 0) return false; if (online.on && (online.arena || online.vale)) { banner('Na arena não dá para aparar: role', 1.4); return false; }
  parry.t = PARRY.window; parry.cd = PARRY.cd; heroMove('guard', .4); sound.swordSwing?.(1, false); if (online.on) online.act('Act', 'parry', []); return true;
}
export function tickParry(dt) { for (const k in parry) if (parry[k] > 0) parry[k] = Math.max(0, parry[k] - dt); }
// clarão curto na arma do monstro: é a deixa para aparar ou rolar
export function strikeCue(e) { if (distXZ(e.pos, player) > 14) return; const y = e.pos.y + e.height * .75; for (let i = 0; i < 4; i++) glow.add(e.pos.x + rv(.15), y, e.pos.z + rv(.15), 0, .4, 0, .28, .55, .05, [4, 3, 1], [1.2, .6, .1], 1, 0, 0); }
export function parryFx(at, foe) { // o que se vê e ouve quando dá certo
  const a = Math.atan2(foe.x - at.x, foe.z - at.z), p = V(at.x + Math.sin(a) * 1.1, groundY(at.x, at.z) + 1.3, at.z + Math.cos(a) * 1.1);
  sparks(p, 26, [5, 4, 1.6], 10); shockRing(p, [4, 3, 1], 1, 3.4, .3, .25); sound.shieldWall?.(); popNumber(p.clone().add(V(0, 1, 0)), 'APARADO!', GOLD);
}
export function parryWon() { parry.riposte = PARRY.riposteT; parry.cd = Math.min(parry.cd, .3); S.hitStop = Math.max(S.hitStop || 0, .09); S.screenFlash = Math.max(S.screenFlash || 0, .18); rumble(.5, 60); }
// modo solo: true = o golpe foi aparado
export function parrySolo(n, src, how) {
  if (!canParry(how) || !src?.alive || !src.pos || !(parry.t > 0 || (stats.shield && isPerfectParry(combat29.shieldRaisedAt, performance.now())))) return false;
  parry.t = Math.min(parry.t, .12); parryWon(); trialGoal('parry'); meta.parries = (meta.parries || 0) + 1; parryFx(player, src.pos); stats.mp = Math.min(100, stats.mp + 12); raidSys.stamina = Math.min(100, raidSys.stamina + 20);
  if (how === 'tiro') { withKind('force', () => damageEnemy(src, n * 1.5 + 2 * mods.dmg, player, 3)); return true; }
  if (!bossLike(src)) src.stun = Math.max(src.stun || 0, src.prey ? .8 : PARRY.stun); else { src.cdT = Math.max(src.cdT || 0, 1.2); src.slowT = 2; } src.swing = 0; applyFx(src, 'expose', 1); return true;
}
export function riposteMul(e) { if (!(parry.riposte > 0)) return 1; parry.riposte = 0; popNumber(e.pos.clone().add(V(0, e.height + .9, 0)), 'CONTRAGOLPE!', GOLD); return PARRY.riposteMul; }
