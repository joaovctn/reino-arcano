// Limite de FPS opcional (item 16): quando o quadro vence.
// Roda no Node puro: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { frameDue } from '../src/core/fpscap.js';

test('frameDue: sem limite, todo quadro vence', () => {
  assert.equal(frameDue(0, 0, 0), true);
  assert.equal(frameDue(10, 5, 0), true);
  assert.equal(frameDue(10, 5, undefined), true);
});

test('frameDue: primeiro quadro sempre vence', () => {
  assert.equal(frameDue(0, 0, 30), true);
  assert.equal(frameDue(5, 0, 30), true);
});

test('frameDue: a 30 FPS, o intervalo é ~33 ms', () => {
  assert.equal(frameDue(110, 100, 30), false); // 10 ms: pula
  assert.equal(frameDue(132, 100, 30), false); // 32 ms: ainda não
  assert.equal(frameDue(133, 100, 30), true); // 33 ms: vence
  assert.equal(frameDue(200, 100, 30), true);
});

test('frameDue: a 60 FPS, o intervalo é ~16 ms', () => {
  assert.equal(frameDue(110, 100, 60), false);
  assert.equal(frameDue(116, 100, 60), true);
});

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
test('main.js: o laço pula o quadro fora do limite e reagenda', () => {
  assert.ok(main.includes('if (!frameDue(now, lastShown, settings.fpsCap)) { requestAnimationFrame(loop); return; }'));
  assert.ok(main.includes('lastShown = now;'));
});

const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
test('index.html: opção de 30 FPS nas configurações', () => assert.ok(html.includes('id="setfpcap"')));

const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
test('hud.js: o interruptor grava 30 ou 0 e sincroniza', () => {
  assert.ok(hud.includes('settings.fpsCap = e.target.checked ? 30 : 0'));
  assert.ok(hud.includes("$('setfpcap').checked = settings.fpsCap === 30"));
});
