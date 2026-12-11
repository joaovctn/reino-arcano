// Regressão (?v=64): o botão "Arena de treino" ficava desabilitado para sempre.
// Causa: o botão nasce disabled no index.html e main.js só reabilitava
// ['battle', 'free', 'story', 'survival'] depois do boot — 'arena' nunca
// entrava na lista, mesmo com o modo implementado (magic/arena.js) e o clique
// ligado (ui/hud.js). A correção inclui 'arena' nas listas de habilitar.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');

test('main.js: toda lista de habilitar botões do menu inclui arena e playmmo', () => {
  const enables = [...main.matchAll(/for \(const id of \[([^\]]+)\]\) (?:if \(\$\(id\)\) )?\$\(id\)\.disabled = false;/g)];
  assert.ok(enables.length >= 2, 'esperava ao menos 2 listas de habilitar botões');
  for (const [, list] of enables) {
    assert.ok(list.includes("'arena'"), `lista sem arena: [${list}]`);
    for (const id of ['playmmo', 'battle', 'story', 'survival']) {
      assert.ok(list.includes(`'${id}'`), `lista sem ${id}: [${list}]`);
    }
  }
});

test('arena: botão existe no HTML, clique ligado e modo implementado', () => {
  assert.ok(html.includes('id="arena"'), 'index.html deve ter o botão arena');
  assert.ok(hud.includes("$('arena').onclick"), 'hud.js deve ligar o clique da arena');
  assert.ok(main.includes("arena: () => withTutorial"), 'main.js deve ligar a ação da arena');
});
