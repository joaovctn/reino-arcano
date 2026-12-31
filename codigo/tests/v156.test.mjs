import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

// A conta de triângulos e de caixa (antes e depois de juntar) é conferida no navegador pelo robô (o three não carrega no Node): aqui fica a fiação.
test('v156: juntar as peças preserva cor por vértice, sombra e os nós que se mexem', () => {
  const b = read('src/fx/bake.js');
  assert.match(b, /export function bakeGroup\(root, loose = \[\]\)/); assert.match(b, /o\.material\.uuid \+ '\|' \+ \(o\.castShadow \? 1 : 0\)/);
  assert.match(b, /applyMatrix4\(M\.copy\(n\.matrixWorld\)\.invert\(\)\.multiply\(o\.matrixWorld\)\)/); assert.match(b, /fill\(1\), 3\)/); assert.match(b, /m\.castShadow = b\.cast/);
});
test('v156: o portão da suprema 2 é montado uma vez, aquecido antes do uso, e as técnicas não soltam os programas da placa', () => {
  const s2 = read('src/magic/supreme2.js'), s = read('src/magic/supreme.js'), cs = read('src/magic/class_skills.js');
  assert.match(s2, /if \(GATE\) return GATE;/); assert.match(s2, /g = gateTemplate\(\)\.clone\(true\), mats = gateMats\(col\)/); assert.match(s2, /bakeGroup\(g, loose\); g\.traverse\(m => \{ if \(m\.isMesh\) m\.userData\.keep = true; \}\)/);
  assert.match(s2, /export function warmSup2\(id\)/); assert.match(cs, /setTimeout\(\(\) => warmSup2\(sp2\.id\), 5000\)/);
  assert.ok(!/m\.material\?\.dispose\?\.\(\)/.test(s.split('export function updateSupreme')[1].split('\n')[0].split('/*')[0]));
  assert.match(s2, /delete k\.userData\.jaw/); // clone() copia userData por JSON: um nó ali dentro quebraria a cópia
});
