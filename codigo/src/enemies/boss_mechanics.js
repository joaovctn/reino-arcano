// A mecânica própria de cada chefe de mundo no modo solo (tabelas em tactics_calc.js, desenho em fx/mechfx.js).
// @imports-begin
import { BOSS_MECHS, MECH, MECHS, MECH_TEXT, inRing, leadPoint, onCross } from './tactics_calc.js';
import { clearMechFx, dangerCross, dangerRing, shieldDome, tickMechFx } from '../fx/mechfx.js';
import { sound } from '../core/audio.js';
import { banner, popNumber } from '../ui/hud.js';
import { S, player } from '../state.js';
import { V, distXZ } from '../core/util.js';
import { online } from '../online/state.js';
import { enemies } from './enemies.js';
import { shockRing } from '../fx/spellfx.js';
import { damagePlayer } from '../player.js';
// @imports-end
// No mundo online quem decide é o servidor (api/.../World/Zone.Mechanics.cs), com os mesmos números.
export const bossMech = { boss: null, kind: '', t: 0, cd: MECH.first, list: [], shield: null, ang: 0, tick: 0 };
export function mechOf(e) { return e?.mechId ? BOSS_MECHS[e.mechId] : null; } // os cinco chefes do reino; Vaelgor segue com os pilares e as runas
export function clearBossMech() { const M = bossMech; if (M.boss) M.boss.mech = null; M.shield?.dome.end(false); M.shield = null; M.list.length = 0; M.kind = ''; M.boss = null; M.cd = MECH.first; clearMechFx(); }
export const mechShield = e => bossMech.shield && bossMech.boss === e ? bossMech.shield.hp / bossMech.shield.max : 0; // barra do chefe (ui/hud.js)

function begin(e, kind) {
  const M = bossMech, C = MECHS[kind]; M.kind = kind; M.t = 0; M.tick = 0; e.mech = kind; e.leap = null; e.leapY = 0; sound.roar(e.pos); banner(MECH_TEXT[kind], 3);
  if (kind === 'escudo') { M.shield = { hp: e.maxHp * C.pct, max: e.maxHp * C.pct, dome: shieldDome(e) }; return; }
  if (kind === 'cruz') { M.x = e.pos.x; M.z = e.pos.z; M.ang = Math.atan2(player.x - e.pos.x, player.z - e.pos.z) + Math.PI / 4; dangerCross(M.x, M.z, M.ang, { ...C, dur: C.dur - C.warn }); return; }
  M.list = C.zones.map(z => ({ ...z }));
}
function finish(e) { const M = bossMech; M.kind = ''; M.list.length = 0; M.shield?.dome.end(false); M.shield = null; if (e) e.mech = null; M.cd = e && e.hp / e.maxHp < .25 ? MECH.fury : MECH.every; }
// o golpe bate no escudo antes de chegar na vida; devolve o dano que sobra
export function mechAbsorb(e, dmg) {
  const s = bossMech.shield; if (!s || bossMech.boss !== e || dmg <= 0) return dmg; const was = Math.ceil(s.hp / s.max * 4); s.hp -= dmg; const now = Math.ceil(Math.max(0, s.hp) / s.max * 4);
  if (s.hp > 0) { s.dome.set(s.hp / s.max); if (now < was) popNumber(e.pos.clone().add(V(0, e.height + .8, 0)), `escudo ${Math.round(s.hp / s.max * 100)}%`, '#bfdbfe'); return 0; }
  s.dome.end(true); bossMech.shield = null; e.exposed = MECHS.escudo.open; e.stun = Math.max(e.stun, MECHS.escudo.open); e.ccImmune = 0; banner('💥 O escudo quebrou! Ataque com tudo!', 2.4); finish(e); return Math.max(0, -s.hp);
}
export function updateBossMech(dt) {
  const M = bossMech; tickMechFx(S.paused ? 0 : dt); if (S.paused || online.on) return; if (!S.playing || S.mode !== 'mmorpg') { if (M.boss) clearBossMech(); return; }
  const e = M.boss?.alive ? M.boss : enemies.find(o => o.alive && o.mechId && o.aggroed && distXZ(o.pos, player) < MECH.reach);
  if (!e || e.leashing || distXZ(e.pos, player) > MECH.reach * 2) { if (M.boss) clearBossMech(); return; }
  M.boss = e; const kind = mechOf(e);
  if (!M.kind) { if (!e.leap && (M.cd -= dt) <= 0 && distXZ(e.pos, player) < MECH.reach) begin(e, kind); return; }
  M.t += dt; const C = MECHS[M.kind]; e.cdT = Math.max(e.cdT, .5); e.special = Math.max(e.special, 1); // concentrado: não bate enquanto prepara
  if (M.shield) { M.shield.dome.follow(); if (M.t >= C.dur) { finish(e); shockRing(e.pos.clone(), [6, 1, .5], 1.4, C.r, .8, .5); sound.warCry(); if (distXZ(e.pos, player) < C.r) damagePlayer(e.dmg * C.mul, e, 'grito'); banner('📯 O escudo resistiu!', 2); } return; }
  if (M.kind === 'cruz') {
    if (M.t > C.warn && (M.tick -= dt) <= 0) { const a = M.ang + (M.t - C.warn) * C.spin; if ((player.jump || 0) < 1.6 && onCross(player.x - M.x, player.z - M.z, a)) { M.tick = C.tick; damagePlayer(e.dmg * C.mul, e, 'cruz'); } }
  } else for (const z of M.list) {
    if (z.done || M.t < z.at) continue;
    if (!z.on) { z.on = true; const c = z.aim ? leadPoint(e.pos, player, player.vx, player.vz, .35) : e.pos; z.x = c.x; z.z = c.z; dangerRing(z.x, z.z, z.r0, z.r1, z.fuse, { safe: M.kind === 'abrigo' }); }
    if (M.t >= z.at + z.fuse) { z.done = true; if (inRing(Math.hypot(player.x - z.x, player.z - z.z), z)) damagePlayer(e.dmg * z.mul, e, M.kind); }
  }
  if (M.t >= C.dur + .05) finish(e);
}
