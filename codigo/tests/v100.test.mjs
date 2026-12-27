import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { statDiff } from '../src/online/qol_calc.js';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
test('a comparação mostra cada número: o que ganha e o que perde, já com a forja', () => {
  const cat = { items: { a: { slot: 'Weapon', atk: 100, hp: 20 }, b: { slot: 'Weapon', atk: 90, def: 5 } } }, me = { eq: { Weapon: ['1', 'b', 5] } };
  assert.deepEqual(statDiff(me, ['2', 'a', 0], cat), [['⚔️', -26], ['🛡️', -7], ['❤️', 20]]); assert.deepEqual(statDiff({ eq: {} }, ['2', 'a', 0], cat), [['⚔️', 100], ['❤️', 20]]);
});
test('a lista do que fica transparente na luta é a mesma no script e no estilo', () => { const js = read('src/ui/calm_hud.js').match(/CALM = '([^']+)'/)[1].split(','), css = read('src/style.css').split('/* v100:')[1]; for (const s of js) assert.ok(css.includes(s), s); for (const s of ['#pausebtn', '#potionbar', '#bars', '#l2cluster', '#map']) assert.ok(!js.includes(s), s); });
test('cada arma derruba de um jeito', () => { const d = read('src/fx/deathfall.js'); for (const k of ['heavy', 'slash', 'pierce', 'blast', 'wither', 'giant']) assert.match(d, new RegExp(`\\b${k}: \\{ v:`)); });
test('todo lugar de dentro tem som próprio e piso', () => { const s = read('src/core/soundscape.js'); for (const k of ['cripta', 'fornalha', 'catedral', 'raiz', 'trono', 'raide', 'desafio', 'abismo', 'arena', 'carcaca', 'casa']) assert.match(s, new RegExp(`\\b${k}: \\{[^}]*floor`), k); });
