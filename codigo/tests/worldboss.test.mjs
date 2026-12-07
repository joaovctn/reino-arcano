// Chefe de mundo no modo livre + Colosso Ancião no coop (src/world/worldboss.js).
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_BOSS_DIST, WORLD_BOSS_TIMEOUT_S, bossSpawnPoint, bossStats, worldBossSpec } from '../src/world/worldboss.js';

test('worldBossSpec: solo é o Colosso do Mundo; com 2+ jogadores é o Ancião, maior e mais forte', () => {
  const solo = worldBossSpec(1);
  assert.equal(solo.name, '👑 Colosso do Mundo');
  assert.equal(solo.coop, false);
  assert.equal(solo.crystals, 25);
  assert.equal(solo.xp, 150);
  const duo = worldBossSpec(2);
  assert.equal(duo.name, '👑 Colosso Ancião');
  assert.equal(duo.coop, true);
  assert.ok(duo.hpMul > solo.hpMul, 'mais vida no coop');
  assert.ok(duo.dmgMul > solo.dmgMul, 'mais dano no coop');
  assert.ok(duo.scale > solo.scale, 'maior no coop');
  assert.ok(duo.crystals > solo.crystals && duo.xp > solo.xp, 'recompensa maior no coop');
  assert.equal(worldBossSpec(4).name, '👑 Colosso Ancião'); // 3–4 jogadores: o mesmo Ancião
  assert.equal(worldBossSpec(0).coop, false);
});

test('bossStats: aplica os multiplicadores na base do Colosso', () => {
  assert.deepEqual(bossStats(140, 30, worldBossSpec(1)), { hp: 224, dmg: 36 });
  const coop = bossStats(140, 30, worldBossSpec(2));
  assert.equal(coop.hp, 448);
  assert.ok(Math.abs(coop.dmg - 54) < 1e-9);
  assert.ok(coop.hp > bossStats(140, 30, worldBossSpec(1)).hp);
});

test('bossSpawnPoint: nasce a 60 m do jogador, no ângulo dado', () => {
  assert.deepEqual(bossSpawnPoint(0, 0, 0), { x: 60, z: 0 });
  const p = bossSpawnPoint(100, -50, Math.PI / 2);
  assert.ok(Math.abs(p.x - 100) < 1e-9 && Math.abs(p.z - 10) < 1e-9);
  const d = Math.hypot(bossSpawnPoint(10, 20, 1.2).x - 10, bossSpawnPoint(10, 20, 1.2).z - 20);
  assert.ok(Math.abs(d - WORLD_BOSS_DIST) < 1e-9);
  assert.equal(WORLD_BOSS_DIST, 60);
  assert.equal(WORLD_BOSS_TIMEOUT_S, 300);
});
