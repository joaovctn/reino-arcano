// Reações de terra (Terremoto, golem). As três magias próprias (Pilar, Chuva de Pedras, Espinhos) saíram na v123.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('as reações de terra existem e a lama atrasa o inimigo', () => {
  const reactions = src('magic/reactions.js'), elements = src('magic/elements.js'), enemies = src('enemies/enemies.js');
  assert.ok(reactions.includes("if (e.burnT > 0) return { kind: 'magma', dmg: 6, steam: 4 };"), 'falta a reação MAGMA');
  assert.ok(reactions.includes("if (e.wet > 0) return { kind: 'mud', mud: 4 };"), 'falta a reação LAMA');
  assert.ok(elements.includes("} else if (r.kind === 'mud') { // terra em molhado: lama atrasa o inimigo por 4 s"), 'a lama não é aplicada');
  assert.ok(elements.includes("} else if (r.kind === 'magma') { // terra em queimando: a pedra pega fogo por dentro"), 'o magma não é aplicado');
  assert.ok(enemies.includes('mudT: 0,'), 'falta o campo mudT no inimigo');
  assert.ok(enemies.includes('* (e.mudT > 0 ? .45 : 1)'), 'a lama não atrasa a velocidade do inimigo');
});
