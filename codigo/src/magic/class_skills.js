// Combate 3D Estilo Lineage 2 (v56.0):
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { S, mods, player, stats } from '../state.js';
import { groundY } from '../world/buildings.js';
import { damageEnemy, enemies, hitKind, lastHit } from '../enemies/enemies.js';
import { center, flatForward, freezeEnemy, withKind } from './spells.js';
import { beam, embers, frostMark, implode, shockRing, spike } from '../fx/spellfx.js';
import { dust, fire, flashLight, glow, sparks } from '../fx/particles.js';
import { sound } from '../core/audio.js';
import { banner, popNumber } from '../ui/hud.js';
import { meta, saveMeta } from '../meta/talents.js';
import { V, distXZ } from '../core/util.js';
import { attachGlbToGroup, syncHeroClassAvatar } from '../core/assets3d.js';
import { strikeTime } from '../fx/strikes.js';
import { VS_MONSTER, calcClassSkillDamage, classSkillById, classSkillMul, heroAvatarAssetForClass, heroClassById, nextWarriorStance, starterWeaponForClass, warriorStanceById } from '../meta/classes_calc.js';
import { classUsesTargetLock, l2ProfileForClass } from '../meta/l2_combat_calc.js';
import { aimPoint } from '../aim.js';
import { gearLook, refreshLiveStats } from '../meta/gear.js';
import { toast } from '../meta/achievements.js';
import { cycleTarget, tgt } from '../ui/target.js';
import { triggerFovPunch } from '../fx/cinema34.js';
import { forgeWeaponBonuses } from '../world/raid_systems_calc.js';
import { triggerDodgeRoll, triggerWarriorTaunt } from '../world/raid_systems.js';
import { arrowRain, chainTo, clearClassFx, crescent, decal, dome, freeShot, later, shotMesh, spinShot, spiritTo, updateClassFx } from '../fx/classfx.js';
import { clamp, rand, rv } from '../core/math.js';
import { online, onlineCast } from '../online/state.js';
import { evolved, levelPower, passiveBonuses, treeSkill } from '../meta/skill_tree.js';
import { passives, tech, techLocked } from '../meta/tree_state.js';
import { awaken, countCast } from './power.js';
import { FX, applyFx } from '../enemies/status_calc.js';
import { igniteArea } from '../world/extras.js';
import { sweepDist } from './targeting.js';
import { parry, parryPress } from './parry.js';
import { mageHasPad, magePadHtml, padDown, pressed, syncMageBar } from '../ui/combat_pad.js';
import { battle } from '../enemies/battle.js';
import { AIMED } from './mage_forms.js';
import { classForm } from './class_forms.js';
import { clearSupreme, isSupreme, supremeFx, updateSupreme } from './supreme.js';
import { lvl } from '../meta/progress.js';
import { basicHit, classShow, isShown } from './class_show.js';
import { SKY_LEGENDS, hasLegendShow, legendShow } from './legend_show.js';
import { SUP2 } from './supreme2.js';
import { strikeShow } from './weapon_show.js';
import { held } from './hold_cast.js';
import { rideSwing, riding } from '../online/field.js';
import { aether } from '../fx/aether.js';
import { armDur, armFire, armHit, armMove, armShot, armSound, armSpin, basicReady, heroArm, meleeArm, pickArm } from './arm_combat.js';
import { armOpen, armsOf } from '../meta/arms_calc.js';
import { openArsenal } from '../ui/arsenal.js';
import { MOBILE } from '../config.js';
import { pillarStrike } from '../world/dungeon2.js';
import { exploreStrike } from '../world/explore29.js';
import { HOLD_COST, HOLD_K } from './charge.js';
import { chargeShow } from './charge_show.js';
// @imports-end
// - Guerreiro: Avatar blindado (royal_guard.glb), Auto-Approach L2, combo 3 golpes de espada com Arco de Lâmina 3D + Soulshot
// - Arqueiro: Avatar arqueiro (archer.glb), Barra de Tensão de Arco L2 + Flecha 3D física teleguiada + Soulshot
// - Mago das Trevas: Avatar necromante (necromancer.glb), Barra de Cast L2 + Círculo Rúnico + Blessed Spiritshot + Esqueletos Aliados
// - Mago Arcano: Avatar mago (hero.glb) + barra completa de magias + Target Ring L2

export const classState = {
  shieldWallT: 0,
  eagleEyeT: 0,
  rageT: 0,      // Grito de Guerra: +20% de dano
  oathT: 0,      // Pacto Necrótico, forma mestre: +25% de dano
  power: {},     // força da carga do último lançamento de cada técnica (charge.js)
  gustT: 0,      // Passo do Vento, forma mestre: ataque 30% mais rápido
  souls: 0, soulsT: 0, // Dreno de Alma, forma mestre: +4% por alma
  traps: [], burns: [],
  cooldowns: {},
  skeletons: [],
  pits: [],
  projectiles: [],
  trailColor: '#ffd9a8',
  comboStep: 0,
  cast: null // { label, color, t, dur, target, skillId, baseDmg, kind }
};

let barEl = null;
let castBarEl = null;
let shopModalEl = null;
let targetRingMesh = null;
let castCircleMesh = null;

export function getActiveHeroClass() {
  return heroClassById(meta.heroClass || 'mage');
}

export function getWarriorStance() {
  const a = heroArm(); return getActiveHeroClass().id === 'warrior' ? a : warriorStanceById('sword_1h');
}

// ---------- quanto vale um golpe ----------
// HIT = dano de um golpe de força 1 no nível 1. Daí em diante crescem: o nível (levelPower, dentro de damageEnemy),
// atributos, talentos e equipamento (mods.dmg, que já traz o bônus da classe), a maestria, a árvore e os reforços ativos.
const HIT = 7.5;
const NEUTRAL = evolved('', '', null, 0); // no mundo online quem aplica caminho e nível é o servidor
const MELEE_FORM = new Set(['heavy_cleave', 'seismic_slam', 'war_flame_blade']); // o desenho espera a lâmina chegar
const techNow = id => { if (!online.on) return tech(meta.heroClass, id); const o = online.tech?.(id), l = online.legend?.(id); let v = o ? { ...NEUTRAL, path: o.key, dur: o.buffT || 0, master: o.master } : NEUTRAL; if (l) v = { ...v, echo: l.echo || 0, cdMul: l.cd || 1 }; return v; }; // lendário online: dano e efeito são do servidor; daqui saem só a recarga e o segundo golpe
// 0 = aberta; senão, o nível em que abre
export const lockedAt = (cls, id) => (online.on ? online.locked?.(id) || 0 : techLocked(cls, id) ? treeSkill(cls, id).lv : 0);
const pasNow = () => (online.on ? passiveBonuses(null) : passives());
const buffMul = () => (classState.rageT > 0 ? 1.2 : 1) * (classState.oathT > 0 ? 1.25 : 1) * (1 + .04 * classState.souls);
const hitPower = () => HIT * (mods.dmg || 1) * pasNow().dmgMul * buffMul();
// recarga e custo com tudo o que mexe neles (online: o caminho escolhido lá, que o servidor também confere)
export function skillCd(skill) { const o = online.on ? online.tech?.(skill.id) : null, v = techNow(skill.id); return skill.cd * (o?.cd || 1) * v.cdMul * (online.on ? 1 : (mods.cdMul || 1) / (awaken.t > 0 ? 3 : 1)); }
export function skillCost(skill) { const o = online.on ? online.tech?.(skill.id) : null, v = techNow(skill.id); return Math.round((skill.cost || 0) * (o?.cost || 1) * v.costMul * (online.on ? 1 : (mods.cost ?? 1) * (awaken.t > 0 ? 0 : 1))); }
// tempo que falta de um reforço, para o próprio botão mostrar (nada novo na tela)
export const buffLeft = id => ({ shield_wall: classState.shieldWallT, eagle_eye: classState.eagleEyeT, war_war_cry: classState.rageT, dk_necro_pact: classState.oathT, arc_wind_step: classState.gustT, soul_drain: classState.soulsT })[id] || 0;

export function isShieldWallActive() {
  return classState.shieldWallT > 0;
}

export function classDamageTakenMul() {
  const cls = getActiveHeroClass();
  const stanceMul = heroArm().armorMul;
  return (classState.shieldWallT > 0 ? 0.40 : 1.0) * stanceMul * pasNow().taken;
}

export function classTempSpeedMul() {
  return (classState.eagleEyeT > 0 ? 1.25 : 1) * pasNow().speedMul;
}

// crítico além do que já está em mods.crit (o da classe entra por meta/rpg_state.js): reforço ativo, passiva e técnica.
// É lido por damageEnemy, o ÚNICO lugar que sorteia crítico. Antes sorteava aqui e lá: dois críticos no mesmo golpe.
let skillCrit = 0;
export function classCritExtra() { return (classState.eagleEyeT > 0 ? 0.45 : 0) + pasNow().crit + skillCrit; }

// Muralha com Represália: cada golpe aparado volta como um contra-ataque (player.js chama)
export function shieldWallReturn(src) {
  if (classState.shieldWallT <= 0 || !src?.alive || !techNow('shield_wall').master) return;
  withKind('blade', () => damageEnemy(src, hitPower() * .8 * getWarriorStance().dmgMul, player, 3)); crescent(V(player.x, groundY(player.x, player.z), player.z), player.yaw, { r: 1.8, color: '#ffe0a0', tilt: rv(1), life: .2 });
}

function ensureClassSlots(classId) {
  meta.classSlots = meta.classSlots || {};
  if (!Array.isArray(meta.classSlots[classId]) || meta.classSlots[classId].length !== 2) {
    meta.classSlots[classId] = [null, null];
  }
  meta.classOwned = meta.classOwned || {};
  if (!Array.isArray(meta.classOwned[classId])) {
    meta.classOwned[classId] = [];
  }
  return meta.classSlots[classId];
}

function ensureTargetRing() {
  if (targetRingMesh) return targetRingMesh;
  const g = new THREE.Group();
  const outer = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.18, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#c0392b', transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })
  );
  const inner = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.72, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#d9a441', transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })
  );
  g.add(outer, inner);
  g.visible = false;
  scene.add(g);
  targetRingMesh = g;
  return g;
}

function ensureCastCircle() {
  if (castCircleMesh) return castCircleMesh;
  const m = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.25, 32).rotateX(-Math.PI / 2),
    aether(new THREE.MeshBasicMaterial({ color: '#c084fc', transparent: true, opacity: 0.78, side: THREE.DoubleSide }), { soft: 0 })
  );
  m.visible = false;
  scene.add(m);
  castCircleMesh = m;
  return m;
}

function ensureCastBarEl() {
  if (castBarEl) return castBarEl;
  castBarEl = document.createElement('div');
  castBarEl.id = 'l2castbar';
  castBarEl.hidden = true;
  castBarEl.innerHTML = '<div class="l2c-fill"></div><span class="l2c-txt"></span>';
  document.body.appendChild(castBarEl);
  return castBarEl;
}

function findNearestAliveEnemy(maxDist = 38) {
  let best = null, bestD = maxDist;
  for (const e of enemies) {
    if (!e.alive) continue;
    const d = distXZ(e.pos, player);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

export function facePoint(x, z) {
  const dx = x - player.x, dz = z - player.z;
  if (dx * dx + dz * dz > 0.01) {
    player.yaw = Math.atan2(-dx, -dz);
  }
}

// Toca um golpe no esqueleto do herói (fx/armrig.js): nome do movimento, duração e quantas voltas o corpo dá
export const heroMove = (name, dur) => playMove(name, dur); // aparar usa a mesma pose da Muralha (magic/parry.js)
export function playMove(name, dur = .42, spin = 0) {
  player.attackMove = name; player.attackDur = dur; player.attackAnimT = dur; player.attackSpin = spin;
  player.attackNonce = (player.attackNonce || 0) + 1;
}
// toca um golpe de corpo inteiro (fx/strikes.js) e devolve quando a lâmina acerta, em segundos
const heroStyle = () => heroArm().id;
function playStrike(name, mul = 1, spin = 0) { const t = strikeTime(name, heroStyle(), mul); playMove(name, t.dur, spin); return t; }
// passo à frente: só quando há alguém na direção do golpe e um pouco longe; colado no inimigo o pé fica no lugar
export function lunge(speed, near = null) {
  if (!speed || player.rooted > 0 || (player.jump || 0) > .1) return; const f = flatForward(); let gap = Infinity;
  for (const e of near ? [near] : enemies) { if (!e?.alive || e.cloak) continue; const dx = e.pos.x - player.x, dz = e.pos.z - player.z, d = Math.hypot(dx, dz) || .01; if (d < 6 && (dx * f.x + dz * f.z) / d > .6) gap = Math.min(gap, d - (e.radius || .9)); }
  if (gap > 1.1 && gap < 4.5) { const k = speed * Math.min(1, gap / 2.4); player.mx += f.x * k; player.mz += f.z * k; }
}
const weaponMove = step => (getWarriorStance().id === 'dual_sword' ? 'dual' : 'swing') + step % 3;
// de onde saem as flechas e as magias: a mão estendida, não a barriga
const bowPos = () => { const f = flatForward(); return V(player.x + f.x * .75, groundY(player.x, player.z) + 1.52 + (player.jump || 0), player.z + f.z * .75); };
const orbPos = () => { const f = flatForward(); return V(player.x + f.x * .8, groundY(player.x, player.z) + 1.5 + (player.jump || 0), player.z + f.z * .8); };

// passa para o próximo tipo de arma já aberto no seu nível (tecla e testes); pela tela, quem escolhe é o Arsenal (ui/arsenal.js)
export function cycleWarriorStance() {
  const cls = getActiveHeroClass().id, lv = online.on ? online.me?.lv || 1 : lvl.level || 1, open = armsOf(cls).filter(a => armOpen(cls, a.id, lv)), next = open[(open.findIndex(a => a.id === heroArm().id) + 1) % open.length];
  return pickArm(next.id) ? next : null;
}

export function clearClassEntities() {
  for (const sk of classState.skeletons) {
    sk.g.__glbAnim?.dispose?.();
    sk.g.traverse(o => {
      if (o.isMesh && !o.userData.__glbShared) {
        o.geometry?.dispose?.();
        if (Array.isArray(o.material)) o.material.forEach(m => m.dispose?.());
        else o.material?.dispose?.();
      }
    });
    scene.remove(sk.g);
  }
  classState.skeletons.length = 0;
  classState.pits.length = 0; classState.traps.length = 0; classState.burns.length = 0;
  classState.rageT = classState.oathT = classState.gustT = classState.soulsT = classState.souls = 0;
  for (const pr of classState.projectiles) freeShot(pr.mesh);
  classState.projectiles.length = 0;
  clearClassFx(); clearSupreme();
  classState.shieldWallT = 0;
  classState.eagleEyeT = 0;
  classState.cast = null;
  if (targetRingMesh) targetRingMesh.visible = false;
  if (castCircleMesh) castCircleMesh.visible = false;
  if (castBarEl) castBarEl.hidden = true;
}

// Cura pelo dano que saiu DE VERDADE (não pelo calculado: matar um lobo com 10 de vida não cura 300).
// Teto por golpe: 6% da vida, para um golpe em seis inimigos ajudar sem encher a barra sozinho.
function applyLifeSteal(real, ls) {
  if (ls <= 0 || real <= 0) return;
  stats.hp = Math.min(stats.maxHp || 100, stats.hp + Math.min(real * ls, (stats.maxHp || 100) * .06));
}
// põe o efeito e, se for novidade, mostra a palavra em cima do inimigo
function inflict(e, id, v = NEUTRAL) {
  if (e.online || !e.alive) return;
  if (id === 'burn') { e.burnT = Math.max(e.burnT || 0, 3); return; } // o fogo já existia (magic/spells.js)
  if (applyFx(e, id, hitPower(), { dotMul: v.dotMul })) popNumber(e.pos.clone().add(V(0, (e.height || 2) + .5, 0)), FX[id].word, FX[id].color);
}
// ---------- lendários (meta/legends_calc.js) ----------
export function legendFx(e, fx, skillId = '') { if (e.online || !e.alive) return; if (fx === 'chill') { e.chill = Math.min(1, (e.chill || 0) + .6); popNumber(e.pos.clone().add(V(0, (e.height || 2) + .5, 0)), 'CONGELADO', '#9be7ff'); } else if (applyFx(e, fx, hitPower())) popNumber(e.pos.clone().add(V(0, (e.height || 2) + .5, 0)), FX[fx].word, FX[fx].color); }
function legendEcho(e, skillId, k, kind, color, frac) {
  later(.42, () => { if (!e.alive || !S.playing) return; const p = e.pos.clone().add(V(0, (e.height || 2) * .55, 0)); if (skillId === 'heavy_cleave') crescent(e.pos.clone(), player.yaw + 2.4, { r: 2.4, color: '#ffb35a', tilt: 1.1, life: .26 }); sparks(p, 14, [5, 3, 1], 7); dealClassDmg(e, skillId, k * frac, 2, kind, color, false, true); });
}
const stunFor = (e, t) => { if (t > 0 && !e.online) e.stun = Math.max(e.stun || 0, t); };

const WIDE_SKILLS = new Set(['whirlwind', 'seismic_slam', 'arrow_rain', 'abyss_pit', 'shadow_nova', 'dk_abyss_chains', 'war_war_cry', 'raise_dead', 'dk_necro_pact', 'war_judgment', 'arc_hunt', 'dk_reaper', 'war_titan', 'arc_dragon', 'dk_gate']);
// baseDmg: força do golpe em relação a 1 (as frações vêm de cada técnica: 3 flechas de 0,55, 2 giros de 0,5…)
export function dealClassDmg(e, skillId, k = 1, knock = 5, kind = 'blade', shotColor = null, heavy = false, echoed = false) {
  if (!e || !e.alive) return 0;
  const cls = getActiveHeroClass(), v = techNow(skillId), basic = skillId.startsWith('basic_');
  let dmg = hitPower() * k * (online.on ? 1 : classState.power[skillId] || 1) * classSkillMul(skillId) * (VS_MONSTER[cls.id] || 1) * v.dmgMul * (cls.id === 'warrior' ? getWarriorStance().dmgMul : 1);
  if ((skillId === 'heavy_cleave' || skillId === 'war_judgment') && v.master && e.hp < (e.maxHp || 1) * .35) dmg *= 2; // Decapitar
  const origin = V(player.x, groundY(player.x, player.z), player.z), wasBasic = hitKind.basic;
  hitKind.basic = basic; hitKind.name = skillId; hitKind.wide = WIDE_SKILLS.has(skillId); skillCrit = skillId === 'piercing_arrow' ? .15 : skillId === 'rapid_shot' ? .15 : 0;
  try { withKind(kind, () => damageEnemy(e, dmg, origin, e.huge ? 0 : knock)); } finally { hitKind.basic = wasBasic; hitKind.name = ''; hitKind.wide = false; skillCrit = 0; }
  const real = lastHit.applied, isCrit = lastHit.crit; if (classState.log) classState.log[skillId] = (classState.log[skillId] || 0) + real; // medidor (só nos testes)
  if (skillId !== 'raise_dead') applyLifeSteal(real, (cls.bonuses.lifeSteal || 0) + pasNow().leech + (skillId === 'soul_drain' ? 0 : v.leech));
  if (v.fx && !basic) inflict(e, v.fx, v); if (v.legFx) legendFx(e, v.legFx, skillId);
  if (v.echo && !echoed) legendEcho(e, skillId, k, kind, shotColor, v.echo); // lendário que repete o golpe
  // Hitstop + FOV punch + Soulshot / Blessed Spiritshot (Onda 1 Game Feel)
  S.hitStop = Math.max(S.hitStop || 0, isCrit || heavy ? 0.052 : 0.032);
  if (isCrit || heavy) triggerFovPunch?.(isCrit ? 2.6 : 1.8);
  const hitPos = e.pos.clone().add(V(0, (e.height || 2) * 0.55, 0));
  if (shotColor) { // faísca curta e direcional, saindo do ponto do golpe para trás do alvo
    const c = new THREE.Color(shotColor), d = V(e.pos.x - player.x, 0, e.pos.z - player.z).normalize();
    for (let i = 0; i < (isCrit ? 20 : 10); i++) glow.add(hitPos.x - d.x * .4, hitPos.y + rv(.3), hitPos.z - d.z * .4, d.x * rand(1, 9) + rv(5), rand(-1, 6), d.z * rand(1, 9) + rv(5), rand(.18, .42), isCrit ? .13 : .085, .015, [1 + c.r * 2.4, .8 + c.g * 2.4, .6 + c.b * 2.4], [c.r, c.g * .5, c.b * .5], 1, 2.5, 14);
  }
  return real;
}

// ---------- mira ----------
// Sem travar ninguém: entre os inimigos à frente, o que está mais perto da direção em que você olha.
// O Mago das Trevas atirava reto na horizontal: qualquer morro engolia a magia e qualquer descida fazia passar por cima.
const STRONG = 1.7; // força do terceiro tiro da série (servidor: Data.StrongShot)
const AIM_CONE = .94; // Arqueiro: ~20° para cada lado. Mais fechado que o das outras classes, porque a graça dele é mirar
export function softTarget(range = 34, cone = .86) {
  if (classUsesTargetLock(meta.heroClass) && tgt.e?.alive && distXZ(player, tgt.e.pos) < 42) return tgt.e;
  const f = flatForward(); let best = null, bs = Infinity;
  for (const e of enemies) {
    if (!e.alive || e.cloak) continue; const dx = e.pos.x - player.x, dz = e.pos.z - player.z, d = Math.hypot(dx, dz) || .01; if (d > range + (e.radius || 1)) continue;
    const c = (dx * f.x + dz * f.z) / d; if (c < cone && d > 3) continue; if (c < .3) continue;
    const sc = d + (1 - c) * 60; if (sc < bs) { bs = sc; best = e; }
  }
  return best;
}
// ponto no chão para o que cai ou nasce lá: o alvo; senão onde a mira toca, mas nunca além do alcance
function groundAim(range = 24) {
  const t = softTarget(range + 6), f = flatForward(); let p = t ? t.pos.clone() : aimPoint(center()); const d = p ? distXZ(p, player) : Infinity;
  if (!p || d > range + 6) p = V(player.x + f.x * range * .6, 0, player.z + f.z * range * .6);
  p.y = groundY(p.x, p.z); return p;
}

export function spawnClassProjectile({ pos, dir, speed, color, size = 1, width = .16, trail = 1.8, life = 2, pierce = false, skillId, baseDmg, kind = 'blade', curse = false, target = null, arrowVisual = false, lance = false, wake = null, ghost = false, hug = true, strong = false, shape = '', arm = '', splash = 0, reach = 0 }) {
  const obj = shotMesh(shape || (arrowVisual ? 'arrow' : lance ? 'lance' : 'dark'), color, { trail, width, size });
  obj.position.copy(pos); obj.lookAt(pos.clone().add(dir));
  classState.projectiles.push({ mesh: obj, pos: pos.clone(), dir: dir.clone().normalize(), speed, life, pierce, hitIds: new Set(), skillId, baseDmg, kind, curse, color, target, wake, ghost, strong, arm, splash, reach, arrow: arrowVisual || shape === 'arrow' || shape === 'bolt' || shape === 'knife', hug: hug && !ghost && Math.abs(dir.y) < .3 });
}

// flecha ou esfera só para os olhos (golpe de outro jogador no mundo online)
export function ghostShot(p, f, arrow, id, strong = false) { spawnClassProjectile({ pos: p, dir: f, speed: 62, color: strong && arrow ? '#ffd45a' : arrow ? '#d8d2b0' : '#9a4df0', arrowVisual: arrow, lance: id === 'shadow_lance', size: id === 'piercing_arrow' ? 1.6 : strong ? arrow ? 1.35 : 1.9 : 1, width: arrow ? strong ? .36 : .18 : .5, trail: strong ? 4 : 2.4, wake: strong ? arrow ? [2.8, 1.9, .6] : [2.1, .5, 3.4] : null, life: .55, baseDmg: 0, ghost: true }); }

function spawnAllySkeleton(x, z) {
  while (classState.skeletons.length >= (techNow('raise_dead').master ? 4 : 3)) {
    const old = classState.skeletons.shift();
    old.g.__glbAnim?.dispose?.();
    scene.remove(old.g);
  }
  const g = new THREE.Group();
  const y = groundY(x, z);
  g.position.set(x, y, z);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.72, 20).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#6d28d9', transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.position.y = 0.08;
  ring.userData.__keepVisible = true;
  g.add(ring);
  scene.add(g);
  attachGlbToGroup(g, 'mob_skeleton', { targetHeight: 1.85 });
  g.position.y = y - 2; dust(V(x, y, z), 10, 1.2, 2.4); // sai de dentro da terra
  for (let i = 0; i < 14; i++) glow.add(x + rv(.6), y + .1, z + rv(.6), rv(1), rand(1, 4), rv(1), rand(.5, 1), .24, .04, [1.5, .4, 2.4], [.2, 0, .4], 1, 1, 0);
  classState.skeletons.push({ g, pos: V(x, y, z), life: (35 + pasNow().boneLife) * (techNow('raise_dead').master ? 2 : 1), atkCd: .9, rise: .9 });
}

// Executa o golpe físico real de espada do Guerreiro (Lineage 2 melee swing)
function executeWarriorSwing(target) {
  const prof = l2ProfileForClass('warrior');
  const fb = forgeWeaponBonuses(meta.eq?.staff?.plus || 0);
  const now = performance.now();
  const cdMul = getWarriorStance().cdMul * fb.speedMul;
  classState.cooldowns.basic_sword = now + Math.round(460 * cdMul);

  const gy = groundY(player.x, player.z);
  const pos = V(player.x, gy, player.z);
  if (target?.alive) facePoint(target.pos.x, target.pos.z);

  const step = classState.comboStep;
  classState.comboStep = (step + 1) % 3; if (step === 0) classState.comboRun = (classState.comboRun || 0) + 1; const alt = step < 2 && classState.comboRun % 2 === 0 && getWarriorStance().id !== 'dual_sword'; // uma volta sim, outra não
  const heavy = step === 2, T = playStrike(alt ? 'swing' + (3 + step) : weaponMove(step), fb.speedMul, armSpin(getWarriorStance().id, alt ? 'swing' + (3 + step) : weaponMove(step))); lunge(T.step, target);
  classState.trailColor = fb.auraTier > 0 ? fb.auraColor : '#ffd9a8';
  sound.weaponSwing?.(getWarriorStance().id, step, heavy); onlineCast('basic_sword');
  const W = getWarriorStance(), reach = (prof.range + (W.reach || 0)) * fb.rangeMul;
  const baseDmg = .8 * (heavy ? 1.18 : 1.0) * (W.hit || 1);
  later(T.hit, () => { // o dano acontece quando a lâmina passa pelo inimigo, não quando o botão é apertado
    const f = flatForward(), at = V(player.x, groundY(player.x, player.z), player.z);
    strikeShow(W.id, step, alt, at, player.yaw, { color: classState.trailColor, r: fb.rangeMul, mine: true });
    let hits = 0;
    for (const e of enemies) {
      if (!e.alive || distXZ(e.pos, at) > reach + (e.radius || 0.9)) continue;
      const toE = e.pos.clone().sub(at); toE.y = 0;
      if (e !== target && toE.lengthSq() > 0.01 && toE.normalize().dot(f) < (heavy && (W.id === 'spear' || W.id === 'greatsword') ? -1 : W.cone ?? .18)) continue;
      dealClassDmg(e, 'basic_sword', baseDmg, heavy ? 7 : 3, 'blade', fb.auraTier > 0 ? fb.auraColor : '#ffd08a', heavy);
      hits++;
    }
    if (hits > 0) {
      sound.weaponHit?.(W.id, heavy);
      stats.mp = Math.min(stats.maxMp || 100, stats.mp + hits * 8);
      S.hitStop = Math.max(S.hitStop || 0, (heavy ? .085 : .05) * (W.id === 'axe_2h' || W.id === 'greatsword' ? 1.5 : W.id === 'hammer' ? 1.9 : 1)); player.kick = { t: 0, side: alt || step === 1 ? 1 : -1, k: heavy ? 1.7 : 1 }; // a lâmina prende um instante no corpo e a câmera acompanha o lado do corte
      if (heavy) S.shake = Math.max(S.shake, 0.22);
    } else if (heavy) dust(at.clone().addScaledVector(f, 1.8), 4, .8, 1.6);
  });
  refreshClassSkillBar();
  return true;
}

// Inicia barra de disparo (Arqueiro) ou conjuração (Mago das Trevas) estilo Lineage 2
function startL2BasicCast(cls, target) {
  const prof = l2ProfileForClass(cls.id);
  const fb = forgeWeaponBonuses(meta.eq?.staff?.plus || 0);
  const A = heroArm(), own = armShot(A.id), draws = A.way === 'bow' || A.way === 'xbow'; if (A.way === 'swing') return meleeArm(cls, A, target);
  const baseDmg = (cls.id === 'archer' ? .72 : .95) * A.hit; // a esfera sombria demora mais para sair: cada uma pesa mais
  if (target?.alive) facePoint(target.pos.x, target.pos.z);
  const haste = (online.on ? 1 : fb.speedMul) * (classState.gustT > 0 ? .7 : 1), castDur = Math.max(.08, (cls.id === 'mage' ? .14 : prof.castTime) * haste * (draws ? A.cdMul : own ? .8 : 1)), now = performance.now(); // online quem dita o ritmo é o servidor
  classState.basicN = now - (classState.basicAt || 0) > 2600 ? 1 : (classState.basicN || 0) % 3 + 1; classState.basicAt = now; classState.cooldowns[cls.basicAttack.id] = now + Math.round(cls.basicAttack.cd * A.cdMul * haste); // a recarga conta do aperto, não da soltura: antes o preparo somava e o tiro saía 30% mais lento
  if (draws) {
    player.attackAnimT = 0; sound.bowDraw?.();
  } else if (own) {
    const n = classState.basicN - 1; playMove(armMove(A.id, n), armDur(A.id, n)); player.castT = 0;
  } else {
    classState.castN = (classState.castN || 0) + 1; playMove(classState.castN % 2 ? 'cast' : 'cast1', castDur * 2); player.castT = castDur + 0.12;
  }
  classState.cast = {
    arm: A.id, strong: classState.basicN === 3 && cls.id !== 'mage', // o terceiro de cada série é o forte
    color: fb.auraTier > 0 ? fb.auraColor : prof.shotColor,
    t: 0,
    dur: castDur,
    target: target?.alive ? target : null,
    skillId: cls.basicAttack.id,
    baseDmg,
    kind: cls.id === 'archer' ? 'blade' : cls.id === 'mage' ? 'arcane' : 'shadow',
    isBow: draws, quiet: !!own // quiet: sem o círculo no chão, senão a cada golpe rápido ele piscava
  };
  return true;
}

function finishL2BasicCast(c) {
  const cls = getActiveHeroClass();
  const prof = l2ProfileForClass(cls.id);
  const fb = forgeWeaponBonuses(meta.eq?.staff?.plus || 0);
  onlineCast(c.skillId);

  const gy = groundY(player.x, player.z);
  const origin = V(player.x, gy + 1.48, player.z);
  const locked = c.target?.alive ? c.target : null, target = locked || softTarget(c.arm === 'knives' ? 20 : c.arm === 'longbow' ? 40 : 32, cls.id === 'archer' ? AIM_CONE : .86);
  let dir = flatForward();
  if (target) {
    if (locked) facePoint(target.pos.x, target.pos.z);
    dir = target.pos.clone().add(V(0, (target.height || 1.8) * 0.55, 0)).sub(origin).normalize();
  }
  if (armShot(c.arm)) {
    if (c.isBow) playMove(armMove(c.arm, 0), armDur(c.arm, 0)); armSound(c.arm, undefined, c.strong); const from = c.isBow || cls.id === 'archer' ? bowPos() : orbPos(); if (c.arm === 'astral' || c.arm === 'skullstaff') implode(from, armShot(c.arm).hit, 7, .8, .12, .14);
    armFire(c.arm, from, dir, { strong: c.strong, target, skillId: c.skillId, baseDmg: c.baseDmg, kind: c.kind, mine: true, tint: fb.auraTier > 0 ? fb.auraColor : '' }); stats.mp = Math.min(stats.maxMp || 100, stats.mp + 6);
  } else if (c.isBow) {
    sound.bowRelease?.(); playMove('shot', .42);
    spawnClassProjectile({
      pos: bowPos(), dir, speed: 74, color: c.strong ? '#ffd45a' : fb.auraTier > 0 ? fb.auraColor : '#d8d2b0', trail: c.strong ? 4.6 : 2.2, size: c.strong ? 1.35 : 1, width: c.strong ? .36 : .18, wake: c.strong ? [2.8, 1.9, .6] : null, strong: c.strong,
      skillId: 'basic_arrow', baseDmg: c.baseDmg, kind: 'blade', target, arrowVisual: true, pierce: classState.eagleEyeT > 0 && techNow('eagle_eye').master
    });
    stats.mp = Math.min(stats.maxMp || 100, stats.mp + 6);
  } else {
    sound.darkCast?.();
    implode(orbPos(), [1.8, .5, 2.8], 8, .9, .12, .14);
    spawnClassProjectile({
      pos: orbPos(), dir, speed: c.strong ? 52 : 56, color: fb.auraTier > 0 ? fb.auraColor : '#9a4df0', trail: c.strong ? 3.6 : 2.6, width: c.strong ? .9 : .5, size: c.strong ? 1.9 : 1.1, wake: c.strong ? [2.1, .5, 3.4] : [1.3, .3, 2.1], strong: c.strong,
      skillId: 'basic_shadow', baseDmg: c.baseDmg, kind: 'shadow', target
    });
    stats.mp = Math.min(stats.maxMp || 100, stats.mp + 5);
  }
  refreshClassSkillBar();
}

// Um aperto, um ataque; segurar repete, soltar para (ui/combat_pad.js). Ninguém escolhe alvo, anda nem gira a câmera pelo jogador:
// o golpe sai para onde ele mira. O alvo do 🎯 só vale quando o próprio jogador travou.
export function castBasicClassAttack() {
  if (!S.playing || S.paused || online.dead || player.soar) return false;
  const cls = getActiveHeroClass();
  if (riding()) return rideSwing();
  if (!basicReady()) return false; // cajado: o básico é a tempestade de segurar
  const now = performance.now(), left = (classState.cooldowns[cls.basicAttack.id] || 0) - now, lock = classUsesTargetLock(cls.id);
  if (!lock) tgt.e = null;
  if (left > 0 || classState.cast) { if (left < 380) classState.queue = { id: '', until: now + 480 }; refreshClassSkillBar(); return true; }
  later(.2, () => { const reach = cls.id === 'warrior' ? 5 : 18; pillarStrike(reach); exploreStrike(reach); }); // pilares do enigma da masmorra (world/dungeon2.js)
  if (cls.id === 'warrior') return executeWarriorSwing(null);
  return startL2BasicCast(cls, lock && tgt.e?.alive && distXZ(player, tgt.e.pos) < 42 ? tgt.e : null);
}

const healSelf = (k, color) => { if (online.on) return; /* online a cura e o número vêm do servidor */ const was = stats.hp, max = stats.maxHp || 100; stats.hp = Math.min(max, stats.hp + Math.round(max * k)); if (stats.hp - was >= 1) popNumber(V(player.x, groundY(player.x, player.z) + 2.5, player.z), `+${Math.round(stats.hp - was)} HP`, color); };
// puxa até perto de você sem passar para o outro lado (o empurrão some a 96% por segundo: anda cerca de força ÷ 3,2)
const pullTo = (e, max, stop) => { const d = distXZ(e.pos, player) - stop; if (d > 0) e.knock.addScaledVector(V(player.x - e.pos.x, 0, player.z - e.pos.z).normalize(), Math.min(max, d * 3.2)); };
// congelar do arqueiro: usa o gelo do jogo, mas com o tempo da técnica (o do mago vem de freezeEnemy inteiro)
function freezeFor(e, t) { if (e.online || !e.alive) return; freezeEnemy(e); if (e.frozen > 0) e.frozen = Math.min(e.frozen, t); }
// o que fica no chão: armadilha de gelo (pega cada um uma vez) e trilha de fogo
function updateGroundWork(dt) {
  for (let i = classState.traps.length - 1; i >= 0; i--) {
    const t = classState.traps[i]; t.life -= dt; if (t.life <= 0) { classState.traps.splice(i, 1); continue; }
    if (t.max - t.life < .4) continue; // arma depois do salto: quem estava em cima já levou o estouro
    for (const e of enemies) if (e.alive && !t.hit.has(e) && !e.fly && distXZ(e.pos, t.pos) < t.r) { t.hit.add(e); if (e.frozen > 0) continue; dealClassDmg(e, 'evasive_leap', .6, 0, 'ice', '#9fdcff'); freezeFor(e, t.freeze); sound.iceTrap?.(e.pos); }
  }
  for (let i = classState.burns.length - 1; i >= 0; i--) {
    const b = classState.burns[i]; b.life -= dt; b.tick += dt; if (Math.random() < .5) fire(b.pos.clone().add(V(rv(b.r * .7), .3, rv(b.r * .7))), 2, .6, 3, 1, .6);
    if (b.tick >= .5) { b.tick = 0; for (const e of enemies) if (e.alive && distXZ(e.pos, b.pos) < b.r + (e.radius || 0)) { if (!e.online) e.burnT = Math.max(e.burnT || 0, 1.2); } }
    if (b.life <= 0) classState.burns.splice(i, 1);
  }
}

export function castClassSkill(skillIdOrIndex, lv = 0) { // lv: nível da carga (magic/hold_cast.js)
  if (!S.playing || S.paused || online.dead || player.soar) return false;
  const cls = getActiveHeroClass();
  const skill = typeof skillIdOrIndex === 'number'
    ? cls.skills[skillIdOrIndex]
    : classSkillById(cls.id, skillIdOrIndex);
  if (!skill) return false;
  const lockLv = lockedAt(cls.id, skill.id); if (lockLv) { banner(`🔒 ${skill.name}: abre no nível ${lockLv}`, 1.8); sound.nomana?.(); return false; }
  const v = techNow(skill.id), cost = Math.min(100, skillCost(skill) * HOLD_COST[lv]);

  const now = performance.now();
  const readyAt = classState.cooldowns[skill.id] || 0;
  if (now < readyAt) { if (readyAt - now < 380) classState.queue = { id: skill.id, until: now + 480 }; return false; } // apertou um tiquinho antes: guarda e solta na hora
  // Mago das Trevas no mundo online: sem mana, paga com a vida (o servidor cobra e nunca deixa abaixo de 20%, Zone.Sign.cs)
  const blood = online.on && !online.arena && !online.vale && cls.id === 'dark_mage' && !skill.id.startsWith('basic_') && stats.hp - (cost - stats.mp) * stats.maxHp * .004 >= stats.maxHp * .2;
  if (cost > 0 && stats.mp < cost && !blood) {
    S.noMana = 0.5;
    banner(`${cls.icon} Sem ${cls.resourceName}!`, 1.1);
    return false;
  }

  if (cost > 0) stats.mp = Math.max(0, stats.mp - cost);
  if (skill.gain > 0) stats.mp = Math.min(stats.maxMp || 100, stats.mp + skill.gain);
  classState.cooldowns[skill.id] = now + skillCd(skill); onlineCast(skill.id); if (!online.on) countCast(skill.id, skill); // maestria (magic/power.js)
  if (classUsesTargetLock(cls.id) && tgt.e?.alive) facePoint(tgt.e.pos.x, tgt.e.pos.z);

  later(.2, () => { const reach = cls.id === 'warrior' ? 5 : 18; pillarStrike(reach); exploreStrike(reach); });
  const gy = groundY(player.x, player.z);
  const pos = V(player.x, gy, player.z);
  const f = flatForward();
  const baseDmg = 1, wide = 1 + lv * .11; classState.power[skill.id] = HOLD_K[lv]; // carregada: mais força (dealClassDmg) e mais alcance

  if (v.path || v.master) { const at0 = AIMED.has(skill.id) ? groundAim(skill.id === 'abyss_pit' ? 24 : 26) : pos.clone(); later(MELEE_FORM.has(skill.id) ? .24 : .04, () => classForm(skill.id, v, at0, f)); } // caminho e forma mestre no desenho (class_forms.js)
  if (lv) { const far = skill.id === 'arrow_rain' || skill.id === 'abyss_pit' ? groundAim(skill.id === 'abyss_pit' ? 24 : 26) : skill.id === 'arc_poison_arrow' ? softTarget(38)?.pos : null; chargeShow(skill.id, lv, pos, f, far); popNumber(pos.clone().add(V(0, 3.1, 0)), `CARREGADA ×${HOLD_K[lv].toFixed(1)}!`, '#fde047'); } // o desenho da carga (charge_show.js)
  // ===== GUERREIRO =====
  const mouth = pos.clone().add(V(0, 1.35, 0)), right = V(-f.z, 0, f.x);
  const inFront = (reach, cone) => enemies.filter(e => { if (!e.alive || distXZ(e.pos, player) > reach + (e.radius || .9)) return false; const d = V(e.pos.x - player.x, 0, e.pos.z - player.z); return d.lengthSq() < .01 || d.normalize().dot(f) >= cone; });
  const around = (c, r) => enemies.filter(e => e.alive && distXZ(e.pos, c) <= r);
  if (isShown(skill.id)) { const foe = skill.id === 'arc_poison_arrow' ? softTarget(38) : null, at1 = skill.id === 'arrow_rain' || skill.id === 'abyss_pit' ? groundAim(skill.id === 'abyss_pit' ? 24 : 26) : pos; classShow(skill.id, at1, f, { path: v.path, master: v.master, mine: true, spot: foe ? V(foe.pos.x, groundY(foe.pos.x, foe.pos.z), foe.pos.z) : null, foes: () => inFront(18, .2) }); } // o corpo da técnica (class_show.js)
  if (hasLegendShow(skill.id) && online.on && SKY_LEGENDS.has(online.legend?.(skill.id)?.perk)) legendShow(skill.id, AIMED.has(skill.id) ? groundAim(skill.id === 'abyss_pit' ? 24 : 26) : pos, f, true); // lendário do céu
  if (SUP2[skill.id]) { // segunda suprema (supreme2.js)
    const D = SUP2[skill.id], spot = groundAim(D.aim), foes = () => around(spot, D.r + 1); if (D.move === 'slam') playStrike('slam'); else playMove(D.move, 1);
    supremeFx(skill.id, spot, f, v, { p: pos, mine: true, foes, hit: () => { for (const e of foes()) { dealClassDmg(e, skill.id, 1, 8, D.kind, D.col, true, true); if (skill.id === 'war_titan') stunFor(e, .8 + v.stun); } } });
  } else if (isSupreme(skill.id)) { // suprema: o desenho é de supreme.js; o dano sai na hora em que cada golpe toca o chão
    const R = { war_judgment: 9, arc_hunt: 13, dk_reaper: 14 }[skill.id], spot = skill.id === 'dk_reaper' ? pos.clone().addScaledVector(f, 7).setY(gy) : groundAim(skill.id === 'war_judgment' ? 18 : 26);
    if (skill.id === 'war_judgment') playStrike('slam'); else playMove(skill.id === 'arc_hunt' ? 'rain' : 'raise', 1); if (skill.id === 'arc_hunt') sound.bowRelease?.(true);
    const foes = () => around(spot, R), kind = { war_judgment: 'blade', arc_hunt: 'blade', dk_reaper: 'shadow' }[skill.id], col = { war_judgment: '#ff8a3a', arc_hunt: '#9bd0ff', dk_reaper: '#c084fc' }[skill.id];
    supremeFx(skill.id, spot, f, v, { p: pos, mine: true, foes, echo: v.echo, fx: online.legend?.(skill.id)?.fx || v.legFx, hit: n => { const k = v.echo && n >= { war_judgment: 1, arc_hunt: 99, dk_reaper: 2 }[skill.id] ? v.echo : 1; for (const e of foes()) { dealClassDmg(e, skill.id, k, skill.id === 'war_judgment' ? 14 : 3, kind, col, true, true); if (skill.id === 'war_judgment') stunFor(e, 1.6 + v.stun); if (v.master && skill.id === 'dk_reaper') inflict(e, 'expose'); } } });
  } else if (skill.id === 'heavy_cleave') {
    const T = playStrike(weaponMove(1)); lunge(T.step); sound.cleave?.(); classState.trailColor = '#ffab5e';
    later(T.hit, () => {
      crescent(pos, player.yaw, { r: 3.1, color: '#ff9a45', tilt: .16, life: .34, grow: .25 }); crescent(pos.clone().addScaledVector(f, 1.2), player.yaw, { r: 2.5, color: '#ffc27a', tilt: .16, life: .42, fly: 13 });
      dust(pos.clone().addScaledVector(f, 3), 6, 2, 2); S.shake = Math.max(S.shake, .28);
      const hit = inFront(5.8 * wide, .1); if (v.master && hit.some(e => e.hp < e.maxHp * .35)) crescent(pos, player.yaw, { r: 3.4, color: '#ff3a2a', tilt: Math.PI / 2, life: .4, grow: .3 }); for (const e of hit) dealClassDmg(e, 'heavy_cleave', baseDmg, 8, 'blade', '#fb923c');
      if (hit.length) { stats.mp = Math.min(stats.maxMp || 100, stats.mp + hit.length * 6); sound.swordHit?.(true); }
    });
  } else if (skill.id === 'heroic_charge') {
    const T = playStrike('charge'); player.mx = f.x * 34; player.mz = f.z * 34; dust(pos, 14, 2, 3); sound.charge?.(); triggerFovPunch?.(4);
    for (let i = 0; i < 9; i++) later(i * .035, () => { const p = V(player.x, groundY(player.x, player.z), player.z); for (let k = 0; k < 4; k++) glow.add(p.x + rv(.6), p.y + rand(.3, 2), p.z + rv(.6), -f.x * 6, .3, -f.z * 6, .28, .12, .02, [3.2, 1.9, .7], [.6, .2, .05], 1, 1, 0); if (i % 3 === 0) dust(p, 3, 1.2, 2); });
    later(T.hit, () => {
      const p = V(player.x, groundY(player.x, player.z), player.z).addScaledVector(f, 1.6); crescent(p, player.yaw, { r: 2.6, color: '#ffe0a0', tilt: Math.PI / 2, life: .26, fly: 9 }); shockRing(p, [3.4, 2, .7], .6, 5, .35, .35); S.shake = Math.max(S.shake, .5);
      for (const e of enemies) { // caixa de 14 m percorrida pela investida
        if (!e.alive) continue; const dx = e.pos.x - pos.x, dz = e.pos.z - pos.z, along = dx * f.x + dz * f.z, side = Math.abs(dx * right.x + dz * right.z);
        if (along > -1.5 && along < 14 * wide && side < 2.6 * wide + (e.radius || .9) + along * .12) { dealClassDmg(e, 'heroic_charge', baseDmg, 12, 'earth', '#fde047'); stunFor(e, 1.4 + v.stun); if (v.master) inflict(e, 'expose'); }
      }
    });
  } else if (skill.id === 'whirlwind') {
    playMove('spin', .78, 2); sound.steelStorm?.(); classState.trailColor = '#ff8a5e';
    for (let i = 0; i < 5; i++) later(.06 + i * .13, () => { const p = V(player.x, groundY(player.x, player.z), player.z); crescent(p, player.yaw + i * 2.5, { r: 3.4 + i * .5, color: i % 2 ? '#ffd08a' : '#ff6a4a', tilt: rv(.14), life: .34, y: .8 + i * .16, grow: .3 }); dust(p, 5, 3, 2); });
    const R = 8.5 * v.radiusMul * wide; if (v.master) later(.08, () => { for (const e of around(player, R + 5)) if (!e.huge && !e.online) pullTo(e, 15, 1.8); });
    for (const at of v.master ? [.2, .46, .72] : [.2, .52]) later(at, () => { const hit = around(player, R); for (const e of hit) dealClassDmg(e, 'whirlwind', baseDmg * .5, v.master ? 0 : 6, 'blade', '#f87171'); if (hit.length) sound.swordHit?.(true); S.shake = Math.max(S.shake, .35); });
  } else if (skill.id === 'shield_wall') {
    playMove('guard', .8); const wall = 5 + v.dur; classState.shieldWallT = wall; sound.shieldWall?.(); if (v.heal) healSelf(v.heal, '#f8d38a');
    dome(pos, 1.75, wall, v.master ? '#ff9a4a' : '#d9a441', { follow: true }); decal('rune', pos, 2.6, wall, '#c98f35', true); shockRing(pos, [2.6, 1.8, .6], .8, 4.2, .5, .3);
    popNumber(pos.clone().add(V(0, 2.6, 0)), 'MURALHA', '#fde047'); triggerWarriorTaunt(true);
  } else if (skill.id === 'seismic_slam') {
    const T = playStrike('slam'); sound.swordSwing?.(2, true);
    later(T.hit, () => {
      const hitP = pos.clone().addScaledVector(f, 3.2); hitP.y = groundY(hitP.x, hitP.z); sound.groundSlam?.(hitP); decal('crack', hitP, 9.5, 5, '#ff6a1a'); shockRing(hitP, [4.5, 1.9, .5], 1, 13, .6, .35);
      for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + rv(.2), r = 3 + (i % 3) * 2.4; later(r * .022, () => spike(hitP.x + Math.cos(a) * r, hitP.z + Math.sin(a) * r, rand(.35, .75), .5, 1.1)); }
      dust(hitP, 22, 6, 5); embers(hitP, 26, 6); flashLight(hitP.clone().add(V(0, 3, 0)), '#f97316', 260, .35); S.shake = Math.max(S.shake, 1.3); S.hitStop = Math.max(S.hitStop || 0, .07);
      for (const e of around(hitP, 13 * wide)) { dealClassDmg(e, 'seismic_slam', baseDmg, 16, 'earth', '#f97316'); stunFor(e, v.stun); }
      if (v.master) later(.75, () => { shockRing(hitP, [4.5, 1.9, .5], 1, 15, .6, .35); dust(hitP, 16, 6, 5); sound.groundSlam?.(hitP); S.shake = Math.max(S.shake, .9); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; spike(hitP.x + Math.cos(a) * 9, hitP.z + Math.sin(a) * 9, rand(.4, .8), .5, 1); } for (const e of around(hitP, 14)) dealClassDmg(e, 'seismic_slam', .6, 8, 'earth', '#f97316'); });
    });
  } else if (skill.id === 'war_flame_blade') {
    const T = playStrike(weaponMove(2)); sound.flameBlade?.(pos); classState.trailColor = '#ff5a1f';
    later(T.hit, () => {
      const hitP = pos.clone().addScaledVector(f, 4.2); hitP.y = groundY(hitP.x, hitP.z); crescent(pos, player.yaw, { r: 3.6, color: '#ff4a12', tilt: Math.PI / 2, life: .5, fly: 15, fire: true }); crescent(pos, player.yaw, { r: 3, color: '#ff8a2a', tilt: .5, life: .4, fly: 11, fire: true });
      for (let i = 0; i < 6; i++) later(i * .04, () => { const p = pos.clone().addScaledVector(f, 1.5 + i * 1.5); p.y = groundY(p.x, p.z) + .3; fire(p, 4, .6, 3, 1.1, .6); }); embers(hitP, 18, 3); decal('crack', hitP, 4.5, 3, '#ff5a14'); flashLight(hitP.clone().add(V(0, 2, 0)), '#ff6a1a', 240, .35);
      const R = 9.5 * v.radiusMul * wide; for (const e of around(hitP, R)) { dealClassDmg(e, 'war_flame_blade', baseDmg, 11, 'fire', '#ef4444'); inflict(e, 'burn'); }
      if (v.master) { igniteArea(hitP, R * .7, 4); classState.burns.push({ pos: hitP, r: R * .8, life: 4, tick: 0 }); }
    });
  } else if (skill.id === 'war_war_cry') {
    playMove('shout', 1.0); healSelf(.2, '#f87171'); classState.rageT = 8 + v.dur; sound.battleCry(); if (v.master) for (const k of Object.keys(classState.cooldowns)) if (k !== skill.id) classState.cooldowns[k] -= 3000;
    decal('rune', pos, 2.2, classState.rageT, '#c0301f', true);
    decal('rune', pos, 5.5, 1.5, '#d43a2a'); for (let i = 0; i < 3; i++) later(.12 + i * .13, () => { shockRing(pos.clone().setY(gy + 1.1), [3.4, 1.1, .35], .8, 9 + i, .55, .3); S.shake = Math.max(S.shake, .3); });
    later(.2, () => { for (const e of around(pos, 10)) { dealClassDmg(e, 'war_war_cry', baseDmg, 7, 'earth', '#f87171'); stunFor(e, 1.6); } });

  // ===== ARQUEIRO =====
  } else if (skill.id === 'rapid_shot') {
    playMove('shot', .5);
    const n = v.master ? 5 : 3, mid = (n - 1) / 2; for (let i = 0; i < n; i++) later(i * .075, () => { const ang = (i - mid) * .05, d = V(f.x * Math.cos(ang) - f.z * Math.sin(ang), -.02, f.x * Math.sin(ang) + f.z * Math.cos(ang)); sound.bowRelease?.(); spawnClassProjectile({ pos: bowPos(), dir: d, speed: 66, color: '#b8d67a', skillId: 'rapid_shot', baseDmg: v.master ? .2 : .28, kind: 'blade', target: tgt.e?.alive ? tgt.e : softTarget(38), arrowVisual: true, trail: 2 }); });
  } else if (skill.id === 'piercing_arrow') {
    playMove('shot', .6); sound.starArrow?.(); const o = bowPos(); shockRing(o.clone().addScaledVector(f, 1), [3, 2.2, .8], .2, 1.8, .3, 0); implode(o.clone().addScaledVector(f, .8), [3, 2.1, .7], 16, 1.4, .18, .16); triggerFovPunch?.(3);
    spawnClassProjectile({ pos: o, dir: f, speed: 82, color: '#ffcf5a', size: 1.7 * (1 + lv * .35), width: .5 + lv * .25, trail: 6 + lv * 2, pierce: true, reach: lv * .55, skillId: 'piercing_arrow', baseDmg, kind: 'storm', arrowVisual: true, wake: [3, 2, .6] });
  } else if (skill.id === 'arrow_rain') {
    playMove('rain', .8); const tgtPos = groundAim(26), R = 13.5 * v.radiusMul * wide, waves = v.master ? [.62, .9, 1.2, 1.55, 1.9, 2.25] : [.62, .9, 1.2];
    sound.bowRelease?.(true); sound.volley?.(tgtPos); decal('mark', tgtPos, R, v.master ? 2.6 : 1.5, '#a9c45a'); arrowRain(tgtPos, R - 1, 44, .85); if (v.master) later(.95, () => { arrowRain(tgtPos, R - 1, 44, .85); sound.volley?.(tgtPos); });
    for (let i = 0; i < 6; i++) spawnClassProjectile({ pos: bowPos(), dir: V(f.x * .5 + rv(.12), 1.2, f.z * .5 + rv(.12)), speed: 58, color: '#b8d67a', skillId: 'arrow_rain', baseDmg: 0, arrowVisual: true, trail: 2.4, life: .5, ghost: true });
    for (const at of waves) later(at, () => { for (const e of around(tgtPos, R)) dealClassDmg(e, 'arrow_rain', v.master ? .25 : .33, 3, 'blade', '#c5d98a'); S.shake = Math.max(S.shake, .16); });
  } else if (skill.id === 'evasive_leap') {
    playMove('shot', .5); player.mx = -f.x * 22; player.mz = -f.z * 22; player.vy = Math.max(player.vy || 0, 9.5); sound.iceTrap?.(pos); sound.dodge?.();
    frostMark?.(pos, 7); for (let i = 0; i < 26; i++) { const a = rand(0, 6.283), r = rand(.5, 6.5); glow.add(pos.x + Math.cos(a) * r, gy + .2, pos.z + Math.sin(a) * r, Math.cos(a) * 1.5, rand(1.5, 5), Math.sin(a) * 1.5, rand(.5, 1), .22, .04, [1.6, 2.7, 3.6], [.2, .5, .9], 1, 1.2, 3); }
    for (const e of around(pos, 5)) { dealClassDmg(e, 'evasive_leap', baseDmg, 6, 'ice', '#9fdcff'); freezeFor(e, 2.4 + v.stun); }
    { const life = v.master ? 9 : 4.5; classState.traps.push({ pos: pos.clone(), r: v.master ? 8 : 7, life, max: life, hit: new Set(), freeze: 2.4 + v.stun }); decal('ice', pos, v.master ? 8 : 7, life, '#4f94ba'); }
  } else if (skill.id === 'eagle_eye') {
    player.castT = 0.35; classState.eagleEyeT = 7 + v.dur; sound.eagle?.(); decal('rune', pos, 2.3, 7 + v.dur, v.master ? '#d8b23f' : '#7fae3f', true); for (let i = 0; i < 3; i++) later(i * .12, () => crescent(V(player.x, groundY(player.x, player.z), player.z), player.yaw + i * 2.1, { r: 1.5 + i * .3, color: '#bfe08a', tilt: .2, life: .55, y: .4 + i * .7, grow: .4 }));
    popNumber(pos.clone().add(V(0, 2.6, 0)), 'OLHO DE ÁGUIA', '#bfe08a');
  } else if (skill.id === 'arc_poison_arrow') {
    playMove('shot', .5); sound.bowRelease?.(); sound.venom?.(); spawnClassProjectile({ pos: bowPos(), dir: f, speed: 62, color: '#6fae2a', size: 1.25 * (1 + lv * .3), width: .34 + lv * .15, trail: 3, skillId: 'arc_poison_arrow', baseDmg, kind: 'poison', curse: true, target: tgt.e?.alive ? tgt.e : softTarget(38), arrowVisual: true, wake: [.7, 1.7, .25] });
  } else if (skill.id === 'arc_wind_step') {
    playMove('shot', .55); player.mx = f.x * 26; player.mz = f.z * 26; if (v.master) classState.gustT = 6; stats.mp = Math.min(stats.maxMp || 100, stats.mp + 20); sound.gust?.(); sound.bowRelease?.(true); triggerFovPunch?.(3);
    for (let i = 0; i < 4; i++) later(i * .06, () => crescent(V(player.x, groundY(player.x, player.z), player.z), player.yaw + Math.PI, { r: 1.4 + i * .25, color: '#cfe8d8', tilt: rv(1.2), life: .34, fly: 7 }));
    for (let i = -2; i <= 2; i++) { const ang = i * .11, d = V(f.x * Math.cos(ang) - f.z * Math.sin(ang), -.02, f.x * Math.sin(ang) + f.z * Math.cos(ang)); spawnClassProjectile({ pos: bowPos(), dir: d, speed: 66, color: '#d5ecd9', skillId: 'arc_wind_step', baseDmg: baseDmg * .5, kind: 'blade', arrowVisual: true, trail: 2.6 }); }

  // ===== MAGO DAS TREVAS =====
  } else if (skill.id === 'shadow_lance') {
    playStrike('lance'); sound.shadowLance?.(); implode(orbPos(), [2, .5, 3], 18, 1.6, .14, .2); const st = softTarget(36), dir = st ? st.pos.clone().sub(player).setY(0).normalize() : f;
    later(.22, () => spawnClassProjectile({ pos: orbPos(), dir, pierce: v.master, speed: 58, color: '#9a4df0', lance: true, size: 1 + lv * .3, width: .7 + lv * .25, trail: 4.2, skillId: 'shadow_lance', baseDmg, kind: 'shadow', curse: true, target: st, wake: [1.7, .35, 2.7] }));
  } else if (skill.id === 'soul_drain') {
    playMove('channel', .95); sound.soulDrain?.(); decal('rune', pos, 2.6, 1.2, '#8b3fd6', true); let totalHeal = 0;
    for (const e of inFront(18 * (1 + lv * .05), .2)) { const dealt = dealClassDmg(e, 'soul_drain', .8, 4, 'shadow', '#c084fc'); totalHeal += dealt * (.35 + v.leech); if (v.master && dealt > 0) { classState.souls = Math.min(6, classState.souls + 1); classState.soulsT = 8; } decal('vortex', e.pos, (e.radius || 1) + 1.2, .9, '#7a2fd0'); for (let i = 0; i < 4; i++) spiritTo(e.pos.clone().add(V(rv(.5), (e.height || 2) * rand(.4, .9), rv(.5))), [2.5, .5, 3.4], i * .09); }
    totalHeal = Math.round(Math.min(totalHeal, (stats.maxHp || 100) * (v.leech ? .65 : .45))); if (totalHeal > 0) later(.6, () => { stats.hp = Math.min(stats.maxHp || 100, stats.hp + totalHeal); popNumber(V(player.x, gy + 2.4, player.z), `+${totalHeal} HP`, '#c084fc'); });
  } else if (skill.id === 'raise_dead') {
    playMove('raise', 1.1); sound.raiseDead?.(pos);
    for (const i of v.master ? [-1.3, 0, 1.3] : [-1, 1]) { const sx = player.x + f.x * 3.5 + right.x * i * 2.2, sz = player.z + f.z * 3.5 + right.z * i * 2.2; decal('rune', V(sx, 0, sz), 1.9, 1.9, '#8b3fd6'); later(.35, () => spawnAllySkeleton(sx, sz)); }
    banner('Os mortos se erguem ao seu lado', 2.2);
  } else if (skill.id === 'abyss_pit') {
    playMove('raise', .9); const tgtPos = groundAim(24);
    decal('vortex', tgtPos, 9.5, 6.2, '#8a35e0'); dome(tgtPos, 5, .6, '#6d28d9', { burst: true }); sound.pit(tgtPos); S.shake = Math.max(S.shake, .5); classState.pits.push({ pos: tgtPos.clone(), life: 6.0, tick: 0, baseDmg, r: 9 * wide });
  } else if (skill.id === 'shadow_nova') {
    playMove('raise', .95); sound.darkNova?.(); implode(mouth, [2.2, .4, 3.2], 46, 7, .3, .4);
    later(.3, () => {
      const p = V(player.x, groundY(player.x, player.z), player.z); dome(p, 16.5, .6, '#5b1fb0', { burst: true }); dome(p, 9, .45, '#8a4fd0', { burst: true }); decal('crack', p, 13, 3.2, '#8a35e0'); shockRing(p, [2.6, .7, 3.8], 1, 17.5, .6, .35);
      for (let i = 0; i < 40; i++) { const a = rand(0, 6.283); glow.add(p.x, p.y + 1, p.z, Math.cos(a) * rand(8, 22), rand(0, 8), Math.sin(a) * rand(8, 22), rand(.4, .9), .5, .06, [2.4, .5, 3.6], [.2, 0, .4], 1, 1.6, 4); }
      flashLight(p.clone().add(V(0, 3, 0)), '#a855f7', 420, .45); S.shake = Math.max(S.shake, 1.3); S.hitStop = Math.max(S.hitStop || 0, .06);
      for (const e of around(p, 16.5 * (1 + lv * .07))) { dealClassDmg(e, 'shadow_nova', .85, 16, 'shadow', '#c084fc'); e.slowT = Math.max(e.slowT || 0, 3.5); stunFor(e, v.stun); if (v.master) inflict(e, 'curse'); }
    });
  } else if (skill.id === 'dk_abyss_chains') {
    playMove('raise', .9); sound.chains?.(); decal('vortex', pos, 5, 1.4, '#6d28d9');
    for (const e of around(pos, 13 * wide)) { chainTo(e, 2.3); decal('vortex', e.pos, (e.radius || 1) + 1.6, 2.2, '#7a2fd0'); dealClassDmg(e, 'dk_abyss_chains', baseDmg, 0, 'shadow', '#c084fc'); if (v.master && !e.huge && !e.online) pullTo(e, 26, 2.4); stunFor(e, 2.2 + v.stun); }
  } else if (skill.id === 'dk_necro_pact') {
    playMove('channel', 1.0); healSelf(.4 + v.heal, '#c084fc'); if (v.master) classState.oathT = 8; sound.pact?.(); decal('rune', pos, 3.2, 1.8, '#a02a5a', true);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; spiritTo(pos.clone().add(V(Math.cos(a) * 4, .2, Math.sin(a) * 4)), [3, .5, 1.6], i * .04); }
    spawnAllySkeleton(player.x + f.x * 3 + right.x * 1.3, player.z + f.z * 3 + right.z * 1.3); if (v.path === 'b') spawnAllySkeleton(player.x + f.x * 3 - right.x * 1.3, player.z + f.z * 3 - right.z * 1.3);
  } else {
    playMove('cast', .45); crescent(pos, player.yaw, { r: 3, color: '#8fc6e8', fly: 10, life: .4 }); sound.gust?.();
    for (const e of around(pos, 12)) dealClassDmg(e, skill.id, baseDmg, 8, 'storm', '#38bdf8');
  }

  refreshClassSkillBar();
  return true;
}

export function openClassShopModal(slotIndex = 0) {
  const cls = getActiveHeroClass();
  const list = cls.buyableSkills || [];
  if (!list.length) return;
  if (!shopModalEl) {
    shopModalEl = document.createElement('div');
    shopModalEl.id = 'classshopov';
    shopModalEl.className = 'overlay';
    shopModalEl.style.zIndex = '60';
    shopModalEl.hidden = true;
    document.body.appendChild(shopModalEl);
  }
  const slots = ensureClassSlots(cls.id);
  const owned = meta.classOwned[cls.id];

  const renderShop = () => {
    const gold = meta.gold || 0;
    shopModalEl.innerHTML = `<div class="mmo-card" style="width:min(460px,94vw);text-align:left">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
        <h3 style="margin:0;color:${cls.accent}">${cls.icon} Técnicas Exclusivas · ${cls.name}</h3>
        <span style="font-size:12px;color:#fde047;font-weight:700">🪙 ${gold} ouro</span>
      </div>
      <p class="small" style="margin:0 0 10px">Compre técnicas exclusivas de <b>${cls.name}</b> para equipar no Slot ${slotIndex + 1}:</p>
      <div style="display:grid;gap:8px">
        ${list.map(sk => {
          const has = owned.includes(sk.id);
          const eqHere = slots[slotIndex] === sk.id;
          return `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:9px 10px;border-radius:10px;background:#0f172acc;border:1px solid ${eqHere ? cls.resourceColor : '#334155'}">
            <div>
              <div style="font-weight:700;font-size:14px">${sk.icon} ${sk.name}</div>
              <div style="font-size:11px;opacity:.82">${sk.desc}</div>
            </div>
            ${has
              ? `<button data-eq-sk="${sk.id}" style="padding:7px 10px;font-size:12px;white-space:nowrap">${eqHere ? '✅ Equipado' : 'Equipar'}</button>`
              : `<button data-buy-sk="${sk.id}" ${gold < sk.price ? 'disabled' : ''} style="padding:7px 10px;font-size:12px;white-space:nowrap">🪙 ${sk.price}</button>`}
          </div>`;
        }).join('')}
      </div>
      <div class="row" style="margin-top:12px;justify-content:flex-end">
        <button id="cshopclose" class="alt">Fechar</button>
      </div>
    </div>`;
    shopModalEl.querySelector('#cshopclose').onclick = () => { shopModalEl.hidden = true; };
    shopModalEl.querySelectorAll('[data-buy-sk]').forEach(b => {
      b.onclick = () => {
        const sk = list.find(x => x.id === b.dataset.buySk);
        if (!sk || (meta.gold || 0) < sk.price) return;
        meta.gold -= sk.price;
        if (!owned.includes(sk.id)) owned.push(sk.id);
        slots[slotIndex] = sk.id;
        saveMeta();
        sound.perk?.();
        toast(`${sk.icon} Técnica aprendida!`, `${sk.name} equipada no Slot ${slotIndex + 1}`);
        refreshClassSkillBar();
        renderShop();
      };
    });
    shopModalEl.querySelectorAll('[data-eq-sk]').forEach(b => {
      b.onclick = () => {
        slots[slotIndex] = b.dataset.eqSk;
        saveMeta();
        sound.pickup?.();
        refreshClassSkillBar();
        renderShop();
      };
    });
  };
  shopModalEl.hidden = false;
  renderShop();
}

let clusterEl = null;
const kbd = k => MOBILE ? '' : ` data-key="${k}"`; // selo com a tecla, só no computador

export function ensureClassSkillBar() {
  if (!barEl) {
    barEl = document.createElement('div');
    barEl.id = 'classskillbar';
    document.body.appendChild(barEl);
  }
  if (!clusterEl) {
    clusterEl = document.createElement('div');
    clusterEl.id = 'l2cluster';
    document.body.appendChild(clusterEl);
  }
  return barEl;
}

function syncMageSpellBarVisibility(isNonMageActive) {
  const sp1 = document.getElementById('spells');
  const sp2 = document.getElementById('spells2');
  if (sp1) sp1.style.display = isNonMageActive ? 'none' : '';
  if (sp2) sp2.style.display = isNonMageActive ? 'none' : '';
  document.body.classList.toggle('class-bar-active', isNonMageActive);
}

// o que o botão mostra: trancada (nível em que abre), reforço ativo (segundos em dourado), recarga ou falta de recurso
function skillState(cls, sk, now) {
  const lv = lockedAt(cls.id, sk.id); if (lv) return { cls: 'lock', over: `<span class="l2-cd l2-lv">Nv ${lv}</span>` };
  const hit = pressed(sk.id) ? ' press' : '', rem = Math.max(0, ((classState.cooldowns[sk.id] || 0) - now) / 1000), on = buffLeft(sk.id), low = stats.mp < skillCost(sk), at = classState.cooldowns[sk.id] || 0, fresh = at > 0 && now >= at && now - at < 700, open = rem <= 0 && !low && battle.boss?.brokenT > 0;
  return { cls: (on > 0 ? 'on' : '') + (low ? ' low' : '') + (fresh ? ' fresh' : '') + (open ? ' exec' : '') + hit, over: (rem > .05 ? `<span class="l2-cd">${rem < 10 ? rem.toFixed(1) : Math.ceil(rem)}</span>` : '') + (on > 0 ? `<i class="l2-on">${Math.ceil(on)}</i>` : '') };
}
export function refreshClassSkillBar() {
  const el = ensureClassSkillBar();
  const cls = getActiveHeroClass();
  const useClassBar = Boolean(S.playing && cls.id !== 'mage');
  syncMageSpellBarVisibility(useClassBar);
  if (!useClassBar) {
    el.style.display = 'none'; const mp = mageHasPad(); syncMageBar(mp); if (clusterEl) clusterEl.style.display = mp ? 'block' : 'none';
    if (mp) { const html = magePadHtml(); if (clusterEl.__h !== html) { clusterEl.innerHTML = clusterEl.__h = html; for (const b of clusterEl.children) b.addEventListener('pointerdown', padDown); } }
    return;
  }
  syncMageBar(false); el.style.display = 'flex';
  if (clusterEl) clusterEl.style.display = MOBILE ? 'block' : 'none';
  const now = performance.now();
  const atk = cls.basicAttack;
  const atkRem = atk ? Math.max(0, ((classState.cooldowns[atk.id] || 0) - now) / 1000) : 0;
  const slots = ensureClassSlots(cls.id);
  const stance = heroArm();

  const usesLock = classUsesTargetLock(cls.id);

  // 1) Micro-barra tática (Alvo apenas no Arqueiro + Postura de Arma + 2 Slots Compráveis da Classe)
  const tgtBtn = usesLock ? `<button data-ctgt="1"${kbd('U')} title="Travar próximo alvo" style="border:1.5px solid ${tgt.e?.alive ? '#ef4444' : '#64748b'};background:linear-gradient(160deg,#2a1215,#0f0a0c)">
    <span>🎯</span>
    <span style="font-size:8px;color:#fca5a5;margin-top:-2px">ALVO</span>
  </button>` : '';

  const stanceBtn = stance ? `<button data-cstance="1"${kbd('N')} title="Arsenal: trocar o tipo de arma" style="border:1.5px solid #e5b94c;background:linear-gradient(160deg,#272014,#0f0d0a)">
    <span>${stance.icon}</span>
    <span style="font-size:8px;color:#fde68a;margin-top:-2px">ARMA</span>
  </button>` : '';

  const extraSlots = slots.map((skId, sIdx) => {
    const sk = skId ? classSkillById(cls.id, skId) : null;
    if (!sk) {
      return `<button data-cslot-empty="${sIdx}"${kbd(sIdx + 6)} title="Espaço vazio de ${cls.name}: toque para comprar ou equipar uma técnica" style="border:1.5px dashed #c89b3c88;background:rgba(12,15,28,.65);color:#fde68a">
        <span style="font-size:16px">＋</span>
        <span style="font-size:8px;opacity:.75;margin-top:-2px">LOJA</span>
      </button>`;
    }
    const st = skillState(cls, sk, now), cdTxt = st.over;
    return `<button data-csk-id="${sk.id}"${kbd(sIdx + 6)} class="${st.cls}" title="${sk.name}: ${sk.desc}" style="border:1.5px solid #facc15aa;background:linear-gradient(160deg,#251b38,#0d0f1d)">
      <span>${sk.icon}</span>
      <span style="font-size:8px;color:#fde68a;margin-top:-2px">${sIdx + 6}</span>
      ${cdTxt}
    </button>`;
  }).join('');

  const sup = cls.supreme && (online.on ? online.me?.lv || 1 : lvl.level || 1) >= 15 ? cls.supreme : null, sst = sup && skillState(cls, sup, now); // aparece no nível 15, trancada, para você ver o que vem
  const supBtn = sup ? `<button data-csk-id="${sup.id}"${kbd(8)} class="sup ${sst.cls}" title="${sup.name}: ${sup.desc}"><span>${sup.icon}</span><span style="font-size:8px;color:#fde68a;margin-top:-2px">SUPREMA</span>${sst.over}</button>` : '';
  const sp2 = cls.supreme2 && (online.on ? online.me?.lv || 1 : lvl.level || 1) >= 50 ? cls.supreme2 : null, st2 = sp2 && skillState(cls, sp2, now);
  const sup2Btn = sp2 ? `<button data-csk-id="${sp2.id}"${kbd(9)} class="sup two ${st2.cls}" title="${sp2.name}: ${sp2.desc}"><span>${sp2.icon}</span><span style="font-size:8px;color:#fde68a;margin-top:-2px">SUPR. 2</span>${st2.over}</button>` : '';
  const dodgeBtn = `<button data-cdodge="1"${kbd('Q')} title="Rolamento tático com invulnerabilidade" style="border:1.5px solid #38bdf8aa;background:linear-gradient(160deg,#0f2536,#0a101d)">
    <span>💨</span>
    <span style="font-size:8px;color:#7dd3fc;margin-top:-2px">ROLAR</span>
  </button>`;

  const parryBtn = `<button data-cparry="1"${kbd('G')} class="${parry.riposte > 0 ? 'ready' : ''}" title="Aparar no tempo certo" style="border:1.5px solid ${parry.riposte > 0 ? '#facc15' : '#e5b94caa'};background:linear-gradient(160deg,#3a2a0e,#120d08);opacity:${parry.cd > 0 && !(parry.riposte > 0) ? .5 : 1}">
    <span>🤺</span>
    <span style="font-size:8px;color:#fde68a;margin-top:-2px">APARAR</span>
  </button>`;

  const desk = !MOBILE; // no computador tudo mora numa barra só, na ordem das teclas; o arco do polegar é do celular
  let barHtml = tgtBtn + stanceBtn + dodgeBtn + parryBtn + extraSlots + supBtn + sup2Btn; document.body.classList.toggle('csk4', barHtml.split('<button').length > 7); // em retrato, quatro fileiras: as barras de vida sobem uma

  // 2) Cluster Ergonômico no Polegar Direito: Botão GRANDE de Ataque + 5 Skills em Arco
  const autoCls = `l2-atk${pressed('atk') ? ' press' : ''}`;
  const bigAtk = atk ? `<button id="l2atkbtn" class="${autoCls}" data-cbasic="1"${kbd('🖱️')} title="${atk.name}: ${atk.desc}">
    <span class="l2-ico">${stance.icon}</span>
    <span class="l2-lab">ATK</span>
    ${atkRem > 0.05 ? `<span class="l2-cd">${atkRem.toFixed(1)}</span>` : ''}
  </button>` : '';

  const arcBtns = cls.skills.map((sk, idx) => {
    const st = skillState(cls, sk, now), cdTxt = st.over;
    return `<button class="l2-sk l2-sk-${idx} ${st.cls}${held.id === sk.id ? ` hold h${held.lv}` : ''}" data-csk="${idx}"${kbd(idx + 1)} title="${sk.name}: ${sk.desc}" style="border-color:${cls.accent}cc">
      <span>${sk.icon}</span>
      <span class="l2-k">${sk.key}</span>
      ${cdTxt}
    </button>`;
  }).join('');

  let padHtml = bigAtk + arcBtns; if (desk) { barHtml = padHtml + extraSlots + supBtn + sup2Btn + '<u></u>' + dodgeBtn + parryBtn + stanceBtn + tgtBtn; padHtml = ''; } if (el.__h === barHtml && clusterEl.__h === padHtml) return; // nada mudou: não troca o botão embaixo do dedo
  el.innerHTML = el.__h = barHtml; clusterEl.innerHTML = clusterEl.__h = padHtml;

  const tBtn = el.querySelector('[data-ctgt]');
  if (tBtn) tBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); cycleTarget(); refreshClassSkillBar(); });
  const stBtn = el.querySelector('[data-cstance]');
  if (stBtn) stBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); openArsenal(); });
  const dgBtn = el.querySelector('[data-cdodge]');
  if (dgBtn) dgBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); triggerDodgeRoll(); });
  el.querySelector('[data-cparry]')?.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); parryPress(); });
  el.querySelectorAll('button[data-csk-id]').forEach(b => {
    b.addEventListener('pointerdown', e => { padDown(e); });
  });
  el.querySelectorAll('button[data-cslot-empty]').forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); openClassShopModal(Number(b.dataset.cslotEmpty)); });
  });

  const padEl = desk ? el : clusterEl, bBtn = padEl.querySelector('[data-cbasic]');
  if (bBtn) bBtn.addEventListener('pointerdown', e => { padDown(e); });
  padEl.querySelectorAll('button[data-csk]').forEach(b => {
    b.addEventListener('pointerdown', e => { padDown(e); });
  });
}

function flushQueue() {
  const q = classState.queue, now = performance.now(); if (!q) return; if (now > q.until || S.paused || online.dead) { classState.queue = null; return; }
  if (now < (classState.cooldowns[q.id || getActiveHeroClass().basicAttack.id] || 0) || classState.cast) return; classState.queue = null; if (q.id) castClassSkill(q.id); else castBasicClassAttack();
}
let barSyncAccum = 0;
const _aim = new THREE.Vector3();
export function updateClassSkills(dt) {
  if (!S.playing) {
    if (barEl) barEl.style.display = 'none';
    if (clusterEl) clusterEl.style.display = 'none';
    if (castBarEl) castBarEl.hidden = true;
    if (targetRingMesh) targetRingMesh.visible = false;
    if (castCircleMesh) castCircleMesh.visible = false;
    syncMageSpellBarVisibility(false);
    return;
  }
  updateClassFx(dt); updateSupreme(dt);
  if (classState.shieldWallT > 0) classState.shieldWallT = Math.max(0, classState.shieldWallT - dt);
  for (const k of ['eagleEyeT', 'rageT', 'oathT', 'gustT', 'soulsT']) if (classState[k] > 0) classState[k] = Math.max(0, classState[k] - dt);
  if (classState.soulsT <= 0) classState.souls = 0;
  updateGroundWork(dt); flushQueue();

  const cls = getActiveHeroClass();
  const usesLock = classUsesTargetLock(cls.id);

  // 1) Anel no chão do Arqueiro: mostra em quem a flecha vai — quem está na mira, ou o alvo que o jogador travou no 🎯
  const tr = ensureTargetRing(), aimed = usesLock && !S.paused ? softTarget(32, AIM_CONE) : null;
  if (aimed) {
    tr.visible = true;
    const sc = Math.max(0.85, (aimed.radius || 1) * 1.15);
    tr.scale.setScalar(sc);
    tr.position.set(aimed.pos.x, groundY(aimed.pos.x, aimed.pos.z) + 0.14, aimed.pos.z);
    tr.rotation.y += dt * 2.2;
  } else {
    tr.visible = false;
  }

  // 2) Barra de Cast / Tensão de Arco L2 + Círculo Rúnico sob os pés
  const cb = ensureCastBarEl();
  const cc = ensureCastCircle();
  if (classState.cast) {
    const c = classState.cast;
    c.t += dt;
    cb.hidden = true; // o tiro comum sai na hora: barra piscando a cada flecha só atrapalhava
    if (!c.isBow && !c.quiet) {
      cc.visible = true;
      cc.material.color.set(c.color);
      cc.position.set(player.x, groundY(player.x, player.z) + 0.12, player.z);
      cc.rotation.z += dt * 3.5;
    } else {
      cc.visible = false;
    }
    if (c.t >= c.dur) {
      classState.cast = null;
      cb.hidden = true;
      cc.visible = false;
      finishL2BasicCast(c);
    }
  } else {
    cb.hidden = true;
    cc.visible = false;
  }

  // 4) Projéteis: flechas de verdade e magia negra (teleguiados quando há alvo)
  for (let i = classState.projectiles.length - 1; i >= 0; i--) {
    const pr = classState.projectiles[i];
    pr.life -= dt;
    if (pr.target?.alive && !pr.pierce) {
      _aim.copy(pr.target.pos); _aim.y += (pr.target.height || 1.8) * 0.55; _aim.sub(pr.pos);
      if (_aim.lengthSq() > 0.05) pr.dir.lerp(_aim.normalize(), Math.min(1, dt * 10)).normalize();
    }
    const ox = pr.pos.x, oz = pr.pos.z; pr.pos.addScaledVector(pr.dir, pr.speed * dt);
    if (pr.hug && !(pr.target?.alive && !pr.pierce)) { const g = groundY(pr.pos.x, pr.pos.z); pr.pos.y = clamp(pr.pos.y, g + .9, g + 1.9); } // acompanha a subida e a descida
    pr.mesh.position.copy(pr.pos); pr.mesh.lookAt(_aim.copy(pr.pos).add(pr.dir)); spinShot(pr.mesh, dt);
    if (pr.wake) for (let k = 0; k < 2; k++) glow.add(pr.pos.x + rv(.15) - pr.dir.x * k * .6, pr.pos.y + rv(.15), pr.pos.z + rv(.15) - pr.dir.z * k * .6, rv(1.2), rv(1), rv(1.2), .42, .3, .03, pr.wake, [pr.wake[0] * .12, pr.wake[1] * .12, pr.wake[2] * .15], .8, 1.5, 0);
    const ground = pr.pos.y < groundY(pr.pos.x, pr.pos.z);
    let remove = pr.life <= 0 || ground;
    if (ground && !pr.ghost) { sound[pr.arrow ? 'arrowHit' : 'shadowHit']?.(pr.pos); dust(pr.pos, 2, .4, 1); }
    if (!remove && !pr.ghost) {
      for (const e of enemies) {
        if (!e.alive || pr.hitIds.has(e)) continue;
        if (sweepDist(e.pos.x, e.pos.z, ox, oz, pr.pos.x, pr.pos.z) < (e.radius || 1.2) + (pr.pierce ? 1.0 + pr.reach : .5) && pr.pos.y < e.pos.y + (e.height || 2) + 1) {
          pr.hitIds.add(e);
          sound[pr.arrow ? 'arrowHit' : 'shadowHit']?.(e.pos);
          dealClassDmg(e, pr.skillId, pr.baseDmg * (pr.strong && !online.on ? STRONG : 1), pr.pierce ? 9 : pr.strong ? 8 : 4, pr.kind, pr.color, pr.strong);
          if (pr.skillId.startsWith('basic_')) { if (pr.arm) armHit(pr.arm, pr.pos, pr.strong); else basicHit(cls.id, pr.pos, pr.strong); if (pr.strong && !pr.arrow || pr.splash) for (const o of enemies) if (o !== e && o.alive && distXZ(o.pos, e.pos) < 4.5) dealClassDmg(o, pr.skillId, pr.baseDmg * (online.on ? 1 : (pr.strong ? STRONG : 1) * .6), 4, pr.kind, pr.color); } // a terceira esfera estoura em quem está colado
          if (pr.curse) {
            const venom = pr.skillId === 'arc_poison_arrow', v = techNow(pr.skillId);
            decal('vortex', e.pos, (e.radius || 1) + 1.3, 1.3, venom ? '#4f7f1a' : '#7a2fd0');
            e.slowT = Math.max(e.slowT || 0, 3.0);
            inflict(e, venom ? 'poison' : 'curse', v); if (venom && v.master) inflict(e, 'expose');
            if (venom && v.spread) for (const o of enemies) if (o !== e && o.alive && distXZ(o.pos, e.pos) < v.spread) { inflict(o, 'poison', v); decal('vortex', o.pos, (o.radius || 1) + 1.1, 1.1, '#4f7f1a'); }
          }
          if (pr.skillId === 'piercing_arrow' && techNow('piercing_arrow').master) inflict(e, 'expose');
          if (!pr.pierce) { remove = true; break; }
        }
      }
    }
    if (remove) { freeShot(pr.mesh); classState.projectiles.splice(i, 1); }
  }

  // 5) Poços do Abismo: o desenho é o selo "vortex"; aqui ficam a sucção, o dano e as partículas em espiral
  for (let i = classState.pits.length - 1; i >= 0; i--) {
    const pit = classState.pits[i];
    pit.life -= dt; pit.tick += dt;
    for (let k = 0; k < 2; k++) { const a = rand(0, 6.283), r = rand(3, 9); glow.add(pit.pos.x + Math.cos(a) * r, pit.pos.y + rand(.1, 1.6), pit.pos.z + Math.sin(a) * r, -Math.cos(a) * 5 - Math.sin(a) * 6, rand(-.5, 1), -Math.sin(a) * 5 + Math.cos(a) * 6, .7, .3, .04, [1.6, .35, 2.6], [.1, 0, .25], .9, .2, 0); }
    if (pit.tick >= 0.65) {
      pit.tick = 0;
      for (const e of enemies) {
        if (!e.alive || distXZ(e.pos, pit.pos) > (pit.r || 9) + (e.radius || 0)) continue;
        if (!e.online && !e.huge) { const pull = pit.pos.clone().sub(e.pos); pull.y = 0; if (pull.lengthSq() > 2) e.knock.addScaledVector(pull.normalize(), 5); } // puxa pela física: não atravessa parede
        dealClassDmg(e, 'abyss_pit', .13, 0, 'shadow', '#a855f7');
      }
    }
    if (pit.life <= 0) {
      classState.pits.splice(i, 1);
      if (techNow('abyss_pit').master) { // Colapso
        dome(pit.pos, 9, .5, '#8a35e0', { burst: true }); shockRing(pit.pos, [2.6, .7, 3.8], 1, 12, .5, .35); sound.darkNova?.(); S.shake = Math.max(S.shake, .8);
        for (const e of enemies) if (e.alive && distXZ(e.pos, pit.pos) < 11) dealClassDmg(e, 'abyss_pit', .45, 12, 'shadow', '#c084fc');
      }
    }
  }

  // 7) Esqueletos Aliados 3D (Mago das Trevas)
  for (let i = classState.skeletons.length - 1; i >= 0; i--) {
    const sk = classState.skeletons[i];
    sk.life -= dt;
    if (sk.atkCd > 0) sk.atkCd -= dt;
    if (sk.life <= 0) {
      sk.g.__glbAnim?.dispose?.();
      scene.remove(sk.g);
      classState.skeletons.splice(i, 1);
      continue;
    }
    if (sk.rise > 0) { sk.rise -= dt; sk.g.position.y = sk.pos.y - 2 * Math.max(0, sk.rise / .9) ** 1.5; continue; }
    let target = null, bestD = 28;
    for (const e of enemies) {
      if (!e.alive) continue;
      const d = distXZ(sk.pos, e.pos);
      if (d < bestD) { bestD = d; target = e; }
    }
    const goal = target ? target.pos : V(player.x + Math.cos(i * 2.1) * 3, 0, player.z + Math.sin(i * 2.1) * 3);
    const dx = goal.x - sk.pos.x, dz = goal.z - sk.pos.z;
    const dist = Math.hypot(dx, dz);
    if (target && dist <= 2.4) {
      sk.g.rotation.y = Math.atan2(dx, dz);
      if (sk.atkCd <= 0) {
        sk.atkCd = 1.1;
        sk.g.__glbAnim?.play('attack', 0.1, true); sound.swordHit?.();
        dealClassDmg(target, 'raise_dead', .3 * pasNow().boneMul, 4, 'shadow', '#c084fc');
      }
    } else if (dist > 1.4) {
      const spd = target ? 9.5 : 7.5;
      sk.pos.x += (dx / dist) * spd * dt;
      sk.pos.z += (dz / dist) * spd * dt;
      sk.pos.y = groundY(sk.pos.x, sk.pos.z);
      sk.g.position.copy(sk.pos);
      sk.g.rotation.y = Math.atan2(dx, dz);
      sk.g.__glbAnim?.play(target ? 'run' : 'walk', 0.15);
    } else {
      sk.g.__glbAnim?.play('idle', 0.2);
    }
  }

  barSyncAccum += dt;
  if (barSyncAccum >= 0.2) {
    barSyncAccum = 0;
    refreshClassSkillBar();
  }
}

export function selectHeroClass(classId, onAfterSelect = null) {
  const cls = heroClassById(classId);
  meta.heroClass = cls.id;
  if (cls.id === 'warrior' && !meta.warriorStance) meta.warriorStance = 'sword_1h';
  ensureClassSlots(cls.id);
  meta.eq = meta.eq || {};
  const desiredStyle = heroArm().id;
  if (!meta.eq.staff || String(meta.eq.staff.id || '').startsWith('starter_')) {
    meta.eq.staff = starterWeaponForClass(cls.id, meta.warriorStance || 'sword_1h');
  } else {
    meta.eq.staff.weaponStyle = desiredStyle;
  }
  saveMeta();
  clearClassEntities();
  syncHeroClassAvatar(heroAvatarAssetForClass(cls.id), meta.eq || {});
  refreshClassSkillBar();
  onAfterSelect?.(cls);
  banner(`${cls.icon} Classe ativa: ${cls.name} (${cls.resourceName})`, 2.6);
  return cls;
}
