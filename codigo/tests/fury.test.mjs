// Fúria Arcana: abaixo de 25% da vida, +50% de dano por 10 s, com recarga de 30 s.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FURY_CD_MS, FURY_DUR_MS, FURY_HP, createFury } from '../src/magic/fury.js';

test('constantes: ativa abaixo de 25%, dura 10 s, recarga de 30 s', () => {
  assert.equal(FURY_HP, 0.25);
  assert.equal(FURY_DUR_MS, 10000);
  assert.equal(FURY_CD_MS, 30000);
});

test('ativa quando a vida cai abaixo de 25% e fica ligada por 10 s', () => {
  const f = createFury();
  assert.equal(f.update(1, 0), null);
  assert.equal(f.update(0.5, 1000), null);
  assert.equal(f.update(0.24, 2000), 'activated');
  assert.equal(f.on, true);
  assert.equal(f.leftMs(2000), 10000);
  assert.equal(f.leftMs(7000), 5000);
  assert.equal(f.update(0.1, 7000), null); // ainda ativa, não reativa
  assert.equal(f.update(0.1, 11999), null);
  assert.equal(f.update(0.1, 12000), 'ended'); // 2000 + 10000
  assert.equal(f.on, false);
  assert.equal(f.leftMs(12000), 0);
});

test('não reativa logo depois: precisa recarregar acima de 25% e esperar 30 s', () => {
  const f = createFury();
  assert.equal(f.update(0.2, 0), 'activated');
  assert.equal(f.update(0.2, 10000), 'ended');
  assert.equal(f.update(0.2, 11000), null); // ainda em recarga
  assert.equal(f.update(0.2, 39999), null); // 30 s ainda não passaram
  assert.equal(f.update(0.2, 40000), null); // passou, mas a vida não subiu: não rearma
  assert.equal(f.update(0.9, 41000), null); // recarregou: rearma
  assert.equal(f.update(0.2, 42000), 'activated');
});

test('a fronteira: exatamente 25% não ativa; abaixo ativa', () => {
  const f = createFury();
  assert.equal(f.update(0.25, 0), null);
  assert.equal(f.update(0.249, 0), 'activated');
});

test('morrer e voltar com a vida cheia rearma a fúria', () => {
  const f = createFury();
  assert.equal(f.update(0.2, 0), 'activated');
  assert.equal(f.update(0.2, 10000), 'ended');
  assert.equal(f.update(1, 11000), null);
  assert.equal(f.update(0.2, 12000), null); // recarga de 30 s ainda não passou
  assert.equal(f.update(0.2, 40000), 'activated');
});
