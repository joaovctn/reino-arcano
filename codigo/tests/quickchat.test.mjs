// Comunicação rápida no coop (item 6): ping no mundo e emotes.
// Roda no Node puro, sem rede nem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EMOTES, PING_MS, isValidEmote, validPing } from '../src/net/quickchat.js';

test('são 6 emotes rápidos, todos com ícone e rótulo', () => {
  assert.equal(EMOTES.length, 6);
  for (const e of EMOTES) { assert.ok(e.icon.length >= 1); assert.ok(e.label.length > 1); }
  assert.deepEqual(EMOTES.map(e => e.icon), ['👋', '👍', '⚔️', '🏃', '🆘', '😄']);
});

test('isValidEmote: só índice dentro da lista', () => {
  assert.equal(isValidEmote(0), true);
  assert.equal(isValidEmote(5), true);
  assert.equal(isValidEmote(6), false);
  assert.equal(isValidEmote(-1), false);
  assert.equal(isValidEmote(1.5), false);
  assert.equal(isValidEmote('1'), false);
  assert.equal(isValidEmote(NaN), false);
});

test('validPing: [x, y, z] finitos dentro do mundo', () => {
  assert.equal(validPing([10, 2, -30]), true);
  assert.equal(validPing([1000, 0, 1000]), true);
  assert.equal(validPing([1001, 0, 0]), false);
  assert.equal(validPing([NaN, 0, 0]), false);
  assert.equal(validPing([Infinity, 0, 0]), false);
  assert.equal(validPing([1, 2]), false);
  assert.equal(validPing('aqui'), false);
  assert.equal(validPing(null), false);
});

test('ping dura 3 s', () => assert.equal(PING_MS, 3000));

// Fiação: tecla Y, botão no HUD, envio e recebimento validados, repasse entre hóspedes.
const coop = readFileSync(new URL('../src/net/coop.js', import.meta.url), 'utf8');
for (const [nome, trecho] of [
  ['ping validado ao receber', 'validPing(d.ping)'],
  ['emote validado ao receber', 'isValidEmote(d.emote)'],
  ['ping mira onde o jogador olha', 'aimPoint({ x: innerWidth / 2'],
  ['emote aparece acima da cabeça', 'peer.emote'],
  ['ping some sozinho', 'updatePings'],
  ['barra só aparece no coop', "$('coopbar').hidden = h;"]
]) test(`coop.js: ${nome}`, () => assert.ok(coop.includes(trecho), 'falta: ' + trecho));
const player = readFileSync(new URL('../src/player.js', import.meta.url), 'utf8');
test('player.js: tecla Y marca o ping', () => { assert.ok(player.includes("KeyY') placeMark()"), 'falta KeyY → placeMark'); assert.ok(readFileSync(new URL('../src/ui/marks.js', import.meta.url), 'utf8').includes('sendPing()'), 'no cooperativo a marcação segue pelo ping'); });
const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
test('index.html tem a barra de ping/emotes', () => {
  for (const id of ['coopbar', 'pingbtn', 'emotes']) assert.ok(html.includes(`id="${id}"`), 'falta #' + id);
});
