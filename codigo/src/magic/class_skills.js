// Habilidades 3D Exclusivas das 4 Classes MMORPG (v55.0):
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
import { attachGlbToGroup } from '../core/assets3d.js';
import { calcClassSkillDamage, classSkillById, heroClassById, nextWarriorStance, starterWeaponForClass, warriorStanceById } from '../meta/classes_calc.js';
import { aimPoint } from '../aim.js';
import { gearLook, refreshLiveStats } from '../meta/gear.js';
import { toast } from '../meta/achievements.js';
// @imports-end
// Guerreiro (1 Espada / 2 Espadas / Espada+Escudo), Arqueiro (Arco + Flechas), Mago das Trevas (Magia Negra) e Mago Arcano.

export const classState = {
  shieldWallT: 0,
  eagleEyeT: 0,
  cooldowns: {},
  skeletons: [],
  pits: [],
  projectiles: []
};

let barEl = null;
let shopModalEl = null;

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
    pr.mesh.geometry?.dispose?.();
    pr.mesh.material?.dispose?.();
  }
  classState.projectiles.length = 0;
  classState.shieldWallT = 0;
  classState.eagleEyeT = 0;
}

function applyLifeSteal(dmg) {
  const ls = getActiveHeroClass().bonuses.lifeSteal || 0;
  if (ls <= 0 || dmg <= 0) return;
  const heal = Math.max(1, Math.round(dmg * ls));
  stats.hp = Math.min(stats.maxHp || 100, stats.hp + heal);
}

function dealClassDmg(e, skillId, baseDmg, knock = 6, kind = 'blade') {
  if (!e || !e.alive) return 0;
  const cls = getActiveHeroClass();
  const stanceDmg = cls.id === 'warrior' ? getWarriorStance().dmgMul : 1.0;
  const critRoll = Math.random() - (classState.eagleEyeT > 0 ? 0.45 : 0);
  const { dmg, isCrit } = calcClassSkillDamage(cls.id, skillId, baseDmg * (mods.dmg || 1) * stanceDmg, critRoll);
  const origin = V(player.x, groundY(player.x, player.z), player.z);
  withKind(kind, () => damageEnemy(e, dmg, origin, knock));
  applyLifeSteal(dmg);
  if (isCrit) {
    popNumber(e.pos.clone().add(V(0, (e.height || 2) + 0.9, 0)), `CRÍTICO! ${dmg}`, '#fde047');
  }
  return dmg;
}

function spawnClassProjectile({ pos, dir, speed, color, radius = 0.28, len = 1.4, pierce = false, skillId, baseDmg, kind = 'blade', curse = false }) {
  const geo = pierce || len > 1 ? new THREE.CylinderGeometry(radius * 0.35, radius * 0.55, len, 6) : new THREE.OctahedronGeometry(radius, 0);
  if (pierce || len > 1) geo.rotateX(Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(pos);
  mesh.lookAt(pos.clone().add(dir));
  scene.add(mesh);
  classState.projectiles.push({
    mesh, pos: pos.clone(), dir: dir.clone().normalize(), speed, life: 1.8,
    pierce, hitIds: new Set(), skillId, baseDmg, kind, curse, color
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

export function castBasicClassAttack() {
  if (!S.playing || S.paused) return false;
  const cls = getActiveHeroClass();
  const atk = cls.basicAttack;
  if (!atk) return false;
  const now = performance.now();
  const readyAt = classState.cooldowns[atk.id] || 0;
  if (now < readyAt) return false;

  const cdMul = cls.id === 'warrior' ? getWarriorStance().cdMul : 1.0;
  classState.cooldowns[atk.id] = now + Math.round(atk.cd * cdMul);
  player.castT = 0.24;

  const gy = groundY(player.x, player.z);
  const pos = V(player.x, gy, player.z);
  const f = flatForward();
  const baseDmg = 10 + (meta.xp ? Math.floor(Math.sqrt(meta.xp / 24)) * 2 : 0);

  if (cls.id === 'warrior') {
    const dual = getWarriorStance().id === 'dual_sword';
    shockRing(pos.clone().addScaledVector(f, 1.8).setY(gy + 1.0), dual ? [5.0, 2.2, 0.5] : [3.8, 3.2, 2.0], 0.5, 3.8, 0.24, 0.25);
    sound.slash?.();
    let hits = 0;
    for (const e of enemies) {
      if (!e.alive || distXZ(e.pos, pos) > 5.4) continue;
      const toE = e.pos.clone().sub(pos); toE.y = 0;
      if (toE.lengthSq() > 0.01 && toE.normalize().dot(f) < 0.05) continue;
      dealClassDmg(e, 'basic_sword', baseDmg, 5, 'blade');
      hits++;
    }
    if (hits > 0) stats.mp = Math.min(stats.maxMp || 100, stats.mp + hits * 8);
  } else if (cls.id === 'archer') {
    sound.slash?.();
    spawnClassProjectile({ pos: pos.clone().add(V(0, 1.45, 0)), dir: f, speed: 62, color: '#fde68a', radius: 0.22, len: 1.25, skillId: 'basic_arrow', baseDmg, kind: 'blade' });
    stats.mp = Math.min(stats.maxMp || 100, stats.mp + 6);
  } else if (cls.id === 'dark_mage') {
    sound.slash?.();
    spawnClassProjectile({ pos: pos.clone().add(V(0, 1.5, 0)), dir: f, speed: 46, color: '#9333ea', radius: 0.28, len: 0.9, skillId: 'basic_shadow', baseDmg, kind: 'shadow' });
    stats.mp = Math.min(stats.maxMp || 100, stats.mp + 5);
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
  player.castT = 0.38;

  const gy = groundY(player.x, player.z);
  const pos = V(player.x, gy, player.z);
  const f = flatForward();
  const baseDmg = 14 + (meta.xp ? Math.floor(Math.sqrt(meta.xp / 20)) * 2 : 0);

  // ===== GUERREIRO =====
  if (skill.id === 'heavy_cleave') {
    shockRing(pos.clone().addScaledVector(f, 2.2).setY(gy + 1.0), [4.5, 1.2, 0.4], 0.8, 5.5, 0.35, 0.35);
    sound.slash?.();
    let hitCount = 0;
    for (const e of enemies) {
      if (!e.alive || distXZ(e.pos, pos) > 6.5) continue;
      const toE = e.pos.clone().sub(pos); toE.y = 0;
      if (toE.lengthSq() > 0.01 && toE.normalize().dot(f) < 0.1) continue;
      dealClassDmg(e, 'heavy_cleave', baseDmg, 9, 'blade');
      hitCount++;
    }
    if (hitCount > 0) stats.mp = Math.min(stats.maxMp || 100, stats.mp + hitCount * 6);
  } else if (skill.id === 'heroic_charge') {
    player.mx = f.x * 34; player.mz = f.z * 34;
    shockRing(pos.clone().setY(gy + 0.4), [4.8, 2.0, 0.5], 0.8, 8.5, 0.55, 0.35);
    dust(pos, 18, 3, 4); sound.wave?.();
    for (const e of enemies) {
      if (!e.alive || distXZ(e.pos, pos) > 14) continue;
      const toE = e.pos.clone().sub(pos); toE.y = 0;
      if (toE.lengthSq() > 0.01 && toE.normalize().dot(f) > 0.45) {
        dealClassDmg(e, 'heroic_charge', baseDmg, 14, 'earth');
        e.stun = Math.max(e.stun || 0, 1.4);
      }
    }
  } else if (skill.id === 'whirlwind') {
    shockRing(pos.clone().setY(gy + 1.1), [5.0, 2.6, 0.6], 1.2, 9.5, 0.5, 0.45);
    sparks(pos.clone().add(V(0, 1.2, 0)), 24, [4.5, 2.2, 0.5], 9);
    sound.slash?.(); S.shake = Math.max(S.shake, 0.5);
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, pos) <= 9.5) dealClassDmg(e, 'whirlwind', baseDmg, 11, 'blade');
    }
  } else if (skill.id === 'shield_wall') {
    classState.shieldWallT = 5.0;
    shockRing(pos.clone().setY(gy + 0.8), [4.5, 3.8, 1.2], 0.8, 5.0, 0.65, 0.35);
    sound.perk?.();
    popNumber(pos.clone().add(V(0, 2.6, 0)), '🛡️ MURALHA DO ESCUDO!', '#fde047');
  } else if (skill.id === 'seismic_slam') {
    const hitP = pos.clone().addScaledVector(f, 4.0); hitP.y = groundY(hitP.x, hitP.z);
    shockRing(hitP.clone().setY(hitP.y + 0.3), [5.5, 1.6, 0.3], 1.0, 15.0, 0.75, 0.45);
    beam(hitP, [5.0, 2.0, 0.4], 26, 2.6, 0.55);
    flashLight(hitP.clone().add(V(0, 4, 0)), '#f97316', 1400, 0.45);
    dust(hitP, 26, 6, 5); sound.boom?.(hitP); S.shake = Math.max(S.shake, 1.4);
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, hitP) <= 14.5) dealClassDmg(e, 'seismic_slam', baseDmg, 18, 'earth');
    }
  } else if (skill.id === 'war_flame_blade') {
    const hitP = pos.clone().addScaledVector(f, 4.5); hitP.y = groundY(hitP.x, hitP.z);
    shockRing(hitP.clone().setY(hitP.y + 0.5), [5.5, 1.8, 0.2], 0.8, 10.5, 0.6, 0.4);
    sparks(hitP.clone().add(V(0, 1.2, 0)), 22, [5.5, 2.2, 0.4], 10);
    sound.boom?.(hitP);
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, hitP) <= 10.5) dealClassDmg(e, 'war_flame_blade', baseDmg, 12, 'fire');
    }
  } else if (skill.id === 'war_war_cry') {
    const heal = Math.round((stats.maxHp || 100) * 0.2);
    stats.hp = Math.min(stats.maxHp || 100, stats.hp + heal);
    shockRing(pos.clone().setY(gy + 1.0), [5.0, 2.5, 0.5], 0.8, 11, 0.6, 0.35);
    sound.roar?.(pos);
    popNumber(pos.clone().add(V(0, 2.5, 0)), `📣 GRITO DE GUERRA! +${heal} HP`, '#f87171');
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, pos) <= 11) {
        dealClassDmg(e, 'war_war_cry', baseDmg, 8, 'earth');
        e.stun = Math.max(e.stun || 0, 1.6);
      }
    }

  // ===== ARQUEIRO =====
  } else if (skill.id === 'rapid_shot') {
    sound.slash?.();
    for (let i = -1; i <= 1; i++) {
      const ang = i * 0.08;
      const d = V(f.x * Math.cos(ang) - f.z * Math.sin(ang), -0.02, f.x * Math.sin(ang) + f.z * Math.cos(ang));
      spawnClassProjectile({ pos: pos.clone().add(V(0, 1.45, 0)), dir: d, speed: 58, color: '#4ade80', len: 1.35, skillId: 'rapid_shot', baseDmg: baseDmg * 0.55, kind: 'blade' });
    }
  } else if (skill.id === 'piercing_arrow') {
    sound.thunder?.(pos);
    spawnClassProjectile({ pos: pos.clone().add(V(0, 1.45, 0)), dir: f, speed: 72, color: '#fde047', radius: 0.34, len: 2.4, pierce: true, skillId: 'piercing_arrow', baseDmg, kind: 'storm' });
    sparks(pos.clone().add(V(0, 1.4, 0)), 14, [3.5, 4.5, 1.2], 7);
  } else if (skill.id === 'arrow_rain') {
    const tgt = aimPoint(center()) || pos.clone().addScaledVector(f, 16);
    tgt.y = groundY(tgt.x, tgt.z);
    shockRing(tgt.clone().setY(tgt.y + 0.25), [2.0, 4.5, 1.5], 1.5, 13.5, 0.9, 0.4);
    sound.wave?.();
    for (let i = 0; i < 16; i++) {
      const rx = (Math.random() - 0.5) * 18, rz = (Math.random() - 0.5) * 18;
      glow.add(tgt.x + rx, tgt.y + 16 + Math.random() * 6, tgt.z + rz, 0, -28, 0, 0.7, 0.45, 0.15, [2.2, 4.8, 1.4], [1, 2, 0.5], 1, 0, 0);
    }
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, tgt) <= 13.5) dealClassDmg(e, 'arrow_rain', baseDmg, 7, 'blade');
    }
  } else if (skill.id === 'evasive_leap') {
    player.mx = -f.x * 22; player.mz = -f.z * 22; player.vy = Math.max(player.vy || 0, 9.5);
    shockRing(pos.clone().setY(gy + 0.2), [1.2, 3.2, 5.2], 0.8, 8.5, 0.65, 0.35);
    sound.freeze?.();
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, pos) <= 8.5) {
        dealClassDmg(e, 'evasive_leap', baseDmg, 6, 'ice');
        freezeEnemy?.(e, 3.0);
      }
    }
  } else if (skill.id === 'eagle_eye') {
    classState.eagleEyeT = 7.0;
    shockRing(pos.clone().setY(gy + 1.0), [2.0, 4.8, 2.2], 0.6, 5.0, 0.6, 0.3);
    sound.perk?.();
    popNumber(pos.clone().add(V(0, 2.6, 0)), '🦅 OLHO DE ÁGUIA!', '#4ade80');
  } else if (skill.id === 'arc_poison_arrow') {
    sound.slash?.();
    spawnClassProjectile({ pos: pos.clone().add(V(0, 1.45, 0)), dir: f, speed: 60, color: '#22c55e', radius: 0.32, len: 1.8, skillId: 'arc_poison_arrow', baseDmg, kind: 'shadow', curse: true });
  } else if (skill.id === 'arc_wind_step') {
    player.mx = f.x * 26; player.mz = f.z * 26;
    stats.mp = Math.min(stats.maxMp || 100, stats.mp + 20);
    sound.wave?.();
    for (let i = -2; i <= 2; i++) {
      const ang = i * 0.11;
      const d = V(f.x * Math.cos(ang) - f.z * Math.sin(ang), -0.02, f.x * Math.sin(ang) + f.z * Math.cos(ang));
      spawnClassProjectile({ pos: pos.clone().add(V(0, 1.45, 0)), dir: d, speed: 62, color: '#86efac', len: 1.4, skillId: 'arc_wind_step', baseDmg: baseDmg * 0.5, kind: 'blade' });
    }

  // ===== MAGO DAS TREVAS (MAGIA NEGRA) =====
  } else if (skill.id === 'shadow_lance') {
    sound.slash?.();
    spawnClassProjectile({ pos: pos.clone().add(V(0, 1.5, 0)), dir: f, speed: 52, color: '#a855f7', radius: 0.36, len: 1.7, skillId: 'shadow_lance', baseDmg, kind: 'shadow', curse: true });
  } else if (skill.id === 'soul_drain') {
    shockRing(pos.clone().addScaledVector(f, 5).setY(gy + 0.6), [3.8, 0.5, 4.8], 0.8, 10, 0.6, 0.35);
    sound.wave?.();
    let totalHeal = 0;
    for (const e of enemies) {
      if (!e.alive || distXZ(e.pos, pos) > 18) continue;
      const toE = e.pos.clone().sub(pos); toE.y = 0;
      if (toE.lengthSq() > 0.01 && toE.normalize().dot(f) < 0.2) continue;
      const dealt = dealClassDmg(e, 'soul_drain', baseDmg, 4, 'shadow');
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
    sound.roar?.(pos);
    for (let i = -1; i <= 1; i += 2) {
      const sx = player.x + f.x * 3.5 + (-f.z) * i * 2.2;
      const sz = player.z + f.z * 3.5 + f.x * i * 2.2;
      spawnAllySkeleton(sx, sz);
    }
    banner('💀 Esqueletos Aliados erguidos das trevas!', 2.2);
  } else if (skill.id === 'abyss_pit') {
    const tgt = aimPoint(center()) || pos.clone().addScaledVector(f, 14);
    tgt.y = groundY(tgt.x, tgt.z);
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 8.5, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#7e22ce', transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
    );
    mesh.position.set(tgt.x, tgt.y + 0.16, tgt.z);
    scene.add(mesh);
    shockRing(tgt.clone().setY(tgt.y + 0.3), [3.0, 0.3, 4.8], 1, 12, 0.8, 0.4);
    sound.boom?.(tgt);
    classState.pits.push({ mesh, pos: tgt.clone(), life: 6.0, tick: 0, baseDmg });
  } else if (skill.id === 'shadow_nova') {
    shockRing(pos.clone().setY(gy + 0.6), [4.2, 0.4, 5.2], 1.2, 17.5, 0.8, 0.48);
    beam(pos, [3.6, 0.4, 5.0], 35, 3.2, 0.65);
    flashLight(pos.clone().add(V(0, 4, 0)), '#a855f7', 1600, 0.5);
    sound.boom?.(pos); S.shake = Math.max(S.shake, 1.3);
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, pos) <= 16.5) {
        dealClassDmg(e, 'shadow_nova', baseDmg, 16, 'shadow');
        e.slowT = Math.max(e.slowT || 0, 3.5);
      }
    }
  } else if (skill.id === 'dk_abyss_chains') {
    shockRing(pos.clone().setY(gy + 0.5), [3.5, 0.4, 4.8], 0.9, 13, 0.7, 0.4);
    sound.wave?.();
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, pos) <= 13) {
        dealClassDmg(e, 'dk_abyss_chains', baseDmg, 2, 'shadow');
        e.stun = Math.max(e.stun || 0, 2.2);
      }
    }
  } else if (skill.id === 'dk_necro_pact') {
    const heal = Math.round((stats.maxHp || 100) * 0.4);
    stats.hp = Math.min(stats.maxHp || 100, stats.hp + heal);
    spawnAllySkeleton(player.x + f.x * 3, player.z + f.z * 3);
    popNumber(pos.clone().add(V(0, 2.6, 0)), `🪦 PACTO NECRÓTICO! +${heal} HP`, '#c084fc');
    sound.perk?.();

  // ===== MAGO ARCANO (fallback) =====
  } else {
    shockRing(pos.clone().addScaledVector(f, 4).setY(gy + 0.8), [1.5, 3.2, 5.5], 0.8, 9, 0.5, 0.35);
    sound.slash?.();
    for (const e of enemies) {
      if (e.alive && distXZ(e.pos, pos) <= 12) dealClassDmg(e, skill.id, baseDmg, 8, 'storm');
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

export function ensureClassSkillBar() {
  if (barEl) return barEl;
  barEl = document.createElement('div');
  barEl.id = 'classskillbar';
  document.body.appendChild(barEl);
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
    return;
  }
  el.style.display = 'flex';
  const now = performance.now();
  const atk = cls.basicAttack;
  const atkRem = atk ? Math.max(0, ((classState.cooldowns[atk.id] || 0) - now) / 1000) : 0;
  const slots = ensureClassSlots(cls.id);
  const stance = cls.id === 'warrior' ? getWarriorStance() : null;

  const basicBtn = atk ? `<button data-cbasic="1" title="${atk.name}: ${atk.desc}" style="border:2px solid #facc15;background:linear-gradient(160deg,#3b1d12,#140c0a)">
    <span>${atk.icon}</span>
    <span style="font-size:8px;color:#fde68a;margin-top:-2px">ATK</span>
    ${atkRem > 0.05 ? `<span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#000a;border-radius:10px;font-weight:700;font-size:12px;color:#fde047">${atkRem.toFixed(1)}</span>` : ''}
  </button>` : '';

  const stanceBtn = stance ? `<button data-cstance="1" title="Trocar postura de arma: 1 Espada / 2 Espadas / Espada+Escudo" style="border:1.5px solid #e5b94c;background:linear-gradient(160deg,#272014,#0f0d0a)">
    <span>${stance.icon}</span>
    <span style="font-size:8px;color:#fde68a;margin-top:-2px">ARMA</span>
  </button>` : '';

  const skillBtns = cls.skills.map((sk, idx) => {
    const rem = Math.max(0, ((classState.cooldowns[sk.id] || 0) - now) / 1000);
    const cdTxt = rem > 0.05 ? `<span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#000a;border-radius:10px;font-weight:700;font-size:12px;color:#fde047">${rem.toFixed(1)}</span>` : '';
    return `<button data-csk="${idx}" title="${sk.name}: ${sk.desc}" style="border:1.5px solid ${cls.accent}99;background:linear-gradient(160deg,#1e1b2ee8,#0b0d18f5)">
      <span>${sk.icon}</span>
      <span style="font-size:9px;opacity:.78;margin-top:-2px">${sk.key}</span>
      ${cdTxt}
    </button>`;
  }).join('');

  const extraSlots = slots.map((skId, sIdx) => {
    const sk = skId ? classSkillById(cls.id, skId) : null;
    if (!sk) {
      return `<button data-cslot-empty="${sIdx}" title="Slot vazio de ${cls.name}: toque para comprar/equipar técnica" style="border:1.5px dashed #c89b3c88;background:rgba(12,15,28,.65);color:#fde68a">
        <span style="font-size:16px">＋</span>
        <span style="font-size:8px;opacity:.75;margin-top:-2px">SLOT</span>
      </button>`;
    }
    const rem = Math.max(0, ((classState.cooldowns[sk.id] || 0) - now) / 1000);
    const cdTxt = rem > 0.05 ? `<span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#000a;border-radius:10px;font-weight:700;font-size:12px;color:#fde047">${rem.toFixed(1)}</span>` : '';
    return `<button data-csk-id="${sk.id}" title="${sk.name}: ${sk.desc}" style="border:1.5px solid #facc15aa;background:linear-gradient(160deg,#251b38,#0d0f1d)">
      <span>${sk.icon}</span>
      <span style="font-size:8px;color:#fde68a;margin-top:-2px">${sIdx + 6}</span>
      ${cdTxt}
    </button>`;
  }).join('');

  el.innerHTML = basicBtn + stanceBtn + skillBtns + extraSlots;

  const bBtn = el.querySelector('[data-cbasic]');
  if (bBtn) bBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); castBasicClassAttack(); });
  const stBtn = el.querySelector('[data-cstance]');
  if (stBtn) stBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); cycleWarriorStance(); });
  el.querySelectorAll('button[data-csk]').forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); castClassSkill(Number(b.dataset.csk)); });
  });
  el.querySelectorAll('button[data-csk-id]').forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); castClassSkill(b.dataset.cskId); });
  });
  el.querySelectorAll('button[data-cslot-empty]').forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); openClassShopModal(Number(b.dataset.cslotEmpty)); });
  });
}

let barSyncAccum = 0;
export function updateClassSkills(dt) {
  if (!S.playing) {
    if (barEl) barEl.style.display = 'none';
    syncMageSpellBarVisibility(false);
    return;
  }
  if (classState.shieldWallT > 0) classState.shieldWallT = Math.max(0, classState.shieldWallT - dt);
  if (classState.eagleEyeT > 0) classState.eagleEyeT = Math.max(0, classState.eagleEyeT - dt);

  for (let i = classState.projectiles.length - 1; i >= 0; i--) {
    const pr = classState.projectiles[i];
    pr.life -= dt;
    pr.pos.addScaledVector(pr.dir, pr.speed * dt);
    pr.mesh.position.copy(pr.pos);
    let remove = pr.life <= 0 || pr.pos.y < groundY(pr.pos.x, pr.pos.z) - 0.5;
    if (!remove) {
      for (const e of enemies) {
        if (!e.alive || pr.hitIds.has(e)) continue;
        if (distXZ(e.pos, pr.pos) < (e.radius || 1.2) + 1.1) {
          pr.hitIds.add(e);
          dealClassDmg(e, pr.skillId, pr.baseDmg, pr.pierce ? 10 : 6, pr.kind);
          if (pr.curse) {
            popNumber(e.pos.clone().add(V(0, (e.height || 2) + 0.5, 0)), 'AMALDIÇOADO!', '#c084fc');
            e.slowT = Math.max(e.slowT || 0, 3.0);
          }
          if (!pr.pierce) { remove = true; break; }
        }
      }
    }
    if (remove) {
      scene.remove(pr.mesh);
      pr.mesh.geometry?.dispose?.();
      pr.mesh.material?.dispose?.();
      classState.projectiles.splice(i, 1);
    }
  }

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
        dealClassDmg(e, 'abyss_pit', pit.baseDmg * 0.45, 0, 'shadow');
      }
    }
    if (pit.life <= 0) {
      scene.remove(pit.mesh);
      pit.mesh.geometry?.dispose?.();
      pit.mesh.material?.dispose?.();
      classState.pits.splice(i, 1);
    }
  }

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
        sk.g.__glbAnim?.play('attack', 0.1);
        dealClassDmg(target, 'raise_dead', 14, 4, 'shadow');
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
  refreshClassSkillBar();
  onAfterSelect?.(cls);
  banner(`${cls.icon} Classe ativa: ${cls.name} (${cls.resourceName})`, 2.6);
  return cls;
}
