import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MMO_MOBS, MMO_MOB_IDS, REALM_ZONES, WORLD_BOSSES_MMO,
  mobStatsForSpecies, shouldAggro, shouldLeash, worldBossesForRealm,
  zoneNeedsSpawn, zonesForRealm
} from '../src/world/mobs_mmo_calc.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v45 Fase 4: 16 espécies adultas MMORPG (Nv 1 até Nv 44) com escalonamento progressivo', () => {
  assert.equal(MMO_MOB_IDS.length, 16);
  assert.equal(MMO_MOBS.wolf.lv, 1);
  assert.equal(MMO_MOBS.wolf.passive, true);
  assert.equal(MMO_MOBS.goblin.passive, false);
  assert.equal(MMO_MOBS.elder_wyvern.lv, 44);
  assert.ok(MMO_MOBS.abyss_demon.hp > MMO_MOBS.orc.hp * 4);
  assert.ok(MMO_MOBS.abyss_demon.xp > MMO_MOBS.wolf.xp * 20);
  const bossStats = mobStatsForSpecies('abyss_demon', 7);
  assert.ok(bossStats.hp > 1000);
});

test('v45 Fase 4: Territórios fixos nos 4 reinos + 5 Chefes de Mundo fixos', () => {
  assert.ok(REALM_ZONES.length >= 20);
  assert.ok(zonesForRealm('valdoria').length >= 8);
  assert.ok(zonesForRealm('borealis').length >= 4);
  assert.ok(zonesForRealm('tarkan').length >= 4);
  assert.ok(zonesForRealm('abyss').length >= 4);
  assert.equal(WORLD_BOSSES_MMO.length, 5);
  assert.equal(worldBossesForRealm('valdoria').length, 2);
  assert.equal(worldBossesForRealm('abyss')[0].id, 'ignis');
});

test('v45 Fase 4: IA de Aggro passivo/agressivo, Leash e proteção da Zona Segura', () => {
  // Passivo (Lobo Nv 1) não ataca sozinho, mas revida quando atacado!
  assert.equal(shouldAggro({ passive: true, attacked: false, distToPlayer: 5, aggroR: 12 }), false);
  assert.equal(shouldAggro({ passive: true, attacked: true, distToPlayer: 5, aggroR: 12 }), true);
  // Agressivo (Goblin/Orc) puxa aggro dentro do raio, mas NUNCA se jogador está na Zona Segura!
  assert.equal(shouldAggro({ passive: false, attacked: false, distToPlayer: 18, aggroR: 22 }), true);
  assert.equal(shouldAggro({ passive: false, attacked: false, distToPlayer: 30, aggroR: 22 }), false);
  assert.equal(shouldAggro({ passive: false, attacked: true, distToPlayer: 5, aggroR: 22, playerInSafeZone: true }), false);
  // Leash puxa de volta se sair do raio ou se o jogador entrar na Zona Segura
  assert.equal(shouldLeash({ pos: { x: 100, z: 0 }, home: { x: 0, z: 0 }, leashR: 60 }), true);
  assert.equal(shouldLeash({ pos: { x: 20, z: 0 }, home: { x: 0, z: 0 }, leashR: 60 }), false);
  assert.equal(shouldLeash({ pos: { x: 20, z: 0 }, home: { x: 0, z: 0 }, leashR: 60, playerInSafeZone: true }), true);
  // Streaming por distância
  assert.equal(zoneNeedsSpawn({ distToPlayer: 200, aliveCount: 0, targetCount: 4 }), 0);
  assert.equal(zoneNeedsSpawn({ distToPlayer: 80, aliveCount: 1, targetCount: 4, pendingTimers: 1 }), 2);
});

test('v45 Fase 4: Modelos 3D adultos, Nameplates Canvas 2D e Spawner ligados no motor', () => {
  const mod = read('../src/enemies/mmo_models.js');
  for (const sp of ['wolf', 'boar', 'spider', 'orc', 'minotaur', 'abyss_demon', 'elder_wyvern']) {
    assert.ok(mod.includes(sp), `missing ${sp} in mmo_models.js`);
  }
  const en = read('../src/enemies/enemies.js');
  assert.match(en, /MMO_ENEMY_TYPES/);
  assert.match(en, /mmoEnemyModel/);
  const hud = read('../src/ui/hud.js');
  assert.match(hud, /\[Nv \$\{mLv\}\]/);
});
