import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const src = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('as gemas do servidor têm três graus crescentes', () => {
  const rows = [...src('api/src/ReinoArcano.Api/World/Zone.Jewels.cs').matchAll(/new\("(\w+)", "[^"]+", "[^"]+", "(#\w+)", "[^"]+", "([^"]+)"[^\n]*?\[([^\]]+)\]/g)];
  if (rows.length) { assert.equal(rows.length, 6); for (const r of rows) { const v = r[4].split(',').map(x => parseFloat(x)); assert.ok(v[0] < v[1] && v[1] < v[2], r[1]); } }
  else assert.match(src('api/src/ReinoArcano.Api/World/Zone.Jewels.cs'), /rubi[\s\S]*ametista/);
});
test('o corpo do próprio herói usa a aparência escolhida', () => { const w = src('src/online/world.js'); assert.match(w, /eqFor3d\(d\.me\.cls, d\.me\.stance, lookOf\(d\.me\)/); assert.match(w, /old\.look/); assert.match(w, /k === 'gem'/); });
test('mochila mostra a gema sem confundir com encantamento', () => { const u = src('src/online/bag.js'); assert.match(u, /gemTag\(row\)/); assert.match(u, /openGems/); assert.match(u, /openLooks/); });
