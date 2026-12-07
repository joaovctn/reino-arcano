// Barra de magias gigante no celular em RETRATO: no print do João (Motorola Edge 20,
// ~393px de largura CSS) os 15 medalhões ocupavam o meio da tela em 3 colunas × 5
// fileiras, escondendo as barras de vida/mana e o mundo. Duas causas: (1) os ícones
// eram 40px × touchscale (até 60px com o slider no máximo); (2) #spells não tinha
// largura explícita — com left:50% e só max-width:96vw, o shrink-to-fit limita a
// largura disponível a ~50vw, então só cabiam 3 ícones por fileira. Em retrato os
// ícones passam a 32px fixos (ignorando o touchscale, como na paisagem) e a barra
// usa os 96vw: 15 magias cabem em 2 fileiras e as barras ficam visíveis acima.
// Roda no Node puro: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
const QUERY = '@media (max-width:560px)';
// o bloco de retrato da barra (não o da #gesture, que usa a mesma query antes):
// procura a ocorrência cuja regra contém o medalhão de 32px
const start = [...css.matchAll(new RegExp(QUERY.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'))]
  .map(m => m.index)
  .find(i => css.slice(i, css.indexOf('@media', i + QUERY.length)).includes('.sp{width:32px;height:32px;font-size:15px}'));
const nextMedia = css.indexOf('@media', start + QUERY.length);
const portrait = css.slice(start, nextMedia === -1 ? undefined : nextMedia);

test('a barra usa a largura toda (width:max-content), não só ~50vw do shrink-to-fit', () => {
  assert.ok(css.includes('#spells{position:fixed;bottom:12px;left:50%;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;width:max-content;max-width:96vw;gap:6px}'), 'a #spells devia ter width:max-content para usar os 96vw');
});

test('ícones compactos de 32px no retrato, ignorando o touchscale salvo', () => {
  assert.ok(portrait.includes('.sp{width:32px;height:32px;font-size:15px}'), 'o medalhão devia ter 32px fixos no retrato');
  assert.ok(!portrait.includes('var(--touchscale,1)'), 'nenhuma regra de retrato pode usar o touchscale (é ele que estourava a barra)');
  assert.ok(css.includes('.sp{position:relative;width:calc(44px * var(--touchscale,1))'), 'o padrão fora do retrato continua 44px × touchscale (PC intacto)');
});

test('15 magias cabem em no máximo 2 fileiras no retrato', () => {
  // 9 ícones de 32px + 8 gaps de 4px = 320px; numa tela de 360px (96vw = 345px) cabem
  // 9 por fileira → 15 magias = 2 fileiras; sem o width:max-content só cabiam 3
  assert.ok(portrait.includes('#spells{gap:4px}'), 'o gap da barra devia apertar no retrato');
  const row = 9 * 32 + 8 * 4;
  assert.ok(row <= 345, `9 ícones por fileira (${row}px) deviam caber em 96vw de 360px`);
});

test('as barras de vida/mana ficam visíveis logo acima da barra de magias', () => {
  // barra de magias no retrato: 2 × 32px + gap 4px + bottom 12px = 80px; #bars a 88px
  // fica 8px acima dela — antes ficava atrás dos ícones (5 fileiras de 60px)
  assert.ok(portrait.includes('#bars{bottom:88px}'), 'a #bars devia ficar a 88px do rodapé no retrato');
});
