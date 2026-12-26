import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { STRIDE, clipFor, landDip, rollAngle, stepGait, tuck, wrap } from '../src/fx/gait_calc.js';
const run = (o, n = 90, g = {}) => { for (let i = 0; i < n; i++) stepGait(g, { aim: 0, fight: false, dt: 1 / 60, vx: 0, vz: 0, ...o }); return g; }, near = (a, b, e = .06) => assert.ok(Math.abs(wrap(a - b)) < e, `${a} ≠ ${b}`);
test('fora de luta o corpo vira para onde anda', () => { near(run({ vx: 9 }).face, Math.PI / 2); near(run({ vz: -9 }).face, Math.PI); assert.ok(run({ vz: -9 }).rate > 0, 'anda de frente, não de ré'); });
test('em luta o peito encara a mira e as pernas vão para o lado', () => { const g = run({ vx: 6, fight: true }); near(g.face, 0); assert.ok(g.legs > 1.2 && g.legs <= 1.32); assert.ok(g.rate > 0); });
test('recuando em luta: anda de ré, sem dar as costas', () => { const g = run({ vz: -6, fight: true }); near(g.face, 0); assert.ok(Math.abs(g.legs) < .05); assert.ok(g.rate < 0); });
test('parado, girar a câmera não gira o herói; ao lutar ele encara na hora', () => { const g = run({ vx: 0 }, 5); run({ aim: 2 }, 60, g); near(g.face, 0); run({ aim: 2, fight: true }, 20, g); near(g.face, 2); });
test('a passada acompanha o chão: até 9 m/s o pé não patina', () => {
  for (const v of [1, 1.5, 2, 2.5, 5, 7, 9]) { const c = clipFor(v), foot = STRIDE[c.clip] * c.rate; assert.ok(Math.abs(foot - v) / v < .03 || v > 2 && v < 3.7, `${v} m/s: pé a ${foot.toFixed(2)}`); }
  assert.equal(clipFor(0).clip, 'idle'); assert.equal(clipFor(14).clip, 'run'); assert.ok(clipFor(30).rate <= 1.55);
});
test('andar e correr têm folga: a animação não fica trocando no limite', () => { const lim = [...Array(400)].map((_, i) => i / 50).find(v => clipFor(v).clip === 'run'); assert.equal(clipFor(lim - .1, 'walk').clip, 'walk'); assert.equal(clipFor(lim - .1, 'run').clip, 'run'); });
test('inclinação tem limite e zera parado', () => { const g = run({ vz: 14 }); assert.ok(g.lean > .05 && g.lean <= .26); run({}, 200, g); assert.ok(Math.abs(g.lean) < .01 && Math.abs(g.roll) < .01); });
test('rolamento dá uma volta inteira e o pouso volta ao normal', () => { assert.equal(rollAngle(0), 0); assert.ok(Math.abs(rollAngle(1) - Math.PI * 2) < 1e-9); assert.ok(tuck(.5) === 1 && tuck(0) === 0 && tuck(1) < .01); assert.equal(landDip(1, 1), 0); assert.ok(landDip(.09, 1) > .9); });
test('o céu não tem mais discos nem aros de lente', () => { const r = f => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8'); assert.doesNotMatch(r('core/postfx.js'), /hexT|ringT/); assert.doesNotMatch(r('world/life.js'), /TEX\.cloud/); assert.match(r('core/engine.js'), /cCover/); assert.doesNotMatch(r('fx/visphys38.js'), /auroraGroup/); });
test('shader das casas: nenhum comentário de linha no meio do código', () => { const s = fs.readFileSync(new URL('../src/core/assets3d.js', import.meta.url), 'utf8'), a = s.indexOf('function weather(sh)'), body = s.slice(a, s.indexOf('// Qual versão do modelo desenhar', a)); for (const l of body.split('\n')) { const i = l.indexOf('//'); if (i >= 0) assert.doesNotMatch(l.slice(i), /;/, l.slice(i, i + 80)); } });
test('modelo compactado não é cortado ao ganhar tamanho', () => { // inteiros de -1 a 1 precisam virar número comum ANTES da matriz
  const s = fs.readFileSync(new URL('../src/core/assets3d.js', import.meta.url), 'utf8'), a = s.indexOf('export function bakeWorld'), body = s.slice(a, s.indexOf('\n}\n', a) + 2).replace('export ', ''), THREE = { BufferAttribute: class { constructor(array, itemSize) { this.array = array; this.itemSize = itemSize; } } }, bake = new Function('THREE', body + '; return bakeWorld;')(THREE);
  const raw = { array: new Int16Array([32767, -32767, 0]), itemSize: 3, count: 1, getX: () => 1, getY: () => -1, getZ: () => 0 }, g = { attributes: { position: raw }, setAttribute(k, v) { this.attributes[k] = v; }, applyMatrix4() { this.seen = this.attributes.position.array; }, computeBoundingBox() {}, computeBoundingSphere() {} };
  const out = bake({ geometry: { clone: () => g }, matrixWorld: {} }); assert.ok(out.seen instanceof Float32Array); assert.deepEqual([...out.seen], [1, -1, 0]); assert.equal((s.match(/geometry\.clone\(\);\s*g\.applyMatrix4/g) || []).length, 0);
});
