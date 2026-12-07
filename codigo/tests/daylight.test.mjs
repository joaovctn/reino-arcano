// Luz do dia (polimento final): os números do ciclo dia/noite em funções puras.
// Roda no Node: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayFactor, duskFactor, exposureFor, fogDensityFor, fogSunAmount, sunIntensity, tintFor } from '../src/core/daylight.js';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `esperava ${b}, veio ${a}`);

test('dayFactor: 0 de noite, 1 de dia, transição suave no meio', () => {
  near(dayFactor(-1), 0);
  near(dayFactor(1), 1);
  near(dayFactor(-.12), 0);
  near(dayFactor(.18), 1);
  const mid = dayFactor(.03);
  assert.ok(mid > 0 && mid < 1, 'o meio da transição é parcial: ' + mid);
  assert.ok(dayFactor(.1) > dayFactor(0) && dayFactor(0) > dayFactor(-.1), 'cresce com a altura do sol');
});

test('duskFactor: só perto do horizonte, zero ao meio-dia e à meia-noite', () => {
  near(duskFactor(1, 1), 0);
  near(duskFactor(-1, 0), 0);
  near(duskFactor(0, 1), 1); // sol no horizonte, dia claro: entardecer cheio
  near(duskFactor(0, 0), 0); // sol no horizonte, mas noite: sem entardecer
  assert.ok(duskFactor(.15, 1) > duskFactor(.25, 1), 'cai ao subir');
});

test('sunIntensity: sol forte ao meio-dia, lua fraca à meia-noite', () => {
  near(sunIntensity(1), 3.6);
  near(sunIntensity(-1), .5);
  near(sunIntensity(-.05), 0); // transição: o sol se põe antes de virar lua
  assert.ok(sunIntensity(.5) > sunIntensity(.1), 'sobe com o sol');
});

test('exposureFor: noite 0,95, dia 0,70 — meio-dia mais claro que antes (vídeo)', () => {
  near(exposureFor(0), .95);
  near(exposureFor(1), .70);
  near(exposureFor(.5), .825);
});

test('fogDensityFor e fogSunAmount: névoa rala de dia, dourada contra o sol', () => {
  near(fogDensityFor(0), .0019);
  near(fogDensityFor(1), .0011);
  near(fogSunAmount(-1, 0, 0), 0); // de noite nada
  near(fogSunAmount(1, 1, 0), .35); // meio-dia: suave
  near(fogSunAmount(0, 1, 1), 1.45); // entardecer: forte
});

test('tintFor: noite azulada, dia neutro, entardecer dourado', () => {
  assert.deepEqual(tintFor(0, 0), [.9, .96, 1.12]);
  assert.deepEqual(tintFor(1, 0), [1.02, 1, .97]);
  const dusk = tintFor(1, 1);
  assert.ok(dusk[0] > 1.02 && dusk[2] < .97, 'o entardecer empurra para o dourado: ' + dusk);
});
