// v140: horizonte com três colossos e duas luas (world/colossi.js). Tem de ser barato: o celular do dono sofre com camadas, não com faces.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../src/world/colossi.js', import.meta.url), 'utf8'), main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
test('os colossos são um desenho só, sem neblina própria e sem transparência no corpo', () => {
  assert.match(src, /new THREE\.Mesh\(mergeGeometries\(parts\), mat\)/); assert.match(src, /uniforms: U, fog: false/); assert.ok(!/const mat = new THREE\.ShaderMaterial\(\{[^}]*transparent/.test(src));
  assert.match(src, /U\.fog\.value\.copy\(scene\.fog\.color\)/); // a cor vem da neblina do momento
});
test('somem na masmorra e são atualizados junto com o céu', () => { assert.match(src, /!S\.dungeon && !online\.run/); assert.match(main, /updateSky\(dt, now\); updateColossi\(\);/); });
test('as luas só aparecem quando escurece e ficam baixas o bastante para serem vistas', () => { assert.match(src, /\(n - \.35\) \* 2\.2/); assert.match(src, /Math\.min\(\.5, /); });
