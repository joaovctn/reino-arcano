import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { GLIDE_CLOAK, GLIDE_S, ISLES, UPDRAFTS, SKY_BRIDGES } from '../src/world/sky_isles_calc.js';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8'), cs = read('api/src/ReinoArcano.Api/World/WorldData.Ruins.cs'), ruins = read('src/online/ruins.js'), alley = read('src/online/alley.js');
test('o tempo de voo do desenho é o mesmo que o servidor aceita', () => { assert.equal(+cs.match(/GlideS = (\d+)/)[1], GLIDE_S); assert.equal(+cs.match(/WindCloak = (\d+)/)[1], GLIDE_CLOAK); });
test('as ilhotas sem ponte estão ao alcance do manto', () => {
  const linked = new Set(SKY_BRIDGES.flat()); ISLES.forEach(([x, z, r, y], i) => { if (linked.has(i)) return; const ok = ISLES.some(([a, b, q, h], k) => { if (k === i || !linked.has(k)) return false; const gap = Math.hypot(a - x, b - z) - q - r; return gap / 15.5 < GLIDE_S && h - gap / 15.5 * 1.7 > y - 2.4; }); assert.ok(ok, 'ilhota ' + i); });
  for (const [x, z, r, top] of UPDRAFTS) assert.ok(ISLES.every(([a, b, q]) => Math.hypot(a - x, b - z) > q + r * .3) && top > 320);
});
test('cada enigma do servidor tem lugar, texto e resposta coerente', () => {
  for (const [, id] of cs.matchAll(/new\("([a-z]+)", "[^"]+", "[^"]+", -?\d+, -?\d+, "/g)) { assert.match(ruins, new RegExp(`\\n  ${id}: \\[`), id); assert.ok(ruins.includes(`${id}: mk`), id); }
  // as estátuas: norte 0, leste 1, sul 2, oeste 3
  const a = JSON.parse(cs.match(/"estatuas".*?(\[[\d, ]+\])/)[1]); const [rei, viuva, ferreiro, crianca] = a; assert.equal(rei, 2); assert.equal(viuva, 3); assert.equal(ferreiro, (viuva + 2) % 4); assert.equal(crianca, 0);
});
test('todo troféu do servidor tem escultura e nome na Alameda', () => { for (const id of cs.match(/Trophies = \[(.*?)\]/)[1].match(/[a-z]+/g)) { assert.match(alley, new RegExp(`\\b${id}: g =>`), id); assert.match(alley, new RegExp(`\\b${id}: \\['`), id); } });
