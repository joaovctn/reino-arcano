// Rework do Corte: lâmina ao apontar, linha que engrossa, clarão do impacto
// e fatiamento do cenário. Lógica pura (src/magic/cutline.js).
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bladeState, debrisForCut, fallbackCut, impactFlash, strokeWidthK } from '../src/magic/cutline.js';

const cursor = { x: 400, y: 300 };
const idle = { armed: true, playing: true, paused: false, hand: null, cursor, drag: null };

test('bladeState: guardada sem o Corte armado, fora do jogo ou pausado', () => {
  assert.equal(bladeState({ ...idle, armed: false }), null);
  assert.equal(bladeState({ ...idle, playing: false }), null);
  assert.equal(bladeState({ ...idle, paused: true }), null);
});

test('bladeState: sem câmera, a lâmina segue o cursor ao armar o Corte', () => {
  const b = bladeState(idle);
  assert.deepEqual(b, { x: 400, y: 300, ang: -0.7, stage: 'point' });
});

test('bladeState: com câmera, só aparece ao apontar ou pinçar', () => {
  const hand = { gesture: 'point', tipX: 500, tipY: 200, ang: -1.2 };
  assert.deepEqual(bladeState({ ...idle, hand }), { x: 500, y: 200, ang: -1.2, stage: 'point' });
  assert.deepEqual(bladeState({ ...idle, hand: { ...hand, gesture: 'pinch' } }).stage, 'point');
  assert.equal(bladeState({ ...idle, hand: { ...hand, gesture: 'fist' } }), null);
  assert.equal(bladeState({ ...idle, hand: { ...hand, gesture: 'open' } }), null);
});

test('bladeState: arrastando, a lâmina vai para a ponta do traço com a direção dele', () => {
  const b = bladeState({ ...idle, drag: { tipX: 600, tipY: 100, ang: 0.5 } });
  assert.deepEqual(b, { x: 600, y: 100, ang: 0.5, stage: 'drag' });
  // o arraste tem prioridade sobre a mão parada
  const b2 = bladeState({ ...idle, hand: { gesture: 'point', tipX: 1, tipY: 1, ang: 0 }, drag: { tipX: 600, tipY: 100, ang: 0.5 } });
  assert.equal(b2.stage, 'drag');
});

test('strokeWidthK: 1× parado, cresce com o traço e trava em 1,9×', () => {
  assert.equal(strokeWidthK(0, 800), 1);
  assert.ok(strokeWidthK(100, 800) > 1 && strokeWidthK(100, 800) < 1.3);
  assert.ok(strokeWidthK(400, 800) > strokeWidthK(100, 800));
  assert.equal(strokeWidthK(10000, 800), 1.9);
  assert.equal(strokeWidthK(100, 0), 1); // sem dimensão de tela, não quebra
  assert.equal(strokeWidthK(-50, 800), 1);
});

test('impactFlash: clarão mínimo .35, cresce com cortes e traço, teto 1', () => {
  assert.equal(impactFlash(0, 0), .35);
  assert.ok(impactFlash(1, 0) > .35);
  assert.ok(impactFlash(3, .5) > impactFlash(1, .2));
  assert.equal(impactFlash(10, 1), 1);
  assert.equal(impactFlash(0, 0), .35);
});

test('fallbackCut: árvore cai, o resto estilhaça', () => {
  assert.equal(fallbackCut('tree'), 'topple');
  assert.equal(fallbackCut('building'), 'shatter');
  assert.equal(fallbackCut('wall'), 'shatter');
  assert.equal(fallbackCut('prop'), 'shatter');
  assert.equal(fallbackCut('hill'), 'shatter');
});

test('debrisForCut: coisa grande solta mais destroços', () => {
  assert.equal(debrisForCut(2), 6);
  assert.equal(debrisForCut(6), 6);
  assert.equal(debrisForCut(7), 10);
  assert.equal(debrisForCut(40), 10);
});
