// Descida infinita da masmorra (item 9): andar após andar, mais difícil, maior recompensa.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { endlessHpMul, endlessMobs, endlessNext, endlessPool, endlessReward } from '../src/world/endless.js';

test('recompensa cresce com o andar', () => {
  assert.equal(endlessReward(1), 7);
  assert.equal(endlessReward(5), 19);
  assert.ok(endlessReward(10) > endlessReward(5));
});

test('chefe fica mais forte a cada andar', () => {
  assert.equal(endlessHpMul(1), .65);
  assert.ok(endlessHpMul(10) > endlessHpMul(1));
  assert.equal(endlessHpMul(10), 2);
});

test('mais inimigos por sala até o teto de 6', () => {
  assert.equal(endlessMobs(1), 3);
  assert.equal(endlessMobs(2), 4);
  assert.equal(endlessMobs(4), 6);
  assert.equal(endlessMobs(20), 6);
});

test('o tipo de inimigo muda a cada 2 andares', () => {
  assert.equal(endlessPool(1), 0);
  assert.equal(endlessPool(2), 0);
  assert.equal(endlessPool(3), 1);
  assert.equal(endlessPool(5), 2);
  assert.equal(endlessPool(99), 2);
});

test('próximo andar é sempre +1', () => assert.equal(endlessNext(7), 8));

// Fiação: entrada, descida pelo portal e registro da profundidade.
const dungeon = readFileSync(new URL('../src/world/dungeon.js', import.meta.url), 'utf8');
test('dungeon.js: modo infinito, descida e recorde', () => {
  assert.ok(dungeon.includes('enterDungeon(floor = meta.dungeon || 1, endless = false)'), 'enterDungeon devia aceitar o modo infinito');
  assert.ok(dungeon.includes('dungeon.endless = endless'), 'flag do modo infinito devia ser guardada');
  assert.ok(dungeon.includes('function descendEndless()'), 'falta a descida para o próximo andar');
  assert.ok(dungeon.includes("statMax('dungeon', floor)"), 'descida devia registrar a maior profundidade');
  assert.ok(dungeon.includes('endlessReward(dungeon.floor)'), 'recompensa devia usar a fórmula do infinito');
  assert.ok(dungeon.includes('endlessPool(dungeon.floor)'), 'o andar normal devia usar a mesma fórmula de inimigos');
  assert.ok(dungeon.includes('Derrote o chefe do andar para descer'), 'portal devia avisar que só abre depois do chefe');
});
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
test('main.js: entrada da descida infinita', () => assert.ok(main.includes('enterDungeon(meta.dungeon || 1, true)'), 'menu devia entrar no infinito a partir do andar desbloqueado'));
const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
test('index.html tem o botão da descida infinita', () => assert.ok(html.includes('id="endlessbtn"'), 'falta #endlessbtn'));
