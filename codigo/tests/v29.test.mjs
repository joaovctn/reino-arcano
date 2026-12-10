import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { isPerfectDodge, isPerfectParry, plungeStats, pickChainTargets, chainBarrels } from '../src/magic/combat29calc.js';
import { WATCHTOWERS, CAMPFIRES, RUINS, CRYSTAL_VEINS, towerReached, restTimeOf, ruinMatchesElement } from '../src/world/explore29calc.js';
import { COOK_RECIPES, TITLES, BOSS_RUSH_ORDER, unlockedTitles, titleLabel, savePresetSlot, applyPresetSlot } from '../src/meta/meta29calc.js';

test('v29.0 combate: Flurry Rush e Parry respeitam janela de tempo', () => {
  assert.equal(isPerfectDodge(1000, 1200), true);
  assert.equal(isPerfectDodge(1000, 1900), false);
  assert.equal(isPerfectParry(2000, 2250), true);
  assert.equal(isPerfectParry(2000, 2600), false);
});

test('v29.0 combate: Plunge Attack escala dano e raio com altura da queda', () => {
  const low = plungeStats(2);
  const high = plungeStats(20);
  assert.ok(high.dmg > low.dmg);
  assert.ok(high.radius > low.radius);
  assert.ok(high.knock > low.knock);
});

test('v29.0 combate: cadeia de raios e reação em cadeia de barris', () => {
  const enemies = [
    { id: 1, alive: true, pos: { x: 4, z: 0 } },
    { id: 2, alive: true, pos: { x: 10, z: 0 } },
    { id: 3, alive: false, pos: { x: 5, z: 0 } },
    { id: 4, alive: true, pos: { x: 40, z: 0 } },
  ];
  const chain = pickChainTargets({ x: 0, z: 0 }, enemies, 3, 12);
  assert.deepEqual(chain.map(e => e.id), [1, 2]);

  const barrels = [
    { id: 'a', dead: false, x: 3, z: 0 },
    { id: 'b', dead: false, x: 50, z: 0 },
    { id: 'c', dead: true, x: 2, z: 0 },
  ];
  const hit = chainBarrels({ x: 0, z: 0 }, barrels, 8);
  assert.deepEqual(hit.map(b => b.id), ['a']);
});

test('v29.0 exploração: torres, fogueiras, ruínas elementais e veios de cristal', () => {
  assert.equal(WATCHTOWERS.length, 5);
  assert.equal(CAMPFIRES.length, 4);
  assert.equal(RUINS.length, 6);
  assert.equal(CRYSTAL_VEINS.length, 5);
  const t = WATCHTOWERS[0];
  assert.equal(towerReached(t.x + 2, 10 + t.h - 2, t.z + 1, t, 10), true);
  assert.equal(towerReached(t.x + 2, 12, t.z + 1, t, 10), false);
  assert.equal(restTimeOf('dawn'), 0.27);
  assert.equal(restTimeOf('night'), 0.92);
  assert.equal(ruinMatchesElement({ elem: 'fire' }, 'fire'), true);
  assert.equal(ruinMatchesElement({ elem: 'fire' }, 'ice'), false);
});

test('v29.0 meta: receitas, títulos, Boss Rush e presets de build', () => {
  assert.equal(COOK_RECIPES.length, 4);
  assert.equal(BOSS_RUSH_ORDER.length, 4);
  const unlocked = unlockedTitles({ towers: [1, 2, 3], ruins: [1, 2, 3], cooked: 4, bossRushBest: 60 }, { dragons: 1 });
  assert.equal(unlocked.length, 6);
  assert.equal(titleLabel('slayer'), 'Caçador de Dragões');

  const meta = { cls: 'pyro', eq: { staff: 's1' }, hotbar: ['meteor', 'wave'], hotbar2: true };
  const presets = savePresetSlot([null, null, null], 1, meta);
  meta.cls = 'chrono';
  meta.hotbar = ['ice'];
  meta.hotbar2 = false;
  assert.equal(applyPresetSlot(presets, 1, meta), true);
  assert.equal(meta.cls, 'pyro');
  assert.deepEqual(meta.hotbar, ['meteor', 'wave']);
  assert.equal(meta.hotbar2, true);
});

test('v29.0 botões mobile: sopro do dragão e ataque aéreo não sobrepõem o botão de pousar (#mountbtn)', () => {
  const hud = fs.readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
  assert.match(hud, /breathBtn[\s\S]*right:160px;bottom:96px/);
  assert.match(hud, /plungeBtn[\s\S]*right:160px;bottom:96px/);
  assert.doesNotMatch(hud, /breathBtn[\s\S]*right:16px;bottom:170px/);
});
