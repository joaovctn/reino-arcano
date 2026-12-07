// item 10: pausa automática ao trocar de aba/app — decide quando pausar (puro, sem DOM).
import { shouldAutoPause } from '../src/core/autopause.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

test('pausa quando a página some no meio da partida', () => assert.equal(shouldAutoPause({ hidden: true, playing: true, paused: false, tutorial: false }), true));
test('não pausa quando a página está visível', () => assert.equal(shouldAutoPause({ hidden: false, playing: true, paused: false, tutorial: false }), false));
test('não pausa no menu (partida não começou)', () => assert.equal(shouldAutoPause({ hidden: true, playing: false, paused: false, tutorial: false }), false));
test('não pausa quando já está pausado', () => assert.equal(shouldAutoPause({ hidden: true, playing: true, paused: true, tutorial: false }), false));
test('não pausa durante o tutorial (o passo espera o jogador)', () => assert.equal(shouldAutoPause({ hidden: true, playing: true, paused: false, tutorial: true }), false));

test('main.js ouve visibilitychange e usa a decisão', () => {
  assert.ok(main.includes("document.addEventListener('visibilitychange'"), 'faltou o listener de visibilitychange');
  assert.ok(main.includes('shouldAutoPause({ hidden: document.hidden, playing: S.playing, paused: S.paused, tutorial: S.tutorial })'), 'o listener devia passar o estado do jogo');
  assert.ok(main.includes('togglePause()'), 'ao esconder, devia pausar com togglePause()');
  assert.ok(main.includes("from './core/autopause.js'"), 'faltou importar o módulo');
});
