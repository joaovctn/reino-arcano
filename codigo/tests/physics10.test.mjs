// Testes das 10 melhorias de física (v28.2): cálculos puros + fiação no jogo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buoyancyForce, debrisHitDamage, fallImpact, knockArcVy,
  playerAccel, slopeSlide, splashPower, thermalLift, treeCrushDamage,
  wallSlamDamage, windVector
} from '../src/fx/physicscalc.js';

test('#3 playerAccel: inércia responde mais rápido na terra do que no gelo', () => {
  const ground = playerAccel(0, 10, 0.1, 13);
  const ice = playerAccel(0, 10, 0.1, 2.6);
  assert.ok(ground > ice && ice > 0 && ground < 10);
});

test('#3 slopeSlide: encosta suave não escorrega; encosta íngreme empurra morro abaixo', () => {
  assert.equal(slopeSlide(0.2, 0.1).sliding, false);
  const s = slopeSlide(1.4, 0);
  assert.equal(s.sliding, true);
  assert.ok(s.x < 0, 'deve deslizar na direção contrária ao gradiente positivo');
});

test('#3 fallImpact: pulo baixo não gera impacto; queda forte gera entre 0 e 1', () => {
  assert.equal(fallImpact(-5), 0);
  assert.ok(fallImpact(-18) > 0 && fallImpact(-18) <= 1);
});

test('#4 thermalLift: planar sobre fogo levanta o mago; longe do fogo dá 0', () => {
  const src = [{ x: 10, y: 0, z: 10, r: 10, strength: 13 }];
  assert.ok(thermalLift(10, 10, 6, src) > 5);
  assert.equal(thermalLift(80, 80, 6, src), 0);
});

test('#5 buoyancyForce: madeira submersa recebe empuxo para cima e arrasto', () => {
  assert.equal(buoyancyForce(5, 0, 0.5, 0).fy, 0);
  const b = buoyancyForce(-0.5, 0, 0.5, -4);
  assert.ok(b.fy > 24 && b.drag > 0 && b.submerged === 1);
});

test('#8 splashPower: queda forte gera respingo e onda proporcionais ao peso', () => {
  assert.equal(splashPower(1, -1).count, 0);
  const light = splashPower(1, -12), heavy = splashPower(4, -20);
  assert.ok(heavy.count > light.count && heavy.push > light.push);
});

test('#9 windVector: tempestade e nevasca aumentam a força do vento', () => {
  const calm = windVector(10, 0, 0, 0), storm = windVector(10, 1, 0, 1);
  assert.ok(storm.strength > calm.strength * 2);
});

test('#2 knockArcVy & wallSlamDamage: arremesso forte lança no ar e batida na parede dá dano', () => {
  assert.equal(knockArcVy(2, 1), 0);
  assert.ok(knockArcVy(16, 1) > knockArcVy(16, 3));
  assert.equal(wallSlamDamage(5), 0);
  assert.ok(wallSlamDamage(15) > 0);
});

test('#1 debrisHitDamage & #6 treeCrushDamage: destroço rápido e árvore tombando causam dano', () => {
  assert.equal(debrisHitDamage(4, 1), 0);
  assert.ok(debrisHitDamage(16, 1.5) > 5);
  assert.ok(treeCrushDamage(12) > treeCrushDamage(4));
});

test('fiação das 10 físicas: physics.js, spells.js, enemies.js, destruction.js, player.js', () => {
  const phys = readFileSync(new URL('../src/fx/physics.js', import.meta.url), 'utf8');
  const spells = readFileSync(new URL('../src/magic/spells.js', import.meta.url), 'utf8');
  const enemies = readFileSync(new URL('../src/enemies/enemies.js', import.meta.url), 'utf8');
  const destr = readFileSync(new URL('../src/fx/destruction.js', import.meta.url), 'utf8');
  const player = readFileSync(new URL('../src/player.js', import.meta.url), 'utf8');
  assert.ok(phys.includes('export function applyBlast(') && phys.includes('export function applyVortex(') && phys.includes('export function waterSplash('));
  assert.ok(spells.includes('applyBlast(') && spells.includes('applyVortex('));
  assert.ok(enemies.includes('knockArcVy(') && enemies.includes('wallSlamDamage('));
  assert.ok(destr.includes('treeCrushDamage(') && destr.includes("buoyant: kind === 'tree'"));
  assert.ok(player.includes('playerAccel(') && player.includes('slopeSlide(') && player.includes('thermalLift('));
});
