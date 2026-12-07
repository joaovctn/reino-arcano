// Magia carregada: segurar carrega, soltar lança mais forte (src/magic/charge.js).
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHARGE_MAX_K, CHARGE_MAX_MS, CHARGE_MIN_MS, chargeBonus, chargeFull, chargeK, createCharge } from '../src/magic/charge.js';

test('chargeK: toque rápido é normal (×1); rampa de 300 a 900 ms até ×2', () => {
  assert.equal(CHARGE_MIN_MS, 300);
  assert.equal(CHARGE_MAX_MS, 900);
  assert.equal(CHARGE_MAX_K, 2);
  assert.equal(chargeK(0), 1);
  assert.equal(chargeK(299), 1);
  assert.equal(chargeK(300), 1);
  assert.ok(chargeK(600) > 1 && chargeK(600) < 2);
  assert.ok(Math.abs(chargeK(600) - 1.5) < 1e-9, 'no meio da rampa é ×1,5');
  assert.equal(chargeK(900), 2);
  assert.equal(chargeK(5000), 2); // trava no máximo
});

test('chargeFull: só a partir de 900 ms', () => {
  assert.equal(chargeFull(899), false);
  assert.equal(chargeFull(900), true);
  assert.equal(chargeFull(2000), true);
});

test('chargeBonus: dano extra proporcional e raio maior', () => {
  assert.deepEqual(chargeBonus(1, 14, 18), { dmg: 0, radius: 18 });
  assert.deepEqual(chargeBonus(2, 14, 18), { dmg: 14, radius: 36 });
  assert.deepEqual(chargeBonus(1.5, 10, 10), { dmg: 5, radius: 15 });
});

test('createCharge: begin, k crescendo, release devolve id e k e limpa', () => {
  const c = createCharge();
  assert.equal(c.active, false);
  assert.equal(c.k(1000), 1);
  assert.deepEqual(c.release(1000), { id: null, k: 1 });
  c.begin('meteor', 1000);
  assert.equal(c.active, true);
  assert.equal(c.state.id, 'meteor');
  assert.equal(c.k(1100), 1); // 100 ms: ainda normal
  assert.ok(Math.abs(c.k(1600) - 1.5) < 1e-9);
  assert.equal(c.k(1900), 2);
  assert.deepEqual(c.release(2000), { id: 'meteor', k: 2 });
  assert.equal(c.active, false);
  assert.equal(c.k(3000), 1);
});

test('createCharge: cancel limpa sem lançar; begin troca a magia sem lançar a anterior', () => {
  const c = createCharge();
  c.begin('meteor', 1000); c.cancel();
  assert.equal(c.active, false);
  assert.deepEqual(c.release(2000), { id: null, k: 1 });
  c.begin('meteor', 1000); c.begin('wave', 1500);
  assert.equal(c.state.id, 'wave');
  assert.equal(c.k(1600), 1); // o tempo conta do segundo begin
});
