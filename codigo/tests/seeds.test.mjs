// Sementes de diário/missões (item 18): os geradores determinísticos.
// Roda no Node puro: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dailyRng, dayKey, pickN, weekKey } from '../src/core/seed.js';

test('dailyRng: mesma semente → mesma sequência; valores em [0, 1)', () => {
  const a = dailyRng(20261207), b = dailyRng(20261207);
  for (let i = 0; i < 10; i++) { const x = a(), y = b(); assert.equal(x, y); assert.ok(x >= 0 && x < 1); }
  assert.notEqual(dailyRng(20261208)(), dailyRng(20261207)());
});

test('dailyRng: sequência travada — trocar o gerador mudaria o sorteio de todo mundo', () => {
  const r = dailyRng(20261207);
  assert.deepEqual([r(), r(), r(), r()].map(x => +x.toFixed(6)), [0.928669, 0.874645, 0.989289, 0.913173]);
});

test('dailyMods: os 2 modificadores do dia são sempre distintos e válidos', () => {
  for (let seed = 1; seed <= 500; seed++) { // mesma conta de meta/daily.js, com o rng real
    const r = dailyRng(seed); r(); r();
    const a = r() * 8 | 0; let b = r() * 7 | 0; if (b >= a) b++;
    assert.ok(a >= 0 && a < 8 && b >= 0 && b < 8, `seed ${seed}: a=${a} b=${b}`);
    assert.notEqual(a, b, `seed ${seed}: modificadores repetidos`);
  }
});

test('pickN: determinístico, sem repetição, sem mexer na lista original', () => {
  const list = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'];
  assert.deepEqual(pickN(list, 3, 20261207), ['e', 'i', 'g']);
  assert.deepEqual(pickN(list, 3, 20261207), ['e', 'i', 'g']); // mesma semente, mesma escolha
  assert.deepEqual(list, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']);
  assert.equal(new Set(pickN(list, 5, 42)).size, 5);
  assert.equal(pickN(list, 20, 7).length, 9); // pede mais do que há: devolve todos
  assert.deepEqual(pickN([], 3, 7), []);
});

test('dayKey: 1º de janeiro é ano*1000, 31 de dezembro é ano*1000+364', () => {
  assert.equal(dayKey(new Date(2026, 0, 1)), 2026000);
  assert.equal(dayKey(new Date(2026, 11, 7)), 2026340);
  assert.equal(dayKey(new Date(2026, 11, 31)), 2026364);
  assert.equal(dayKey(new Date(2025, 11, 31)), 2025364);
});

test('weekKey: segunda a domingo têm a mesma chave; a segunda seguinte muda', () => {
  assert.equal(weekKey(new Date(2026, 11, 7)), 2971); // segunda
  assert.equal(weekKey(new Date(2026, 11, 13)), 2971); // domingo da mesma semana
  assert.equal(weekKey(new Date(2026, 11, 14)), 2972); // segunda seguinte
  assert.equal(weekKey(new Date(2026, 11, 6)), 2970); // domingo anterior
});

const daily = readFileSync(new URL('../src/meta/daily.js', import.meta.url), 'utf8');
test('daily.js usa o gerador de core/seed.js', () => assert.ok(daily.includes('dailyRng(today())')));
const quests = readFileSync(new URL('../src/meta/quests.js', import.meta.url), 'utf8');
test('quests.js usa pickN/dayKey/weekKey de core/seed.js', () => {
  assert.ok(quests.includes("from '../core/seed.js'"));
  assert.ok(quests.includes('pickN(DAILY, 3, dk)') && quests.includes('pickN(WEEKLY, 3, wk * 7)'));
});
