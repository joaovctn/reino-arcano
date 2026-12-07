// Forja de magias (item 18): nomes, tabelas e números.
// Roda no Node puro: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EFFECTS, ELEMENTS, FORGE_CD, FORGE_COST, MAX_FORGED, SHAPES, SHAPE_DMG, forgeDmgMul, forgeKnock, forgedName, isForgedValid } from '../src/magic/forgecalc.js';

test('são 5 elementos, 5 formas e 4 efeitos, todos com nome', () => {
  assert.equal(Object.keys(ELEMENTS).length, 5);
  assert.equal(Object.keys(SHAPES).length, 5);
  assert.equal(Object.keys(EFFECTS).length, 4);
  for (const [id, e] of Object.entries(ELEMENTS)) {
    assert.ok(e.name && e.adj && e.kind === id && Array.isArray(e.col) && e.col.length === 3, id);
  }
});

test('forgedName: "Orbe Flamejante da Explosão" e todas as 100 combinações são únicas', () => {
  assert.equal(forgedName({ el: 'fire', shape: 'orb', fx: 'boom' }), 'Orbe Flamejante da Explosão');
  assert.equal(forgedName({ el: 'ice', shape: 'lance', fx: 'drain' }), 'Lança Glacial Vampírica');
  assert.equal(forgedName({ el: 'arcane', shape: 'ring', fx: 'stun' }), 'Anel Arcana Atordoante');
  const names = new Set();
  for (const el of Object.keys(ELEMENTS)) for (const shape of Object.keys(SHAPES)) for (const fx of Object.keys(EFFECTS)) names.add(forgedName({ el, shape, fx }));
  assert.equal(names.size, 100);
});

test('limites: no máximo 3 magias, 30 de mana, 4 s de recarga', () => {
  assert.equal(MAX_FORGED, 3);
  assert.equal(FORGE_COST, 30);
  assert.equal(FORGE_CD, 4000);
});

test('SHAPE_DMG: dano base por forma', () => {
  assert.deepEqual(SHAPE_DMG, { orb: 7, wave: 6, rain: 4.5, ring: 6, lance: 8 });
});

test('forgeDmgMul/forgeKnock: arcano bate mais forte, terra arremessa', () => {
  assert.equal(forgeDmgMul('arcane'), 1.3);
  assert.equal(forgeDmgMul('fire'), 1);
  assert.equal(forgeKnock('earth'), 10);
  assert.equal(forgeKnock('fire'), 4);
  assert.equal(forgeKnock('ice'), 4);
});

test('isForgedValid: só aceita combinação conhecida', () => {
  assert.equal(isForgedValid({ el: 'fire', shape: 'orb', fx: 'boom' }), true);
  assert.equal(isForgedValid({ el: 'fogo', shape: 'orb', fx: 'boom' }), false);
  assert.equal(isForgedValid({ el: 'fire', shape: 'bola', fx: 'boom' }), false);
  assert.equal(isForgedValid({ el: 'fire', shape: 'orb', fx: 'nada' }), false);
  assert.equal(isForgedValid(null), false);
  assert.equal(isForgedValid({}), false);
});
