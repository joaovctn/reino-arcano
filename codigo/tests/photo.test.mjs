// Modo foto completo (item 22): câmera orbital ao redor do mago, com a ação pausada e
// a interface escondida. A matemática pura vive em ui/photomath.js; a fiação com o jogo
// (pausa, HUD, foto limpa) é conferida por leitura de código. Roda no Node: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PHOTO_LIMITS, createPhotoState, orbitBy, orbitPose, zoomBy } from '../src/ui/photomath.js';

const approx = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} deveria ser ${b}`);

test('órbita: ângulo 0 põe a câmera atrás do mago, olhando para ele', () => {
  const st = createPhotoState();
  const p = orbitPose(st, 10, 5, 20);
  approx(p.pos.x, 10); approx(p.pos.y, 7.2); approx(p.pos.z, 27);
  approx(p.look.x, 10); approx(p.look.y, 6.5); approx(p.look.z, 20);
});

test('órbita: girar 90° move a câmera para o lado', () => {
  const st = createPhotoState(); st.angle = Math.PI / 2;
  const p = orbitPose(st, 0, 0, 0);
  approx(p.pos.x, 7); approx(p.pos.z, 0);
});

test('arrastar gira e sobe/desce a câmera, com limites', () => {
  const st = createPhotoState();
  orbitBy(st, 100, 0); // arrastar para a direita gira para a esquerda
  assert.ok(st.angle < 0);
  orbitBy(st, 0, 10000); // subir muito trava no teto
  assert.equal(st.height, PHOTO_LIMITS.maxH);
  orbitBy(st, 0, -10000); // descer muito trava no chão
  assert.equal(st.height, PHOTO_LIMITS.minH);
});

test('rodinha aproxima e afasta, com limites', () => {
  const st = createPhotoState();
  zoomBy(st, -100); assert.equal(st.dist, PHOTO_LIMITS.minDist);
  zoomBy(st, 100); assert.equal(st.dist, PHOTO_LIMITS.maxDist);
  zoomBy(st, -1); assert.equal(st.dist, PHOTO_LIMITS.maxDist - 1);
});

test('fiação: entrar no modo foto pausa, esconde o HUD e mostra a barra', () => {
  const photo = readFileSync(new URL('../src/ui/photo.js', import.meta.url), 'utf8');
  assert.ok(photo.includes('export function enterPhotoMode()'), 'falta enterPhotoMode');
  assert.ok(photo.includes('S.paused = true'), 'entrar não pausa a ação');
  assert.ok(photo.includes("$('hudwrap').classList.add('hide')"), 'entrar não esconde a interface');
  assert.ok(photo.includes("$('photobar').hidden = false"), 'entrar não mostra a barra do modo foto');
  assert.ok(photo.includes('export function exitPhotoMode()'), 'falta exitPhotoMode');
  assert.ok(photo.includes('S.paused = false'), 'sair não retoma o jogo');
  assert.ok(photo.includes("if (!photoMode.on) { // no modo foto a foto sai limpa"), 'foto no modo foto devia sair sem marca d\'água');
  assert.ok(photo.includes('export function orbitCamera'), 'falta orbitCamera');
});

test('fiação: a câmera do jogador usa a órbita e o Esc/rodinha/arrastar controlam o modo', () => {
  const player = readFileSync(new URL('../src/player.js', import.meta.url), 'utf8');
  assert.ok(player.includes('if (photoMode.on) { // modo foto (item 22)'), 'updatePlayer sem ramo do modo foto');
  assert.ok(player.includes('updateAvatar(dt);\n    orbitCamera(camera, player.x,'), 'modo foto sem avatar visível nem órbita');
  assert.ok(player.includes('if (!photoMode.on) camera.rotation.set'), 'rotação normal sobrescreveria o lookAt da órbita');
  assert.ok(player.includes("if (photoMode.on) { exitPhotoMode(); return; }"), 'Esc não sai do modo foto');
  assert.ok(player.includes("if (photoMode.on) { zoomBy(photoMode, e.deltaY > 0 ? 1 : -1); return; }"), 'rodinha não dá zoom no modo foto');
  assert.ok(player.includes('photoLook = { id: e.pointerId, x: e.clientX, y: e.clientY }'), 'arrastar não inicia a órbita');
  assert.ok(player.includes('orbitBy(photoMode, e.clientX - photoLook.x,'), 'arrastar não orbita');
});

test('fiação: botão da câmera abre o modo foto e a barra tira a foto limpa', () => {
  const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
  assert.ok(hud.includes("enterPhotoMode();"), 'botão 📸 não abre o modo foto');
  assert.ok(hud.includes("$('phototake').onclick"), 'barra do modo foto sem botão de foto');
  assert.ok(hud.includes('exitPhotoMode(); // fim de partida fecha o modo foto'), 'fim de partida não fecha o modo foto');
  const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="photobar"'), 'falta a barra do modo foto no HTML');
  assert.ok(html.includes('id="phototake"'), 'falta o botão de foto na barra');
  assert.ok(html.includes('id="photoexit"'), 'falta o botão de sair na barra');
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('#photobar'), 'falta estilo da barra do modo foto');
});
