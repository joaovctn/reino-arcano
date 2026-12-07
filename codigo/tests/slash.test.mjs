// Corte dimensional (polimento final): as regras puras do traço e a fiação do brilho.
// Roda no Node: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isPerfectCut, slashK } from '../src/magic/slashcalc.js';

test('isPerfectCut: traço com 60% da largura em até 300 ms', () => {
  assert.equal(isPerfectCut(600, 1000, 300), true); // no limite: perfeito
  assert.equal(isPerfectCut(601, 1000, 299), true);
  assert.equal(isPerfectCut(599, 1000, 300), false); // curto demais
  assert.equal(isPerfectCut(600, 1000, 301), false); // lento demais
  assert.equal(isPerfectCut(0, 1000, 0), false);
  assert.equal(isPerfectCut(1000, 1000, 0), true);
});

test('slashK: piso 0,25, traço longo e cortes somam, teto 1', () => {
  assert.equal(slashK(0, 0), 0.25); // qualquer corte tem alguma encenação
  assert.equal(slashK(0, 1), 0.45); // cada corte soma 0,2
  assert.equal(slashK(0, 2), 0.65);
  assert.equal(slashK(0.5, 0), 0.7); // meio traço: 0,25 + 0,45
  assert.equal(slashK(1, 0), 1); // traço de tela cheia: 0,25 + 0,9 passa de 1
  assert.equal(slashK(0, 5), 1); // muitos cortes também batem no teto
  assert.equal(slashK(0.5, 2), 1); // 0,25 + 0,45 + 0,4 passa de 1
});

// Fiação: o traço volta a ter miolo branco com halo, o corte explode em luz e as
// regras puras são usadas onde antes estava a conta inline.
const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
test('hud.js: o traço do gesto tem miolo branco e halo', () => {
  const hud = src('ui/hud.js');
  assert.ok(hud.includes("line(trail, 1.6, '#fff')"), 'o miolo branco devia voltar');
  assert.ok(!hud.includes("// cor do corte (Visual do mago) line(trail, 1.6, '#fff');"), 'o miolo não devia continuar comentado');
  assert.ok(hud.includes("g2d.shadowColor = '#f59e0b'; g2d.shadowBlur = 18;"), 'o traço devia ter halo dourado');
});

test('spells.js: o corte ganha clarão e faíscas no ponto médio', () => {
  const spells = src('magic/spells.js');
  assert.ok(spells.includes("flashLight(hitP, '#ffd97a', 900, .25)"), 'o corte devia dar um clarão no ponto médio');
  assert.ok(spells.includes('sparks(hitP, 24, SPARK, 12)'), 'o corte devia soltar faíscas');
  assert.ok(spells.includes('slashK(Math.hypot(b.x - a.x, b.y - a.y) / Math.max(innerWidth, innerHeight), cuts)'), 'a encenação devia usar o slashK');
  assert.ok(!spells.includes('k = Math.min(1, .25 + len * .9 + cuts * .2)'), 'a conta inline antiga não devia restar');
});

test('power.js: o golpe perfeito usa a regra pura', () => {
  const power = src('magic/power.js');
  assert.ok(power.includes('if (!isPerfectCut(len, innerWidth, ms)) return false;'), 'o perfeito devia usar o isPerfectCut');
  assert.ok(!power.includes('len < innerWidth * .6 || ms > 300'), 'a conta inline antiga não devia restar');
});
