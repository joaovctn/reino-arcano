// Q-102: escolha de carta de melhoria pausa o jogo de verdade — teclas 1-3 escolhem
// a carta e só a carta; nada anda, nada gira, nenhuma magia é lançada; as cartas
// são clicáveis com o mouse (o ponteiro destrava na pausa).
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
const player = readFileSync(new URL('../src/player.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

const showStart = hud.indexOf('export function showPerks');
const showBody = hud.slice(showStart, hud.indexOf('// ---------- mutadores'));
const chooseStart = hud.indexOf('function choosePerk');
const chooseBody = hud.slice(chooseStart, hud.indexOf('// ---------- mutadores'));

test('showPerks pausa o jogo de verdade (S.paused = true)', () => {
  assert.ok(showBody.includes('S.paused = true;'), 'abrir as cartas devia pausar de verdade');
});

test('choosePerk despausa e trava o mouse de novo', () => {
  assert.ok(chooseBody.includes('S.paused = false;'), 'escolher a carta devia despausar');
  assert.ok(chooseBody.includes('requestPointerLock()'), 'escolher a carta devia travar o mouse de novo');
});

test('togglePause não mexe na pausa da escolha de carta', () => {
  const tpStart = hud.indexOf('export function togglePause()');
  const tpBody = hud.slice(tpStart, hud.indexOf('let quitAction'));
  assert.ok(tpBody.includes('if (perkPick) return;'), 'Esc/botão não podem despausar no meio da escolha');
});

test('a tecla que escolhe a carta não chega ao lançamento de magias', () => {
  assert.ok(hud.includes('stopImmediatePropagation'), 'o ouvinte das cartas devia parar a tecla ali mesmo');
});

test('o lançamento de magias por tecla retorna cedo quando pausado', () => {
  const kdStart = player.indexOf("addEventListener('keydown'");
  const kdBody = player.slice(kdStart, player.indexOf("addEventListener('keyup'"));
  assert.ok(kdBody.includes('if (!S.playing || S.paused || isTyping(e)) return;'), 'o keydown devia voltar cedo quando pausado');
  const guard = kdBody.indexOf('if (!S.playing || S.paused || isTyping(e)) return;');
  const spell = kdBody.indexOf('beginCharge(dn)'); // tecla inicia a carga (o lançamento sai no keyup); antes era pressSpell direto
  assert.ok(guard >= 0 && spell > guard, 'a guarda de pausa devia vir antes do lançamento');
});

test('as cartas são botões clicáveis (o ponteiro destrava na pausa)', () => {
  assert.ok(showBody.includes('<button class="perk"'), 'as cartas deviam ser botões');
  assert.ok(showBody.includes('b.onclick = () => choosePerk('), 'o clique na carta devia escolher');
});

test('com o jogo pausado nada se move nem lança: o loop principal congela tudo', () => {
  assert.ok(main.includes('if (S.playing && !S.paused) {'), 'o loop devia guardar a lógica atrás de !S.paused');
  const stepStart = main.indexOf('export function stepWorld');
  const stepBody = main.slice(stepStart, main.indexOf('function frame('));
  assert.ok(stepBody.includes("sys('magias', () => updateSpells(dt, now))"), 'as magias deviam rodar dentro do bloco pausável');
  const moveStart = player.indexOf('export function updatePlayer');
  const moveBody = player.slice(moveStart, player.indexOf('export function damagePlayer'));
  assert.ok(moveBody.includes('if (S.playing && !S.paused) {'), 'o movimento devia ser guardado por !S.paused');
  assert.ok(moveBody.includes('if (locked() && (!S.playing || S.paused || S.tutorial)) document.exitPointerLock();'), 'pausar devia destravar o ponteiro para a seta voltar');
});
