// Mecânicas de Raide estilo World of Warcraft para Chefes de Mundo e Masmorra (v49.0 — Onda C #10):
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { S, player } from '../state.js';
import { groundY } from './buildings.js';
import { enemies } from '../enemies/enemies.js';
import { battle } from '../enemies/battle.js';
import { damagePlayer } from '../player.js';
import { banner } from '../ui/hud.js';
import { toast } from '../meta/achievements.js';
import { sound } from '../core/audio.js';
import { shockRing } from '../fx/spellfx.js';
import { glow } from '../fx/particles.js';
import { V, distXZ } from '../core/util.js';
import { RAID_CFG, createSoakState, stepSoakState } from './raid_mechanics_calc.js';
import { online } from '../online/state.js';
// @imports-end
// 1. Runas de Absorção ("Soak Circles"): pise dentro antes de zerar → +40% Dano de Raide por 12 s (ou explosão se falhar!)
// 2. Pilares de Escudo do Chefe: quebrá-los remove o escudo do chefe e o deixa exposto (2× dano)!

export const raidMech = {
  soak: null,
  soakGroup: null,
  pillarE: null,
  beamLine: null,
  buffT: 0,
  soakCd: 8,
  pillarCd: 15
};

export function raidBuffDmgMul() {
  return raidMech.buffT > 0 ? RAID_CFG.buffDmgMul : 1;
}

export function isBossRaidShielded(boss) {
  return !!(boss && raidMech.pillarE && raidMech.pillarE.alive && raidMech.pillarE.raidBossRef === boss);
}

function clearSoak() {
  if (raidMech.soakGroup) {
    scene.remove(raidMech.soakGroup);
    raidMech.soakGroup.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    raidMech.soakGroup = null;
  }
  raidMech.soak = null;
}

function clearPillar() {
  if (raidMech.beamLine) {
    scene.remove(raidMech.beamLine);
    raidMech.beamLine.geometry?.dispose?.();
    raidMech.beamLine.material?.dispose?.();
    raidMech.beamLine = null;
  }
  if (raidMech.pillarE?.alive) {
    raidMech.pillarE.alive = false;
    raidMech.pillarE.gone = true;
    scene.remove(raidMech.pillarE.g);
  }
  raidMech.pillarE = null;
}

export function resetRaidMechanics() {
  clearSoak();
  clearPillar();
  raidMech.buffT = 0;
  raidMech.soakCd = 8;
  raidMech.pillarCd = 15;
}

export function spawnRaidSoak(boss) {
  clearSoak();
  if (!boss?.alive) return null;
  const ang = Math.random() * Math.PI * 2;
  const dist = 7 + Math.random() * 7;
  const x = boss.pos.x + Math.cos(ang) * dist;
  const z = boss.pos.z + Math.sin(ang) * dist;
  const y = groundY(x, z);

  const g = new THREE.Group();
  g.position.set(x, y + 0.14, z);
  const outer = new THREE.Mesh(
    new THREE.RingGeometry(RAID_CFG.soakRadius - 0.35, RAID_CFG.soakRadius, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 3.2, 4.5), transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  const inner = new THREE.Mesh(
    new THREE.CircleGeometry(RAID_CFG.soakRadius * 0.92, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.8, 3.4), transparent: true, opacity: 0.25, side: THREE.DoubleSide })
  );
  g.add(outer, inner);
  g.userData = { outer, inner };
  scene.add(g);

  raidMech.soak = createSoakState(x, z);
  raidMech.soakGroup = g;
  toast('🌀 Runa de Raide!', 'Pise no Círculo Azul em 6 s para absorver (+40% dano) e evitar a explosão!');
  return raidMech.soak;
}

export function spawnRaidPillar(boss) {
  clearPillar();
  if (!boss?.alive) return null;
  const ang = Math.random() * Math.PI * 2;
  const x = boss.pos.x + Math.cos(ang) * 11;
  const z = boss.pos.z + Math.sin(ang) * 11;
  const y = groundY(x, z);

  const g = new THREE.Group();
  g.position.set(x, y, z);
  const baseM = new THREE.MeshStandardMaterial({ color: '#1f2937', metalness: 0.75, roughness: 0.35 });
  const cryM = new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: new THREE.Color(0.4, 2.2, 4.2), roughness: 0.2 });
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.95, 3.8, 8), baseM);
  col.position.y = 1.9; g.add(col);
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), cryM);
  orb.position.y = 4.5; g.add(orb);
  g.userData.orb = orb;
  scene.add(g);

  const hp = Math.max(80, Math.round((boss.maxHp || 400) * RAID_CFG.pillarHpRatio));
  const e = {
    type: 'golem', mmoName: '🗿 Pilar de Escudo do Chefe', mobLevel: boss.mobLevel || 20,
    staticTarget: true, raidPillar: true, raidBossRef: boss, huge: false,
    alive: true, hp, maxHp: hp, dmg: 0, speed: 0, radius: 1.5, height: 5.0, points: 45,
    g, pos: g.position, mats: [baseM, cryM], legs: [], arms: [],
    vel: V(), knock: V(), mv: V(), goal: V(x, y, z), state: 'idle',
    stun: 0, frozen: 0, chill: 0, mudT: 0, air: false, held: false, phase: 0, cdT: 99, swing: 0, hit: false, flash: 0, think: 99, slot: 0, strafe: 1, fear: 0, special: 99, summon: 99, enraged: false,
    onCustomKill: () => {
      e.gone = true;
      scene.remove(g);
      if (raidMech.beamLine) { scene.remove(raidMech.beamLine); raidMech.beamLine = null; }
      raidMech.pillarE = null;
      if (boss.alive) {
        boss.exposed = Math.max(boss.exposed || 0, 6);
        boss.stun = Math.max(boss.stun || 0, 2.2);
      }
      shockRing(V(x, y + 1, z), [0.8, 3.2, 5.2], 1.2, 10, 0.9, 0.35);
      sound.boom?.(V(x, y + 1, z));
      banner('💥 Pilar de Escudo destruído! Chefe ATORDOADO e EXPOSTO (2× Dano)!', 3.4);
    }
  };
  enemies.push(e);
  raidMech.pillarE = e;

  const lineGeo = new THREE.BufferGeometry().setFromPoints([V(x, y + 4.5, z), boss.pos.clone().add(V(0, 2.5, 0))]);
  const lineMat = new THREE.LineBasicMaterial({ color: '#38bdf8' });
  raidMech.beamLine = new THREE.Line(lineGeo, lineMat);
  scene.add(raidMech.beamLine);

  toast('🗿 Pilar de Escudo!', 'Quebre o Pilar brilhante para remover a proteção do Chefe!');
  return e;
}

function activeRaidBoss() {
  const b = battle.boss;
  if (b && b.alive && !b.bcTarget && !b.siegeTarget && distXZ(b.pos, player) < 75) return b;
  return enemies.find(e => e.alive && e.worldBoss && distXZ(e.pos, player) < 70) || null;
}

export function updateRaidMechanics(dt, now) {
  if (raidMech.buffT > 0) raidMech.buffT = Math.max(0, raidMech.buffT - dt);
  if (!S.playing || S.paused) return;

  const boss = activeRaidBoss();
  if (!boss || boss.mechId || online.on) { // chefe do reino tem a mecânica dele: duas ao mesmo tempo viram bagunça. No online o servidor manda: estas runas apareciam lá sem valer nada
    if (raidMech.soak) clearSoak();
    if (raidMech.pillarE) clearPillar();
    return;
  }

  // Atualiza Runa de Absorção ativa
  if (raidMech.soak) {
    const d = distXZ(player, raidMech.soak);
    stepSoakState(raidMech.soak, dt, d);
    if (raidMech.soakGroup?.userData?.inner) {
      const ratio = Math.max(0.15, raidMech.soak.timeLeft / RAID_CFG.soakDurationS);
      raidMech.soakGroup.userData.inner.scale.setScalar(ratio);
      raidMech.soakGroup.userData.outer.rotation.z = now * 0.003;
    }
    if (raidMech.soak.status === 'absorbed') {
      const sx = raidMech.soak.x, sz = raidMech.soak.z;
      clearSoak();
      raidMech.buffT = RAID_CFG.buffDurationS;
      shockRing(V(sx, groundY(sx, sz) + 0.3, sz), [0.8, 4.2, 2.8], 1, 9, 0.8, 0.35);
      sound.perk?.();
      banner('⚡ RUNA ABSORVIDA! +40% Dano de Raide por 12 s!', 3.0);
    } else if (raidMech.soak.status === 'exploded') {
      const sx = raidMech.soak.x, sz = raidMech.soak.z;
      clearSoak();
      shockRing(V(sx, groundY(sx, sz) + 0.4, sz), [4.5, 0.5, 0.3], 1.4, 16, 1, 0.4);
      sound.boom?.(V(sx, groundY(sx, sz) + 0.4, sz));
      damagePlayer(RAID_CFG.failDamage, { pos: V(sx, groundY(sx, sz), sz) });
      banner('💥 Runa de Raide explodiu sem ser absorvida!', 2.8);
    }
  } else {
    raidMech.soakCd -= dt;
    if (raidMech.soakCd <= 0) {
      raidMech.soakCd = RAID_CFG.soakIntervalS;
      spawnRaidSoak(boss);
    }
  }

  // Atualiza Pilar de Escudo ativo
  if (raidMech.pillarE && raidMech.pillarE.alive) {
    if (raidMech.pillarE.g.userData.orb) raidMech.pillarE.g.userData.orb.rotation.y = now * 0.003;
    if (raidMech.beamLine) {
      const arr = raidMech.beamLine.geometry.attributes.position.array;
      arr[3] = boss.pos.x; arr[4] = boss.pos.y + 2.5; arr[5] = boss.pos.z;
      raidMech.beamLine.geometry.attributes.position.needsUpdate = true;
    }
    if (Math.random() < 0.25) {
      glow.add(boss.pos.x, boss.pos.y + 2.2, boss.pos.z, 0, 1.2, 0, 0.5, 0.35, 0.06, [0.8, 2.8, 4.6], [0.2, 0.6, 1.2], 0.8, 0, 0);
    }
  } else {
    if (raidMech.beamLine) clearPillar();
    raidMech.pillarCd -= dt;
    if (raidMech.pillarCd <= 0) {
      raidMech.pillarCd = RAID_CFG.pillarIntervalS;
      spawnRaidPillar(boss);
    }
  }
}
