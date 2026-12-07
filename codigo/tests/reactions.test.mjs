// Reações entre elementos (item 18): multiplicador do clima e decisão da reação.
// Roda no Node puro: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { elemMulRain, reactionOf } from '../src/magic/reactions.js';

test('elemMulRain: chuva fortalece o raio e enfraquece o fogo', () => {
  assert.equal(elemMulRain('bolt', 0), 1);
  assert.equal(elemMulRain('bolt', .5), 1.25);
  assert.equal(elemMulRain('bolt', 1), 1.5);
  assert.equal(elemMulRain('fire', 0), 1);
  assert.equal(elemMulRain('fire', .5), .8);
  assert.equal(elemMulRain('fire', 1), .6);
  assert.equal(elemMulRain('ice', 1), 1);
  assert.equal(elemMulRain('water', 1), 1);
  assert.equal(elemMulRain('earth', 1), 1);
});

const E = (over = {}) => ({ alive: true, frozen: 0, wet: 0, burnT: 0, ...over });

test('fogo em congelado → VAPOR (descongela, dano 4, nuvem 9)', () => {
  assert.deepEqual(reactionOf('fire', E({ frozen: 2 })), { kind: 'vapor', dmg: 4, steam: 9, unfreeze: true });
});

test('fogo em molhado → vapor pequeno (sem dano)', () => {
  assert.deepEqual(reactionOf('fire', E({ wet: 5 })), { kind: 'steam', steam: 3 });
});

test('fogo em inimigo normal → nada', () => {
  assert.equal(reactionOf('fire', E()), null);
});

test('raio em molhado → ELETROCUTADO (dano 4, atordoa, pula até 14 m)', () => {
  assert.deepEqual(reactionOf('bolt', E({ wet: 5 })), { kind: 'electrocuted', dmg: 4, stun: 1.2, chain: 14 });
});

test('raio em inimigo seco → nada', () => {
  assert.equal(reactionOf('bolt', E()), null);
});

test('água molha por 8 s; se estava queimando, apaga com vapor', () => {
  assert.deepEqual(reactionOf('water', E()), { kind: 'wet', wet: 8, steam: 0 });
  assert.deepEqual(reactionOf('water', E({ burnT: 2 })), { kind: 'wet', wet: 8, steam: 3 });
});

test('terra em molhado → LAMA (atrasa 4 s)', () => {
  assert.deepEqual(reactionOf('earth', E({ wet: 5 })), { kind: 'mud', mud: 4 });
});

test('terra em queimando → MAGMA (dano 6, vapor 4)', () => {
  assert.deepEqual(reactionOf('earth', E({ burnT: 2 })), { kind: 'magma', dmg: 6, steam: 4 });
});

test('terra em inimigo seco e sem fogo → nada', () => {
  assert.equal(reactionOf('earth', E()), null);
});

test('inimigo morto não reage', () => {
  assert.equal(reactionOf('fire', E({ alive: false, frozen: 2 })), null);
  assert.equal(reactionOf('bolt', E({ alive: false, wet: 5 })), null);
  assert.equal(reactionOf('water', E({ alive: false })), null);
});
