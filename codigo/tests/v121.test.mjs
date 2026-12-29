// v121 — masmorra e Castelo Rubro do solo: nada pode prender o jogador nem ficar impossível para uma classe.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { inSafeZone, offWorld } from '../src/meta/mmo_core.js'; import { BLOOD_CASTLE, clampBloodCastlePos } from '../src/world/blood_castle_calc.js';
const src = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
test('castelo: a ponte fica em cima da praça, mas não é zona segura', () => {
  assert.equal(inSafeZone(0, 20), true); offWorld.on = true; assert.equal(inSafeZone(0, 20), false); offWorld.on = false; assert.equal(inSafeZone(0, 20), true);
  const s = src('world/blood_castle.js'); assert.match(s, /bloodCastle\.on = true; offWorld\.on = true/); assert.match(s, /bloodCastle\.on = false; offWorld\.on = false/);
});
test('castelo: ninguém cai da ponte, nem passa pelo portão fechado', () => {
  for (const [x, z] of [[40, 60], [-40, 60], [0, -50], [0, 400]]) { const p = clampBloodCastlePos({ x, z }, true); assert.ok(Math.abs(p.x) <= 7.5 && p.z >= BLOOD_CASTLE.zMin && p.z < BLOOD_CASTLE.gateZ); }
  assert.ok(clampBloodCastlePos({ x: 0, z: 400 }, false).z > BLOOD_CASTLE.gateZ);
});
test('castelo: o painel é montado uma vez só (refeito a cada quadro, o botão Sair não aceitava toque)', () => {
  const s = src('world/blood_castle.js'), i = s.indexOf('function renderHud'), body = s.slice(i, s.indexOf('function spawnBridgeMob')); assert.equal(body.split('innerHTML').length - 1, 1); assert.match(body, /if \(!h\.firstChild\)/);
});
test('morrer ou sair do jogo desmonta o castelo', () => { const m = src('main.js'); assert.ok(m.split('leaveBloodCastle(true)').length - 1 >= 3); });
test('enigma da masmorra: toda classe acende os pilares', () => {
  const c = src('magic/class_skills.js'), d = src('world/dungeon2.js'); assert.equal(c.split('pillarStrike(cls.id').length - 1, 2); assert.match(d, /!isLocked\('meteor'\) && !isLocked\('quake'\)/);
});
