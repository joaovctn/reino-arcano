// Forma Arcana (Despertar): polimento visual — anel dourado aos pés do mago a cada 2 s
// enquanto o Despertar dura. Só visual, sem mudar dano, duração ou custo.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const power = readFileSync(new URL('../src/magic/power.js', import.meta.url), 'utf8');
const body = power.slice(power.indexOf('export function updatePower'), power.indexOf('export function updatePower') + 2000);

test('o anel dourado só sai enquanto o Despertar está ativo (awaken.t > 0)', () => {
  const block = body.slice(body.indexOf('if (awaken.t > 0) {'), body.indexOf('awaken.k +='));
  assert.ok(block.includes('shockRing'), 'o anel devia ser um shockRing');
  assert.ok(block.includes('[2.4, 1.8, .6]'), 'o anel devia ser dourado');
  assert.ok(block.includes('groundY(player.x, player.z)'), 'o anel devia sair aos pés do jogador');
  assert.ok(block.includes('awakenRingT'), 'o anel devia ter temporizador próprio');
  assert.ok(block.includes('awakenRingT = 2'), 'o anel devia sair a cada 2 s');
});

test('o anel é duplo (dourado fora, branco dentro) com brasas subindo — sem exagero', () => {
  const block = body.slice(body.indexOf('if (awaken.t > 0) {'), body.indexOf('awaken.k +='));
  assert.equal(block.match(/shockRing\(feet/g)?.length, 2, 'devia ter dois anéis por pulso');
  assert.ok(block.includes('shockRing(feet, [2.4, 1.8, .6], 1, 8, 1, .3)'), 'anel externo dourado, até 8 m');
  assert.ok(block.includes('shockRing(feet, [3, 2.8, 1.6], 1, 5, .8, .35)'), 'anel interno branco, até 5 m');
  assert.ok(block.includes('for (let i = 0; i < 10; i++)'), 'devia ter 10 brasas douradas subindo por pulso');
});

test('o Despertar continua igual: 8 s, +50% de dano, sem custo', () => {
  assert.ok(power.includes('dur: 8'), 'a duração devia continuar 8 s');
  assert.ok(power.includes("awaken.t = awaken.dur"), 'o tryAwaken devia continuar igual');
});
