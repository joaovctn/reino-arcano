// Reentrada no cooperativo (item 1): janela de 60 s, ritmo das tentativas e fiação no coop.js.
// Roda no Node puro, sem rede nem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REJOIN_WINDOW_MS, canRejoin, rejoinDelayMs, rejoinLeftSec } from '../src/net/rejoin.js';

test('janela de reentrada é de ~60 s', () => {
  assert.equal(REJOIN_WINDOW_MS, 60000);
});

test('canRejoin: dentro da janela sim, fora não', () => {
  assert.equal(canRejoin(1000, 61000), true);
  assert.equal(canRejoin(60000, 60000), false);
  assert.equal(canRejoin(90000, 60000), false);
});

test('rejoinDelayMs: começa em 4 s, dobra e trava em 15 s', () => {
  assert.deepEqual([0, 1, 2, 3, 9].map(rejoinDelayMs), [4000, 8000, 15000, 15000, 15000]);
});

test('rejoinLeftSec: arredonda para cima e nunca é negativo', () => {
  assert.equal(rejoinLeftSec(1000, 61000), 60);
  assert.equal(rejoinLeftSec(59001, 60000), 1);
  assert.equal(rejoinLeftSec(99999, 60000), 0);
});

// Fiação: o coop.js precisa ter o caminho completo (queda → espera → volta → ressincroniza).
const coop = readFileSync(new URL('../src/net/coop.js', import.meta.url), 'utf8');
for (const [nome, trecho] of [
  ['host guarda o lugar por 60 s', 'awaitingUntil'],
  ['hóspede agenda a volta', 'scheduleRejoin'],
  ['hóspede avisa que voltou', 'send({ rejoin: 1, id: myId() })'],
  ['host ressincroniza (modo + snapshot)', 'send({ resync: coop.mode })'],
  ['hóspede confirma a volta', "d.resync"],
  ['sair de propósito não tenta voltar', 'closedByUser']
]) test(`coop.js: ${nome}`, () => assert.ok(coop.includes(trecho), 'falta: ' + trecho));
