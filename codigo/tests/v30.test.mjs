import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { godRayStrength, cloudShadowAlpha, flowerPalette, heightToNormalRGB, aerialColor, postFxPreset } from '../src/fx/graphics30calc.js';

test('v30.0 #1 God Rays: brilham olhando para o sol baixo e somem de noite ou na chuva', () => {
  const sunny = godRayStrength(0.35, 0.92, 0);
  const night = godRayStrength(-0.2, 0.95, 0);
  const away = godRayStrength(0.35, -0.5, 0);
  const rainy = godRayStrength(0.35, 0.92, 0.9);
  assert.ok(sunny > 0.5);
  assert.equal(night, 0);
  assert.equal(away, 0);
  assert.equal(rainy, 0);
});

test('v30.0 #4 Sombras de nuvens: suaves de dia, zeram de noite', () => {
  assert.ok(cloudShadowAlpha(1, 0) > 0.15);
  assert.equal(cloudShadowAlpha(0, 0), 0);
  assert.ok(cloudShadowAlpha(1, 0.9) < cloudShadowAlpha(1, 0));
});

test('v30.0 #6 Flores e #7 Normal Maps procedurais', () => {
  assert.equal(flowerPalette(0).length, 5);
  const flat = heightToNormalRGB(0.5, 0.5, 0.5, 0.5, 2);
  assert.deepEqual(flat, [128, 128, 255]); // superfície plana aponta para +Z
  const sloped = heightToNormalRGB(0.0, 1.0, 0.5, 0.5, 2);
  assert.ok(sloped[0] < 128); // inclinado em X
});

test('v30.0 #8 Perspectiva atmosférica e #10 Pós-processamento configurável', () => {
  const dayA = aerialColor(1, 0);
  const nightA = aerialColor(0, 0);
  assert.ok(dayA[2] > dayA[0]); // horizonte azulado de dia
  assert.ok(nightA[2] < dayA[2]);

  const cin = postFxPreset('cinema', 1, 0, 0);
  const soft = postFxPreset('soft', 1, 0, 0);
  const off = postFxPreset('off', 1, 0, 0);
  assert.ok(cin.vig > soft.vig && soft.vig > off.vig);
  assert.equal(off.bloomStr, 0);
});

test('v30.0 integração: outline, água estilizada, calor, normal maps e perspectiva atmosférica ligados', () => {
  const engine = fs.readFileSync(new URL('../src/core/engine.js', import.meta.url), 'utf8');
  const water = fs.readFileSync(new URL('../src/world/water.js', import.meta.url), 'utf8');
  const mats = fs.readFileSync(new URL('../src/core/materials.js', import.meta.url), 'utf8');
  const rig = fs.readFileSync(new URL('../src/enemies/rig.js', import.meta.url), 'utf8');
  assert.match(engine, /aerialTint/);
  assert.match(engine, /heat\.w/);
  assert.match(water, /shallow/);
  assert.match(mats, /normalFromTex/);
  assert.match(rig, /addOutline/);
});
