// Cura em área: 40 de vida, raio de 25 m, recarga de 20 s.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HEAL_AMOUNT, HEAL_CD_MS, HEAL_RADIUS, healAfter, inHealRange } from '../src/magic/heal.js';

test('constantes: 40 de vida, raio 25 m, recarga 20 s', () => {
  assert.equal(HEAL_AMOUNT, 40);
  assert.equal(HEAL_RADIUS, 25);
  assert.equal(HEAL_CD_MS, 20000);
});

test('inHealRange: dentro do raio entra; fora não; a fronteira entra', () => {
  assert.equal(inHealRange(0, 0), true);
  assert.equal(inHealRange(15, 20), true); // 25 m na diagonal
  assert.equal(inHealRange(25, 0), true); // na fronteira, entra
  assert.equal(inHealRange(26, 0), false);
  assert.equal(inHealRange(18, 18), false); // ~25,5 m
});

test('healAfter: soma a cura e trava no máximo', () => {
  assert.equal(healAfter(50, 100, 40), 90);
  assert.equal(healAfter(80, 100, 40), 100); // não passa do máximo
  assert.equal(healAfter(100, 100, 40), 100);
  assert.equal(healAfter(0, 100, 40), 40);
});
