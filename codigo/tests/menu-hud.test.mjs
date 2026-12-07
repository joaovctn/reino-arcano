// HUD de partida vazando para o menu principal: no print do João, ao voltar ao
// menu, a quickbar (estrela, lobo, mapa, raposa, poção) continuava por cima do
// título "Reino Arcano". Causa: a quickbar é criada no body (fora do #hudwrap que
// o menu esconde) e o updateQuickbar só roda durante a partida — ao sair para o
// menu (S.playing = false) ele nunca mais roda, então a barra ficava visível.
// Correção: showMenu/showEnd/modo foto escondem a quickbar explicitamente.
// Roda no Node puro: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
const quickbar = readFileSync(new URL('../src/ui/quickbar.js', import.meta.url), 'utf8');
const photo = readFileSync(new URL('../src/ui/photo.js', import.meta.url), 'utf8');

const menuStart = hud.indexOf('export function showMenu');
const menu = hud.slice(menuStart, hud.indexOf('export function hideMenu'));
const endStart = hud.indexOf('export function showEnd');
const end = hud.slice(endStart, hud.indexOf('export function showMenu'));

test('quickbar exporta hideQuickbar, que esconde a barra se ela existir', () => {
  assert.ok(quickbar.includes('export function hideQuickbar() { if (el) el.hidden = true; }'), 'falta o hideQuickbar na quickbar');
});

test('showMenu esconde a quickbar e limpa o banner ao voltar ao menu principal', () => {
  assert.ok(menu.includes('hideQuickbar()'), 'o showMenu devia esconder a quickbar');
  assert.ok(menu.includes("$('banner').style.opacity = 0"), 'o showMenu devia limpar o banner');
  assert.ok(menu.includes("$('hudwrap').classList.add('hide')"), 'o showMenu devia esconder o #hudwrap (barra de magias, minimapa, barras, botões)');
});

test('showEnd (fim de partida) também esconde a quickbar', () => {
  assert.ok(end.includes('hideQuickbar()'), 'o showEnd devia esconder a quickbar');
});

test('modo foto esconde a quickbar ao entrar (ele também esconde o #hudwrap)', () => {
  assert.ok(photo.includes('hideQuickbar()'), 'o enterPhotoMode devia esconder a quickbar');
});

test('updateQuickbar continua escondendo a barra fora da partida', () => {
  assert.ok(quickbar.includes('el.hidden = !S.playing || S.paused || S.ar'), 'a quickbar devia se esconder quando não está jogando');
});

test('a quickbar continua fora do #hudwrap — por isso o hide explícito é necessário', () => {
  assert.ok(quickbar.includes("document.body.appendChild(el)"), 'a quickbar é criada no body, não dentro do #hudwrap');
});
