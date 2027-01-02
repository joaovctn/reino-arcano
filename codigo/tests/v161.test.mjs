import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HEAT, heatColor, heatGlow, heatHit, heatNow } from '../src/online/marks_calc.js';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('v161: o calor da armadura do Guerreiro usa a mesma conta da Vingança do servidor', () => {
  const srv = read('api/src/ReinoArcano.Api/World/Zone.Sign.cs'), m = srv.match(/VengeGain = ([\d.]+), VengeMin = ([\d.]+), VengeKeep = ([\d.]+)/);
  assert.deepEqual([HEAT.gain, HEAT.min, HEAT.keep], [+m[1], +m[2], +m[3]]);
  let h = { v: 0, at: 0 }; h = heatHit(h, 100, 1000, 5); assert.equal(h.v, .25); h = heatHit(h, 100, 1000, 6); assert.equal(h.v, .5); h = heatHit(h, 900, 1000, 7); assert.equal(h.v, 1); // não passa de 1
  assert.equal(heatNow(h, 16.9), 1); assert.equal(heatNow(h, 17.1), 0); // 10 s sem apanhar: esfria de uma vez, como no servidor
  assert.equal(heatHit(h, 100, 1000, 30).v, .25); // depois de esfriar, recomeça do zero
});
test('v161: a brasa vai do vermelho escuro ao quase branco e dá um salto quando a Vingança arma', () => {
  assert.equal(heatGlow(0), 0); assert.ok(heatGlow(.1) > 0); assert.ok(heatGlow(.25) - heatGlow(.24) > .2); assert.ok(heatGlow(1) <= 1);
  const c0 = heatColor(0), c5 = heatColor(.5), c1 = heatColor(1); assert.ok(c0[0] > c0[1] * 5); assert.ok(c5[1] > c0[1] && c1[1] > c5[1] && c1[2] > c5[2]); // o verde e o azul sobem: esquenta
});
test('v161: os desenhos do Guerreiro estão ligados nos avisos certos', () => {
  const w = read('src/online/world.js'), m = read('src/online/class_marks.js');
  assert.match(w, /else if \(k === 'hurt'\) \{ marksHurt\(a\);/); assert.match(w, /marksEvent\(k, a, b, c, by, ev\[5\], others, mobs\)/); assert.match(w, /marksFrame\(dt\)/);
  assert.match(m, /if \(a === 'venge'\) \{[^\n]*vent\(me\(\), true\)/); assert.match(m, /else if \(a === 'cover'\)[^\n]*dome\(/); assert.match(m, /else if \(a === 'covered'\) dome\(me\(\)\)/);
  { const fc = read('src/online/feel_calc.js'); for (const id of ['terremoto', 'esmagar', 'investida']) assert.match(fc, new RegExp(id + ": \\{ color: '#[0-9a-f]{6}', decal: '(crack|)'")); } // v173: o chão que racha nas sequências do Guerreiro passou para feel.js (feelChain), com as 12 sequências
  assert.match(m, /if \(st\.ember && st\.ember\.root !== b\?\.Spine2\)/); // herói trocou de corpo: a brasa é refeita
  assert.match(m, /if \(online\.me\?\.cls === 'warrior'\) heat = heatHit/); // as outras classes não esquentam
});
