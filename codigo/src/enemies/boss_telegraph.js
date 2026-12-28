// Telegraphs Vermelhos de Chefes no Chão (v53.0 — Onda 3):
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { S, player } from '../state.js';
import { groundY } from '../world/buildings.js';
import { enemies } from './enemies.js';
import { damagePlayer } from '../player.js';
import { shockRing } from '../fx/spellfx.js';
import { sound } from '../core/audio.js';
import { V, distXZ } from '../core/util.js';
import { popNumber } from '../ui/hud.js';
import { inSafeZone } from '../meta/mmo_core.js';
import { raidBossPhase } from '../world/raid_boss_calc.js';
import { mobTelegraphProfile } from '../world/raid_systems_calc.js';
import { triggerCounterWindow } from '../world/raid_systems.js';
import { bossMech } from './boss_mechanics.js';
import { dangerSkin } from '../fx/mechfx.js';
// @imports-end
// Antes do golpe pesado de um Chefe/Elite ou Mob tático, projeta o telegraph (círculo, cone ou linha)
// para o jogador esquivar, rolar ou bloquear e abrir a janela de Contra-Ataque (+50% Dano)!

export const activeTelegraphs = [];
let spawnCd = 4.0;

export function spawnBossTelegraph(x, z, radius = 6.5, dur = 1.25, dmg = 26, src = null, opts = null) {
  const shape = opts?.shape || 'circle';
  const yaw = opts?.yaw || 0;
  const angle = opts?.angle || 1.15;
  const length = opts?.length || 16;
  const width = opts?.width || 2.8;
  const y = groundY(x, z) + 0.14;
  const g = new THREE.Group();
  g.position.set(x, y, z);

  let outer, fill;
  if (shape === 'cone') {
    outer = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.35, radius, 24, 1, -angle / 2, angle).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
    );
    fill = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 24, -angle / 2, angle).rotateX(-Math.PI / 2),
      dangerSkin(new THREE.MeshBasicMaterial({ color: '#ea580c', transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }))
    );
    g.rotation.y = yaw;
  } else if (shape === 'line') {
    outer = new THREE.Mesh(
      new THREE.PlaneGeometry(width, length).rotateX(-Math.PI / 2),
      dangerSkin(new THREE.MeshBasicMaterial({ color: '#c084fc', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }))
    );
    outer.position.z = length / 2;
    fill = new THREE.Mesh(
      new THREE.PlaneGeometry(width * 0.88, length).rotateX(-Math.PI / 2),
      dangerSkin(new THREE.MeshBasicMaterial({ color: '#a855f7', transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }))
    );
    fill.position.z = length / 2;
    g.rotation.y = yaw;
  } else {
    outer = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.35, radius, 36).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
    );
    fill = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 36).rotateX(-Math.PI / 2),
      dangerSkin(new THREE.MeshBasicMaterial({ color: '#dc2626', transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }))
    );
  }
  fill.scale.setScalar(0.05);
  g.add(outer, fill);
  scene.add(g);

  const entry = { g, fill, outer, pos: V(x, y, z), radius, shape, yaw, angle, length, width, t: 0, dur, dmg, src };
  activeTelegraphs.push(entry);
  return entry;
}

export function clearBossTelegraphs() {
  for (const tg of activeTelegraphs) {
    scene.remove(tg.g);
    tg.outer.geometry?.dispose?.(); tg.outer.material?.dispose?.();
    tg.fill.geometry?.dispose?.(); tg.fill.material?.dispose?.();
  }
  activeTelegraphs.length = 0;
}

function isPlayerInsideTelegraph(tg) {
  if ((player.jump || 0) >= 2.2) return false;
  const dx = player.x - tg.pos.x, dz = player.z - tg.pos.z;
  const d = Math.hypot(dx, dz);
  if (tg.shape === 'cone') {
    if (d > tg.radius) return false;
    const fx = Math.cos(-tg.yaw), fz = Math.sin(-tg.yaw);
    const dot = d > 0.01 ? (dx * fx + dz * fz) / d : 1;
    return dot >= Math.cos(tg.angle / 2);
  }
  if (tg.shape === 'line') {
    const fx = Math.sin(tg.yaw), fz = Math.cos(tg.yaw);
    const along = dx * fx + dz * fz;
    const across = Math.abs(dx * fz - dz * fx);
    return along >= 0 && along <= tg.length && across <= tg.width * 0.55;
  }
  return d <= tg.radius;
}

export function updateBossTelegraphs(dt) {
  if (!S.playing) {
    if (activeTelegraphs.length) clearBossTelegraphs();
    return;
  }
  if (S.paused) return;

  // Dispara telegraphs táticos (Chefes, Guardiões de Raide e Mobs táticos fora da Zona Segura)
  if (!bossMech.kind) spawnCd -= dt; // espera a mecânica do chefe terminar
  if (spawnCd <= 0) {
    const safe = S.mode === 'mmorpg' && inSafeZone(player.x, player.z, S.dungeon);
    const boss = safe ? null : enemies.find(e => e.alive && (e.raidGroupBoss || e.huge || e.worldBoss || e.regionBoss || e.raidGroupMob || e.elite) && distXZ(e.pos, player) < (e.raidGroupBoss ? 52 : 38));
    if (boss?.raidGroupBoss) {
      const ph = raidBossPhase(boss.hp, boss.maxHp);
      spawnBossTelegraph(player.x, player.z, ph.telegraphR, ph.telegraphDur, ph.telegraphDmg, boss);
      if (ph.doubleStrike) {
        const ang = Math.random() * Math.PI * 2;
        spawnBossTelegraph(player.x + Math.cos(ang) * 7.5, player.z + Math.sin(ang) * 7.5, ph.telegraphR * 0.85, ph.telegraphDur + 0.25, Math.round(ph.telegraphDmg * 0.85), boss);
      }
      spawnCd = ph.telegraphCd;
    } else if (boss?.raidGroupMob) {
      spawnBossTelegraph(player.x, player.z, 6.5, 1.25, 65, boss);
      spawnCd = 6.5;
    } else if (boss) {
      spawnBossTelegraph(player.x, player.z, boss.huge ? 7.5 : 5.5, 1.3, boss.huge ? 36 : 22, boss);
      spawnCd = boss.huge ? 6.5 : 8.5;
    } else if (!safe) {
      // Mobs táticos (Orc/Minotauro/Troll = cone frontal; Necro/Gárgula = linha de disparo)
      const mob = enemies.find(e => e.alive && e.aggroed && (e.mmoSpecies === 'orc' || e.mmoSpecies === 'minotaur' || e.mmoSpecies === 'troll' || e.mmoSpecies === 'necro' || e.mmoSpecies === 'gargoyle') && distXZ(e.pos, player) < 18);
      if (mob) {
        const prof = mobTelegraphProfile(mob.mmoSpecies);
        const yaw = prof.shape === 'line'
          ? Math.atan2(player.x - mob.pos.x, player.z - mob.pos.z)
          : -Math.atan2(player.z - mob.pos.z, player.x - mob.pos.x);
        spawnBossTelegraph(mob.pos.x, mob.pos.z, prof.radius || 7.5, prof.dur, Math.round((mob.dmg || 20) * prof.dmgMul), mob, { ...prof, yaw });
        spawnCd = 7.2;
      } else {
        spawnCd = 2.0;
      }
    } else {
      spawnCd = 2.0;
    }
  }

  for (let i = activeTelegraphs.length - 1; i >= 0; i--) {
    const tg = activeTelegraphs[i];
    tg.t += dt;
    const u = Math.min(1, tg.t / tg.dur);
    if (tg.shape === 'line') {
      tg.fill.scale.set(1, 1, Math.max(0.05, u));
    } else {
      tg.fill.scale.setScalar(Math.max(0.05, u));
    }
    tg.fill.material.opacity = 0.22 + u * 0.42;

    if (tg.t >= tg.dur) {
      shockRing(tg.pos.clone(), [5.5, 0.7, 0.5], 0.8, (tg.radius || 6) * 1.1, 0.55, 0.35);
      sound.boom?.(tg.pos);
      const hit = isPlayerInsideTelegraph(tg);
      const d = distXZ(player, tg.pos);
      if (hit) {
        damagePlayer(tg.dmg, tg.src, 'golpe pesado');
      } else if (d <= (tg.radius || tg.length || 8) + 6.5) {
        triggerCounterWindow();
      }
      scene.remove(tg.g);
      tg.outer.geometry?.dispose?.(); tg.outer.material?.dispose?.();
      tg.fill.geometry?.dispose?.(); tg.fill.material?.dispose?.();
      activeTelegraphs.splice(i, 1);
    }
  }
}
