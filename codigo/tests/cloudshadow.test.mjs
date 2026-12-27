// Sombras das nuvens sobre o terreno (item 24): manchas suaves e lentas no shader do chão.
// A fórmula vive em world/cloudshadow.js (JS) e em GLSL (o mesmo código); o teste confere
// que as duas são iguais e que o shader do chão realmente usa a sombra. Roda no Node: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CLOUD_GLSL, cloudShadowAt, cloudTime } from '../src/world/cloudshadow.js';

test('sombra da nuvem: entre 0 e 0,35, com manchas claras e escuras', () => {
  let min = 1, max = 0;
  for (let x = -500; x <= 500; x += 10) for (let z = -500; z <= 500; z += 10) {
    const v = cloudShadowAt(x, z, 100);
    assert.ok(v >= 0 && v <= 0.35, `sombra fora do intervalo: ${v}`);
    min = Math.min(min, v); max = Math.max(max, v);
  }
  assert.equal(min, 0, 'devia haver chão sem sombra');
  assert.ok(max > 0.3, 'devia haver sombra forte em algum lugar');
});

test('sombra da nuvem: move-se devagar com o tempo', () => {
  const a = cloudShadowAt(100, 100, 0), b = cloudShadowAt(100, 100, 60);
  assert.notEqual(a, b, 'a sombra devia ter andado em 60 s');
  // e devagar: em 1 s quase não muda
  assert.ok(Math.abs(cloudShadowAt(100, 100, 0) - cloudShadowAt(100, 100, 1)) < 0.02, 'a sombra anda rápido demais');
});

test('sombra da nuvem: é suave (pixels vizinhos quase iguais, sem borda dura)', () => {
  let worst = 0;
  for (let x = -500; x <= 500; x += 5) for (let z = -500; z <= 500; z += 5)
    worst = Math.max(worst, Math.abs(cloudShadowAt(x + 1, z, 10) - cloudShadowAt(x, z, 10)));
  assert.ok(worst < 0.03, `mancha com borda dura: ${worst}`);
});

test('JS e GLSL usam a mesma fórmula', () => {
  for (const num of ['0.021', '0.05', '0.017', '0.03', '0.011', '0.02', '0.4', '1.1', '0.35'])
    assert.ok(CLOUD_GLSL.includes(num), `GLSL sem o número ${num}`);
  const js = readFileSync(new URL('../src/world/cloudshadow.js', import.meta.url), 'utf8');
  const fn = js.slice(js.indexOf('export function cloudShadowAt'), js.indexOf('export const cloudTime'));
  for (const num of ['0.021', '0.05', '0.017', '0.03', '0.011', '0.02', '0.4', '1.1', '0.35'])
    assert.ok(fn.includes(num), `JS sem o número ${num}`);
});

test('sombra da nuvem: o padrão se repete a cada 628,32 s (o enrolamento não muda nada)', () => {
  for (const [x, z] of [[0, 0], [100, -200], [-350, 400]]) {
    const a = cloudShadowAt(x, z, 100), b = cloudShadowAt(x, z, 100 + 628.32);
    assert.ok(Math.abs(a - b) < 0.01, `padrão mudou depois de um período: ${a} vs ${b}`);
  }
});

test('fiação: o shader do chão aplica a sombra e o tempo avança por quadro', () => {
  const terrain = readFileSync(new URL('../src/world/terrain.js', import.meta.url), 'utf8');
  assert.ok(terrain.includes("import { CLOUD_GLSL, cloudTime } from './cloudshadow.js'"), 'terrain sem importar a sombra');
  assert.ok(terrain.includes('sh.uniforms.uCloudT = cloudTime'), 'uniform do tempo sem ligar');
  assert.ok(terrain.includes("varying vec3 vWP;' + CLOUD_GLSL +"), 'função GLSL fora do shader');
  assert.ok(terrain.includes('diffuseColor.rgb *= 1.0 - cloudShadow(vWP.xz, uCloudT);'), 'shader não escurece com a sombra');
  assert.ok(terrain.includes('export function updateTerrain(now)'), 'updateTerrain sem receber o tempo');
  assert.ok(terrain.includes('cloudTime.value = (now / 1000) % 628.32'), 'tempo da sombra sem avançar (e sem enrolar no período)');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes('updateTerrain(now)'), 'laço principal sem passar o tempo ao terreno');
  assert.equal(typeof cloudTime.value, 'number', 'cloudTime devia ser um uniform { value }');
});
