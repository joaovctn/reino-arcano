// Bússola no topo da tela (item 20): ângulos, pontos cardeais e marcadores.
// Roda no Node puro: node --test (o DOM é dublado aqui).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bearingDeg, cardinalLabel, compassLayout, headingDeg, relAngle, renderCompass, wrapAngle } from '../src/ui/compass.js';

test('wrapAngle: volta para (−π, π]', () => {
  assert.ok(Math.abs(wrapAngle(Math.PI + .1) - (-Math.PI + .1)) < 1e-9);
  assert.ok(Math.abs(wrapAngle(-Math.PI - .1) - (Math.PI - .1)) < 1e-9);
  assert.equal(wrapAngle(0), 0);
});

test('relAngle: 0 à frente, positivo à direita (mesma convenção do indicador de dano)', () => {
  assert.ok(Math.abs(relAngle(0, 0, 0, 0, -10)) < 1e-9); // −Z: à frente
  assert.ok(Math.abs(relAngle(0, 0, 0, 10, 0) - Math.PI / 2) < 1e-9); // +X: à direita
  assert.ok(Math.abs(relAngle(0, 0, 0, -10, 0) + Math.PI / 2) < 1e-9); // −X: à esquerda
  assert.ok(Math.abs(relAngle(0, 0, 0, 0, 10) - Math.PI) < 1e-9); // atrás
  assert.ok(Math.abs(relAngle(Math.PI / 2, 0, 0, 0, -10) - Math.PI / 2) < 1e-9); // girou 90°: o norte foi para a direita
});

test('headingDeg: 0 = N (−Z), 90 = L (+X), 180 = S, 270 = O', () => {
  assert.equal(headingDeg(0), 0);
  assert.equal(headingDeg(-Math.PI / 2), 90);
  assert.equal(headingDeg(Math.PI), 180);
  assert.equal(headingDeg(Math.PI / 2), 270);
  assert.equal(headingDeg(-Math.PI), 180);
});

test('bearingDeg: rumo absoluto do alvo (0 = N, 90 = L, 180 = S, 270 = O)', () => {
  assert.equal(bearingDeg(0, 0, 0, -10), 0);
  assert.equal(bearingDeg(0, 0, 10, 0), 90);
  assert.equal(bearingDeg(0, 0, 0, 10), 180);
  assert.equal(bearingDeg(0, 0, -10, 0), 270);
  assert.equal(bearingDeg(5, 5, 5, -5), 0); // a origem do jogador não importa
});

test('cardinalLabel: 8 pontos, L/O em português e E/W em inglês', () => {
  assert.deepEqual([0, 45, 90, 135, 180, 225, 270, 315].map(d => cardinalLabel(d, 'pt')), ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO']);
  assert.deepEqual([0, 45, 90, 135, 180, 225, 270, 315].map(d => cardinalLabel(d, 'en')), ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']);
  assert.equal(cardinalLabel(22, 'pt'), 'N');
  assert.equal(cardinalLabel(23, 'pt'), 'NE');
  assert.equal(cardinalLabel(359, 'pt'), 'N');
});

test('compassLayout: janela de ±75° — centro 50%, borda 0/100%, fora some', () => {
  const at = (heading, bearing) => compassLayout(heading, [{ bearing, html: 'X', cls: '' }])[0]?.left;
  assert.equal(at(0, 0), 50);
  assert.equal(at(0, 75), 100);
  assert.ok(Math.abs(at(0, 285)) < 1e-9); // borda esquerda (erro de ponto flutuante do 285°)
  assert.equal(at(0, 90), undefined);
  assert.equal(at(0, 180), undefined);
  assert.ok(Math.abs(at(0, 37.5) - 75) < 1e-9);
  assert.ok(Math.abs(at(350, 10) - (50 + 20 / 75 * 50)) < 1e-9); // atravessa o norte (350° → 10°)
});

test('renderCompass: faixa com agulha, cardeais e marcadores dentro da janela', () => {
  const el = { innerHTML: '' };
  renderCompass(el, 0, 0, 0, [{ x: 0, z: -10, icon: '★', cls: 'obj' }, { x: 0, z: 10, icon: '👑', cls: 'boss' }], 'pt');
  assert.ok(el.innerHTML.includes('▼'), 'agulha central');
  assert.ok(el.innerHTML.includes('>N<'), 'norte visível');
  assert.ok(el.innerHTML.includes('★'), 'objetivo à frente aparece');
  assert.ok(el.innerHTML.includes('obj'), 'classe do objetivo');
  assert.ok(!el.innerHTML.includes('👑'), 'chefe atrás não aparece');
  const elEn = { innerHTML: '' };
  renderCompass(elEn, -Math.PI / 2, 0, 0, [], 'en'); // olhando para o leste: E no centro
  assert.ok(elEn.innerHTML.includes('>E<'), 'leste em inglês');
  assert.ok(!elEn.innerHTML.includes('>L<'), 'sem L em inglês');
});

// ---------- fiação (hud.js / index.html / style.css) ----------
const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
test('hud.js: atualiza a bússola com throttle a partir do updateHud', () => {
  assert.ok(hud.includes("renderCompass($('compass'), player.yaw, player.x, player.z,"));
  assert.ok(hud.includes('compassT'), 'throttle com compassT');
  assert.ok(hud.includes('mission.marker'), 'marcador do objetivo');
  assert.ok(hud.includes('battle.boss?.alive'), 'marcador do chefe');
  assert.ok(hud.includes('peers.values()'), 'marcador do amigo no coop');
});
test('index.html: #compass dentro de #hudwrap; style.css: faixa no topo', () => {
  const wrap = html.slice(html.indexOf('id="hudwrap"'), html.indexOf('id="banner"'));
  assert.ok(wrap.includes('id="compass"'), '#compass dentro de #hudwrap');
  assert.ok(css.includes('#compass{'), 'regra da faixa');
  assert.ok(css.includes('#compass .cmp'), 'posicionamento dos marcadores');
});
