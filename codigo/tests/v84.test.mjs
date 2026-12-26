// v84: cada reação do servidor tem desenho, cada criatura do online tem história, e o tempo é o do servidor
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8'), W = 'api/src/ReinoArcano.Api/World/';
test('toda reação tem um desenho próprio e elementos conhecidos', () => {
  const src = read('src/online/react.js'), rows = [...read(W + 'WorldData.React.cs').matchAll(/new\("(\w+)", "(\w+)", "(\w+)", "[^"]+", "(golpe|area|prende|lento|cura)"/g)]; assert.equal(rows.length, 16);
  const pairs = new Set(); for (const [, id, a, b] of rows) { assert.match(src, new RegExp(`\\n  ${id}: p =>`), id); for (const e of [a, b]) assert.match(src, new RegExp(`${e}: \\['`), e); const k = [a, b].sort().join(); assert.ok(!pairs.has(k), 'par repetido ' + k); pairs.add(k); }
});
test('toda espécie do mundo online tem três trechos de história', () => {
  const src = read('src/online/bestiary.js'), cs = read(W + 'WorldData.cs') + read(W + 'WorldData.Frost.cs') + read(W + 'WorldData.Swamp.cs').replace(/DeepMobs =>[^\n]*/, ''), ids = new Set([...cs.matchAll(/new\("(\w+)", "[^"]+", \d+, \d+, \d+, [\d.]+, \d+, [1-9]\d*, (?:true|false)/g)].map(m => m[1])); assert.ok(ids.size >= 13);
  for (const id of ids) { const m = src.match(new RegExp(`\\n  ${id}: \\[('[^\\n]*)\\]`)); assert.ok(m, id); assert.equal(m[1].split("', '").length, 4, id); }
});
test('raio do céu não fere ninguém no online', () => assert.match(read('src/magic/elements.js'), /stormBolt\(p\) \{\n  if \(online\.on\)[^\n]*return;/));
