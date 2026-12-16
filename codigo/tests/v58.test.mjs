import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { biomePbrPreset } from '../src/core/assets3d_calc.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v58.0 Onda 2: Direcao de arte dark fantasy (terreno organico, reboco envelhecido) e Sombras de Contato 3D', () => {
  const cs = read('../src/world/contact_shadows.js');
  assert.match(cs, /export function createContactShadow/);
  assert.match(cs, /export function updateContactShadowHeight/);
  assert.match(cs, /__keepVisible = true/);

  const pl = read('../src/player.js');
  assert.match(pl, /createContactShadow/);
  assert.match(pl, /updateContactShadowHeight/);

  const en = read('../src/enemies/enemies.js');
  assert.match(en, /createContactShadow/);

  const npcs = read('../src/world/town_npcs.js');
  assert.match(npcs, /createContactShadow/);

  const terr = read('../src/world/terrain.js');
  assert.match(terr, /patchSoil/);
  assert.match(terr, /smoothstep\(0\.2, 0\.85, -macroG\)/);

  const mats = read('../src/core/materials.js');
  assert.match(mats, /plaster:.*#cbc0ac/);

  const val = biomePbrPreset('valdoria');
  assert.notEqual(val.foliageTint, '#ffffff');
  assert.match(read('../src/config.js'), /VERSION = 'v5\d+\.\d+'/);
  assert.match(read('../public/sw.js'), /CACHE = 'reino-v\d+'/);
});
