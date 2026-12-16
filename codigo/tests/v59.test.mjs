import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v59.0 Onda 3: Limpeza total do HUD (Toast abaixo do Unit Frame, Banner compacto e Combo sem colisao)', () => {
  const css = read('../src/style.css');
  assert.match(css, /v59\.0 Onda 3/);
  assert.match(css, /#toast\{top:88px/);
  assert.match(css, /#banner\{top:62px;left:50%/);
  assert.match(css, /#combo\{top:164px;left:12px/);

  assert.match(read('../src/config.js'), /VERSION = 'v59\.0'/);
  assert.match(read('../public/sw.js'), /CACHE = 'reino-v101'/);
});
