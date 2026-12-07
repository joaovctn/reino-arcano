// Mouse livre no modo sem câmera (desktop): tudo tem que funcionar pelo mouse,
// sem teclado e sem pointer lock.
// Bug reportado pelo João: no modo sem câmera, clicar na barra de magias com o mouse
// não funcionava — o primeiro clique travava o ponteiro (pointer lock), o navegador
// escondia a seta e mandava todos os eventos para o canvas, e soltar o mouse (Esc)
// pausava o jogo. Só as teclas 1-9 e a rodinha selecionavam magia.
// A correção: sem câmera no desktop o mouse fica LIVRE (nunca trava o ponteiro) —
// clique esquerdo no mundo lança a selecionada no ponto do cursor, arrastar gira a
// câmera, botão direito desenha traço, e a mira segue a seta do mouse.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const player = readFileSync(new URL('../src/player.js', import.meta.url), 'utf8');
const aim = readFileSync(new URL('../src/aim.js', import.meta.url), 'utf8');
const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');

// --- tryLock: isola a função e o handler de pointerlockchange ---
const lockStart = player.indexOf('function tryLock()');
const lockEnd = player.indexOf('world.onpointerdown');
const lockBlock = player.slice(lockStart, lockEnd);

test('tryLock nunca trava o ponteiro no modo sem câmera (mouse livre)', () => {
  assert.ok(lockBlock.includes('if (freeMouse()) return;'), 'tryLock devia retornar cedo no mouse livre');
  assert.ok(player.includes('export const freeMouse = () => S.noCamera && !S.landmarker && !MOBILE;'), 'freeMouse devia ser: sem câmera, sem landmarker, não-mobile');
});

test('soltar o pointer lock não pausa o jogo no mouse livre', () => {
  assert.ok(lockBlock.includes('!freeMouse()) togglePause()'), 'a pausa ao destravar devia ser ignorada no mouse livre');
});

test('trocar para o modo sem câmera destrava um ponteiro travado', () => {
  assert.ok(player.includes('if (locked() && (freeMouse() || !S.playing || S.paused || S.tutorial)) document.exitPointerLock();'), 'updatePlayer devia sair do lock ao entrar no mouse livre');
});

test('Continuar (despausar) não trava o mouse de novo no modo sem câmera', () => {
  assert.ok(hud.includes('if (!S.paused && !MOBILE && !S.noCamera)'), 'togglePause devia pular o requestPointerLock quando sem câmera');
});

// --- onpointerdown / onpointerup: isola os handlers do mundo ---
const downStart = player.indexOf('world.onpointerdown');
const downEnd = player.indexOf('world.onpointermove');
const downBlock = player.slice(downStart, downEnd);
const upStart = player.indexOf('world.onpointerup');
const upEnd = player.indexOf('// ---------- terceira pessoa');
const upBlock = player.slice(upStart, upEnd);

test('clique esquerdo no mundo (mouse livre) lança a selecionada no ponto do cursor', () => {
  assert.ok(upBlock.includes('pressSpell(selected.id, { x: e.clientX, y: e.clientY })'), 'o pointerup devia lançar a selecionada nas coordenadas do cursor');
  assert.ok(downBlock.includes("if (e.pointerType === 'mouse' && freeMouse() && S.playing && !S.paused)"), 'falta o ramo de mouse livre no pointerdown');
});

test('arrastar com o botão esquerdo gira a câmera em vez de lançar', () => {
  assert.ok(upBlock.includes('isClick(look.x0, look.y0, e.clientX, e.clientY)'), 'o lançamento devia exigir clique (sem arrastar)');
  assert.ok(downBlock.includes('look = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }'), 'o press devia registrar o ponto inicial do arrastar');
});

test('magia de segurar canaliza no press e solta no release (mouse livre)', () => {
  assert.ok(downBlock.includes("(SPELL[selected.id]?.hold || selected.id === 'storm')"), 'o press devia detectar magia de segurar');
  assert.ok(upBlock.includes('if (castHeld) { releaseSpell(selected.id); castHeld = false; }'), 'o release devia soltar a magia de segurar');
});

test('botão direito continua desenhando traço na posição do cursor (mouse livre)', () => {
  assert.ok(downBlock.includes("strokeDown({ x: e.clientX, y: e.clientY }, performance.now(), 'mouse')"), 'o botão direito devia desenhar o traço no cursor');
});

test('a mira segue a seta do mouse no modo sem câmera (aim.js)', () => {
  assert.ok(aim.includes("S.noCamera && !S.landmarker ? { x: mouseX, y: mouseY }"), 'updateAim devia usar a posição do mouse no modo sem câmera');
  assert.ok(aim.includes("if (e.pointerType === 'mouse') { mouseX = e.clientX; mouseY = e.clientY; }"), 'a posição do mouse devia ser rastreada');
});

// --- isClick: teste funcional de verdade (extrai a função pura do fonte) ---
const m = player.match(/export const isClick = \(([^)]*)\) => ([^;]+);/);
assert.ok(m, 'isClick não encontrada em player.js');
const isClick = new Function(m[1].replace('CLICK_DRAG_PX', '8'), 'return ' + m[2]);

test('isClick: parado é clique, arrastado não é', () => {
  assert.equal(isClick(100, 100, 100, 100), true);
  assert.equal(isClick(100, 100, 105, 103), true); // 5,8 px: dentro da folga
  assert.equal(isClick(100, 100, 130, 100), false); // 30 px: arrastar
  assert.equal(isClick(100, 100, 100, 150), false);
});
