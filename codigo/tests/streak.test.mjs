// Sequência de acertos: +5% de dano por acerto consecutivo sem tomar dano, até ×2.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STREAK_CAP, STREAK_STEP, streakLabel, streakMult } from '../src/magic/streak.js';

test('constantes: +5% por acerto, teto de 20 acertos', () => {
  assert.equal(STREAK_STEP, 0.05);
  assert.equal(STREAK_CAP, 20);
});

test('streakMult: 0 acertos é ×1; cresce 5% por acerto; trava em ×2', () => {
  assert.equal(streakMult(0), 1);
  assert.equal(streakMult(1), 1.05);
  assert.equal(streakMult(2), 1.1);
  assert.equal(streakMult(10), 1.5);
  assert.equal(streakMult(19), 1.95);
  assert.equal(streakMult(20), 2);
  assert.equal(streakMult(21), 2);
  assert.equal(streakMult(100), 2); // acima do teto, não passa de ×2
  assert.equal(streakMult(-3), 1); // valor inválido não vira desconto
});

test('streakLabel: mostra o multiplicador e a contagem', () => {
  assert.equal(streakLabel(0), '🔥 Sequência ×1 (0 acertos)');
  assert.equal(streakLabel(10), '🔥 Sequência ×1.5 (10 acertos)');
  assert.equal(streakLabel(20), '🔥 Sequência ×2 (20 acertos)');
});
