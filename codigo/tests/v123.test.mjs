import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const src = p => readFileSync(new URL('../src/' + p, import.meta.url), 'utf8'), spells = src('magic/spells.js');
const body = (s, n) => s.slice(s.indexOf(`export function ${n}(`)).split('\n}\n')[0];
test('a esquiva do mago vai para onde ele corre, e não para trás', () => { const d = body(spells, 'dash'); assert.match(d, /player\.wish/); assert.match(d, /startRoll\(f\.x, f\.z\)/); assert.ok(!/negate\(\)/.test(d)); });
test('cada poder repetido saiu, e só um buraco negro ficou', () => {
  for (const f of ['castPillar', 'castRockfall', 'castSpikes']) assert.ok(!spells.includes('function ' + f + '('), f);
  assert.ok(!src('magic/alts.js').includes('castBlackHole')); assert.ok(!src('world/grand35.js').includes('function castDomainExpansion')); assert.ok(!src('world/chaos39.js').includes('function castKatamari'));
  assert.match(src('world/chaos39.js'), /getExtraHotbarIds\(\) \{ return \[\]; \}/); assert.match(spells, /case 'singularity'|id: 'singularity'|'singularity'/);
});
test('quem gastou ponto nas magias que saíram recebe de volta', () => {
  const g = src('meta/grimoire.js'), f = new Function(g.slice(g.indexOf('const GONE'), g.indexOf('if (refundGone(meta.lvl))')).replace('export ', '') + 'return refundGone;')();
  const l = { points: 1, spells: ['meteor', 'pillar', 'rockfall', 'blackhole'], evo: ['meteor1', 'spikes1', 'spikes2'], alt: { quake: 'blackhole', ice: 'icewall' } };
  assert.equal(f(l), 7); assert.deepEqual(l, { points: 8, spells: ['meteor'], evo: ['meteor1'], alt: { ice: 'icewall' } }); assert.equal(f(l), 0);
});
test('carregar não começa na recarga, sem mana, trancada nem no que não ganha força', () => { const b = body(spells, 'beginCharge'); assert.match(b, /CHARGEABLE\.includes\(id\) \|\| online\.on && !canHold\(id\)/); assert.match(b, /!ready\(id\) \|\| isLocked\(id\) \|\| stats\.mp < costOf\(id\)/); });
