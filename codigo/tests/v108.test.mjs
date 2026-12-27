import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync } from 'node:fs';
import { newer } from '../src/ui/update_calc.js';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
test('versão nova: compara número, não texto', () => { assert.ok(newer('v108.0', 'v97.0')); assert.ok(newer('v108.1', 'v108.0')); assert.ok(!newer('v97.0', 'v108.0')); assert.ok(!newer('v108.0', 'v108.0')); assert.ok(!newer('', 'v1.0')); });
test('a lista de modelos vai dentro do jogo e o cache guarda heróis que existem', () => { assert.match(read('tools/build.mjs'), /__MANIFEST__: JSON\.stringify/); const g = [...read('public/sw.js').matchAll(/'\.\/(assets\/[^']+\.glb)'/g)].map(m => m[1]); assert.ok(g.includes('assets/characters/hero.glb')); for (const f of g) assert.ok(existsSync(new URL('../public/' + f, import.meta.url)), f); assert.match(read('public/sw.js'), /version\.json'\)\) return/); });
