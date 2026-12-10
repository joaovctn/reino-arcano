// Conflito entre save da nuvem e local (item 3): carimbo e decisão.
// Roda no Node puro, sem rede nem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SAVE_VERSION, decideSync, readStamped, stampSave } from '../src/meta/saveconflict.js';

test('stampSave/readStamped: ida e volta com versão e carimbo', () => {
  const s = stampSave({ 'reino-meta': '{}' }, 123456);
  assert.equal(s.v, SAVE_VERSION);
  assert.equal(s.updatedAt, 123456);
  assert.deepEqual(readStamped(JSON.stringify(s)), s);
});

test('readStamped: formato antigo (sem carimbo) devolve null', () => {
  assert.equal(readStamped(JSON.stringify({ 'reino-meta': '{}' })), null);
  assert.equal(readStamped('não-json'), null);
  assert.equal(readStamped(''), null);
});

const L = (t, legacy = false) => ({ updatedAt: t, legacy });
const C = (t, legacy = false) => ({ updatedAt: t, legacy });

test('decideSync: sem nuvem sobe o local; sem local baixa a nuvem', () => {
  assert.equal(decideSync(L(100), null, null).action, 'local');
  assert.equal(decideSync(null, C(100), null).action, 'cloud');
});

test('decideSync: carimbos iguais não fazem nada', () => {
  assert.deepEqual(decideSync(L(100), C(100), { updatedAt: 100 }), { action: 'none', reason: 'equal' });
});

test('decideSync: só um lado mudou desde a sincronização → vale o que mudou', () => {
  assert.equal(decideSync(L(200), C(100), { updatedAt: 100 }).action, 'local');
  assert.equal(decideSync(L(100), C(200), { updatedAt: 100 }).action, 'cloud');
});

test('decideSync: os dois lados mudaram → pergunta (não sobrescreve em silêncio)', () => {
  const d = decideSync(L(300), C(200), { updatedAt: 100 });
  assert.equal(d.action, 'ask');
  assert.equal(d.reason, 'both-changed');
  assert.equal(d.newer, 'local');
});

test('decideSync: primeira sincronização com saves nos dois lados → pergunta', () => {
  assert.equal(decideSync(L(300), C(200), null).action, 'ask');
});

test('decideSync: formato antigo de qualquer lado → pergunta', () => {
  assert.equal(decideSync(L(300, true), C(200), { updatedAt: 100 }).action, 'ask');
  assert.equal(decideSync(L(100), C(200, true), { updatedAt: 100 }).action, 'ask');
});

// Fiação: o autoSave não pode mais subir por cima de uma nuvem mais nova sem perguntar.
const account = readFileSync(new URL('../src/meta/account.js', import.meta.url), 'utf8');
for (const [nome, trecho] of [
  ['cloudSave carimba o save', 'stampSave(data)'],
  ['autoSave consulta antes de subir', "checkCloud().then(({ action })"],
  ['autoSave só sobe quando o local mudou', "if (action === 'local')"],
  ['tela de conflito existe', 'accconflict']
]) test(`account.js: ${nome}`, () => assert.ok(account.includes(trecho), 'falta: ' + trecho));
const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
test('index.html tem os botões de escolha do conflito', () => {
  for (const id of ['accconflict', 'accusecloud', 'accuselocal']) assert.ok(html.includes(`id="${id}"`), 'falta #' + id);
});

// Correções da revisão em tempo real (M2, M4).
test('M2: save antigo mostra "data desconhecida", não 01/01/1970', () => assert.ok(account.includes("tr('data desconhecida')"), 'showConflict devia tratar updatedAt 0'));
test('M4: save da nuvem aceito também já parseado', () => assert.ok(account.includes("typeof d.json === 'object'"), 'cloudInfo devia aceitar json objeto'));

// M3: relógio do aparelho adiantado ou atrasado não engana a sincronização quando há hash + serverAt
test('M3: relógio local atrasado ainda sobe o save local se só o local mudou', () => {
  const local = { updatedAt: 50, legacy: false, hash: 2 };
  const cloud = { updatedAt: 200, legacy: false, serverAt: '2026-12-10T00:00:00Z' };
  const last = { updatedAt: 200, hash: 1, serverAt: '2026-12-10T00:00:00Z' };
  assert.equal(decideSync(local, cloud, last).action, 'local');
});

test('M3: relógio local adiantado ainda baixa a nuvem se só a nuvem mudou', () => {
  const local = { updatedAt: 9999, legacy: false, hash: 1 };
  const cloud = { updatedAt: 200, legacy: false, serverAt: '2026-12-10T01:00:00Z' };
  const last = { updatedAt: 200, hash: 1, serverAt: '2026-12-10T00:00:00Z' };
  assert.equal(decideSync(local, cloud, last).action, 'cloud');
});

test('M3: se nenhum lado mudou (mesmo hash e mesmo serverAt), retorna none', () => {
  const local = { updatedAt: 50, legacy: false, hash: 1 };
  const cloud = { updatedAt: 200, legacy: false, serverAt: '2026-12-10T00:00:00Z' };
  const last = { updatedAt: 200, hash: 1, serverAt: '2026-12-10T00:00:00Z' };
  assert.equal(decideSync(local, cloud, last).action, 'none');
});
