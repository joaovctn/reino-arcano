// Escala da interface e dos botões de toque (item 14).
// Roda no Node puro: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clampTouchScale, clampUiScale } from '../src/core/settings.js';

test('clampUiScale: 0,8–1,3, com padrão 1', () => {
  assert.equal(clampUiScale(1), 1);
  assert.equal(clampUiScale(0.8), 0.8);
  assert.equal(clampUiScale(1.3), 1.3);
  assert.equal(clampUiScale(0.5), 0.8);
  assert.equal(clampUiScale(2), 1.3);
  assert.equal(clampUiScale(undefined), 1);
  assert.equal(clampUiScale(NaN), 1);
  assert.equal(clampUiScale('1.15'), 1.15);
});

test('clampTouchScale: 0,8–1,5, com padrão 1', () => {
  assert.equal(clampTouchScale(1), 1);
  assert.equal(clampTouchScale(0.8), 0.8);
  assert.equal(clampTouchScale(1.5), 1.5);
  assert.equal(clampTouchScale(0.2), 0.8);
  assert.equal(clampTouchScale(3), 1.5);
  assert.equal(clampTouchScale(null), 1);
});

const access = readFileSync(new URL('../src/ui/access.js', import.meta.url), 'utf8');
test('access.js: applyAccess publica as escalas como variáveis CSS', () => {
  assert.ok(access.includes("setProperty('--uiscale', clampUiScale(settings.uiScale))"));
  assert.ok(access.includes("setProperty('--touchscale', clampTouchScale(settings.touchScale))"));
});

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
for (const [nome, trecho] of [
  ['barra de magias usa a escala de toque', 'calc(44px * var(--touchscale,1))'],
  ['barra de magias quebra linha em vez de estourar a tela', 'flex-wrap:wrap'],
  ['HUD usa a escala da interface', 'calc(15px * var(--uiscale,1))']
]) test(`style.css: ${nome}`, () => assert.ok(css.includes(trecho), 'falta: ' + trecho));

// I10: havia DUAS regras #bars (a escalada do item 14 e uma fixa de 80px que vinha
// depois e vencia) — a escala nunca teve efeito. O teste lê a regra EFETIVA: a
// última #bars fora de @media tem que ser a escalada, e nenhuma regra fixa pode
// passar por cima dela. Linhas dentro de @media não contam (a paisagem curta tem
// uma #bars fixa de 52px, de propósito: lá os ícones são fixos de 32px e a escala
// de toque é ignorada — ver landscape-bar.test.mjs).
function topLevelLines(cssText) {
  const out = [];
  let depth = 0, inMedia = false, mediaDepth = -1;
  for (const line of cssText.split('\n')) {
    if (line.trim().startsWith('@media')) { inMedia = true; mediaDepth = depth; }
    if (!inMedia) out.push(line);
    depth += (line.match(/{/g) || []).length - (line.match(/}/g) || []).length;
    if (inMedia && depth <= mediaDepth) inMedia = false;
  }
  return out;
}
test('style.css: a regra EFETIVA de #bars é a escalada (sem regra fixa por cima)', () => {
  const topLevel = topLevelLines(css);
  const barsRules = topLevel.flatMap(l => [...l.matchAll(/#bars\{([^}]*)\}/g)].map(m => m[1]));
  assert.ok(barsRules.length >= 1, 'nenhuma regra #bars fora de @media');
  const eff = barsRules[barsRules.length - 1];
  assert.ok(eff.includes('bottom:calc(76px * var(--touchscale,1))'), 'bottom efetivo sem escala: ' + eff);
  assert.ok(eff.includes('var(--uiscale,1)'), 'width efetivo sem escala: ' + eff);
  assert.ok(!css.includes('#bars{bottom:80px'), 'regra fixa de 80px ainda existe');
  const mobile = [...css.matchAll(/@media \(max-width:560px\)\{([^}]*#bars\{[^}]*\})/g)].map(m => m[1]);
  assert.ok(mobile.length >= 1 && mobile[mobile.length - 1].includes('bottom:calc(118px * var(--touchscale,1))'), 'bottom móvel sem escala: ' + mobile);
});

const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
test('index.html: controles de escala na tela de configurações', () => {
  for (const id of ['setuiscale', 'settouchsize', 'vui', 'vtouch']) assert.ok(html.includes(`id="${id}"`), 'falta #' + id);
});

const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
test('hud.js: controles gravam, aplicam na hora e sincronizam o rótulo', () => {
  assert.ok(hud.includes("['setuiscale', 'uiScale'], ['settouchsize', 'touchScale']"));
  assert.ok(hud.includes("settings.uiScale ?? 1"));
});

const player = readFileSync(new URL('../src/player.js', import.meta.url), 'utf8');
test('player.js: o joystick virtual cresce junto com os botões', () => {
  assert.ok(player.includes('60 * clampTouchScale(settings.touchScale)'));
});
