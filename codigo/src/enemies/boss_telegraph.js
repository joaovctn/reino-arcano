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
// @imports-end
// Antes do golpe pesado de um Chefe/Elite, projeta um círculo vermelho que preenche em 1,25 s
// para o jogador esquivar, saltar ou bloquear com a Muralha do Escudo!

export const activeTelegraphs = [];
let spawnCd = 4.0;

export function spawnBossTelegraph(x, z, radius = 6.5, dur = 1.25, dmg = 26, src = null) {
  const y = groundY(x, z) + 0.14;
  const g = new THREE.Group();
  g.position.set(x, y, z);

  const outer = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.35, radius, 36).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
  );
  const fill = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 36).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#dc2626', transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false })
  );
  fill.scale.setScalar(0.05);
  g.add(outer, fill);
  scene.add(g);

  const entry = { g, fill, outer, pos: V(x, y, z), radius, t: 0, dur, dmg, src };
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

export function updateBossTelegraphs(dt) {
  if (!S.playing) {
    if (activeTelegraphs.length) clearBossTelegraphs();
    return;
  }
  if (S.paused) return;

  // Dispara telegraphs táticos quando um Chefe de Mundo ou Elite está em combate próximo (fora da Zona Segura)
  spawnCd -= dt;
  if (spawnCd <= 0) {
    const safe = S.mode === 'mmorpg' && inSafeZone(player.x, player.z, S.dungeon);
    const boss = safe ? null : enemies.find(e => e.alive && (e.huge || e.worldBoss || e.regionBoss || e.elite) && distXZ(e.pos, player) < 38);
    if (boss) {
      spawnBossTelegraph(player.x, player.z, boss.huge ? 7.5 : 5.5, 1.3, boss.huge ? 32 : 20, boss);
      spawnCd = boss.huge ? 6.5 : 8.5;
    } else {
      spawnCd = 2.0;
    }
  }

  for (let i = activeTelegraphs.length - 1; i >= 0; i--) {
    const tg = activeTelegraphs[i];
    tg.t += dt;
    const u = Math.min(1, tg.t / tg.dur);
    tg.fill.scale.setScalar(Math.max(0.05, u));
    tg.fill.material.opacity = 0.22 + u * 0.42;

    if (tg.t >= tg.dur) {
      shockRing(tg.pos.clone(), [5.5, 0.7, 0.5], 0.8, tg.radius * 1.15, 0.55, 0.35);
      sound.boom?.(tg.pos);
      const d = distXZ(player, tg.pos);
      if (d <= tg.radius && (player.jump || 0) < 2.2) {
        damagePlayer(tg.dmg, tg.src);
      } else if (d <= tg.radius + 5.5) {
        popNumber(V(player.x, groundY(player.x, player.z) + 2.3, player.z), '⚡ ESQUIVA!', '#4ade80');
      }
      scene.remove(tg.g);
      tg.outer.geometry?.dispose?.(); tg.outer.material?.dispose?.();
      tg.fill.geometry?.dispose?.(); tg.fill.material?.dispose?.();
      activeTelegraphs.splice(i, 1);
    }
  }
}
