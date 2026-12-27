import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8'), srv = read('api/src/ReinoArcano.Api/World/WorldData.Talents.cs');
test('toda especialização tem desenho e cor', () => { const ids = [...srv.matchAll(/new\("(\w+)", "(warrior|archer|mage|dark_mage)"/g)].map(m => m[1]), fx = read('src/online/spec_fx.js'); assert.equal(ids.length, 8); for (const id of ids) { assert.match(fx, new RegExp(`\\n  ${id}\\(g\\)`)); assert.match(fx, new RegExp(`${id}: '#`)); } });
test('os pontos obrigam a escolher: não dá para encher os três ramos', () => { const max = [...srv.matchAll(/new\("\w+", "(?:furia|ferro|astucia)".*?, (\d+), \d+\)/g)].reduce((a, m) => a + +m[1], 0); assert.ok(max > 70, String(max)); });
test('o mapa grande troca para o das ilhas lá em cima', () => assert.match(read('src/ui/bigmap.js'), /if \(inSky\(player\.x\)\) \{ drawSky\(\)/));
