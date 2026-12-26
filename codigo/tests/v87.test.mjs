import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8'), W = 'api/src/ReinoArcano.Api/World/', srv = read(W + 'Zone.Raid.cs'), cli = read('src/online/raid.js');
test('todo aviso da raide tem desenho no cliente', () => { const ids = new Set([...srv.matchAll(/Tell\(r, "raid", "(\w+)"/g)].map(m => m[1])); assert.ok(ids.size >= 8); for (const id of ids) assert.match(cli, new RegExp(`what === '${id}'`), id); });
test('cada classe tem um papel explicado, e o servidor cobra o mesmo papel', () => { for (const c of ['warrior', 'archer', 'mage', 'dark_mage']) { assert.match(cli, new RegExp(`\\n  ${c}: \\[`)); assert.ok(srv.includes(`"${c}"`), c); } });
test('as runas do modo solo não aparecem no mundo online', () => assert.match(read('src/world/raid_mechanics.js'), /boss\.mechId \|\| online\.on/));
test('criaturas da raide têm corpo', () => { const m = read('src/enemies/deep_models.js'); for (const id of ['devourer', 'watcher', 'lost_soul']) assert.match(m, new RegExp(`\\n  ${id}:`)); });
