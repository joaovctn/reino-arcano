// Spawner Vivo de Mundo Aberto MMORPG v59.2:
// @imports-begin
import * as THREE from 'three';
import { S, player } from '../state.js';
import { V, distXZ } from '../core/util.js';
import { dungeon } from './dungeon.js';
import { enemies, spawnEnemy } from '../enemies/enemies.js';
import { battle } from '../enemies/battle.js';
import { scene } from '../core/engine.js';
import { inSafeZone } from '../meta/mmo_core.js';
import { mobStatsForSpecies, worldBossesForRealm, zoneNeedsSpawn, zonesForRealm } from './mobs_mmo_calc.js';
import { RAID_GROUP_GUARDS, VAELGOR_RAID, raidBossPhase } from './raid_boss_calc.js';
import { groundY } from './buildings.js';
import { shockRing } from '../fx/spellfx.js';
import { banner, updateCrystals } from '../ui/hud.js';
import { sound } from '../core/audio.js';
import { bloodCastle } from './blood_castle.js';
import { meta, saveMeta } from '../meta/talents.js';
import { toast } from '../meta/achievements.js';
import { grantEclipseRaidLoot } from './raid_systems.js';
import { online } from '../online/state.js';
import { clearBossMech } from '../enemies/boss_mechanics.js';
import { nextJob } from '../enemies/tactics_calc.js';
import { giveJob } from '../enemies/tactics.js';
import { resetHunt } from './hunts.js';
// @imports-end
// - Territórios fixos por reino com streaming por distância (135 m spawn / 185 m despawn)
// - Respawn automático (18–30 s) após cada abate
// - Chefes de Mundo fixos com anúncio global e barra de chefe
// - Raide em Grupo remota na Cicatriz de Obsidiana (Vaelgor + 5 Guardiões de Grupo + Estela de Lore)

let currentRealm = 'valdoria';
const zoneState = new Map(); // zoneId -> { mobs: Set<enemy>, timers: number[] }
const bossState = new Map(); // bossId -> { entity: enemy|null, respawnT: number, announced: boolean }
export const bossRest = id => bossState.get(id)?.respawnT || 0; // segundos até o chefe do reino voltar
const raidGuardState = new Map(); // guardId -> { entity: enemy|null, respawnT: number }
const vaelgorState = { entity: null, respawnT: 0, announced: false, phase: 1, altarGroup: null, loreRead: false };
let tickAcc = 0;

export function getMmoMobRealm() { return currentRealm; }

function ensureObsidianAltar() {
  if (vaelgorState.altarGroup || currentRealm !== 'valdoria') return;
  const g = new THREE.Group();
  const cx = VAELGOR_RAID.x, cz = VAELGOR_RAID.z;
  const cy = groundY(cx, cz);

  // Círculo rúnico carmesim no chão da Cicatriz de Obsidiana
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(11.5, 13.5, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#dc2626', transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.position.set(cx, cy + 0.16, cz);
  g.add(ring);

  // 7 obeliscos de obsidiana quebrados que acorrentavam Vaelgor
  const obGeo = new THREE.CylinderGeometry(0.55, 1.15, 8.5, 6);
  const obMat = new THREE.MeshStandardMaterial({ color: '#181420', roughness: 0.55, metalness: 0.35, emissive: '#3b0712', emissiveIntensity: 0.35 });
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2;
    const ox = cx + Math.cos(ang) * 16.5;
    const oz = cz + Math.sin(ang) * 16.5;
    const ob = new THREE.Mesh(obGeo, obMat);
    ob.position.set(ox, groundY(ox, oz) + 3.8, oz);
    ob.rotation.z = (i % 2 ? 0.14 : -0.12);
    ob.rotation.y = ang;
    g.add(ob);
  }

  // Estela de Lore na entrada da Cicatriz de Obsidiana (552, -522)
  const mx = VAELGOR_RAID.monolithX, mz = VAELGOR_RAID.monolithZ;
  const my = groundY(mx, mz);
  const stela = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 3.2, 0.45),
    new THREE.MeshStandardMaterial({ color: '#1e1b2e', roughness: 0.6, metalness: 0.3, emissive: '#7f1d1d', emissiveIntensity: 0.45 })
  );
  stela.position.set(mx, my + 1.6, mz);
  g.add(stela);
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.42, 18, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  );
  beacon.position.set(mx, my + 9.0, mz);
  g.add(beacon);

  scene.add(g);
  vaelgorState.altarGroup = g;
}

function clearObsidianAltar() {
  if (!vaelgorState.altarGroup) return;
  vaelgorState.altarGroup.traverse(o => {
    if (o.isMesh) { o.geometry?.dispose?.(); o.material?.dispose?.(); }
  });
  scene.remove(vaelgorState.altarGroup);
  vaelgorState.altarGroup = null;
}

export function resetMobsMmo(realmId = currentRealm) {
  currentRealm = realmId;
  for (const st of zoneState.values()) {
    for (const e of st.mobs) {
      if (e.alive) { e.alive = false; e.gone = true; scene.remove(e.g); }
    }
    st.mobs.clear();
    st.timers.length = 0;
  }
  zoneState.clear();
  for (const bs of bossState.values()) {
    if (bs.entity?.alive) { bs.entity.alive = false; bs.entity.gone = true; scene.remove(bs.entity.g); }
  }
  bossState.clear();
  for (const gs of raidGuardState.values()) {
    if (gs.entity?.alive) { gs.entity.alive = false; gs.entity.gone = true; scene.remove(gs.entity.g); }
  }
  raidGuardState.clear();
  if (vaelgorState.entity?.alive) {
    vaelgorState.entity.alive = false;
    vaelgorState.entity.gone = true;
    scene.remove(vaelgorState.entity.g);
  }
  vaelgorState.entity = null;
  vaelgorState.announced = false;
  vaelgorState.phase = 1;
  clearObsidianAltar(); clearBossMech(); resetHunt();
  if (battle.boss?.worldBoss) battle.boss = null;
}

function spawnPackMob(zone) {
  const ang = Math.random() * Math.PI * 2;
  const rad = Math.random() * zone.r;
  let x = zone.x + Math.cos(ang) * rad;
  let z = zone.z + Math.sin(ang) * rad;
  // Nunca nasce dentro da Zona Segura!
  if (inSafeZone(x, z, false)) { x = zone.x; z = zone.z; }
  const sp = mobStatsForSpecies(zone.mobId, 1);
  const e = spawnEnemy(zone.mobId, { x, z });
  if (!e) return null;
  e.hp = e.maxHp = sp.hp;
  e.dmg = sp.dmg;
  e.speed = sp.speed;
  e.points = Math.max(8, Math.round(sp.xp * 1.4));
  e.mobLevel = sp.lv;
  e.mmoName = sp.name;
  e.mmoSpecies = sp.id;
  e.passive = sp.passive;
  e.aggroR = sp.aggroR;
  e.leashR = sp.leashR;
  e.aggroed = false;
  e.leashing = false;
  e.mmoHome = { x, z };
  e.mmoZoneId = zone.id;
  const job = nextJob(zone.mobId, [...(zoneState.get(zone.id)?.mobs || [])].filter(o => o.alive).map(o => o.job)); if (job) giveJob(e, job); // curandeiro, escudeiro e atirador do bando
  return e;
}

function spawnRealmBoss(spec) {
  const sp = mobStatsForSpecies(spec.species, spec.hpMul, spec.xpMul);
  const e = spawnEnemy(spec.species, { x: spec.x, z: spec.z });
  if (!e) return null;
  e.hp = e.maxHp = sp.hp;
  e.dmg = Math.round(sp.dmg * 1.45 * (spec.dmgMul || 1)); // Krag é nível 8 no corpo de um orc de nível 12
  e.speed = sp.speed * 1.05;
  e.points = Math.round(sp.xp * 2.2);
  e.mobLevel = spec.lv;
  e.mmoName = spec.name;
  e.mmoSpecies = spec.species;
  e.mechId = spec.id; // mecânica própria (enemies/boss_mechanics.js)
  e.worldBoss = true;
  e.huge = true;
  e.passive = false;
  e.aggroR = 34;
  e.leashR = 72;
  e.aggroed = false;
  e.leashing = false;
  e.mmoHome = { x: spec.x, z: spec.z };
  e.g.scale.multiplyScalar(spec.scale || 1.8);
  e.height *= (spec.scale || 1.8);
  e.radius *= (spec.scale || 1.6);
  return e;
}

function spawnRaidGuard(spec) {
  const e = spawnEnemy(spec.species, { x: spec.x, z: spec.z });
  if (!e) return null;
  e.hp = e.maxHp = spec.hp;
  e.dmg = spec.dmg;
  e.speed = spec.speed;
  e.points = Math.round(spec.xp * 1.6);
  e.mobLevel = spec.lv;
  e.mmoName = spec.name;
  e.mmoSpecies = spec.species;
  e.elite = true;
  e.raidGroupMob = true;
  e.raidArmor = true;
  e.passive = false;
  e.aggroR = spec.aggroR;
  e.leashR = spec.leashR;
  e.aggroed = false;
  e.leashing = false;
  e.mmoHome = { x: spec.x, z: spec.z };
  e.g.scale.multiplyScalar(spec.scale);
  e.height *= spec.scale;
  e.radius *= Math.max(1.2, spec.scale * 0.9);
  return e;
}

function spawnVaelgorBoss() {
  const b = VAELGOR_RAID;
  const e = spawnEnemy(b.species, { x: b.x, z: b.z });
  if (!e) return null;
  e.hp = e.maxHp = b.hp;
  e.dmg = b.dmg;
  e.speed = b.speed;
  e.points = b.xp;
  e.mobLevel = b.lv;
  e.mmoName = b.name;
  e.mmoSpecies = b.species;
  e.worldBoss = true;
  e.raidGroupBoss = true;
  e.raidArmor = true;
  e.huge = true;
  e.passive = false;
  e.aggroR = b.aggroR;
  e.leashR = b.leashR;
  e.aggroed = false;
  e.leashing = false;
  e.mmoHome = { x: b.x, z: b.z };
  e.g.scale.multiplyScalar(b.scale);
  e.height *= b.scale;
  e.radius *= (b.scale * 0.85);
  e.onCustomKill = () => {
    meta.crystals = (meta.crystals || 0) + b.crystals;
    meta.gold = (meta.gold || 0) + b.gold;
    saveMeta();
    updateCrystals?.();
    grantEclipseRaidLoot();
    toast(`☠️ ${b.name} derrotado!`, `+${b.crystals} 💎 · +${b.gold} ouro · A Cicatriz de Obsidiana silencia!`);
    banner(`🏆 VITÓRIA DE RAIDE! ${b.name} caiu! (+${b.crystals} 💎)`, 5.0);
  };
  return e;
}

export function getBossRespawnMap() {
  const out = { vaelgor: vaelgorState.respawnT || 0 };
  for (const [id, bs] of bossState.entries()) out[id] = bs.respawnT || 0;
  return out;
}

export function updateMobsMmo(dt, now) {
  if (online.on || !S.playing || S.paused || S.mode !== 'mmorpg' || dungeon.on || bloodCastle.on) return;
  tickAcc += dt;
  if (tickAcc < 0.35) return;
  const step = tickAcc;
  tickAcc = 0;

  // 1. Territórios fixos do reino ativo (streaming + respawn)
  const zones = zonesForRealm(currentRealm);
  for (const z of zones) {
    let st = zoneState.get(z.id);
    if (!st) { st = { mobs: new Set(), timers: [] }; zoneState.set(z.id, st); }

    // Checa mortos → agenda respawn de 18–30 s
    for (const e of [...st.mobs]) {
      if (!e.alive) {
        st.mobs.delete(e);
        st.timers.push(z.respawnS);
      }
    }
    // Avança timers de respawn
    for (let i = st.timers.length - 1; i >= 0; i--) {
      st.timers[i] -= step;
      if (st.timers[i] <= 0) st.timers.splice(i, 1);
    }

    const dist = distXZ(player, z);
    // Despawn limpo quando o jogador se afasta > 185 m (protege FPS no celular!)
    if (dist > 185) {
      if (st.mobs.size) {
        for (const e of st.mobs) { if (e.alive) { e.alive = false; e.gone = true; scene.remove(e.g); } }
        st.mobs.clear();
      }
      continue;
    }

    // Streaming: spawna se dentro de 135 m e total de inimigos vivos < 28
    const aliveTotal = enemies.reduce((acc, o) => acc + (o.alive ? 1 : 0), 0);
    const need = zoneNeedsSpawn({ distToPlayer: dist, aliveCount: st.mobs.size, targetCount: z.count, pendingTimers: st.timers.length, streamInR: 135 });
    for (let k = 0; k < need && aliveTotal + k < 28; k++) {
      const m = spawnPackMob(z);
      if (m) st.mobs.add(m);
    }
  }

  // 2. Chefes de Mundo fixos nas arenas do reino
  for (const b of worldBossesForRealm(currentRealm)) {
    let bs = bossState.get(b.id);
    if (!bs) { bs = { entity: null, respawnT: 0, announced: false }; bossState.set(b.id, bs); }
    if (bs.entity && !bs.entity.alive) {
      bs.entity = null;
      bs.respawnT = b.respawnS;
      bs.announced = false;
      if (battle.boss?.mmoName === b.name) battle.boss = null;
    }
    if (bs.respawnT > 0) { bs.respawnT = Math.max(0, bs.respawnT - step); continue; }
    const d = distXZ(player, b);
    if (!bs.entity && d < 125) {
      bs.entity = spawnRealmBoss(b);
    } else if (bs.entity && d > 195) {
      bs.entity.alive = false; bs.entity.gone = true; scene.remove(bs.entity.g); bs.entity = null; bs.announced = false;
      if (battle.boss?.mmoName === b.name) battle.boss = null;
    }
    if (bs.entity?.alive && d < 75) {
      battle.boss = bs.entity;
      if (!bs.announced) {
        bs.announced = true;
        sound.roar?.(bs.entity.pos);
        banner(`👑 CHEFE DE MUNDO: [Nv ${b.lv}] ${b.name}!`, 3.5);
      }
    } else if (bs.entity && battle.boss === bs.entity && d > 90) {
      battle.boss = null;
    }
  }

  // 3. Raide em Grupo Remota — Cicatriz de Obsidiana (Vaelgor + Guardiões de Grupo + Lore)
  if (currentRealm === VAELGOR_RAID.realm) {
    const distAltar = distXZ(player, VAELGOR_RAID);
    if (distAltar < 220) ensureObsidianAltar();

    // Estela de Lore na entrada da Cicatriz de Obsidiana
    const distMonolith = distXZ(player, { x: VAELGOR_RAID.monolithX, z: VAELGOR_RAID.monolithZ });
    if (!vaelgorState.loreRead && distMonolith < 7.5) {
      vaelgorState.loreRead = true;
      sound.perk?.();
      toast(`📜 ${VAELGOR_RAID.loreTitle}`, 'Lenda de Vaelgor registrada nas Crônicas do Reino!');
      banner(`☠️ ${VAELGOR_RAID.locationName} — Apenas grupos sobrevivem a Vaelgor!`, 4.5);
    }

    // 5 Guardiões de Grupo (Colossos da Cicatriz e Arautos da Fenda)
    for (const gSpec of RAID_GROUP_GUARDS) {
      let gs = raidGuardState.get(gSpec.id);
      if (!gs) { gs = { entity: null, respawnT: 0 }; raidGuardState.set(gSpec.id, gs); }
      if (gs.entity && !gs.entity.alive) {
        gs.entity = null;
        gs.respawnT = gSpec.respawnS;
      }
      if (gs.respawnT > 0) { gs.respawnT = Math.max(0, gs.respawnT - step); continue; }
      const dg = distXZ(player, gSpec);
      if (!gs.entity && dg < 135) {
        gs.entity = spawnRaidGuard(gSpec);
      } else if (gs.entity && dg > 205) {
        gs.entity.alive = false; gs.entity.gone = true; scene.remove(gs.entity.g); gs.entity = null;
      }
    }

    // Chefe de Raide: Vaelgor, o Devorador de Estrelas
    if (vaelgorState.entity && !vaelgorState.entity.alive) {
      vaelgorState.entity = null;
      vaelgorState.respawnT = VAELGOR_RAID.respawnS;
      vaelgorState.announced = false;
      vaelgorState.phase = 1;
      if (battle.boss?.raidGroupBoss) battle.boss = null;
    }
    if (vaelgorState.respawnT > 0) {
      vaelgorState.respawnT = Math.max(0, vaelgorState.respawnT - step);
    } else {
      if (!vaelgorState.entity && distAltar < 145) {
        vaelgorState.entity = spawnVaelgorBoss();
        vaelgorState.phase = 1;
      } else if (vaelgorState.entity && distAltar > 220) {
        vaelgorState.entity.alive = false; vaelgorState.entity.gone = true; scene.remove(vaelgorState.entity.g);
        vaelgorState.entity = null; vaelgorState.announced = false; vaelgorState.phase = 1;
        if (battle.boss?.raidGroupBoss) battle.boss = null;
      }
      if (vaelgorState.entity?.alive && distAltar < 95) {
        battle.boss = vaelgorState.entity;
        if (!vaelgorState.announced) {
          vaelgorState.announced = true;
          sound.roar?.(vaelgorState.entity.pos);
          banner(`☠️ RAIDE EM GRUPO: [Nv ${VAELGOR_RAID.lv}] ${VAELGOR_RAID.name}!`, 4.5);
        }
        const ph = raidBossPhase(vaelgorState.entity.hp, vaelgorState.entity.maxHp);
        if (ph.phase > vaelgorState.phase) {
          vaelgorState.phase = ph.phase;
          sound.roar?.(vaelgorState.entity.pos);
          shockRing(vaelgorState.entity.pos.clone().add(V(0, 0.4, 0)), [5.5, 0.6, 1.2], 1.2, 22, 0.9, 0.55);
          banner(`🔥 ${VAELGOR_RAID.name} — Fase ${ph.phase}: ${ph.name}!`, 3.6);
        }
      } else if (vaelgorState.entity && battle.boss === vaelgorState.entity && distAltar > 110) {
        battle.boss = null;
      }
    }
  }
}
