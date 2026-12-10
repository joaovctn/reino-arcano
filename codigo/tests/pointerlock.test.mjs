// Pointer lock de volta no modo sem câmera (reverte o "mouse livre" de 3a6ef63).
// Esquema final decidido pelo João: sem câmera no desktop o mouse TRAVA no jogo
// como antes — clicou no mundo, trava; a câmera vira com o movimento normal do
// mouse (movementX/Y, estilo CS); a seta some durante o jogo; Esc destrava e pausa.
// O clique esquerdo no mundo trava o ponteiro quando destravado; travado, o botão
// ESQUERDO desenha o traço (Corte/telecinese) a partir da seta virtual, e a mira
// volta ao centro da tela. O botão direito não faz nada.
// Q-101: o Tab solta o cursor SEM pausar, para clicar na magia na barra no meio da
// partida — com a seta visível a barra lança; clicar no mundo trava de novo.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const player = readFileSync(new URL('../src/player.js', import.meta.url), 'utf8');
const aim = readFileSync(new URL('../src/aim.js', import.meta.url), 'utf8');
const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');

// --- o mouse livre não existe mais ---
test('mouse livre removido: sem freeMouse, isClick ou cursor em cruz', () => {
  for (const gone of ['freeMouse', 'isClick', 'CLICK_DRAG_PX', 'crosshair', 'freeHint']) {
    assert.ok(!player.includes(gone), `ainda resta ${gone} em player.js`);
  }
  assert.ok(!aim.includes('mouseX'), 'aim.js não pode rastrear a posição do mouse');
});

// --- tryLock e o handler de pointerlockchange ---
const lockStart = player.indexOf('function tryLock()');
const lockEnd = player.indexOf('world.onpointerdown');
const lockBlock = player.slice(lockStart, lockEnd);

test('tryLock trava o ponteiro também no modo sem câmera', () => {
  assert.ok(!lockBlock.includes('freeMouse'), 'tryLock não pode pular o modo sem câmera');
  assert.ok(lockBlock.includes('world.requestPointerLock()'), 'tryLock devia pedir o pointer lock');
});

test('soltar o pointer lock pausa o jogo — exceto quando foi o Tab soltando o cursor (Q-101)', () => {
  assert.ok(lockBlock.includes('shouldPauseOnUnlock'), 'destravar devia decidir pela função pura shouldPauseOnUnlock');
  assert.ok(lockBlock.includes('cursorFree = false'), 'travar de novo devia limpar o cursor solto');
  assert.ok(!lockBlock.includes('if (S.playing && !S.paused && !S.tutorial) togglePause();'), 'o pause direto não pode mais existir: Tab não pode pausar');
});

test('menus destravam o ponteiro para a seta voltar', () => {
  assert.ok(player.includes('if (locked() && (!S.playing || S.paused || S.tutorial)) document.exitPointerLock();'), 'updatePlayer devia sair do lock nos menus');
});

test('Continuar (despausar) trava o mouse de novo também sem câmera', () => {
  assert.ok(hud.includes('if (!S.paused && !MOBILE) { try {'), 'togglePause devia pedir o lock ao despausar');
  assert.ok(!hud.includes('!S.noCamera'), 'togglePause não pode pular o modo sem câmera');
});

// --- onpointerdown / onpointermove / onpointerup: o mouse travado ---
const downStart = player.indexOf('world.onpointerdown');
const downEnd = player.indexOf('world.onpointermove');
const downBlock = player.slice(downStart, downEnd);
const moveStart = player.indexOf('world.onpointermove');
const moveEnd = player.indexOf('world.onpointerup');
const moveBlock = player.slice(moveStart, moveEnd);
const upStart = player.indexOf('world.onpointerup');
const upEnd = player.indexOf('// ---------- terceira pessoa');
const upBlock = player.slice(upStart, upEnd);

test('primeiro clique no mundo trava o ponteiro (não lança nada)', () => {
  assert.ok(downBlock.includes("if (e.pointerType === 'mouse' && !MOBILE && S.playing && !S.paused) tryLock();"), 'o clique devia chamar tryLock');
  assert.ok(!downBlock.includes('pressSpell(selected.id'), 'o clique no mundo não pode lançar');
});

test('travado: botão ESQUERDO desenha o traço a partir da seta virtual (centro) — o direito não faz nada', () => {
  assert.ok(downBlock.includes("strokeDown(center(), performance.now(), 'mouse')"), 'o botão esquerdo devia iniciar o traço na seta virtual');
  assert.ok(downBlock.includes('if (e.button === 2) { lockNearest(); return; }'), 'v27: o direito trava o alvo e sai antes de qualquer traço');
  assert.ok(upBlock.includes("if (e.button === 0 && vc) { strokeUp(); vc = null; }"), 'soltar o esquerdo devia fechar o traço');
  assert.ok(!upBlock.includes('e.button === 2'), 'nenhum botão direito pode fechar o traço');
  assert.ok(moveBlock.includes('(e.buttons & 1)'), 'o arraste do traço devia seguir o botão esquerdo segurado');
  assert.ok(!moveBlock.includes('(e.buttons & 2)'), 'o arraste não pode seguir o botão direito');
});

// v26: a câmera continua girando DURANTE o traço (pedido do João); o traço liga o ponto do
// mundo onde o clique começou (vc.w0, projetado na tela) até a mira no centro.
test('travado: a câmera vira com movementX/Y, inclusive enquanto corta (traço varrendo)', () => {
  assert.ok(moveBlock.includes('player.yaw -= e.movementX * MOUSE_SENS'), 'a câmera devia virar com movementX');
  assert.ok(moveBlock.includes('vc.w0.clone().project(camera)'), 'o início do traço devia acompanhar o ponto do mundo');
  assert.ok(moveBlock.includes('strokeSweep('), 'o traço devia ir do ponto inicial até a mira');
  assert.ok(!moveBlock.includes('vc.x = clamp(vc.x + e.movementX'), 'a câmera não pode mais travar enquanto corta');
});

test('a mira volta ao centro da tela no modo sem câmera (aim.js)', () => {
  assert.ok(aim.includes("S.hand?.pts?.[9] ? handAim(S.hand.pts[9]) : { x: innerWidth / 2, y: innerHeight / 2 }"), 'updateAim devia mirar no centro sem a mão');
  assert.ok(!aim.includes('mouse livre'), 'não pode restar menção ao mouse livre em aim.js');
});
