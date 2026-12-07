// Barra de magias gigante no celular em paisagem: com 15 magias e o slider de
// toque no máximo (44px × 1,5 = 66px), a barra virava 3 fileiras cobrindo metade
// da tela (~200px de ~400px de altura) e escondendo as barras de vida/mana — e a
// media query antiga só tratava largura ≤560px, que não pega a paisagem. Em
// paisagem curta os ícones encolhem para 32px (1 fileira), as barras sobem para
// logo acima deles e o minimapa/botões do topo diminuem. Roda no Node puro:
// node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const quickbar = readFileSync(new URL('../src/ui/quickbar.js', import.meta.url), 'utf8');
const QUERY = '@media (orientation: landscape) and (max-height: 500px)';
const short = css.slice(css.indexOf(QUERY));
const shortBlock = short.slice(0, short.indexOf('}\n', short.indexOf('#objbar')) + 1);

test('existe a regra de paisagem curta no CSS', () => {
  assert.ok(css.includes(QUERY), 'devia haver media query de paisagem com altura máxima');
});

test('ícones da barra encolhem para 32px na paisagem curta (menores que os 44px padrão)', () => {
  assert.ok(shortBlock.includes('.sp{width:32px;height:32px'), 'o medalhão devia ter 32px na paisagem curta');
  assert.ok(css.includes('.sp{position:relative;width:calc(44px * var(--touchscale,1))'), 'o padrão fora da paisagem curta continua 44px × touchscale');
  // 15 magias × (32px + 4px de gap) = 536px: cabe numa fileira só em 96vw de paisagem
  assert.ok(shortBlock.includes('#spells{gap:4px'), 'o gap da barra devia apertar para caber numa fileira');
});

test('as barras de vida/mana ficam logo acima da barra de magias, sem ficarem atrás dela', () => {
  // barra de magias: 32px + bottom 8px = 40px; #bars a 52px fica 12px acima dela
  assert.ok(shortBlock.includes('#bars{bottom:52px}'), '#bars devia ficar a 52px do rodapé na paisagem curta');
  assert.ok(!shortBlock.includes('var(--touchscale'), 'na paisagem curta a posição não pode depender do touchscale salvo');
});

test('minimapa e textos do topo encolhem na paisagem curta', () => {
  assert.ok(shortBlock.includes('#map{width:84px;height:84px}'), 'o minimapa devia encolher de 120px para 84px');
  assert.ok(shortBlock.includes('#objective{top:48px}'), 'o objetivo devia subir para não invadir o meio da tela');
});

test('botões do topo (quickbar) encolhem na paisagem curta e não cortam', () => {
  const injected = quickbar.match(/st\.textContent = `([\s\S]*?)`;/)?.[1] ?? '';
  assert.ok(injected.includes('@media (orientation:landscape) and (max-height:500px)'), 'o CSS injetado da quickbar devia ter a regra de paisagem curta');
  assert.ok(injected.includes('#quickbar button{width:36px;height:36px'), 'os botões do topo deviam ter 36px na paisagem curta (eram 46px/44px)');
  assert.ok(injected.includes('#quickbar{top:6px'), 'a fileira do topo devia ficar a 6px do topo');
});

test('nada muda no PC nem no retrato: as regras antigas continuam', () => {
  assert.ok(css.includes('@media (max-width:560px){.sp{width:calc(40px * var(--touchscale,1))'), 'a regra de retrato/estreito continua existindo');
  assert.ok(css.includes('#map{position:fixed;top:10px;right:10px;left:auto;bottom:auto;width:120px;height:120px'), 'o minimapa padrão continua 120px');
});
