// Spawner Vivo de Mundo Aberto MMORPG v45.0:
// @imports-begin
import { S, player } from '../state.js';
import { distXZ } from '../core/util.js';
import { dungeon } from './dungeon.js';
import { enemies, spawnEnemy } from '../enemies/enemies.js';
import { battle } from '../enemies/battle.js';
import { scene } from '../core/engine.js';
import { inSafeZone } from '../meta/mmo_core.js';
import { mobStatsForSpecies, worldBossesForRealm, zoneNeedsSpawn, zonesForRealm } from './mobs_mmo_calc.js';
import { banner } from '../ui/hud.js';
import { sound } from '../core/audio.js';
import { bloodCastle } from './blood_castle.js';
// @imports-end
// - Territórios fixos por reino com streaming por distância (135 m spawn / 185 m despawn)
// - Respawn automático (18–30 s) após cada abate
// - Chefes de Mundo fixos com anúncio global e barra de chefe

let currentRealm = 'valdoria';
const zoneState = new Map(); // zoneId -> { mobs: Set<enemy>, timers: number[] }
const bossState = new Map(); // bossId -> { entity: enemy|null, respawnT: number, announced: boolean }
let tickAcc = 0;

export function getMmoMobRealm() { return currentRealm; }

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
  return e;
}

function spawnRealmBoss(spec) {
  const sp = mobStatsForSpecies(spec.species, spec.hpMul);
  const e = spawnEnemy(spec.species, { x: spec.x, z: spec.z });
  if (!e) return null;
  e.hp = e.maxHp = sp.hp;
  e.dmg = Math.round(sp.dmg * 1.45);
  e.speed = sp.speed * 1.05;
  e.points = Math.round(sp.xp * 2.2);
  e.mobLevel = spec.lv;
  e.mmoName = spec.name;
  e.mmoSpecies = spec.species;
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

export function updateMobsMmo(dt, now) {
  if (!S.playing || S.paused || S.mode !== 'mmorpg' || dungeon.on || bloodCastle.on) return;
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
}
