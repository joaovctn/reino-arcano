import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  CATAPULT_CFG, CHAOS_RULES, ECHO_CFG, SIEGE_CFG, SURFACE_TYPES, SWORDS_CFG,
  WAR_PRESETS, catapultArcPos, classifyTouchRune, inSurfacePatch, pickWarTarget,
  rollChaosRule, sampleEchoFrame, siegeWaveCount, swordHaloPos
} from '../src/world/v40calc.js';

test('v40.0 #1 Espadas Voadoras, #2 Catapulta, #3 Guerra IA×IA e #4 Runas no Toque', () => {
  assert.equal(SWORDS_CFG.count, 6);
  const sp = swordHaloPos(0, 0, 0, 0, 0, 0);
  assert.ok(sp.y > 2);
  const arc = catapultArcPos({ x: 0, y: 0, z: 0 }, { x: 100, y: 0, z: 0 }, 0.5);
  assert.equal(arc.x, 50);
  assert.equal(arc.y, CATAPULT_CFG.peakH);
  assert.equal(WAR_PRESETS.length, 3);
  const foe = pickWarTarget({ warTeam: 'blue', pos: { x: 0, z: 0 } }, [
    { alive: true, warTeam: 'blue', pos: { x: 1, z: 0 } },
    { alive: true, warTeam: 'red', pos: { x: 10, z: 0 } }
  ]);
  assert.equal(foe.warTeam, 'red');
  // Círculo fechado
  const circ = Array.from({ length: 16 }, (_, i) => ({ x: 100 + Math.cos(i / 15 * Math.PI * 2) * 60, y: 100 + Math.sin(i / 15 * Math.PI * 2) * 60 }));
  assert.equal(classifyTouchRune(circ), 'circle');
  // Z (duas inversões horizontais)
  const zPts = [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 50 }, { x: 0, y: 100 }, { x: 50, y: 100 }, { x: 100, y: 100 }];
  assert.equal(classifyTouchRune(zPts), 'zigzag');
});

test('v40.0 #5 Eco do Passado, #6 Chão Vivo, #7 Roleta do Caos e #8 Cerco à Vila', () => {
  assert.equal(ECHO_CFG.dur, 8);
  const fr = sampleEchoFrame([{ x: 1 }, { x: 2 }, { x: 3 }], 4, 8);
  assert.equal(fr.x, 2);
  assert.ok(SURFACE_TYPES.oil && SURFACE_TYPES.mud && SURFACE_TYPES.ice);
  assert.equal(inSurfacePatch({ x: 0, z: 0, r: 5 }, { x: 3, z: 3 }), true);
  assert.equal(CHAOS_RULES.length, 5);
  const r2 = rollChaosRule('moon', () => 0);
  assert.notEqual(r2.id, 'moon');
  assert.equal(SIEGE_CFG.waves, 3);
  assert.ok(siegeWaveCount(3) > siegeWaveCount(1));
});

test('v40.0 integração: loop em main.js, óleo explosivo em spells.js e poderes na barra unificada', () => {
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const sp = fs.readFileSync(new URL('../src/magic/spells.js', import.meta.url), 'utf8');
  const c39 = fs.readFileSync(new URL('../src/world/chaos39calc.js', import.meta.url), 'utf8');
  assert.match(main, /updateV40/);
  assert.match(sp, /igniteOilChain/);
  assert.match(c39, /swords40/);
  assert.match(c39, /siege40/);
});
