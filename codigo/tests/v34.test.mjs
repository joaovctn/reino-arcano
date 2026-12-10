import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stepFov, lensStrengthFor, aimRuneFor, orbitPoint } from '../src/fx/cinema34calc.js';

test('v34.0 FOV punch volta suavemente para 70 graus', () => {
  const s1 = stepFov(70, 78, 70, 0.05);
  assert.ok(s1.fov > 70 && s1.target < 78);
  const s2 = stepFov(s1.fov, s1.target, 70, 1.0);
  assert.ok(Math.abs(s2.fov - 70) < 1);
});

test('v34.0 Lente gravitacional da Singularidade escala com distância e vida', () => {
  assert.ok(lensStrengthFor(20, 3.0, 4.4) > 0.7);
  assert.equal(lensStrengthFor(20, 0, 4.4), 0);
  assert.equal(lensStrengthFor(200, 3.0, 4.4), 0);
});

test('v34.0 Círculo rúnico na mira e órbita de destroços na Singularidade', () => {
  assert.equal(aimRuneFor('meteor').radius, 9);
  assert.equal(aimRuneFor('singularity').radius, 12);
  const p = orbitPoint(10, 5, 20, 0, 6, 2);
  assert.deepEqual(p, { x: 16, y: 7, z: 20 });
});

test('v34.0 integração: lente gravitacional, speedLines, fenda do corte e crateras fumegantes ligados', () => {
  const engine = fs.readFileSync(new URL('../src/core/engine.js', import.meta.url), 'utf8');
  const alts = fs.readFileSync(new URL('../src/magic/alts.js', import.meta.url), 'utf8');
  const spells = fs.readFileSync(new URL('../src/magic/spells.js', import.meta.url), 'utf8');
  assert.match(engine, /einstein/);
  assert.match(engine, /speedLines/);
  assert.match(alts, /setGravityLens/);
  assert.match(alts, /orbitPoint/);
  assert.match(spells, /spawnSlashFissure/);
  assert.match(spells, /registerSmokingCrater/);
});
