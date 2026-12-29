// Magia carregada: segurar carrega em níveis, soltar lança mais forte (src/magic/charge.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHARGEABLE, CLASS_CHARGE, HOLD_COST, HOLD_K, HOLD_S, chargeFrac, chargeK, chargeLevel, createCharge, PEAK } from '../src/magic/charge.js';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8'), W = 'api/src/ReinoArcano.Api/World/';

test('níveis da carga: só o Meteoro tem o quarto (Asteroide das Estrelas)', () => {
  assert.deepEqual([0, 449, 450, 1099, 1100, 2399, 2400, 8000].map(ms => chargeLevel(ms, 'meteor')), [0, 0, 1, 1, 2, 2, 3, 3]);
  assert.equal(chargeLevel(8000, 'wave'), 2); assert.equal(chargeK(500, 'wave'), 1.4); assert.equal(chargeK(3000, 'meteor'), 2.6);
  assert.equal(chargeFrac(1100, 'wave'), 1); assert.ok(chargeFrac(1100, 'meteor') < .5);
});
test('createCharge: um por vez, soltar devolve nível e força, cancelar não lança', () => {
  const c = createCharge(); assert.deepEqual(c.release(1000), { id: null, lv: 0, k: 1 });
  c.begin('meteor', 1000); assert.equal(c.level(2200), 2); assert.deepEqual(c.release(3500), { id: 'meteor', lv: 3, k: 2.6 }); assert.equal(c.active, false);
  c.begin('meteor', 1000); c.begin('wave', 1500); assert.equal(c.state.id, 'wave'); assert.equal(c.level(1600), 0); c.cancel(); assert.equal(c.release(9000).id, null);
});
test('a tela promete a mesma força que o servidor entrega', () => {
  const s = read(W + 'Zone.Comfort.cs'), nums = n => s.match(new RegExp(n + ' = \\[([^\\]]+)\\]'))[1].split(',').map(Number);
  assert.deepEqual(HOLD_S.slice(1), nums('HoldAt')); assert.deepEqual(HOLD_K, nums('HoldMul')); assert.deepEqual(HOLD_COST, nums('HoldCost'));
  const set = n => [...s.match(new RegExp(n + ' = \\[([^\\]]+)\\]'))[1].matchAll(/"(\w+)"/g)].map(m => m[1]); assert.deepEqual(set('HoldSet'), [...CHARGEABLE, ...CLASS_CHARGE]); assert.deepEqual(set('HoldPeak').sort(), Object.keys(PEAK).sort());
  assert.deepEqual(CHARGEABLE, ['meteor', 'wave', 'quake', 'tornado', 'roots']);
});
