// Save seguro (item 18): loadJSON/saveJSON/num de core/store.js.
// Roda no Node puro: node --test (localStorage dublado aqui).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadJSON, num, saveJSON } from '../src/core/store.js';

const store = new Map();
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, v); },
  removeItem: k => { store.delete(k); }
};
const reset = () => store.clear();

test('saveJSON/loadJSON: ida e volta', () => {
  reset();
  assert.equal(saveJSON('reino-meta', { cristais: 10 }), true);
  assert.deepEqual(loadJSON('reino-meta', {}), { cristais: 10 });
});

test('loadJSON: sem nada salvo, devolve o padrão', () => {
  reset();
  assert.deepEqual(loadJSON('reino-meta', { a: 1 }), { a: 1 });
  assert.deepEqual(loadJSON('reino-meta', []), []);
});

test('save corrompido usa a cópia de segurança (.bak)', () => {
  reset();
  saveJSON('reino-meta', { cristais: 10 });
  saveJSON('reino-meta', { cristais: 25 }); // guarda o anterior em .bak
  store.set('reino-meta', '{json quebrado');
  assert.deepEqual(loadJSON('reino-meta', {}), { cristais: 10 });
});

test('principal e cópia corrompidos → padrão (o jogo abre mesmo assim)', () => {
  reset();
  store.set('reino-meta', '{ruim');
  store.set('reino-meta.bak', '{ruim também');
  assert.deepEqual(loadJSON('reino-meta', { a: 1 }), { a: 1 });
});

test('tipo errado não entra: lista onde era objeto (e vice-versa) → padrão', () => {
  reset();
  store.set('reino-meta', JSON.stringify([1, 2, 3]));
  assert.deepEqual(loadJSON('reino-meta', {}), {});
  store.set('reino-meta', JSON.stringify({ a: 1 }));
  assert.deepEqual(loadJSON('reino-meta', []), []);
});

test('fix() conserta valores absurdos antes de usar', () => {
  reset();
  store.set('reino-meta', JSON.stringify({ cristais: -50 }));
  const fix = o => ({ cristais: Math.max(0, o.cristais || 0) });
  assert.deepEqual(loadJSON('reino-meta', {}, fix), { cristais: 0 });
});

test('saveJSON: não guarda .bak na primeira escrita nem quando nada mudou', () => {
  reset();
  saveJSON('k', { v: 1 });
  assert.equal(store.has('k.bak'), false);
  saveJSON('k', { v: 1 });
  assert.equal(store.has('k.bak'), false);
  saveJSON('k', { v: 2 });
  assert.equal(store.get('k.bak'), JSON.stringify({ v: 1 }));
});

test('saveJSON: grande demais não salva (protege a cota)', () => {
  reset();
  assert.equal(saveJSON('k', { s: 'x'.repeat(900_001) }), false);
  assert.equal(store.has('k'), false);
});

test('num: só aceita número finito dentro da faixa', () => {
  assert.equal(num(5), 5);
  assert.equal(num(-1, 0, 0, 10), 0);
  assert.equal(num(99, 0, 0, 10), 0);
  assert.equal(num(NaN, 7), 7);
  assert.equal(num(Infinity, 7), 7);
  assert.equal(num('5', 7), 7);
  assert.equal(num(undefined, 3), 3);
  assert.equal(num(0, 7), 0);
});
