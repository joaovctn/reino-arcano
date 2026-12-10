import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { rewindProgress, singularityForce, steerTornadoVel } from '../src/magic/rewind33calc.js';

test('v33.0 Voltar no Tempo (Rewind): curva suave 0..1 e hooks no terreno/objetos', () => {
  assert.equal(rewindProgress(0, 1.8), 0);
  assert.equal(rewindProgress(0.9, 1.8), 0.5);
  assert.equal(rewindProgress(2.5, 1.8), 1);

  const terrain = fs.readFileSync(new URL('../src/world/terrain.js', import.meta.url), 'utf8');
  const things = fs.readFileSync(new URL('../src/world/things.js', import.meta.url), 'utf8');
  const qb = fs.readFileSync(new URL('../src/ui/quickbar.js', import.meta.url), 'utf8');
  assert.match(terrain, /export function healTerrain/);
  assert.match(things, /export function restoreThing/);
  assert.match(qb, /id: 'rewind'/);
  assert.match(qb, /id: 'singularity'/);
});

test('v33.0 Singularidade: gravidade radial + espiral mais forte perto do núcleo', () => {
  const nearF = singularityForce(4, 34);
  const farF = singularityForce(28, 34);
  const outF = singularityForce(40, 34);
  assert.ok(nearF.pull > farF.pull && farF.pull > 0);
  assert.ok(nearF.swirl > farF.swirl);
  assert.equal(outF.pull, 0);

  const alts = fs.readFileSync(new URL('../src/magic/alts.js', import.meta.url), 'utf8');
  assert.match(alts, /diskMat/);
  assert.match(alts, /applyVortex\(h\.p/);
  assert.match(alts, /carve\(\[\{ x: gp\.x/);
});

test('v33.0 Tornado guiado pela mira: curva velocidade em direção ao alvo', () => {
  const v = steerTornadoVel(0, 0, 0, 0, 20, 0, 13, 0.25);
  assert.ok(v.x > 5 && Math.abs(v.z) < 0.01);
  const spells = fs.readFileSync(new URL('../src/magic/spells.js', import.meta.url), 'utf8');
  assert.match(spells, /steerTornadoVel/);
  assert.match(spells, /applyBlast\(t\.pos/);
});
