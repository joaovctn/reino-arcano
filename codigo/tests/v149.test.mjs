// v149: o que o teste de peso no celular do dono mostrou (v148, Adreno 642L): folha com recorte = 18,6 ms; resolução 0,6 = 30 quadros, 1,0 = 16.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const R = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), veg = R('src/world/vegetation.js'), main = R('src/main.js');
test('no celular, folha com recorte não recebe sombra (mas continua fazendo sombra)', () => {
  assert.match(veg, /const leafy = mat => MOBILE && /); assert.equal((veg.match(/receiveShadow = !leafy\(/g) || []).length, 2); assert.match(veg, /im\.castShadow = shadow; im\.receiveShadow = !leafy\(mat\)/);
});
test('no celular a resolução volta a poder descer: o custo lá é de pixel', () => { assert.match(main, /if \(!MOBILE && heavy && r < base - \.01/); assert.match(main, /keepRatio: heavy && !MOBILE/); });
test('o teste de peso não mede mais "sem pós-efeitos", que desenhava em resolução maior e enganava', () => { assert.ok(!R('src/ui/perf_bench.js').includes("['sem pós-efeitos'")); });
test('a copa dos modelos prontos também deixa de receber sombra no celular', () => { assert.match(R('src/core/assets3d.js'), /if \(MOBILE\) for \(const im of \[tm\.hiL, tm\.loL\]\) if \(im\) im\.receiveShadow = false/); });
