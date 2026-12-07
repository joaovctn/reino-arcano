// Placar semanal e "sua posição" (item 11): semana, filtro e rank.
// Roda no Node puro: node --test (localStorage e fetch são dublados aqui).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankIn, topWeekly, weekStart, weeklyEntries } from '../src/meta/leaderboard.js';

// ---------- dublês ----------
const store = new Map();
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, v); },
  removeItem: k => { store.delete(k); }
};
const seedLocal = list => store.set('reino-placar', JSON.stringify(list));

// segunda 2026-12-07, quarta 2026-12-09, domingo 2026-12-13, segunda 2026-12-14
test('weekStart: segunda-feira 00:00, qualquer dia da semana', () => {
  assert.equal(weekStart(new Date(2026, 11, 7, 15, 30)).toString(), new Date(2026, 11, 7, 0, 0).toString()); // segunda
  assert.equal(weekStart(new Date(2026, 11, 9, 10)).toString(), new Date(2026, 11, 7, 0, 0).toString()); // quarta → segunda
  assert.equal(weekStart(new Date(2026, 11, 13, 23, 59)).toString(), new Date(2026, 11, 7, 0, 0).toString()); // domingo → segunda
  assert.equal(weekStart(new Date(2026, 11, 14, 0, 30)).toString(), new Date(2026, 11, 14, 0, 0).toString()); // segunda seguinte
});

const E = (name, score, date) => ({ name, score, wave: 1, mode: 'battle', date });
const NOW = new Date(2026, 11, 9, 12); // quarta da semana de 07/12

test('weeklyEntries: só a semana corrente, ordenado por pontos', () => {
  const list = weeklyEntries([
    E('Velho', 9999, new Date(2026, 11, 6, 23).toISOString()), // domingo anterior: fora
    E('B', 50, new Date(2026, 11, 7, 1).toISOString()),
    E('A', 100, new Date(2026, 11, 8).toISOString()),
    E('SemData', 5000, undefined) // sem data: fora (não dá para provar que é desta semana)
  ], NOW);
  assert.deepEqual(list.map(e => e.name), ['A', 'B']);
});

test('rankIn: posição 1-based, null quando o nome não está na lista', () => {
  const list = [E('A', 100, ''), E('B', 50, '')];
  assert.equal(rankIn(list, 'A'), 1);
  assert.equal(rankIn(list, 'B'), 2);
  assert.equal(rankIn(list, 'C'), null);
  assert.equal(rankIn(list, ''), null);
  assert.equal(rankIn([], 'A'), null);
});

test('topWeekly offline: usa o placar local e acha a própria posição', async () => {
  globalThis.fetch = async () => { throw new Error('sem rede'); };
  seedLocal([
    E('João', 80, new Date(2026, 11, 8).toISOString()),
    E('Rival', 120, new Date(2026, 11, 8).toISOString()),
    E('Velho', 999, new Date(2026, 11, 1).toISOString())
  ]);
  store.set('reino-nome', 'João');
  const r = await topWeekly('battle', NOW);
  assert.equal(r.online, false);
  assert.deepEqual(r.list.map(e => e.name), ['Rival', 'João']);
  assert.deepEqual(r.mine, { rank: 2, score: 80 });
});

test('topWeekly online: filtra os 50 gerais pela data e acha a própria posição', async () => {
  const online = [
    E('Velho', 9999, new Date(2026, 11, 5).toISOString()),
    E('Rival', 120, new Date(2026, 11, 8).toISOString()),
    E('João', 80, new Date(2026, 11, 9).toISOString())
  ];
  globalThis.fetch = async url => {
    assert.ok(url.includes('take=50'), 'pede 50 para filtrar no cliente: ' + url);
    return { ok: true, json: async () => online };
  };
  store.set('reino-nome', 'João');
  const r = await topWeekly('battle', NOW);
  assert.equal(r.online, true);
  assert.deepEqual(r.list.map(e => e.name), ['Rival', 'João']);
  assert.deepEqual(r.mine, { rank: 2, score: 80 });
});

test('topWeekly: sem o próprio nome no placar, mine é null', async () => {
  globalThis.fetch = async () => { throw new Error('sem rede'); };
  seedLocal([E('Rival', 120, new Date(2026, 11, 8).toISOString())]);
  store.set('reino-nome', 'João');
  const r = await topWeekly('battle', NOW);
  assert.equal(r.mine, null);
});

test('topWeekly: em #11 na semana, a posição aparece mesmo fora do top 10 exibido (M16)', async () => {
  globalThis.fetch = async () => { throw new Error('sem rede'); };
  const list = Array.from({ length: 10 }, (_, i) => E('R' + i, 200 - i * 10, new Date(2026, 11, 8).toISOString()));
  list.push(E('João', 50, new Date(2026, 11, 8).toISOString()));
  seedLocal(list);
  store.set('reino-nome', 'João');
  const r = await topWeekly('battle', NOW);
  assert.equal(r.list.length, 10); // só o top 10 é exibido
  assert.deepEqual(r.mine, { rank: 11, score: 50 }); // mas a posição é a real
});

test('topWeekly: pontuou na semana mas fora do top 50 online → has true, mine null (M16)', async () => {
  // online: 50 rivais acima; local: o próprio recorde da semana existe neste aparelho
  const online = Array.from({ length: 50 }, (_, i) => E('R' + i, 1000 - i, new Date(2026, 11, 8).toISOString()));
  globalThis.fetch = async () => ({ ok: true, json: async () => online });
  seedLocal([E('João', 50, new Date(2026, 11, 8).toISOString())]);
  store.set('reino-nome', 'João');
  const r = await topWeekly('battle', NOW);
  assert.equal(r.online, true);
  assert.equal(r.mine, null);
  assert.equal(r.has, true); // pontuou, mas fora do top 50: o placar mostra "fora do top 50"
});

test('topWeekly: sem recorde na semana → has false', async () => {
  globalThis.fetch = async () => { throw new Error('sem rede'); };
  seedLocal([E('Rival', 120, new Date(2026, 11, 8).toISOString())]);
  store.set('reino-nome', 'João');
  const r = await topWeekly('battle', NOW);
  assert.equal(r.mine, null);
  assert.equal(r.has, false);
});
