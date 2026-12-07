// Combo cooperativo: dois jogadores lançando juntos (2 s, 15 m) = magia combinada.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COOP_COMBOS, COOP_COMBO_COOLDOWN_MS, COOP_COMBO_RANGE, COOP_COMBO_WINDOW_MS, ELEMENT_OF, coopComboFor, matchCoopCombo, pruneCasts } from '../src/net/coopcombo.js';

const cast = (kind, from, at, x, z) => ({ kind, from, at, p: { x, y: 0, z } });

test('constantes: janela 2 s, alcance 15 m, recarga 3 s', () => {
  assert.equal(COOP_COMBO_WINDOW_MS, 2000);
  assert.equal(COOP_COMBO_RANGE, 15);
  assert.equal(COOP_COMBO_COOLDOWN_MS, 3000);
});

test('coopComboFor: as 5 combinações nomeadas e o padrão', () => {
  assert.equal(coopComboFor('fire', 'fire').name, '☄️ Meteoro Duplo');
  assert.equal(coopComboFor('ice', 'fire').name, '💨 Explosão de Vapor');
  assert.equal(coopComboFor('ice', 'bolt').name, '🌨️ Tempestade Glacial');
  assert.equal(coopComboFor('earth', 'fire').name, '🌋 Chuva de Magma');
  assert.equal(coopComboFor('fire', 'bolt').name, '⚡ Explosão de Plasma');
  assert.equal(coopComboFor('force', 'nature').name, '💥 Magia Combinada'); // ordem não importa
  assert.equal(coopComboFor('fire', 'bolt').name, coopComboFor('bolt', 'fire').name);
  assert.equal(Object.keys(COOP_COMBOS).length, 5);
  assert.equal(ELEMENT_OF.meteor, 'fire');
  assert.equal(ELEMENT_OF.ice, 'ice');
  assert.equal(ELEMENT_OF.pillar, 'earth');
});

test('matchCoopCombo: dois jogadores, janela e alcance ok → combo no ponto médio', () => {
  const m = matchCoopCombo([cast('meteor', 'me', 1000, 0, 0), cast('meteor', 'amigo', 1500, 6, 8)], 2000);
  assert.ok(m);
  assert.equal(m.id, 'fire+fire');
  assert.equal(m.name, '☄️ Meteoro Duplo');
  assert.deepEqual(m.p, { x: 3, y: 0, z: 4 });
});

test('matchCoopCombo: mesmo jogador não combina; fora da janela não combina; longe não combina', () => {
  assert.equal(matchCoopCombo([cast('meteor', 'me', 1000, 0, 0), cast('meteor', 'me', 1500, 0, 0)], 2000), null);
  assert.equal(matchCoopCombo([cast('meteor', 'me', 1000, 0, 0), cast('meteor', 'amigo', 4000, 0, 0)], 4000), null); // o primeiro expirou
  assert.equal(matchCoopCombo([cast('meteor', 'me', 1000, 0, 0), cast('meteor', 'amigo', 1500, 16, 0)], 2000), null); // 16 m > 15
  assert.ok(matchCoopCombo([cast('meteor', 'me', 1000, 0, 0), cast('meteor', 'amigo', 1500, 15, 0)], 2000)); // no limite, combina
});

test('matchCoopCombo: o par mais recente vence; magia desconhecida usa o padrão', () => {
  const m = matchCoopCombo([
    cast('meteor', 'me', 1000, 0, 0), cast('meteor', 'amigo', 1200, 0, 0),
    cast('roots', 'me', 2000, 0, 0), cast('wave', 'amigo', 2100, 0, 0)
  ], 2200);
  assert.equal(m.id, 'combo'); // natureza + força não têm nome próprio
  assert.equal(m.name, '💥 Magia Combinada');
});

test('pruneCasts: tira só os mais velhos que a janela (o da fronteira exata fica)', () => {
  const casts = [cast('meteor', 'me', 999, 0, 0), cast('meteor', 'amigo', 1000, 0, 0), cast('meteor', 'me', 2900, 0, 0)];
  pruneCasts(casts, 3000);
  assert.deepEqual(casts.map(c => c.at), [1000, 2900]);
});
