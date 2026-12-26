// v80: magias do Mago que não escondem a luta, e fogo que apaga
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const src = p => fs.readFileSync(new URL('../src/' + p, import.meta.url), 'utf8');
test('o fogo tem fim: cada chama pula poucas vezes', () => {
  const m = src('world/extras.js').match(/gen < (\d)[\s\S]*?Math\.random\(\) < (\.\d+)\)/); assert.ok(m); assert.ok(+m[1] <= 2);
  assert.match(src('fx/visphys38.js'), /!\(src\.gen > 0\)/); assert.doesNotMatch(src('fx/destruction.js'), /life: rand\(4, 8\), spread: 2 \}/);
});
test('respingo só nasce onde existe água', () => { for (const f of ['fx/visphys38.js', 'fx/physics.js']) assert.match(src(f), /flagAt\([^)]*\) & F_WATER/); });
test('Corte do celular é um toque só', () => assert.match(src('ui/combat_pad.js'), /tryCast\('slash', tapSlash\)/));
