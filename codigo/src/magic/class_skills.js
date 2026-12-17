// Combate 3D Estilo Lineage 2 (v56.0):
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { S, mods, player, stats } from '../state.js';
import { groundY } from '../world/buildings.js';
import { damageEnemy, enemies } from '../enemies/enemies.js';
import { center, flatForward, freezeEnemy, withKind } from './spells.js';
import { beam, shockRing } from '../fx/spellfx.js';
import { dust, flashLight, glow, sparks } from '../fx/particles.js';
import { sound } from '../core/audio.js';
import { banner, popNumber } from '../ui/hud.js';
import { meta, saveMeta } from '../meta/talents.js';
import { V, distXZ } from '../core/util.js';
import { attachGlbToGroup, syncHeroClassAvatar } from '../core/assets3d.js';
import { calcClassSkillDamage, classSkillById, heroAvatarAssetForClass, heroClassById, nextWarriorStance, starterWeaponForClass, warriorStanceById } from '../meta/classes_calc.js';
import { classUsesTargetLock, l2ProfileForClass, stepL2AutoAttack } from '../meta/l2_combat_calc.js';
import { aimPoint } from '../aim.js';
import { gearLook, refreshLiveStats } from '../meta/gear.js';
import { toast } from '../meta/achievements.js';
import { cycleTarget, tgt } from '../ui/target.js';
import { triggerFovPunch } from '../fx/cinema34.js';
import { forgeWeaponBonuses } from '../world/raid_systems_calc.js';
import { triggerDodgeRoll, triggerWarriorTaunt } from '../world/raid_systems.js';
// @imports-end
// - Guerreiro: Avatar blindado (royal_guard.glb), Auto-Approach L2, combo 3 golpes de espada com Arco de Lâmina 3D + Soulshot
// - Arqueiro: Avatar arqueiro (archer.glb), Barra de Tensão de Arco L2 + Flecha 3D física teleguiada + Soulshot
// - Mago das Trevas: Avatar necromante (necromancer.glb), Barra de Cast L2 + Círculo Rúnico + Blessed Spiritshot + Esqueletos Aliados
// - Mago Arcano: Avatar mago (hero.glb) + barra completa de magias + Target Ring L2

export const classState = {
  shieldWallT: 0,
  eagleEyeT: 0,
  cooldowns: {},
  skeletons: [],
  pits: [],
  projectiles: [],
  slashes: [],
  autoAttack: false,
  autoMoveDir: null,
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
  return warriorStanceById(meta.warriorStance || 'sword_1h');
}

export function isShieldWallActive() {
  return classState.shieldWallT > 0;
}

export function classDamageTakenMul() {
  const cls = getActiveHeroClass();
  const stanceMul = cls.id === 'warrior' ? getWarriorStance().armorMul : 1.0;
  return (classState.shieldWallT > 0 ? 0.40 : 1.0) * stanceMul;
}

export function classMoveSpeedMul() {
  const cls = getActiveHeroClass();
  return (cls.bonuses.speedMul || 1) * (classState.eagleEyeT > 0 ? 1.25 : 1);
}

export function classTempSpeedMul() {
  return classState.eagleEyeT > 0 ? 1.25 : 1;
}

export function classCritBonus() {
  const cls = getActiveHeroClass();
  return (cls.bonuses.critBonus || 0) + (classState.eagleEyeT > 0 ? 0.45 : 0);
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
    new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
  );
  const inner = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.72, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })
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
    new THREE.MeshBasicMaterial({ color: '#c084fc', transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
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

function facePoint(x, z) {
  const dx = x - player.x, dz = z - player.z;
  if (dx * dx + dz * dz > 0.01) {
    player.yaw = Math.atan2(-dx, -dz);
  }
}

// Arco de Lâmina 3D cortando o ar (golpe real de espada estilo Lineage 2, SEM shockRing no chão!)
function spawnSwordSlashArc(pos, yaw, step = 0, dual = false, color = '#fde68a', radius = 2.0) {
  const makeArc = (tiltZ, flipY) => {
    const geo = new THREE.RingGeometry(radius * 0.58, radius, 20, 1, -Math.PI * 0.42, Math.PI * 0.84);
    const mat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const m = new THREE.Mesh(geo, mat);
    const pivot = new THREE.Group();
    pivot.position.set(pos.x, pos.y + 1.22, pos.z);
    pivot.rotation.y = yaw + Math.PI;
    m.rotation.x = Math.PI / 2;
    m.rotation.y = tiltZ;
    pivot.add(m);
    scene.add(pivot);
    classState.slashes.push({ pivot, mesh: m, mat, life: 0.22, maxLife: 0.22, spin: flipY ? -8.5 : 8.5 });
  };
  if (dual) {
    makeArc(0.42, false);
    makeArc(-0.42, true);
  } else {
    const tilt = step % 3 === 0 ? 0.38 : step % 3 === 1 ? -0.38 : 0.05;
    makeArc(tilt, step % 2 === 1);
  }
}

function triggerAttackAnim(step = 0, dur = 0.34) {
  player.attackAnimT = dur;
  player.attackStep = step;
  player.attackNonce = (player.attackNonce || 0) + 1;
}

export function cycleWarriorStance() {
  if (getActiveHeroClass().id !== 'warrior') return null;
  const next = nextWarriorStance(meta.warriorStance || 'sword_1h');
  meta.warriorStance = next.id;
  meta.eq = meta.eq || {};
  if (meta.eq.staff) meta.eq.staff.weaponStyle = next.id;
  else meta.eq.staff = starterWeaponForClass('warrior', next.id);
  saveMeta();
  gearLook?.();
  refreshLiveStats?.();
  refreshClassSkillBar();
  sound.pickup?.();
  banner(`${next.icon} Postura do Guerreiro: ${next.label}`, 2.0);
  return next;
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
  for (const p of classState.pits) {
    scene.remove(p.mesh);
    p.mesh.geometry?.dispose?.();
    p.mesh.material?.dispose?.();
  }
  classState.pits.length = 0;
  for (const pr of classState.projectiles) {
    scene.remove(pr.mesh);
    pr.mesh.traverse?.(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    pr.mesh.geometry?.dispose?.();
    pr.mesh.material?.dispose?.();
  }
  classState.projectiles.length = 0;
  for (const sl of classState.slashes) {
    scene.remove(sl.pivot);
    sl.mesh.geometry?.dispose?.();
    sl.mat.dispose?.();
  }
  classState.slashes.length = 0;
  classState.shieldWallT = 0;
  classState.eagleEyeT = 0;
  classState.autoAttack = false;
  classState.autoMoveDir = null;
  classState.cast = null;
  if (targetRingMesh) targetRingMesh.visible = false;
  if (castCircleMesh) castCircleMesh.visible = false;
  if (castBarEl) castBarEl.hidden = true;
}

function applyLifeSteal(dmg) {
  const ls = getActiveHeroClass().bonuses.lifeSteal || 0;
  if (ls <= 0 || dmg <= 0) return;
  const heal = Math.max(1, Math.round(dmg * ls));
  stats.hp = Math.min(stats.maxHp || 100, stats.hp + heal);
}

function dealClassDmg(e, skillId, baseDmg, knock = 5, kind = 'blade', shotColor = null, heavy = false) {
  if (!e || !e.alive) return 0;
  const cls = getActiveHeroClass();
  const stanceDmg = cls.id === 'warrior' ? getWarriorStance().dmgMul : 1.0;
  const critRoll = Math.random() - (classState.eagleEyeT > 0 ? 0.45 : 0);
  const { dmg, isCrit } = calcClassSkillDamage(cls.id, skillId, baseDmg * (mods.dmg || 1) * stanceDmg, critRoll);
  const origin = V(player.x, groundY(player.x, player.z), player.z);
  withKind(kind, () => damageEnemy(e, dmg, origin, knock));
  applyLifeSteal(dmg);
  // Hitstop + FOV punch + Soulshot / Blessed Spiritshot (Onda 1 Game Feel)
  S.hitStop = Math.max(S.hitStop || 0, isCrit || heavy ? 0.052 : 0.032);
  if (isCrit || heavy) triggerFovPunch?.(isCrit ? 2.6 : 1.8);
  const hitPos = e.pos.clone().add(V(0, (e.height || 2) * 0.55, 0));
  if (shotColor) {
    const c = new THREE.Color(shotColor);
    sparks(hitPos, isCrit ? 18 : 10, [c.r * 5, c.g * 5, c.b * 5], isCrit ? 9 : 6);
  }
  if (isCrit) {
    popNumber(e.pos.clone().add(V(0, (e.height || 2) + 0.9, 0)), `CRÍTICO! ${dmg}`, '#fde047');
  }
  return dmg;
}

function spawnClassProjectile({ pos, dir, speed, color, radius = 0.24, len = 1.4, pierce = false, skillId, baseDmg, kind = 'blade', curse = false, target = null, arrowVisual = false }) {
  let obj;
  if (arrowVisual) {
    obj = new THREE.Group();
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, len, 6).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#d97706' })
    );
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.07, 0.24, 4).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color })
    );
    tip.position.z = len * 0.52;
    const fletch = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.02, 0.22),
      new THREE.MeshBasicMaterial({ color: '#4ade80' })
    );
    fletch.position.z = -len * 0.44;
    obj.add(shaft, tip, fletch);
  } else {
    const geo = pierce || len > 1 ? new THREE.CylinderGeometry(radius * 0.35, radius * 0.55, len, 6) : new THREE.OctahedronGeometry(radius, 1);
    if (pierce || len > 1) geo.rotateX(Math.PI / 2);
    obj = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color }));
  }
  obj.position.copy(pos);
  obj.lookAt(pos.clone().add(dir));
  scene.add(obj);
  classState.projectiles.push({
    mesh: obj, pos: pos.clone(), dir: dir.clone().normalize(), speed, life: 2.0,
    pierce, hitIds: new Set(), skillId, baseDmg, kind, curse, color, target
  });
}

function spawnAllySkeleton(x, z) {
  while (classState.skeletons.length >= 3) {
    const old = classState.skeletons.shift();
    old.g.__glbAnim?.dispose?.();
    scene.remove(old.g);
  }
  const g = new THREE.Group();
  const y = groundY(x, z);
  g.position.set(x, y, z);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.72, 20).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#c084fc', transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.position.y = 0.08;
  ring.userData.__keepVisible = true;
  g.add(ring);
  const fallback = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.32, 1.7, 7),
    new THREE.MeshStandardMaterial({ color: '#d8b4fe', emissive: '#6b21a8', emissiveIntensity: 0.45 })
  );
  fallback.position.y = 0.85;
  g.add(fallback);
  scene.add(g);
  attachGlbToGroup(g, 'mob_skeleton', { targetHeight: 1.85 });
  shockRing(V(x, y + 0.15, z), [2.6, 0.6, 4.2], 0.5, 4.5, 0.6, 0.3);
  classState.skeletons.push({ g, pos: V(x, y, z), life: 35, atkCd: 0 });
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
  classState.comboStep = (step + 1) % 3;
  const dual = getWarriorStance().id === 'dual_sword';
  triggerAttackAnim(step, prof.swingDur * fb.speedMul);

  // Arco cortante 3D na altura da espada (cresce e muda aura com Forja +9/+13/+15!)
  const slashCol = fb.auraTier > 0 ? fb.auraColor : (dual ? '#fb923c' : '#fde68a');
  spawnSwordSlashArc(pos, player.yaw, step, dual, slashCol, (step === 2 ? 2.3 : 1.9) * fb.rangeMul);

  const f = flatForward();
  const reach = prof.range * fb.rangeMul;
  const baseDmg = (11 + (meta.xp ? Math.floor(Math.sqrt(meta.xp / 24)) * 2 : 0)) * (step === 2 ? 1.18 : 1.0);
  let hits = 0;
  for (const e of enemies) {
    if (!e.alive || distXZ(e.pos, pos) > reach + (e.radius || 0.9)) continue;
    const toE = e.pos.clone().sub(pos); toE.y = 0;
    if (e !== target && toE.lengthSq() > 0.01 && toE.normalize().dot(f) < 0.18) continue;
    dealClassDmg(e, 'basic_sword', baseDmg, step === 2 ? 7 : 3, 'blade', fb.auraTier > 0 ? fb.auraColor : prof.shotColor, step === 2);
    hits++;
  }
  if (hits > 0) {
    sound.swordHit?.(step === 2);
    stats.mp = Math.min(stats.maxMp || 100, stats.mp + hits * 8);
    if (step === 2) S.shake = Math.max(S.shake, 0.18);
  } else {
    sound.slash?.();
  }
  refreshClassSkillBar();
  return true;
}

// Inicia barra de disparo (Arqueiro) ou conjuração (Mago das Trevas) estilo Lineage 2
function startL2BasicCast(cls, target) {
  const prof = l2ProfileForClass(cls.id);
  const fb = forgeWeaponBonuses(meta.eq?.staff?.plus || 0);
  const baseDmg = 10 + (meta.xp ? Math.floor(Math.sqrt(meta.xp / 24)) * 2 : 0);
  if (target?.alive) facePoint(target.pos.x, target.pos.z);
  const castDur = Math.max(0.18, prof.castTime * fb.speedMul);
  if (cls.id === 'archer') {
    triggerAttackAnim(0, castDur + 0.1);
  } else {
    player.castT = castDur + 0.12;
  }
  classState.cast = {
    label: cls.id === 'archer' ? '🏹 Puxando Arco...' : '🌑 Conjurando Esfera Sombria...',
    color: fb.auraTier > 0 ? fb.auraColor : prof.shotColor,
    t: 0,
    dur: castDur,
    target: target?.alive ? target : null,
    skillId: cls.basicAttack.id,
    baseDmg,
    kind: cls.id === 'archer' ? 'blade' : 'shadow',
    isBow: cls.id === 'archer'
  };
  return true;
}

function finishL2BasicCast(c) {
  const cls = getActiveHeroClass();
  const prof = l2ProfileForClass(cls.id);
  const fb = forgeWeaponBonuses(meta.eq?.staff?.plus || 0);
  const now = performance.now();
  classState.cooldowns[c.skillId] = now + Math.round((cls.basicAttack?.cd || 400) * fb.speedMul);

  const gy = groundY(player.x, player.z);
  const origin = V(player.x, gy + 1.48, player.z);
  const target = c.target?.alive ? c.target : (tgt.e?.alive ? tgt.e : null);
  let dir = flatForward();
  if (target) {
    facePoint(target.pos.x, target.pos.z);
    dir = target.pos.clone().add(V(0, (target.height || 1.8) * 0.55, 0)).sub(origin).normalize();
  }
  if (c.isBow) {
    sound.bowRelease?.();
    spawnClassProjectile({
      pos: origin, dir, speed: 66, color: prof.shotColor, radius: 0.22, len: 1.35,
      skillId: 'basic_arrow', baseDmg: c.baseDmg, kind: 'blade', target, arrowVisual: true
    });
    stats.mp = Math.min(stats.maxMp || 100, stats.mp + 6);
  } else {
    sound.darkCast?.();
    sparks(origin, 10, [3.2, 0.8, 5.2], 5);
    spawnClassProjectile({
      pos: origin, dir, speed: 48, color: prof.shotColor, radius: 0.28, len: 0.85,
      skillId: 'basic_shadow', baseDmg: c.baseDmg, kind: 'shadow', target
    });
    stats.mp = Math.min(stats.maxMp || 100, stats.mp + 5);
  }
  refreshClassSkillBar();
}

export function castBasicClassAttack(toggleAuto = false) {
  if (!S.playing || S.paused) return false;
  const cls = getActiveHeroClass();
  if (cls.id === 'mage') return false;

  const usesLock = classUsesTargetLock(cls.id);
  const prof = l2ProfileForClass(cls.id);
  const now = performance.now();
  const ready = now >= (classState.cooldowns[cls.basicAttack.id] || 0);

  // Guerreiro golpeia livremente à frente sem travar alvo nem correr sozinho; Mago das Trevas conjura à frente
  if (!usesLock) {
    tgt.e = null;
    classState.autoAttack = false;
    classState.autoMoveDir = null;
    if (!ready || classState.cast) { refreshClassSkillBar(); return true; }
    if (cls.id === 'warrior') return executeWarriorSwing(null);
    return startL2BasicCast(cls, null);
  }

  // Arqueiro: trava alvo automaticamente se não houver alvo vivo (estilo Lineage 2!)
  if (!tgt.e || !tgt.e.alive) {
    const nearest = findNearestAliveEnemy(38);
    if (nearest) tgt.e = nearest;
  }

  if (toggleAuto) {
    classState.autoAttack = !classState.autoAttack;
    if (!classState.autoAttack) {
      classState.autoMoveDir = null;
      refreshClassSkillBar();
      return true;
    }
  } else if (tgt.e?.alive) {
    classState.autoAttack = true;
  }

  if (!ready || classState.cast) { refreshClassSkillBar(); return true; }

  const dist = tgt.e?.alive ? distXZ(player, tgt.e.pos) : 0;
  if (!tgt.e?.alive || dist <= prof.range) {
    return startL2BasicCast(cls, tgt.e);
  }
  refreshClassSkillBar();
  return true;
}

export function castClassSkill(skillIdOrIndex) {
  if (!S.playing || S.paused) return false;
  const cls = getActiveHeroClass();
  const skill = typeof skillIdOrIndex === 'number'
    ? cls.skills[skillIdOrIndex]
    : classSkillById(cls.id, skillIdOrIndex);
  if (!skill) return false;

  const now = performance.now();
  const readyAt = classState.cooldowns[skill.id] || 0;
  if (now < readyAt) return false;
  if (skill.cost > 0 && stats.mp < skill.cost) {
    S.noMana = 0.5;
    banner(`${cls.icon} Sem ${cls.resourceName}!`, 1.1);
    return false;
  }

  if (skill.cost > 0) stats.mp = Math.max(0, stats.mp - skill.cost);
  if (skill.gain > 0) stats.mp = Math.min(stats.maxMp || 100, stats.mp + skill.gain);
  classState.cooldowns[skill.id] = now + skill.cd;
  if (classUsesTargetLock(cls.id) && tgt.e?.alive) facePoint(tgt.e.pos.x, tgt.e.pos.z);

  const gy = groundY(player.x, player.z);
  const pos = V(player.x, gy, player.z);
  const f = flatForward();
  const baseDmg = 14 + (meta.xp ? Math.floor(Math.sqrt(meta.xp / 20)) * 2 : 0);

  // ===== GUERREIRO (estilo L2 Gladiator / Paladin) =====
  if (skill.id === 'heavy_cleave') {
    triggerAttackAnim(2, 0.36);
    spawnSwordSlashArc(pos, player.yaw, 2, true, '#f97316', 3.4);
    sound.slash?.();
    let hitCount = 0;
    for (const e of enemies) {
      if (!e.alive || distXZ(e.pos, pos) > 5.8) continue;
      const toE = e.pos.clone().sub(pos); toE.y = 0;
      if (toE.lengthSq() > 0.01 && toE.normalize().dot(f) < 0.1) continue;
      dealClassDmg(e, 'heavy_cleave', baseDmg, 8, 'blade', '#fb923c');
      hitCount++;
    }
    if (hitCount > 0) stats.mp = Math.min(stats.maxMp || 100, stats.mp + hitCount * 6);
  } else if (skill.id === 'heroic_charge') {
    triggerAttackAnim(0, 0.4);
    player.mx = f.x * 34; player.mz = f.z * 34;
    spawnSwordSlashArc(pos, player.yaw, 0, false, '#fde047', 2.8);
    dust(pos, 18, 3, 4); sound.wave?.();
    for (const e of enemies) {
      if (!e.alive || distXZ(e.pos, pos) > 14) continue;
      const toE = e.pos.clone().sub(pos); toE.y = 0;
      if (toE.lengthSq() > 0.01 && toE.normalize().dot(f) > 0.45) {
        dealClassDmg(e, 'heroic_charge', baseDmg, 12, 'earth', '#fde047');
        e.stun = Math.max(e.stun || 0, 1.4);
      }
    }
  } else if (skill.id === 'whirlwind') {
    triggerAttackAnim(2, 0.42);
    spawnSwordSlashArc(pos, player.yaw, 2, true, '#f87171', 4.2);
    spawnSwordSlashArc(pos, player.yaw + Math.PI, 2, true, '#fde047', 4.2);
    sparks(pos.clone().add(V(0, 1.2, 0)), 24, [4.5, 2.2, 0.5], 9);
    sound.slash?.(); S.shake = Math.max(S.shake, 0.5);
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, pos) <= 8.5) dealClassDmg(e, 'whirlwind', baseDmg, 10, 'blade', '#f87171');
    }
  } else if (skill.id === 'shield_wall') {
    player.castT = 0.35;
    classState.shieldWallT = 5.0;
    shockRing(pos.clone().setY(gy + 0.8), [4.5, 3.8, 1.2], 0.8, 4.2, 0.6, 0.35);
    sound.perk?.();
    popNumber(pos.clone().add(V(0, 2.6, 0)), '🛡️ MURALHA DO ESCUDO!', '#fde047');
    triggerWarriorTaunt();
  } else if (skill.id === 'seismic_slam') {
    triggerAttackAnim(2, 0.45);
    const hitP = pos.clone().addScaledVector(f, 3.8); hitP.y = groundY(hitP.x, hitP.z);
    shockRing(hitP.clone().setY(hitP.y + 0.3), [5.5, 1.6, 0.3], 1.0, 13.0, 0.75, 0.45);
    beam(hitP, [5.0, 2.0, 0.4], 24, 2.4, 0.5);
    flashLight(hitP.clone().add(V(0, 4, 0)), '#f97316', 1400, 0.45);
    dust(hitP, 26, 6, 5); sound.boom?.(hitP); S.shake = Math.max(S.shake, 1.2);
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, hitP) <= 13.0) dealClassDmg(e, 'seismic_slam', baseDmg, 16, 'earth', '#f97316');
    }
  } else if (skill.id === 'war_flame_blade') {
    triggerAttackAnim(1, 0.38);
    spawnSwordSlashArc(pos, player.yaw, 1, true, '#ef4444', 3.8);
    const hitP = pos.clone().addScaledVector(f, 4.2); hitP.y = groundY(hitP.x, hitP.z);
    sparks(hitP.clone().add(V(0, 1.2, 0)), 22, [5.5, 2.2, 0.4], 10);
    sound.boom?.(hitP);
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, hitP) <= 9.5) dealClassDmg(e, 'war_flame_blade', baseDmg, 11, 'fire', '#ef4444');
    }
  } else if (skill.id === 'war_war_cry') {
    player.castT = 0.38;
    const heal = Math.round((stats.maxHp || 100) * 0.2);
    stats.hp = Math.min(stats.maxHp || 100, stats.hp + heal);
    shockRing(pos.clone().setY(gy + 1.0), [5.0, 2.5, 0.5], 0.8, 10, 0.6, 0.35);
    sound.roar?.(pos);
    popNumber(pos.clone().add(V(0, 2.5, 0)), `📣 GRITO DE GUERRA! +${heal} HP`, '#f87171');
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, pos) <= 10) {
        dealClassDmg(e, 'war_war_cry', baseDmg, 7, 'earth', '#f87171');
        e.stun = Math.max(e.stun || 0, 1.6);
      }
    }

  // ===== ARQUEIRO (estilo L2 Hawkeye / Silver Ranger) =====
  } else if (skill.id === 'rapid_shot') {
    triggerAttackAnim(0, 0.36);
    sound.slash?.();
    for (let i = -1; i <= 1; i++) {
      const ang = i * 0.08;
      const d = V(f.x * Math.cos(ang) - f.z * Math.sin(ang), -0.02, f.x * Math.sin(ang) + f.z * Math.cos(ang));
      spawnClassProjectile({ pos: pos.clone().add(V(0, 1.45, 0)), dir: d, speed: 62, color: '#4ade80', len: 1.35, skillId: 'rapid_shot', baseDmg: baseDmg * 0.55, kind: 'blade', target: i === 0 ? tgt.e : null, arrowVisual: true });
    }
  } else if (skill.id === 'piercing_arrow') {
    triggerAttackAnim(0, 0.38);
    sound.thunder?.(pos);
    spawnClassProjectile({ pos: pos.clone().add(V(0, 1.45, 0)), dir: f, speed: 74, color: '#fde047', radius: 0.34, len: 2.2, pierce: true, skillId: 'piercing_arrow', baseDmg, kind: 'storm', arrowVisual: true });
    sparks(pos.clone().add(V(0, 1.4, 0)), 14, [3.5, 4.5, 1.2], 7);
  } else if (skill.id === 'arrow_rain') {
    triggerAttackAnim(0, 0.42);
    const tgtPos = tgt.e?.alive ? tgt.e.pos.clone() : (aimPoint(center()) || pos.clone().addScaledVector(f, 16));
    tgtPos.y = groundY(tgtPos.x, tgtPos.z);
    shockRing(tgtPos.clone().setY(tgtPos.y + 0.25), [2.0, 4.5, 1.5], 1.5, 13.5, 0.9, 0.4);
    sound.wave?.();
    for (let i = 0; i < 16; i++) {
      const rx = (Math.random() - 0.5) * 18, rz = (Math.random() - 0.5) * 18;
      glow.add(tgtPos.x + rx, tgtPos.y + 16 + Math.random() * 6, tgtPos.z + rz, 0, -28, 0, 0.7, 0.45, 0.15, [2.2, 4.8, 1.4], [1, 2, 0.5], 1, 0, 0);
    }
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, tgtPos) <= 13.5) dealClassDmg(e, 'arrow_rain', baseDmg, 7, 'blade', '#4ade80');
    }
  } else if (skill.id === 'evasive_leap') {
    triggerAttackAnim(1, 0.34);
    player.mx = -f.x * 22; player.mz = -f.z * 22; player.vy = Math.max(player.vy || 0, 9.5);
    shockRing(pos.clone().setY(gy + 0.2), [1.2, 3.2, 5.2], 0.8, 8.5, 0.65, 0.35);
    sound.freeze?.();
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, pos) <= 8.5) {
        dealClassDmg(e, 'evasive_leap', baseDmg, 6, 'ice', '#38bdf8');
        freezeEnemy?.(e, 3.0);
      }
    }
  } else if (skill.id === 'eagle_eye') {
    player.castT = 0.35;
    classState.eagleEyeT = 7.0;
    shockRing(pos.clone().setY(gy + 1.0), [2.0, 4.8, 2.2], 0.6, 4.5, 0.6, 0.3);
    sound.perk?.();
    popNumber(pos.clone().add(V(0, 2.6, 0)), '🦅 OLHO DE ÁGUIA!', '#4ade80');
  } else if (skill.id === 'arc_poison_arrow') {
    triggerAttackAnim(0, 0.36);
    sound.slash?.();
    spawnClassProjectile({ pos: pos.clone().add(V(0, 1.45, 0)), dir: f, speed: 62, color: '#22c55e', radius: 0.32, len: 1.6, skillId: 'arc_poison_arrow', baseDmg, kind: 'shadow', curse: true, target: tgt.e, arrowVisual: true });
  } else if (skill.id === 'arc_wind_step') {
    triggerAttackAnim(0, 0.36);
    player.mx = f.x * 26; player.mz = f.z * 26;
    stats.mp = Math.min(stats.maxMp || 100, stats.mp + 20);
    sound.wave?.();
    for (let i = -2; i <= 2; i++) {
      const ang = i * 0.11;
      const d = V(f.x * Math.cos(ang) - f.z * Math.sin(ang), -0.02, f.x * Math.sin(ang) + f.z * Math.cos(ang));
      spawnClassProjectile({ pos: pos.clone().add(V(0, 1.45, 0)), dir: d, speed: 64, color: '#86efac', len: 1.35, skillId: 'arc_wind_step', baseDmg: baseDmg * 0.5, kind: 'blade', arrowVisual: true });
    }

  // ===== MAGO DAS TREVAS (estilo L2 Necromancer) =====
  } else if (skill.id === 'shadow_lance') {
    player.castT = 0.4;
    sound.slash?.();
    spawnClassProjectile({ pos: pos.clone().add(V(0, 1.5, 0)), dir: f, speed: 54, color: '#a855f7', radius: 0.36, len: 1.7, skillId: 'shadow_lance', baseDmg, kind: 'shadow', curse: true, target: tgt.e });
  } else if (skill.id === 'soul_drain') {
    player.castT = 0.42;
    shockRing(pos.clone().addScaledVector(f, 5).setY(gy + 0.6), [3.8, 0.5, 4.8], 0.8, 10, 0.6, 0.35);
    sound.wave?.();
    let totalHeal = 0;
    for (const e of enemies) {
      if (!e.alive || distXZ(e.pos, pos) > 18) continue;
      const toE = e.pos.clone().sub(pos); toE.y = 0;
      if (toE.lengthSq() > 0.01 && toE.normalize().dot(f) < 0.2) continue;
      const dealt = dealClassDmg(e, 'soul_drain', baseDmg, 4, 'shadow', '#c084fc');
      totalHeal += Math.round(dealt * 0.35);
      for (let i = 0; i < 6; i++) {
        const p = e.pos.clone().lerp(pos, i / 6);
        glow.add(p.x, p.y + 1.2, p.z, 0, 1, 0, 0.5, 0.55, 0.1, [3.5, 0.4, 4.5], [1.2, 0.1, 2.2], 1, 0, 0);
      }
    }
    if (totalHeal > 0) {
      stats.hp = Math.min(stats.maxHp || 100, stats.hp + totalHeal);
      popNumber(pos.clone().add(V(0, 2.4, 0)), `+${totalHeal} 🩸`, '#c084fc');
    }
  } else if (skill.id === 'raise_dead') {
    player.castT = 0.45;
    sound.roar?.(pos);
    for (let i = -1; i <= 1; i += 2) {
      const sx = player.x + f.x * 3.5 + (-f.z) * i * 2.2;
      const sz = player.z + f.z * 3.5 + f.x * i * 2.2;
      spawnAllySkeleton(sx, sz);
    }
    banner('💀 Esqueletos Aliados erguidos das trevas!', 2.2);
  } else if (skill.id === 'abyss_pit') {
    player.castT = 0.45;
    const tgtPos = tgt.e?.alive ? tgt.e.pos.clone() : (aimPoint(center()) || pos.clone().addScaledVector(f, 14));
    tgtPos.y = groundY(tgtPos.x, tgtPos.z);
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 8.5, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#7e22ce', transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
    );
    mesh.position.set(tgtPos.x, tgtPos.y + 0.16, tgtPos.z);
    scene.add(mesh);
    shockRing(tgtPos.clone().setY(tgtPos.y + 0.3), [3.0, 0.3, 4.8], 1, 12, 0.8, 0.4);
    sound.boom?.(tgtPos);
    classState.pits.push({ mesh, pos: tgtPos.clone(), life: 6.0, tick: 0, baseDmg });
  } else if (skill.id === 'shadow_nova') {
    player.castT = 0.48;
    shockRing(pos.clone().setY(gy + 0.6), [4.2, 0.4, 5.2], 1.2, 17.5, 0.8, 0.48);
    beam(pos, [3.6, 0.4, 5.0], 35, 3.2, 0.65);
    flashLight(pos.clone().add(V(0, 4, 0)), '#a855f7', 1600, 0.5);
    sound.boom?.(pos); S.shake = Math.max(S.shake, 1.3);
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, pos) <= 16.5) {
        dealClassDmg(e, 'shadow_nova', baseDmg, 16, 'shadow', '#c084fc');
        e.slowT = Math.max(e.slowT || 0, 3.5);
      }
    }
  } else if (skill.id === 'dk_abyss_chains') {
    player.castT = 0.42;
    shockRing(pos.clone().setY(gy + 0.5), [3.5, 0.4, 4.8], 0.9, 13, 0.7, 0.4);
    sound.wave?.();
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, pos) <= 13) {
        dealClassDmg(e, 'dk_abyss_chains', baseDmg, 2, 'shadow', '#c084fc');
        e.stun = Math.max(e.stun || 0, 2.2);
      }
    }
  } else if (skill.id === 'dk_necro_pact') {
    player.castT = 0.45;
    const heal = Math.round((stats.maxHp || 100) * 0.4);
    stats.hp = Math.min(stats.maxHp || 100, stats.hp + heal);
    spawnAllySkeleton(player.x + f.x * 3, player.z + f.z * 3);
    popNumber(pos.clone().add(V(0, 2.6, 0)), `🪦 PACTO NECRÓTICO! +${heal} HP`, '#c084fc');
    sound.perk?.();
  } else {
    player.castT = 0.38;
    shockRing(pos.clone().addScaledVector(f, 4).setY(gy + 0.8), [1.5, 3.2, 5.5], 0.8, 9, 0.5, 0.35);
    sound.slash?.();
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, pos) <= 12) dealClassDmg(e, skill.id, baseDmg, 8, 'storm', '#38bdf8');
    }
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

export function refreshClassSkillBar() {
  const el = ensureClassSkillBar();
  const cls = getActiveHeroClass();
  const useClassBar = Boolean(S.playing && cls.id !== 'mage');
  syncMageSpellBarVisibility(useClassBar);
  if (!useClassBar) {
    el.style.display = 'none';
    if (clusterEl) clusterEl.style.display = 'none';
    return;
  }
  el.style.display = 'flex';
  if (clusterEl) clusterEl.style.display = 'block';
  const now = performance.now();
  const atk = cls.basicAttack;
  const atkRem = atk ? Math.max(0, ((classState.cooldowns[atk.id] || 0) - now) / 1000) : 0;
  const slots = ensureClassSlots(cls.id);
  const stance = cls.id === 'warrior' ? getWarriorStance() : null;

  const usesLock = classUsesTargetLock(cls.id);

  // 1) Micro-barra tática (Alvo apenas no Arqueiro + Postura de Arma + 2 Slots Compráveis da Classe)
  const tgtBtn = usesLock ? `<button data-ctgt="1" title="Travar próximo alvo (Tab · Arqueiro)" style="border:1.5px solid ${tgt.e?.alive ? '#ef4444' : '#64748b'};background:linear-gradient(160deg,#2a1215,#0f0a0c)">
    <span>🎯</span>
    <span style="font-size:8px;color:#fca5a5;margin-top:-2px">ALVO</span>
  </button>` : '';

  const stanceBtn = stance ? `<button data-cstance="1" title="Trocar postura de arma: 1 Espada / 2 Espadas / Espada+Escudo" style="border:1.5px solid #e5b94c;background:linear-gradient(160deg,#272014,#0f0d0a)">
    <span>${stance.icon}</span>
    <span style="font-size:8px;color:#fde68a;margin-top:-2px">ARMA</span>
  </button>` : '';

  const extraSlots = slots.map((skId, sIdx) => {
    const sk = skId ? classSkillById(cls.id, skId) : null;
    if (!sk) {
      return `<button data-cslot-empty="${sIdx}" title="Slot vazio de ${cls.name}: toque para comprar/equipar técnica" style="border:1.5px dashed #c89b3c88;background:rgba(12,15,28,.65);color:#fde68a">
        <span style="font-size:16px">＋</span>
        <span style="font-size:8px;opacity:.75;margin-top:-2px">SLOT</span>
      </button>`;
    }
    const rem = Math.max(0, ((classState.cooldowns[sk.id] || 0) - now) / 1000);
    const cdTxt = rem > 0.05 ? `<span class="l2-cd">${rem.toFixed(1)}</span>` : '';
    return `<button data-csk-id="${sk.id}" title="${sk.name}: ${sk.desc}" style="border:1.5px solid #facc15aa;background:linear-gradient(160deg,#251b38,#0d0f1d)">
      <span>${sk.icon}</span>
      <span style="font-size:8px;color:#fde68a;margin-top:-2px">${sIdx + 6}</span>
      ${cdTxt}
    </button>`;
  }).join('');

  const dodgeBtn = `<button data-cdodge="1" title="Rolamento tático com invulnerabilidade (Shift)" style="border:1.5px solid #38bdf8aa;background:linear-gradient(160deg,#0f2536,#0a101d)">
    <span>💨</span>
    <span style="font-size:8px;color:#7dd3fc;margin-top:-2px">ROLAR</span>
  </button>`;

  el.innerHTML = tgtBtn + stanceBtn + dodgeBtn + extraSlots;

  // 2) Cluster Ergonômico no Polegar Direito: Botão GRANDE de Ataque + 5 Skills em Arco
  const autoCls = usesLock && classState.autoAttack ? 'l2-atk active' : 'l2-atk';
  const bigAtk = atk ? `<button id="l2atkbtn" class="${autoCls}" data-cbasic="1" title="${atk.name}: ${atk.desc}">
    <span class="l2-ico">${atk.icon}</span>
    <span class="l2-lab">${usesLock && classState.autoAttack ? 'AUTO' : 'ATK'}</span>
    ${atkRem > 0.05 ? `<span class="l2-cd">${atkRem.toFixed(1)}</span>` : ''}
  </button>` : '';

  const arcBtns = cls.skills.map((sk, idx) => {
    const rem = Math.max(0, ((classState.cooldowns[sk.id] || 0) - now) / 1000);
    const cdTxt = rem > 0.05 ? `<span class="l2-cd">${rem.toFixed(1)}</span>` : '';
    return `<button class="l2-sk l2-sk-${idx}" data-csk="${idx}" title="${sk.name}: ${sk.desc}" style="border-color:${cls.accent}cc">
      <span>${sk.icon}</span>
      <span class="l2-k">${sk.key}</span>
      ${cdTxt}
    </button>`;
  }).join('');

  clusterEl.innerHTML = bigAtk + arcBtns;

  const tBtn = el.querySelector('[data-ctgt]');
  if (tBtn) tBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); cycleTarget(); refreshClassSkillBar(); });
  const stBtn = el.querySelector('[data-cstance]');
  if (stBtn) stBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); cycleWarriorStance(); });
  const dgBtn = el.querySelector('[data-cdodge]');
  if (dgBtn) dgBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); triggerDodgeRoll(); });
  el.querySelectorAll('button[data-csk-id]').forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); castClassSkill(b.dataset.cskId); });
  });
  el.querySelectorAll('button[data-cslot-empty]').forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); openClassShopModal(Number(b.dataset.cslotEmpty)); });
  });

  const bBtn = clusterEl.querySelector('[data-cbasic]');
  if (bBtn) bBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); castBasicClassAttack(usesLock); });
  clusterEl.querySelectorAll('button[data-csk]').forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); castClassSkill(Number(b.dataset.csk)); });
  });
}

let barSyncAccum = 0;
export function updateClassSkills(dt) {
  if (!S.playing) {
    if (barEl) barEl.style.display = 'none';
    if (clusterEl) clusterEl.style.display = 'none';
    if (castBarEl) castBarEl.hidden = true;
    if (targetRingMesh) targetRingMesh.visible = false;
    if (castCircleMesh) castCircleMesh.visible = false;
    classState.autoMoveDir = null;
    syncMageSpellBarVisibility(false);
    return;
  }
  if (classState.shieldWallT > 0) classState.shieldWallT = Math.max(0, classState.shieldWallT - dt);
  if (classState.eagleEyeT > 0) classState.eagleEyeT = Math.max(0, classState.eagleEyeT - dt);

  const cls = getActiveHeroClass();
  const usesLock = classUsesTargetLock(cls.id);

  // 1) Anel de Seleção de Alvo 3D (exclusivo do Arqueiro: prende no inimigo atacado ou mais próximo)
  if (usesLock && !S.paused && (!tgt.e || !tgt.e.alive || distXZ(player, tgt.e.pos) > 42)) {
    const nearest = findNearestAliveEnemy(38);
    if (nearest) tgt.e = nearest;
  }
  const tr = ensureTargetRing();
  if (usesLock && tgt.e?.alive) {
    tr.visible = true;
    const sc = Math.max(0.85, (tgt.e.radius || 1) * 1.15);
    tr.scale.setScalar(sc);
    tr.position.set(tgt.e.pos.x, groundY(tgt.e.pos.x, tgt.e.pos.z) + 0.14, tgt.e.pos.z);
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
    const pct = Math.min(100, (c.t / Math.max(0.05, c.dur)) * 100);
    cb.hidden = false;
    cb.querySelector('.l2c-fill').style.width = pct + '%';
    cb.querySelector('.l2c-fill').style.background = c.color;
    cb.querySelector('.l2c-txt').textContent = c.label;
    if (!c.isBow) {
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

  // 3) Loop de Auto-Ataque + Auto-Approach (exclusivo do Arqueiro)
  classState.autoMoveDir = null;
  if (classState.autoAttack && usesLock && !S.paused) {
    const t = tgt.e?.alive ? tgt.e : null;
    const dist = t ? distXZ(player, t.pos) : Infinity;
    const now = performance.now();
    const atkReady = now >= (classState.cooldowns[cls.basicAttack?.id] || 0);
    const step = stepL2AutoAttack({
      classId: cls.id,
      distToTarget: t ? Math.max(0, dist - (t.radius || 0.9)) : Infinity,
      targetAlive: Boolean(t),
      hasManualMove: Boolean(player.manualMoving),
      casting: Boolean(classState.cast),
      atkReady
    });
    if (step.action === 'stop') {
      classState.autoAttack = false;
    } else if (step.action === 'approach' && t) {
      const dx = t.pos.x - player.x, dz = t.pos.z - player.z;
      const d = Math.hypot(dx, dz) || 1;
      facePoint(t.pos.x, t.pos.z);
      classState.autoMoveDir = { x: dx / d, z: dz / d };
    } else if (step.action === 'melee_swing') {
      executeWarriorSwing(t);
    } else if (step.action === 'start_cast') {
      startL2BasicCast(cls, t);
    }
  }

  // 4) Arcos de Lâmina 3D (Sword Slash Trails)
  for (let i = classState.slashes.length - 1; i >= 0; i--) {
    const sl = classState.slashes[i];
    sl.life -= dt;
    sl.pivot.rotation.y += sl.spin * dt;
    sl.mat.opacity = Math.max(0, (sl.life / sl.maxLife) * 0.92);
    if (sl.life <= 0) {
      scene.remove(sl.pivot);
      sl.mesh.geometry?.dispose?.();
      sl.mat.dispose?.();
      classState.slashes.splice(i, 1);
    }
  }

  // 5) Projéteis (Flechas 3D físicas e Magia Negra com homing L2)
  for (let i = classState.projectiles.length - 1; i >= 0; i--) {
    const pr = classState.projectiles[i];
    pr.life -= dt;
    if (pr.target?.alive && !pr.pierce) {
      const aim = pr.target.pos.clone().add(V(0, (pr.target.height || 1.8) * 0.55, 0)).sub(pr.pos);
      if (aim.lengthSq() > 0.05) pr.dir.lerp(aim.normalize(), Math.min(1, dt * 10)).normalize();
    }
    pr.pos.addScaledVector(pr.dir, pr.speed * dt);
    pr.mesh.position.copy(pr.pos);
    pr.mesh.lookAt(pr.pos.clone().add(pr.dir));
    let remove = pr.life <= 0 || pr.pos.y < groundY(pr.pos.x, pr.pos.z) - 0.5;
    if (!remove) {
      for (const e of enemies) {
        if (!e.alive || pr.hitIds.has(e)) continue;
        if (distXZ(e.pos, pr.pos) < (e.radius || 1.2) + 1.0) {
          pr.hitIds.add(e);
          dealClassDmg(e, pr.skillId, pr.baseDmg, pr.pierce ? 9 : 4, pr.kind, pr.color);
          if (pr.curse) {
            popNumber(e.pos.clone().add(V(0, (e.height || 2) + 0.5, 0)), 'AMALDIÇOADO!', '#c084fc');
            e.slowT = Math.max(e.slowT || 0, 3.0);
            if (pr.skillId === 'arc_poison_arrow') e.poisonT = Math.max(e.poisonT || 0, 5.0);
          }
          if (!pr.pierce) { remove = true; break; }
        }
      }
    }
    if (remove) {
      scene.remove(pr.mesh);
      pr.mesh.traverse?.(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
      pr.mesh.geometry?.dispose?.();
      pr.mesh.material?.dispose?.();
      classState.projectiles.splice(i, 1);
    }
  }

  // 6) Poços do Abismo
  for (let i = classState.pits.length - 1; i >= 0; i--) {
    const pit = classState.pits[i];
    pit.life -= dt;
    pit.tick += dt;
    pit.mesh.rotation.z += dt * 2.4;
    if (pit.tick >= 0.65) {
      pit.tick = 0;
      for (const e of enemies) {
        if (!e.alive || distXZ(e.pos, pit.pos) > 9.0) continue;
        const pull = pit.pos.clone().sub(e.pos); pull.y = 0;
        if (pull.lengthSq() > 0.25) e.pos.addScaledVector(pull.normalize(), 1.4);
        dealClassDmg(e, 'abyss_pit', pit.baseDmg * 0.45, 0, 'shadow', '#a855f7');
      }
    }
    if (pit.life <= 0) {
      scene.remove(pit.mesh);
      pit.mesh.geometry?.dispose?.();
      pit.mesh.material?.dispose?.();
      classState.pits.splice(i, 1);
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
        sk.g.__glbAnim?.play('attack', 0.1, true);
        dealClassDmg(target, 'raise_dead', 14, 4, 'shadow', '#c084fc');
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
  const desiredStyle = cls.id === 'warrior' ? getWarriorStance().id : cls.weaponStyle;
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
