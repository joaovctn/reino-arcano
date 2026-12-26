// Táticas dos monstros do mundo aberto (modo solo): salto, cerco, curandeiro, escudeiro e atirador.
// @imports-begin
import * as THREE from 'three';
import { V, distXZ } from '../core/util.js';
import { groundY } from '../world/buildings.js';
import { popNumber } from '../ui/hud.js';
import { GUARD, HEAL, JOBS, LEAPS, LEAP_GAP, PIERCERS, SHOT, chaseMul, chasePoint, fromFront, leadPoint, pickHurt } from './tactics_calc.js';
import { player } from '../state.js';
import { rand, rv } from '../core/math.js';
import { tokens } from './battle.js';
import { decal } from '../fx/classfx.js';
import { sound } from '../core/audio.js';
import { dust, glow, sparks } from '../fx/particles.js';
import { damagePlayer } from '../player.js';
import { enemies, hitKind } from './enemies.js';
// @imports-end
// As contas e as tabelas ficam em tactics_calc.js; aqui entra o que mexe na cena.
const WARN = '#ff6a2a';
let leapGap = 0, chaserSeq = 0;
const turn = { w: 0, x: 0, z: 0 }; // curva que o herói vem fazendo (rad/s)
const ground = p => V(p.x, groundY(p.x, p.z), p.z);
const word = (e, text, color) => popNumber(e.pos.clone().add(V(0, e.height + .5, 0)), text, color);

// ---------- aparência de cada função ----------
const metal = new THREE.MeshStandardMaterial({ color: '#59616f', metalness: .75, roughness: .42 }), rim = new THREE.MeshStandardMaterial({ color: '#a8843f', metalness: .8, roughness: .35 }), darkWood = new THREE.MeshStandardMaterial({ color: '#6b4a2b', roughness: .7 });
const healGlow = new THREE.MeshStandardMaterial({ color: '#1d5b33', emissive: '#3ddc7a', emissiveIntensity: 1.8, roughness: .3 });
let shieldGeo, bossGeo, rimGeo, staffGeo, orbGeo, bowGeo, stringGeo;
function buildGeos() {
  const s = new THREE.Shape(); s.moveTo(-.36, .5); s.quadraticCurveTo(0, .62, .36, .5); s.lineTo(.36, .02); s.quadraticCurveTo(.3, -.46, 0, -.72); s.quadraticCurveTo(-.3, -.46, -.36, .02); s.closePath();
  shieldGeo = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 10 });
  rimGeo = new THREE.TorusGeometry(.13, .035, 8, 18); bossGeo = new THREE.SphereGeometry(.09, 12, 8);
  staffGeo = new THREE.CylinderGeometry(.03, .045, 1.7, 7); orbGeo = new THREE.IcosahedronGeometry(.13, 1);
  bowGeo = new THREE.TorusGeometry(.7, .042, 6, 22, 2.2).rotateZ(-1.1); stringGeo = new THREE.CylinderGeometry(.006, .006, 1.1, 4).translate(.28, 0, 0);
}
export function dressJob(e, job) { // peça pequena e legível de longe; a cor do nome completa a leitura
  if (job === 'conjurador') { e.job = job; return; } if (!shieldGeo) buildGeos();
  const g = new THREE.Group(), k = Math.max(.75, e.height / 2.1) / (e.g.scale.x || 1), add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  if (job === 'escudeiro') { add(shieldGeo, metal); add(rimGeo, rim, 0, .05, .1); add(bossGeo, rim, 0, .05, .11); g.position.set(-.3 * k, 1.08 * k, .52 * k); g.rotation.y = -.18; }
  else if (job === 'curandeiro') { add(staffGeo, darkWood); add(orbGeo, healGlow, 0, .95, 0); g.position.set(.5 * k, .9 * k, .22 * k); g.rotation.z = -.08; }
  else { add(bowGeo, darkWood); add(stringGeo, rim); g.position.set(.46 * k, 1.15 * k, .34 * k); g.rotation.y = -Math.PI / 2; }
  g.scale.setScalar(k); g.name = 'job'; e.g.add(g); e.jobProp = g; e.job = job;
}
export function giveJob(e, job) {
  const J = JOBS[job]; if (!J || !e) return; dressJob(e, job);
  e.hp = e.maxHp = Math.round(e.maxHp * J.hp); e.dmg = Math.max(1, Math.round(e.dmg * J.dmg)); e.speed *= J.speed; e.dodge = Math.max(e.dodge || 0, job === 'atirador' ? .4 : 0);
  if (job === 'atirador') { e.role = 'ranged'; e.cd = SHOT.cd; e.reach = 32; } else if (job === 'curandeiro') { e.role = 'support'; e.cd = 3; e.reach = 24; e.healCd = 2; }
  e.mmoName = `${e.mmoName} ${J.name}`;
}

// ---------- salto e investida ----------
function startLeap(e, L, d) {
  const boss = e.worldBoss ? 1.35 : 1, to = leadPoint(e.pos, player, player.vx, player.vz, (L.wind + L.air) * (e.worldBoss ? 1.1 : 1) + .04, L.max * 1.25, turn.w), p = ground(to);
  e.leap = { t: 0, wind: L.wind * (e.worldBoss ? 1.25 : 1), air: L.air, x: to.x, z: to.z, r: L.r * boss, mul: e.worldBoss ? 1 : L.mul, up: L.kind === 'salto' ? 1.6 + d * .07 : 0, v: V(), kind: L.kind };
  e.leapCd = L.cd * rand(.85, 1.2) * boss; leapGap = LEAP_GAP; e.state = 'leap'; tokens.delete(e);
  decal('mark', p, e.leap.r, e.leap.wind + e.leap.air + .1, WARN); sound.mobSwing?.(e, e.pos);
}
// devolve true enquanto o salto dura; quem chama (updateEnemies) usa e.leap.v como velocidade
export function leapStep(e, dt) {
  const L = e.leap; if (!L) return false;
  if (e.stun > 0 && L.t < L.wind) { e.leap = null; e.leapY = 0; e.state = 'approach'; word(e, 'interrompido', '#cbd5e1'); return false; }
  L.t += dt; const u = (L.t - L.wind) / L.air;
  if (u <= 0) { L.v.set(0, 0, 0); return true; }
  if (!L.go) { L.go = true; L.v.set((L.x - e.pos.x) / L.air, 0, (L.z - e.pos.z) / L.air); if (L.kind === 'investida') dust(e.pos, 6, 1.4, 3); }
  e.leapY = L.up ? Math.sin(Math.min(1, u) * Math.PI) * L.up : 0; if (!L.up && Math.random() < .5) dust(e.pos, 1, 1, 2);
  if (u < 1) return true;
  e.leapY = 0; e.leap = null; e.state = 'approach'; e.cdT = Math.max(e.cdT, .45);
  dust(e.pos, 8, 1.8, 3); decal('crack', ground(e.pos), L.r * .9, 1.2, '#7a4a2a'); if (e.radius > .9) sound.groundSlam?.(e.pos);
  if (distXZ(e.pos, player) < L.r + .4 && (player.jump || 0) < 2) { damagePlayer(e.dmg * L.mul, e, L.kind); const dx = player.x - e.pos.x, dz = player.z - e.pos.z, q = Math.hypot(dx, dz) || 1; player.pushX = dx / q * 6; player.pushZ = dz / q * 6; }
  return false;
}
export function resetTactics() { leapGap = 0; }
export function tickTactics(dt) {
  leapGap = Math.max(0, leapGap - dt); const x = player.vx || 0, z = player.vz || 0, fast = x * x + z * z > 9 && turn.x * turn.x + turn.z * turn.z > 9;
  const w = fast && dt > 0 ? Math.atan2(turn.x * z - turn.z * x, turn.x * x + turn.z * z) / dt : 0; turn.w += (w - turn.w) * Math.min(1, dt * 3); turn.x = x; turn.z = z;
}

// ---------- decisão (chamada por think, só para monstros do mundo aberto que miram no jogador) ----------
export function tactic(e, d) {
  e.leapCd = (e.leapCd ?? rand(.5, 2.5)) - .14; e.rush = 1;
  if (e.job === 'curandeiro') return healer(e, d);
  if (e.role !== 'melee') return false;
  const sp = Math.hypot(player.vx || 0, player.vz || 0), L = LEAPS[e.mmoSpecies];
  if (L && e.leapCd <= 0 && leapGap <= 0 && !e.mech && e.stun <= 0 && e.swing <= 0 && d >= L.min && d <= L.max * (sp > 3 ? 1.15 : 1) && Math.abs(groundY(player.x, player.z) - e.pos.y) < 6) { startLeap(e, L, d); return true; }
  if (sp >= 3 && d > e.reach + 1.6) {
    e.chaseSlot ??= chaserSeq++; const p = chasePoint(e.chaseSlot, player, player.vx, player.vz); e.goal.set(p.x, 0, p.z); e.rush = chaseMul(d, sp); e.state = 'approach'; return true;
  }
  return false;
}

// ---------- curandeiro: canta 1,4 s e devolve vida ao mais ferido; atordoar ou empurrar corta o canto ----------
function healer(e, d) {
  e.healCd = (e.healCd ?? 2) - .14; e.healTarget = null; if (e.castHeal) { e.goal.copy(e.pos); e.state = 'heal'; return true; }
  if (e.healCd > 0) return false; // sem cura pronta: o comportamento de apoio que já existia (recua e lança fogo)
  const t = pickHurt(enemies.filter(o => o.alive && !o.dummy && o.mmoHome && !o.worldBoss && distXZ(o.pos, e.pos) < HEAL.range)); if (!t || d > 45) return false;
  e.castHeal = { t: 0, on: t }; e.state = 'heal'; e.goal.copy(e.pos); word(e, '✚ curando…', '#86efac'); decal('rune', ground(e.pos), 1.8, HEAL.cast, '#3ddc7a'); return true;
}
export function healerTick(e, dt) {
  const c = e.castHeal; if (!c) return;
  if (e.stun > 0 || e.frozen > 0) { e.castHeal = null; e.healCd = HEAL.cd * .6; word(e, 'cura interrompida!', '#fde047'); return; }
  c.t += dt; if (Math.random() < .5) glow.add(e.pos.x + rv(.4), e.pos.y + e.height * .8, e.pos.z + rv(.4), 0, rand(.6, 1.6), 0, .5, .3, .05, [.8, 3, 1.2], [.1, .8, .3], 1, 0, 0);
  if (c.t < HEAL.cast) return; e.castHeal = null; e.healCd = HEAL.cd; const h = c.on; if (!h.alive) return;
  const n = Math.min(h.maxHp - h.hp, h.maxHp * HEAL.pct); h.hp += n; if (n >= 1) word(h, `+${Math.round(n)}`, '#4ade80'); sound.heal(e.pos);
  for (let i = 0; i < 14; i++) { const p = e.pos.clone().lerp(h.pos, i / 14); glow.add(p.x, p.y + 1.4, p.z, 0, .8, 0, .6, .5, .08, [.8, 3.4, 1.3], [.1, .8, .3], 1, 0, 0); }
}

// ---------- escudeiro: apara de frente até o escudo quebrar; pelas costas dói mais ----------
export function shieldMul(e, from, wide) {
  if (e.job !== 'escudeiro' || e.shieldBroken) return 1;
  if (!fromFront(e.pos, e.g.rotation.y, from)) { if (Math.random() < .4) word(e, 'pelas costas!', '#fde047'); return GUARD.back; }
  if (PIERCERS.has(hitKind.name)) { if (Math.random() < .5) word(e, 'furou o escudo!', '#ffcf5a'); return 1; }
  e.blockT = .4; sparks(e.pos.clone().add(V(0, e.height * .55, 0)), 5, [4, 4, 3], 4); if (Math.random() < .3) word(e, '🛡️ aparou', '#93c5fd'); return wide ? GUARD.area : GUARD.block;
}
export function shieldWear(e, blocked) { // o que ele aparou vai rachando o escudo
  if (e.job !== 'escudeiro' || e.shieldBroken || blocked <= 0) return; e.shieldHit = (e.shieldHit || 0) + blocked;
  if (e.shieldHit < e.maxHp * GUARD.breakPct) return; e.shieldBroken = true; e.stun = Math.max(e.stun, GUARD.stun); if (e.jobProp) { e.g.remove(e.jobProp); e.jobProp = null; }
  word(e, 'ESCUDO PARTIDO!', '#fde047'); sparks(e.pos.clone().add(V(0, 1.4, 0)), 26, [5, 4.4, 2.4], 9); sound.crumble?.(e.pos);
}
