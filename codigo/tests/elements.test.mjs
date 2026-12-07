// Símbolos por elemento (item 13): tabela, números de dano e bestiário.
// Os módulos envolvidos não importam no Node (three), então a cobertura aqui é a fiação
// + a garantia de que todo tipo de dano do jogo tem símbolo. Roda no Node: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const elements = readFileSync(new URL('../src/magic/elements.js', import.meta.url), 'utf8');
const enemies = readFileSync(new URL('../src/enemies/enemies.js', import.meta.url), 'utf8');
const bestiary = readFileSync(new URL('../src/meta/bestiary.js', import.meta.url), 'utf8');

// tipos de dano que o jogo realmente usa (withKind('...') em src/)
const kinds = new Set();
for (const f of ['../src/magic/spells.js', '../src/magic/forge.js', '../src/magic/alts.js', '../src/enemies/variety.js', '../src/magic/combat2.js']) {
  const src = readFileSync(new URL(f, import.meta.url), 'utf8');
  for (const m of src.matchAll(/withKind\('([a-z]+)'/g)) kinds.add(m[1]);
}
test('ELEM_SYMBOL cobre todos os tipos de dano usados no jogo', () => {
  assert.ok(kinds.size >= 8, 'o jogo devia ter vários tipos de dano; achados: ' + [...kinds].join(', '));
  for (const k of kinds) assert.ok(elements.includes(`${k}: '`), `falta símbolo para o elemento ${k}`);
  for (const k of ['fire', 'ice', 'bolt', 'water', 'earth', 'arcane', 'wind', 'nature', 'force', 'blade']) {
    assert.ok(elements.includes(`${k}: '`), `ELEM_SYMBOL sem ${k}`);
  }
});

test('reações mostram o símbolo junto com o nome', () => {
  assert.ok(elements.includes("'💨 VAPOR!'"), 'vapor sem símbolo');
  assert.ok(elements.includes("'⚡ ELETROCUTADO!'"), 'eletrocutado sem símbolo');
});

test('enemies.js: números de dano usam o símbolo do elemento', () => {
  assert.ok(enemies.includes("import { ELEM_SYMBOL } from '../magic/elements.js'"), 'falta importar ELEM_SYMBOL');
  assert.ok(enemies.includes('dmgNum(dmg)'), 'número de dano sem dmgNum');
  assert.ok(enemies.includes("`${ELEM_SYMBOL[hitKind.k] || ''} ${Math.round(v * 10) / 10}`"), 'dmgNum sem símbolo');
  assert.equal(enemies.match(/Math\.round\(dmg \* 10\) \/ 10/g)?.length || 0, 0, 'ainda há número de dano sem símbolo');
});

test('bestiary.js: fraqueza com símbolo por elemento', () => {
  assert.ok(bestiary.includes("import { ELEM_SYMBOL } from '../magic/elements.js'"));
  assert.ok(bestiary.includes('Fraqueza: ${ELEM_SYMBOL[weak]}'));
  for (const [tipo, el] of [['efire', 'ice'], ['eice', 'fire'], ['estorm', 'earth'], ['warden', 'bolt'], ['harpy', 'bolt'], ['digger', 'earth']]) {
    assert.ok(bestiary.includes(`${tipo}: [`) && bestiary.includes(`'${el}']`), `${tipo} sem fraqueza ${el}`);
  }
});
