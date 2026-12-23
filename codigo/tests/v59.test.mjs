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

  const dn = read('../src/core/daynight.js');
  assert.match(dn, /1\.55, day\.night/);
  assert.match(dn, /1\.35, day\.night/);
  assert.match(read('../src/player.js'), /day\.night \* 6\.5/);

  assert.match(read('../src/config.js'), /VERSION = 'v\d+\.\d+'/);
  assert.match(read('../public/sw.js'), /CACHE = 'reino-v10\d+'/);
});
