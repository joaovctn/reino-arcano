// Sorteio de equipamento (item 18): raridade, valor, nome e descrição.
// Roda no Node puro: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RARITY, describe, rollItem, rollRarity, rollValue } from '../src/meta/gearcalc.js';

test('RARITY: 3 níveis, pesos 70/25/5, multiplicadores crescentes', () => {
  assert.deepEqual(RARITY.map(r => r.id), ['comum', 'raro', 'epico']);
  assert.deepEqual(RARITY.map(r => r.w), [70, 25, 5]);
  assert.deepEqual(RARITY.map(r => r.mul), [1, 1.8, 2.8]);
  assert.ok(RARITY[0].mul < RARITY[1].mul && RARITY[1].mul < RARITY[2].mul);
});

test('rollRarity: fronteiras 70 e 95 (comum até 70, raro até 95, épico acima)', () => {
  const at = v => rollRarity(() => v);
  assert.equal(at(0), 0);
  assert.equal(at(0.7), 0); // 70 em ponto: ainda comum
  assert.equal(at(0.7001), 1);
  assert.equal(at(0.95), 1); // 95 em ponto: ainda raro
  assert.equal(at(0.9501), 2);
  assert.equal(at(0.999), 2);
});

test('rollRarity: forceRare só sobe o piso (chefe sempre deixa pelo menos raro)', () => {
  assert.equal(rollRarity(() => 0.1, 1), 1);
  assert.equal(rollRarity(() => 0.1, 2), 2);
  assert.equal(rollRarity(() => 0.99, 0), 2);
  assert.equal(rollRarity(() => 0.99, 1), 2);
});

test('rollRarity: distribuição exata em 100 sorteios uniformes', () => {
  const counts = [0, 0, 0];
  for (let i = 0; i < 100; i++) counts[rollRarity(() => i / 100)]++;
  assert.deepEqual(counts, [71, 25, 4]);
});

test('rollValue: dentro de mul × [0,8, 1,2], com 2 casas', () => {
  assert.equal(rollValue(0, () => 0), 0.8);
  assert.equal(rollValue(0, () => 1), 1.2);
  assert.equal(rollValue(0, () => 0.5), 1);
  assert.equal(rollValue(2, () => 0), 2.24);
  assert.equal(rollValue(2, () => 1), 3.36);
});

test('rollItem: determinístico com o dado injetado', () => {
  const it = rollItem(null, () => 0.5);
  assert.equal(it.slot, 'ring'); // 0,5 × 3 → índice 1
  assert.equal(it.rar, 0);
  assert.equal(it.name, 'Anel de Prata');
  assert.equal(it.v, 1);
  assert.ok(it.id);
});

test('rollItem: capa ganha cor; chefe com forceRare=1 nunca deixa comum', () => {
  const seq = [0.7, 0.5, 0.5, 0.5]; // slot capa, raridade, valor, cor
  const cloak = rollItem(null, () => seq.shift());
  assert.equal(cloak.slot, 'cloak');
  assert.equal(cloak.color, '#1e3a8a');
  const boss = rollItem('staff', () => 0.1, 1);
  assert.equal(boss.rar, 1);
  assert.equal(boss.name, 'Bastão Rúnico');
  assert.equal(boss.v, 1.51); // 1,8 × (0,8 + 0,1 × 0,4) = 1,512 → 1,51
});

test('describe: cada slot descreve o próprio bônus', () => {
  assert.equal(describe({ slot: 'staff', v: 1 }), '+8% dano');
  assert.equal(describe({ slot: 'ring', v: 1 }), '−6% custo · +10% mana/s');
  assert.equal(describe({ slot: 'cloak', v: 1 }), '+12 vida · −5% dano sofrido');
  assert.equal(describe({ slot: 'staff', v: 2.8 }), '+22% dano');
});
