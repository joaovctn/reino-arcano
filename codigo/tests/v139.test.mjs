// v139: elo da dupla, golpe combinado e esquiva no último instante (o servidor decide; aqui a parte da tela)
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const R = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('todo par de classes tem nome de técnica e desenho', () => {
  const srv = R('api/src/ReinoArcano.Api/World/Zone.Bond.cs'), ids = [...srv.matchAll(/new\("(\w+)", "\w+", "\w+", "/g)].map(m => m[1]); assert.equal(ids.length, 10);
  const elo = R('src/online/elo.js'), draw = R('src/online/react.js').match(/const BOND_DRAW = \{[^}]+\}/)[0];
  for (const id of ids) { assert.ok(new RegExp(`\\b${id}: '`).test(elo), 'nome de ' + id); assert.ok(new RegExp(`\\b${id}: \\[`).test(draw), 'desenho de ' + id); }
});
test('o botão do elo mora no lugar do botão de levantar e nunca aparece junto', () => {
  const css = R('src/style.css'), at = id => css.match(new RegExp(`#${id}\\{[^}]*bottom:(\\d+)%`))[1]; assert.equal(at('bondbtn'), at('liftbtn'));
  assert.match(R('src/online/elo.js'), /btn\.hidden = v <= 0 \|\| liftShown/); assert.match(css, /#bondbtn\{[^}]*pointer-events:none/); // vazio, não rouba toque
});
test('o mundo online repassa os avisos novos', () => { const w = R('src/online/world.js'); for (const k of ['bond', 'elo', 'duo', 'slip']) assert.ok(w.includes(`k === '${k}'`), k); });
