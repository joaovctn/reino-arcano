// Dragão: pairar parado sem entrada e sopro de fogo (world/mountlogic.js).
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BREATH_CD_MS, breathLabel, breathLeftMs, breathReady, inBreathCone,
  mountForwardInput, mountWantSpeed
} from '../src/world/mountlogic.js';

test('mountForwardInput: W, seta, joystick, mão — qualquer um vale; nada = parado', () => {
  assert.equal(mountForwardInput({}), false);
  assert.equal(mountForwardInput({ keyW: true }), true);
  assert.equal(mountForwardInput({ keyUp: true }), true);
  assert.equal(mountForwardInput({ touchF: 0.5 }), true);
  assert.equal(mountForwardInput({ touchF: 0.1 }), false); // zona morta do joystick
  assert.equal(mountForwardInput({ touchF: -0.5 }), false); // para trás não é para frente
  assert.equal(mountForwardInput({ handPoint: true }), true);
});

test('mountWantSpeed: sem entrada paira (0); pousando 4; voando 30; boost 48', () => {
  assert.equal(mountWantSpeed({ forward: false, landing: false, boost: false }), 0);
  assert.equal(mountWantSpeed({ forward: false, landing: true, boost: false }), 4);
  assert.equal(mountWantSpeed({ forward: true, landing: false, boost: false }), 30);
  assert.equal(mountWantSpeed({ forward: true, landing: false, boost: true }), 48);
  assert.equal(mountWantSpeed({ forward: true, landing: true, boost: true }), 4); // pouso manda
});

test('breathReady: 4 s de recarga', () => {
  assert.equal(breathReady(-Infinity, 0), true);
  assert.equal(breathReady(1000, 1000), false);
  assert.equal(breathReady(1000, 4999), false);
  assert.equal(breathReady(1000, 5000), true);
  assert.equal(BREATH_CD_MS, 4000);
});

test('breathLabel: pronto ou contagem em segundos', () => {
  assert.equal(breathLabel(-Infinity, 0), '🔥 Sopro pronto (U)');
  assert.equal(breathLabel(1000, 2000), '🔥 Sopro em 3s');
  assert.equal(breathLabel(1000, 5000), '🔥 Sopro pronto (U)');
  assert.equal(breathLeftMs(1000, 2000), 3000);
});

test('inBreathCone: à frente e abaixo pega; atrás, ao lado, acima ou longe não', () => {
  // boca em (0,10,0), voando para +z
  const hit = (x, y, z) => inBreathCone(0, 10, 0, 0, 1, x, y, z);
  assert.equal(hit(0, 5, 15), true); // à frente e abaixo
  assert.equal(hit(0, 10, 15), true); // à frente, na mesma altura
  assert.equal(hit(0, 0, 25), true); // no chão, à frente
  assert.equal(hit(0, 5, -10), false); // atrás
  assert.equal(hit(15, 5, 10), false); // ao lado (fora do cone)
  assert.equal(hit(0, 20, 15), false); // acima do dragão
  assert.equal(hit(0, 5, 40), false); // longe demais
  assert.equal(hit(0, 5, 1), true); // colado na boca
  assert.equal(hit(3, 5, 12), true); // perto da borda do cone, dentro
  assert.equal(hit(0, -35, 15), false); // muito abaixo (chão longe)
});

// Sopro de fogo (passe visual): o jato abre em cone, deixa rastro de
// queimadura no caminho e fumaça onde bate no chão — antes era uma linha
// fina de 21 pontos, quase invisível de cima do dragão.
import { readFileSync } from 'node:fs';
const mount = readFileSync(new URL('../src/world/mount.js', import.meta.url), 'utf8');
const breath = mount.slice(mount.indexOf('export function castDragonBreath'), mount.indexOf('export function updateMount'));

test('sopro de fogo: cone largo, brasas nas bordas, marcas de queimadura e fumaça', () => {
  assert.ok(breath.includes('const side = V(-f.z, 0, f.x)'), 'devia ter a lateral do cone');
  assert.ok(breath.includes('const t = i / 20, p = mouth.clone().lerp(ground, t), w = 1 + t * 5'), 'o jato devia abrir com a distância');
  assert.ok(breath.includes('fire(p, 3, w, 2.5, 3, .9)'), 'devia ter mais fogo por ponto, com o espalhamento do cone');
  assert.ok(breath.includes('fire(p.clone().addScaledVector(side, rv(w)), 1, 1, 2, 2.5, .8)'), 'devia ter brasas nas bordas do cone');
  assert.ok(breath.includes('mark(p, 1.6, 2)'), 'devia deixar marcas de queimadura no caminho');
  assert.ok(breath.includes('smoke(ground.clone().add(V(0, 2, 0)), 8, 4, 4, 5, .12)'), 'devia ter fumaça onde o jato bate no chão');
  assert.ok(breath.includes('igniteArea(ground, 10, 8)'), 'devia incendiar uma área maior no impacto');
});
