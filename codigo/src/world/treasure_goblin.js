// Goblin do Tesouro Dourado (v48.0 — Onda B #5):
// @imports-begin
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { S, player } from '../state.js';
import { enemies, spawnEnemy } from '../enemies/enemies.js';
import { groundY } from './buildings.js';
import { EDGE } from './mapdata.js';
import { dungeon } from './dungeon.js';
import { bloodCastle } from './blood_castle.js';
import { inSafeZone } from '../meta/mmo_core.js';
import { spawnLootFountain } from './loot3d.js';
import { addXp, lvl } from '../meta/progress.js';
import { meta, saveMeta } from '../meta/talents.js';
import { banner } from '../ui/hud.js';
import { toast } from '../meta/achievements.js';
import { sound } from '../core/audio.js';
import { shockRing } from '../fx/spellfx.js';
import { glow } from '../fx/particles.js';
import { V, distXZ } from '../core/util.js';
import { clamp } from '../core/math.js';
import { TREASURE_GOBLIN_CFG, goblinFleeDir, treasureGoblinReward } from './treasure_goblin_calc.js';
import { attachGlbToGroup } from '../core/assets3d.js';
import { online } from '../online/state.js';
import { levelPower } from '../meta/skill_tree.js';
// @imports-end
// Monstro raro que carrega um saco gigante de ouro, foge derrubando moedas e abre portal de fuga em 22 s.
// Abatê-lo dispara uma Fonte de Loot 3D repleta de Ouro, Jóias, Gemas e Equipamentos!

let activeGoblin = null;
let portalMesh = null;
let nextSpawnT = TREASURE_GOBLIN_CFG.spawnMinS;
let coinAcc = 0;

function removeEscapePortal() {
  if (portalMesh) {
    scene.remove(portalMesh);
    portalMesh.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    portalMesh = null;
  }
}

function buildGoldSack() {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#eab308',
    emissive: new THREE.Color(0.55, 0.35, 0.05),
    metalness: 0.72,
    roughness: 0.28
  });
  const bag = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), goldMat);
  bag.scale.set(1.0, 1.15, 0.92);
  bag.position.set(0, 1.12, -0.52);
  g.add(bag);
  const knot = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.36, 8), goldMat);
  knot.position.set(0, 1.75, -0.52);
  knot.rotation.x = Math.PI;
  g.add(knot);
  const crown = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 6, 12), goldMat);
  crown.rotation.x = Math.PI / 2;
  crown.position.set(0, 1.55, 0.02);
  g.add(crown);
  return g;
}

export function spawnTreasureGoblin(at = null) {
  if (online.on) return null;
  if (activeGoblin?.alive) return activeGoblin;
  removeEscapePortal();
  let x, z;
  if (at) {
    x = at.x; z = at.z;
  } else {
    const a = player.yaw + Math.PI + (Math.random() - 0.5) * 0.8;
    x = clamp(player.x + Math.sin(a) * 18, -EDGE + 30, EDGE - 30);
    z = clamp(player.z + Math.cos(a) * 18, -EDGE + 30, EDGE - 30);
  }
  const e = spawnEnemy('goblin', { x, z });
  if (!e) return null;
  const lv = lvl.level || 1;
  e.hp = e.maxHp = Math.round((70 + lv * 14) * levelPower(lv));
  e.dmg = 0;
  e.speed = TREASURE_GOBLIN_CFG.fleeSpeed;
  e.mobLevel = lv;
  e.mmoName = '👺 Goblin do Tesouro Dourado';
  e.treasureGoblin = true;
  e.passive = true;
  e.escapeT = TREASURE_GOBLIN_CFG.escapeS;
  e.points = 120;

  // Tinge armadura/corpo em ouro cintilante + acopla o saco gigante de moedas
  for (const m of e.mats || []) {
    if (m?.color) m.color.set('#f59e0b');
    if (m?.emissive) m.emissive.setRGB(0.45, 0.28, 0.04);
  }
  const sack = buildGoldSack();
  sack.userData.__keepVisible = true;
  e.g.add(sack);
  e.g.scale.setScalar(1.22);
  attachGlbToGroup(e.g, 'mob_treasure_goblin');

  e.onCustomKill = () => {
    removeEscapePortal();
    activeGoblin = null;
    const rw = treasureGoblinReward(lvl.level || 1);
    meta.gold = (meta.gold || 0) + rw.gold;
    saveMeta();
    addXp(rw.xp);
    spawnLootFountain(e.pos.x, e.pos.z, lvl.level || 1, rw.gearCount);
    shockRing(e.pos.clone(), [4.5, 3.2, 0.6], 1.2, 12, 1.0, 0.4);
    sound.levelUp?.();
    banner(`💰 GOBLIN DO TESOURO ABATIDO! Fonte de Loot 3D + ${rw.gold} 🪙!`, 4.5);
  };

  activeGoblin = e;
  coinAcc = 0;
  shockRing(e.pos.clone(), [4.5, 3.3, 0.6], 0.8, 7, 0.8, 0.35);
  sound.perk?.();
  banner('👺 GOBLIN DO TESOURO DOURADO surgiu! Pegue-o antes do portal abrir (22 s)!', 4.2);
  return e;
}

export function resetTreasureGoblin() {
  if (activeGoblin?.alive) {
    activeGoblin.alive = false;
    activeGoblin.gone = true;
    scene.remove(activeGoblin.g);
  }
  activeGoblin = null;
  removeEscapePortal();
  nextSpawnT = TREASURE_GOBLIN_CFG.spawnMinS;
}

export function getActiveTreasureGoblin() {
  return activeGoblin?.alive ? activeGoblin : null;
}

export function updateTreasureGoblin(dt, now) {
  if (!S.playing || S.paused) return;

  // Spawn raro aleatório no mundo aberto fora da Zona Segura
  if (!activeGoblin || !activeGoblin.alive) {
    activeGoblin = null;
    removeEscapePortal();
    if (S.mode === 'mmorpg' && !dungeon.on && !bloodCastle.on && !inSafeZone(player.x, player.z, false)) {
      nextSpawnT -= dt;
      if (nextSpawnT <= 0) {
        nextSpawnT = TREASURE_GOBLIN_CFG.spawnMinS + Math.random() * (TREASURE_GOBLIN_CFG.spawnMaxS - TREASURE_GOBLIN_CFG.spawnMinS);
        spawnTreasureGoblin();
      }
    }
    return;
  }

  const e = activeGoblin;
  e.escapeT -= dt;

  // Foge em zigue-zague do jogador sem nunca atacar
  const dir = goblinFleeDir(e.pos.x, e.pos.z, player.x, player.z, now * 0.001);
  const spd = e.frozen > 0 ? 1.5 : e.stun > 0 ? 0 : e.speed;
  e.pos.x = clamp(e.pos.x + (dir.x * spd + (e.knock?.x || 0)) * dt, -EDGE + 16, EDGE - 16);
  e.pos.z = clamp(e.pos.z + (dir.z * spd + (e.knock?.z || 0)) * dt, -EDGE + 16, EDGE - 16);
  if (e.knock) e.knock.multiplyScalar(Math.pow(0.05, dt));
  e.pos.y = groundY(e.pos.x, e.pos.z) + Math.abs(Math.sin(now * 0.015)) * 0.35;
  e.g.rotation.y = Math.atan2(dir.x, dir.z);

  // Rastro brilhante de moedas caindo do saco
  coinAcc += dt;
  if (coinAcc >= TREASURE_GOBLIN_CFG.coinDropInterval) {
    coinAcc = 0;
    glow.add(e.pos.x, e.pos.y + 0.9, e.pos.z, (Math.random() - 0.5) * 2, 2.2, (Math.random() - 0.5) * 2, 0.75, 0.32, 0.06, [4.6, 3.4, 0.5], [1.4, 0.8, 0.1], 0.95, 0, 0);
  }

  // Abre portal azul de fuga quando faltam 6 s
  if (e.escapeT <= TREASURE_GOBLIN_CFG.portalWarnS && !portalMesh) {
    portalMesh = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.45, 0.14, 10, 28),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.5, 5.2), transparent: true, opacity: 0.9 })
    );
    ring.position.y = 1.65;
    portalMesh.add(ring);
    portalMesh.position.set(e.pos.x + dir.x * 5, groundY(e.pos.x + dir.x * 5, e.pos.z + dir.z * 5), e.pos.z + dir.z * 5);
    scene.add(portalMesh);
    toast('🌀 Goblin do Tesouro', 'Ele abriu um portal de fuga! Faltam 6 segundos!');
  }
  if (portalMesh) {
    portalMesh.children[0].rotation.z = now * 0.004;
    portalMesh.lookAt(player.x, portalMesh.position.y + 1.5, player.z);
  }

  // Fugiu pelo portal!
  if (e.escapeT <= 0 || distXZ(e.pos, player) > 155) {
    e.alive = false;
    e.gone = true;
    scene.remove(e.g);
    removeEscapePortal();
    activeGoblin = null;
    banner('🌀 O Goblin do Tesouro escapou pelo portal com o saque!', 3.2);
  }
}
