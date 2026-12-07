// Instrução de gesto (polimento final): a linha de gesto sai do #hud e vira a #gesture,
// itálica serifada no meio-esquerdo da tela, como no vídeo de referência.
// Roda no Node: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gestureVisible } from '../src/ui/gesture.js';

const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('index.html: existe o elemento #gesture dentro do HUD', () => {
  const html = src('index.html');
  assert.ok(html.includes('<div id="gesture" hidden></div>'), 'falta o elemento #gesture');
  // dentro do #hudwrap (some junto com o HUD nos menus), depois do #hud
  const wrap = html.indexOf('id="hudwrap"'), hud = html.indexOf('id="hud"'), ges = html.indexOf('id="gesture"');
  assert.ok(wrap > 0 && hud > wrap && ges > hud, 'a #gesture devia estar dentro do #hudwrap, depois do #hud');
});

test('style.css: #gesture é itálica serifada, grande, no meio-esquerdo', () => {
  const css = src('style.css');
  const m = css.match(/#gesture\{[^}]*\}/);
  assert.ok(m, 'falta a regra #gesture');
  const rule = m[0];
  assert.ok(rule.includes('italic'), 'a instrução devia ser itálica, como no vídeo');
  assert.ok(rule.includes('Georgia'), 'a instrução devia ser serifada, como no vídeo');
  assert.ok(rule.includes('top:38%'), 'a instrução devia ficar no meio da tela');
  assert.ok(rule.includes('left:12%'), 'a instrução devia ficar à esquerda, por cima da webcam');
  assert.ok(rule.includes('text-shadow'), 'a instrução devia ter sombra para ler sobre o cenário');
  assert.ok(css.includes('body.hicontrast #gesture'), 'o alto contraste devia cobrir a #gesture');
});

test('hud.js: a linha de gesto vai para a #gesture (e sai do #hud)', () => {
  const hud = src('ui/hud.js');
  assert.ok(hud.includes("$('gesture').textContent = gLines.filter(Boolean).join('\\n');"), 'a #gesture devia receber as linhas de gesto');
  assert.ok(hud.includes("$('gesture').hidden = !gestureVisible(S.playing, S.landmarker, S.tutorial, gLines);"), 'a #gesture devia usar o gestureVisible');
  assert.ok(!hud.includes('lines.push(tracking.status'), 'a linha de gesto não devia mais ir para o #hud');
  assert.ok(hud.includes("gLines.push(a === 'pinch' && b === 'pinch'"), 'o aviso de duas mãos devia ir para a #gesture também');
});

// M32: a regra de visibilidade roda de verdade aqui — antes, só checagem de string no hud.js.
test('gestureVisible: só jogando, com câmera, fora do tutorial e com linha', () => {
  assert.equal(gestureVisible(true, true, false, ['Mostre sua mão']), true);
  assert.equal(gestureVisible(false, true, false, ['Mostre sua mão']), false); // no menu
  assert.equal(gestureVisible(true, false, false, ['Mostre sua mão']), false); // sem câmera
  assert.equal(gestureVisible(true, true, true, ['Mostre sua mão']), false); // no tutorial
  assert.equal(gestureVisible(true, true, false, []), false); // sem linha
  assert.equal(gestureVisible(true, true, false, ['', null]), false); // só linha vazia
  assert.equal(gestureVisible(true, true, false, ['', 'Corte!']), true); // uma linha basta
});
