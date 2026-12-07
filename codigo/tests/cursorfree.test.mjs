// Q-101: Tab solta o cursor sem pausar — a barra de magias fica clicável no meio
// da partida, com o pointer lock ativo. Soltar o cursor não dispara magia nem gira
// a câmera; clicar no mundo trava de novo sem lançar nada.
// Decisões puras testadas de verdade (core/controls.js); a fiação é conferida por leitura.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { canReleaseCursor, shouldPauseOnUnlock, worldClickRelocks } from '../src/core/controls.js';

const player = readFileSync(new URL('../src/player.js', import.meta.url), 'utf8');
const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');

// --- comportamento real das decisões puras ---
test('canReleaseCursor: só solta com o jogo rodando e o ponteiro travado', () => {
  assert.equal(canReleaseCursor({ playing: true, paused: false, locked: true }), true);
  assert.equal(canReleaseCursor({ playing: true, paused: false, locked: false }), false); // já está solto
  assert.equal(canReleaseCursor({ playing: true, paused: true, locked: true }), false);
  assert.equal(canReleaseCursor({ playing: false, paused: false, locked: true }), false);
});

test('shouldPauseOnUnlock: destravar pausa — menos quando foi o Tab (cursorFree)', () => {
  assert.equal(shouldPauseOnUnlock({ playing: true, paused: false, tutorial: false, cursorFree: false }), true); // Esc
  assert.equal(shouldPauseOnUnlock({ playing: true, paused: false, tutorial: false, cursorFree: true }), false); // Tab
  assert.equal(shouldPauseOnUnlock({ playing: true, paused: true, tutorial: false, cursorFree: false }), false);
  assert.equal(shouldPauseOnUnlock({ playing: true, paused: false, tutorial: true, cursorFree: false }), false);
  assert.equal(shouldPauseOnUnlock({ playing: false, paused: false, tutorial: false, cursorFree: false }), false);
});

test('worldClickRelocks: clicar no mundo com o cursor solto só trava de novo', () => {
  assert.equal(worldClickRelocks({ locked: false, cursorFree: true }), true);
  assert.equal(worldClickRelocks({ locked: true, cursorFree: true }), false); // travado: o clique é do jogo
  assert.equal(worldClickRelocks({ locked: false, cursorFree: false }), false); // cursor livre por outro motivo: segue o fluxo normal
});

// --- fiação em player.js ---
test('Tab solta o cursor sem pausar: preventDefault, exitPointerLock e banner explicando', () => {
  assert.ok(player.includes("e.code === 'Tab'"), 'o Tab devia ser tratado no keydown');
  assert.ok(player.includes('canReleaseCursor('), 'o Tab devia decidir por canReleaseCursor');
  assert.ok(player.includes('document.exitPointerLock()'), 'o Tab devia soltar o ponteiro');
  assert.ok(player.includes('cursorFree = true'), 'o Tab devia marcar o cursor como solto de propósito');
  assert.ok(player.includes('Cursor livre — clique na magia na barra para lançar'), 'o banner devia explicar como lançar com o cursor solto');
});

test('destravar por Tab não pausa: pointerlockchange decide por shouldPauseOnUnlock', () => {
  const lockStart = player.indexOf('function tryLock()');
  const lockBlock = player.slice(lockStart, player.indexOf('world.onpointerdown'));
  assert.ok(lockBlock.includes('shouldPauseOnUnlock('), 'o handler devia usar shouldPauseOnUnlock');
  assert.ok(lockBlock.includes('cursorFree = false'), 'travar de novo devia limpar o cursor solto');
});

test('clique no mundo com o cursor solto só trava de novo (não lança nem desenha)', () => {
  const downStart = player.indexOf('world.onpointerdown');
  const downBlock = player.slice(downStart, player.indexOf('world.onpointermove'));
  assert.ok(downBlock.includes('worldClickRelocks('), 'o clique devia decidir por worldClickRelocks');
  const i = downBlock.indexOf('worldClickRelocks(');
  const seg = downBlock.slice(i, i + 200);
  assert.ok(seg.includes('cursorFree = false; tryLock(); return;'), 'o clique devia limpar o cursor solto, travar e voltar');
});

test('o banner de controles documenta o Tab', () => {
  assert.ok(player.includes('Tab solta o cursor'), 'o banner devia dizer que o Tab solta o cursor');
});

// --- a barra continua lançando: com o cursor solto o clique chega nela ---
test('a barra de magias não verifica pointer lock: com o cursor solto o clique lança', () => {
  const barStart = hud.indexOf('el.onpointerdown = e => {');
  const barBlock = hud.slice(barStart, hud.indexOf('export function updateCrystals'));
  assert.ok(barBlock.includes('pressSpell(s.id)'), 'o clique na barra devia lançar via pressSpell');
  assert.ok(!barBlock.includes('locked'), 'a barra não pode depender do pointer lock');
  assert.ok(!barBlock.includes('cursorFree'), 'a barra não pode depender do cursor solto');
});
