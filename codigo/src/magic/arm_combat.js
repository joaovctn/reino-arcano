// Golpe básico de cada tipo de arma: qual movimento o corpo faz, o que voa, como é o desenho e o que acontece no alvo.
// @imports-begin
import { meta, saveMeta } from '../meta/talents.js';
import { armById, armOpen, armsOf } from '../meta/arms_calc.js';
import { online, onlineCast } from '../online/state.js';
import { lvl } from '../meta/progress.js';
import { banner } from '../ui/hud.js';
import { tr } from '../ui/i18n.js';
import { classState, dealClassDmg, facePoint, lunge, playMove, refreshClassSkillBar, spawnClassProjectile } from './class_skills.js';
import { gearLook, refreshLiveStats } from '../meta/gear.js';
import { sound } from '../core/audio.js';
import { strikeTime } from '../fx/strikes.js';
import { glow, sparks } from '../fx/particles.js';
import { V, distXZ } from '../core/util.js';
import { groundY } from '../world/buildings.js';
import { shockRing } from '../fx/spellfx.js';
import { decal, dome, later } from '../fx/classfx.js';
import { rand, rv } from '../core/math.js';
import { forgeWeaponBonuses } from '../world/raid_systems_calc.js';
import { flatForward } from './spells.js';
import { S, player, stats } from '../state.js';
import { strikeShow } from './weapon_show.js';
import { enemies } from '../enemies/enemies.js';
// @imports-end
// A tabela de números é meta/arms_calc.js (igual à do servidor). Aqui é só o que se vê e se ouve, para você e para os outros jogadores.
/** A arma que o SEU herói usa agora. Online, quem diz é o servidor. */
export function heroArm() { const cls = meta.heroClass || 'mage'; return armById(cls, online.on && online.me?.cls === cls ? online.me.stance : cls === 'warrior' ? meta.warriorStance : meta.arms?.[cls]); }
/** Mago com cajado segura e chovem raios (magic/spells.js); com as outras armas ele tem golpe básico como as outras classes. */
export const basicReady = () => (meta.heroClass || 'mage') !== 'mage' || heroArm().id !== 'staff';
const lvNow = () => online.on ? online.me?.lv || 1 : lvl.level || 1;
export function pickArm(id) {
  const cls = meta.heroClass || 'mage', a = armsOf(cls).find(x => x.id === id); if (!a) return false; if (!armOpen(cls, id, lvNow())) { banner(`🔒 ${tr(a.label)} · ${tr('Nível')} ${a.lv}`, 2); return false; }
  if (cls === 'warrior') meta.warriorStance = id; else (meta.arms ||= {})[cls] = id; meta.eq ||= {}; if (meta.eq.staff) meta.eq.staff.weaponStyle = id; saveMeta(); classState.cast = null; classState.comboStep = 0;
  if (online.on) { online.act('Stance', id); if (online.me) online.me.stance = id; if (online.eq3d?.staff) online.eq3d.staff.weaponStyle = id; } // mostra já; se o servidor recusar, a resposta dele desfaz
  gearLook?.(); refreshLiveStats?.(); refreshClassSkillBar(); sound.pickup?.(); banner(`${a.icon} ${tr(a.label)}`, 1.6); return true;
}
// ---------- o que voa ----------
const SHOTS = {
  longbow: { shape: 'arrow', speed: 98, color: '#cfe6ff', trail: 5.6, size: 1.45, width: .3, hit: [1.6, 2.2, 3] },
  crossbow: { shape: 'bolt', speed: 112, color: '#ffd9a0', trail: 3.8, size: 1, width: .2, pierce: true, hit: [3, 2, .9] },
  knives: { shape: 'knife', speed: 60, color: '#dfe7f0', trail: 1.5, size: 1.25, width: .11, hit: [2.4, 2.5, 2.7] },
  wand: { shape: 'dark', speed: 78, color: '#6fc6ff', trail: 2.3, size: .62, width: .3, wake: [.8, 1.8, 3], hit: [1, 2.2, 3.6] },
  astral: { shape: 'dark', speed: 36, color: '#8aa8ff', trail: 1.9, size: 2.5, width: 1.1, wake: [1, 1.3, 3.2], splash: 4.5, hit: [1.3, 1.7, 3.8] },
  skullstaff: { shape: 'skull', speed: 38, color: '#86e07c', trail: 2.6, size: 2.7, width: .8, wake: [.7, 2.4, .6], splash: 4.5, hit: [.9, 2.8, .7] },
  athame: { shape: 'cut', speed: 54, color: '#ff2c44', trail: .9, size: 1.15, width: .5, life: .32, hit: [3.2, .3, .4] }
};
export const armShot = id => SHOTS[id] || null;
/** Movimento do corpo no golpe número n (0, 1, 2). */
export const armMove = (id, n) => ({ longbow: 'shot', crossbow: 'xshot', knives: 'knife' + n, wand: 'flick' + n, athame: 'flick' + n, astral: 'orbpush', skullstaff: 'staffcast', bow: 'shot', grimoire_orb: n % 2 ? 'cast1' : 'cast' })[id] || 'swing' + n;
const DUR = { shot: .42, xshot: .55, orbpush: .62, staffcast: .6 };
export const armDur = (id, n) => { const m = armMove(id, n); return strikeTime(m, id)?.dur || DUR[m] || .45; };
/** O corpo dá a volta inteira neste golpe? */
export const armSpin = (id, move) => id === 'axe_2h' && move === 'swing3' || id === 'spear' && move === 'swing2' || id === 'greatsword' && move === 'swing2' || id === 'hammer' && move === 'swing4' ? 1 : 0;
const rgb = c => c.map(v => v);
export function armHit(id, p, strong) {
  const s = SHOTS[id]; if (!s) return; const c = rgb(s.hit); sparks(p, strong ? 14 : 7, c, strong ? 11 : 7, .34); if (s.splash) { const g = V(p.x, groundY(p.x, p.z), p.z); shockRing(g, c, .4, 4.6, .42, .3); dome(g, 1.7, .26, s.color, { burst: true }); if (id === 'skullstaff') { decal('vortex', g, 2.6, .9, '#4f9a48'); for (let i = 0; i < 12; i++) glow.add(p.x + rv(1), p.y + rv(.6), p.z + rv(1), rv(2), rand(1, 4), rv(2), rand(.5, .9), .3, .05, [.7, 2.4, .6], [.05, .3, .05], 1, 1, -1); } else decal('rune', g, 2.8, .7, '#6f8cff'); }
  else if (id === 'athame') for (let i = 0; i < 7; i++) glow.add(p.x, p.y, p.z, rv(4), rand(0, 4), rv(4), rand(.3, .5), .16, .05, [2, .1, .12], [.4, 0, 0], 1, .5, 12); else if (strong || id === 'crossbow') shockRing(p, c, .2, 2.2, .24, 0);
}
/** Dispara. mine = causa dano; sem isso é só o desenho do golpe de outro jogador. */
export function armFire(id, pos, dir, { strong = false, target = null, skillId = '', baseDmg = 0, kind = 'blade', mine = false, tint = '' } = {}) {
  const s = SHOTS[id]; if (!s) return; const one = (d, k = 1) => spawnClassProjectile({ pos: pos.clone(), dir: d, speed: s.speed, color: tint || s.color, trail: s.trail * (strong ? 1.4 : 1), size: s.size * (strong ? 1.25 : 1), width: s.width * (strong ? 1.6 : 1), wake: s.wake || (strong ? s.hit : null), life: mine ? s.life || 2 : Math.min(.55, s.life || .55), pierce: !!s.pierce, splash: s.splash || 0, shape: s.shape, arm: id, strong: strong && k === 1, target: s.life ? null : target, skillId, baseDmg, kind, ghost: !mine || k !== 1 });
  one(dir); if (id === 'knives' && strong) for (const a of [-.09, .09]) { const c = Math.cos(a), n = Math.sin(a); one(V(dir.x * c - dir.z * n, dir.y, dir.x * n + dir.z * c), 0); } // a terceira sai em leque: as duas de fora são só desenho
  if (id === 'athame' && strong) one(dir.clone().add(V(0, .04, 0)).normalize(), 0);
}
export function armSound(id, p, strong) { if (id === 'longbow' || id === 'crossbow') sound.bowRelease(p); else if (id === 'knives') sound.weaponSwing('dual_sword', 0, false); else if (id === 'athame') sound.weaponSwing('katana', strong ? 2 : 0, false); else if (id === 'skullstaff') sound.darkCast(p); else sound.cast(p); }

// ---------- golpe de perto de quem não é guerreiro (foice, lâmina arcana) ----------
export function meleeArm(cls, A, target) {
  const fb = forgeWeaponBonuses(meta.eq?.staff?.plus || 0), haste = online.on ? 1 : fb.speedMul, now = performance.now(), id = cls.basicAttack.id; classState.basicN = now - (classState.basicAt || 0) > 2600 ? 1 : (classState.basicN || 0) % 3 + 1; classState.basicAt = now; classState.cooldowns[id] = now + Math.round(cls.basicAttack.cd * A.cdMul * haste);
  if (target?.alive) facePoint(target.pos.x, target.pos.z); const step = classState.basicN - 1, heavy = step === 2, move = armMove(A.id, step), T = strikeTime(move, A.id, haste); playMove(move, T.dur, 0); lunge(T.step, target);
  const color = fb.auraTier > 0 ? fb.auraColor : A.id === 'scythe' ? '#a8f0a0' : '#8fd4ff', reach = A.id === 'scythe' ? 5.4 : 4.9, kind = A.id === 'scythe' ? 'shadow' : 'arcane'; classState.trailColor = color; sound.weaponSwing(A.id, step, heavy); onlineCast(id);
  later(T.hit, () => {
    const f = flatForward(), at = V(player.x, groundY(player.x, player.z), player.z); strikeShow(A.id, step, false, at, player.yaw, { color, mine: true }); let hits = 0;
    for (const e of enemies) { if (!e.alive || distXZ(e.pos, at) > reach + (e.radius || .9)) continue; const d = e.pos.clone().sub(at); d.y = 0; if (e !== target && d.lengthSq() > .01 && d.normalize().dot(f) < (A.cone ?? .1)) continue; dealClassDmg(e, id, .95 * A.hit * (heavy && !online.on ? 1.35 : 1), heavy ? 8 : 4, kind, color, heavy); hits++; }
    if (hits) { sound.weaponHit(A.id, heavy); stats.mp = Math.min(stats.maxMp || 100, stats.mp + 6); S.hitStop = Math.max(S.hitStop || 0, heavy ? .08 : .05); player.kick = { t: 0, side: step === 1 ? 1 : -1, k: heavy ? 1.6 : 1 }; if (heavy) S.shake = Math.max(S.shake, .24); }
  });
  refreshClassSkillBar(); return true;
}
/** Golpe básico de outro jogador. Devolve o movimento para o corpo dele. */
export function remoteArm(o, A, step, p, f, yaw, near) {
  const move = armMove(A.id, step), d = armDur(A.id, step); if (!near) return { move, d };
  if (A.way === 'swing') { const T = strikeTime(move, A.id); later(T?.hit || .2, () => strikeShow(A.id, step, false, p, yaw, { color: A.id === 'scythe' ? '#a8f0a0' : '#8fd4ff' })); sound.weaponSwing(A.id, step, step === 2); }
  else later(A.way === 'xbow' || A.way === 'bow' ? 0 : .1, () => { armFire(A.id, V(p.x + f.x * .8, p.y + 1.5, p.z + f.z * .8), f, { strong: step === 2 && o.cls !== 'mage' }); armSound(A.id, p, step === 2); });
  return { move, d };
}
