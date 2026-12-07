// Aviso "Gire o celular": em retrato ele cobria o menu de pausa inteiro (overlay de
// tela cheia, z-index 90) e não havia como dispensá-lo — o botão "Jogar com câmera"
// ficava inalcançável. Agora é uma faixa fina no topo (só ela intercepta toques) e
// pode ser dispensada com um toque nela ou no botão ✕; a dispensa vale até a próxima
// partida. Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rotateMsgVisible } from '../src/ui/orient.js';

const orient = readFileSync(new URL('../src/ui/orient.js', import.meta.url), 'utf8');

// --- comportamento real da decisão pura ---
test('rotateMsgVisible: só aparece em retrato, na partida sem câmera, e some ao dispensar', () => {
  assert.equal(rotateMsgVisible({ wantLand: true, portrait: true, dismissed: false }), true);
  assert.equal(rotateMsgVisible({ wantLand: true, portrait: false, dismissed: false }), false); // deitado: sem aviso
  assert.equal(rotateMsgVisible({ wantLand: false, portrait: true, dismissed: false }), false); // no menu: sem aviso
  assert.equal(rotateMsgVisible({ wantLand: true, portrait: true, dismissed: true }), false); // dispensado
});

// --- fiação em ui/orient.js ---
test('o aviso não cobre a tela: sem inset:0 no CSS, é faixa no topo (top/left/right)', () => {
  const css = orient.match(/style\.textContent = `([\s\S]*?)`/)?.[1] ?? '';
  assert.ok(css.length > 0, 'devia haver CSS injetado para o aviso');
  assert.ok(!css.includes('inset:0'), 'o aviso não pode mais ser um overlay de tela cheia');
  assert.ok(css.includes('top:0;left:0;right:0'), 'o aviso devia ser uma faixa no topo');
  assert.ok(css.includes('#rotatemsg:not(.off)'), 'o aviso devia sumir com a classe off');
});

test('o aviso é dispensável: toque nele ou no botão ✕, e volta na próxima partida', () => {
  assert.ok(orient.includes("addEventListener('click', dismissRotateMsg)"), 'tocar no aviso devia dispensá-lo');
  assert.ok(orient.includes('✕'), 'devia haver um botão ✕ para fechar o aviso');
  assert.ok(orient.includes("classList.add('off')"), 'dispensar devia esconder o aviso');
  assert.ok(orient.includes('dismissed = false'), 'cada partida devia mostrar o aviso de novo');
  assert.ok(orient.includes("classList.remove('off')"), 'a dispensa da partida anterior não podia vazar');
});

test('o aviso continua pedindo para girar (só deixou de bloquear)', () => {
  assert.ok(orient.includes('Gire o celular para a horizontal'), 'o texto do aviso devia continuar');
  assert.ok(orient.includes('O jogo sem câmera fica melhor deitado'), 'o subtítulo devia continuar');
});
