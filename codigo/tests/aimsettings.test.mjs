// Inverter eixo Y e sensibilidade separada por método de mira (item 27).
// A matemática é pura (core/aimsettings.js); a fiação nos 4 métodos de mira
// (mouse, toque, controle, gesto) é conferida por leitura de código.
// Roda no Node: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clampGestureSens, gestureAimPoint, yInv } from '../src/core/aimsettings.js';

test('yInv: normal mantém o sinal, invertido troca', () => {
  assert.equal(yInv(false), 1);
  assert.equal(yInv(undefined), 1); // save antigo sem a opção: normal
  assert.equal(yInv(true), -1);
});

test('sensibilidade do gesto: padrão 1, limites 0,3–3', () => {
  assert.equal(clampGestureSens(undefined), 1);
  assert.equal(clampGestureSens(2), 2);
  assert.equal(clampGestureSens(99), 3);
  assert.equal(clampGestureSens(0), 1); // 0 vira padrão, não trava a mira
  assert.equal(clampGestureSens(0.1), 0.3);
});

test('mira por gesto: sensibilidade afasta/aproxima do centro', () => {
  const w = 1000, h = 800;
  assert.deepEqual(gestureAimPoint(500, 400, w, h, 1, false), { x: 500, y: 400 }); // centro não se mexe
  assert.deepEqual(gestureAimPoint(600, 400, w, h, 1, false), { x: 600, y: 400 }); // sens 1: igual à mão
  assert.deepEqual(gestureAimPoint(600, 400, w, h, 2, false), { x: 700, y: 400 }); // sens 2: o dobro do desvio
  assert.deepEqual(gestureAimPoint(600, 400, w, h, 0.5, false), { x: 550, y: 400 }); // sens 0,5: metade do desvio
});

test('mira por gesto: Y invertido espelha na vertical e fica na tela', () => {
  const w = 1000, h = 800;
  assert.deepEqual(gestureAimPoint(500, 300, w, h, 1, true), { x: 500, y: 500 }); // mão em cima mira embaixo
  assert.deepEqual(gestureAimPoint(500, 500, w, h, 1, true), { x: 500, y: 300 }); // mão embaixo mira em cima
  assert.deepEqual(gestureAimPoint(500, 300, w, h, 2, true), { x: 500, y: 600 }); // invertido + sens 2
  assert.deepEqual(gestureAimPoint(-100, 900, w, h, 3, false), { x: 0, y: 800 }); // fora da tela: trava na borda
});

test('fiação: inversão do Y nos 3 métodos de câmera (mouse, toque, controle)', () => {
  const player = readFileSync(new URL('../src/player.js', import.meta.url), 'utf8');
  assert.ok(player.includes('yInv(settings.invertY) * e.movementY * MOUSE_SENS'), 'mouse sem inversão do Y');
  assert.ok(player.includes('yInv(settings.invertY) * (e.clientY - look.y) * sens'), 'toque sem inversão do Y');
  const access = readFileSync(new URL('../src/ui/access.js', import.meta.url), 'utf8');
  assert.ok(access.includes('yInv(settings.invertY) * dz(gp.axes[3])'), 'controle sem inversão do Y');
  assert.ok(access.includes("import { yInv } from '../core/aimsettings.js'"), 'access sem importar yInv');
});

test('fiação: mira por gesto usa sensibilidade própria e inversão em todos os usos', () => {
  const aim = readFileSync(new URL('../src/aim.js', import.meta.url), 'utf8');
  assert.ok(aim.includes('export const handAim = p => gestureAimPoint(p.x, p.y, innerWidth, innerHeight, settings.gestureSens, settings.invertY);'), 'falta handAim');
  assert.ok(aim.includes('handAim(S.hand.pts[9])'), 'retícula sem handAim');
  const spells = readFileSync(new URL('../src/magic/spells.js', import.meta.url), 'utf8');
  assert.ok(spells.includes('handAim(hand.pts[9])'), 'magias com a mão sem handAim');
  assert.ok(spells.includes('handAim(hand.pts[8])'), 'raio/teleporte com a mão sem handAim');
  assert.ok(!spells.includes('aimPoint(hand.pts[9])') && !spells.includes('aimPoint(hand.pts[8])'), 'ainda há mira por gesto sem passar por handAim');
  const voice = readFileSync(new URL('../src/magic/voice.js', import.meta.url), 'utf8');
  assert.ok(voice.includes('handAim(S.hand.pts[9])') && voice.includes('handAim(S.hand.pts[8])'), 'comandos de voz sem handAim');
});

test('fiação: Configurações tem o interruptor de inversão e o controle de sensibilidade', () => {
  const settings = readFileSync(new URL('../src/core/settings.js', import.meta.url), 'utf8');
  assert.ok(settings.includes('invertY: false, gestureSens: 1'), 'falta o padrão nas settings');
  const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
  assert.ok(hud.includes("['setinverty', 'invertY']"), 'Configurações sem o interruptor de inversão');
  assert.ok(hud.includes("['setgesture', 'gestureSens']"), 'Configurações sem o controle de sensibilidade do gesto');
  assert.ok(hud.includes("$('setgesture').value = settings.gestureSens ?? 1"), 'sensibilidade do gesto sem restaurar o valor salvo');
  const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="setinverty"'), 'falta o checkbox de inversão no HTML');
  assert.ok(html.includes('id="setgesture"'), 'falta o controle de sensibilidade no HTML');
  const en2 = readFileSync(new URL('../src/ui/i18n_en2.js', import.meta.url), 'utf8');
  assert.ok(en2.includes("'Inverter eixo Y (cima vira baixo)': 'Invert Y axis (up becomes down)'"), 'falta a tradução da inversão');
  assert.ok(en2.includes("'Sensibilidade da mira por gesto': 'Gesture aim sensitivity'"), 'falta a tradução da sensibilidade');
});
