// v28.0: controles de celular (esquerda anda, direita gira câmera, Corte arma risco) e visual/animações.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { touchZoneAction } from '../src/ui/touchlogic.js';

test('touchZoneAction: esquerda anda, direita gira câmera por padrão', () => {
  assert.equal(touchZoneAction({ clientX: 100, width: 800 }), 'move');
  assert.equal(touchZoneAction({ clientX: 600, width: 800 }), 'look');
});

test('touchZoneAction: com Modo Corte armado, qualquer lado da tela faz o corte', () => {
  assert.equal(touchZoneAction({ clientX: 100, width: 800, slashArmed: true }), 'slash');
  assert.equal(touchZoneAction({ clientX: 650, width: 800, slashArmed: true }), 'slash');
});

test('touchZoneAction: modo gestos antigo só entra se legacyGesture estiver ligado', () => {
  assert.equal(touchZoneAction({ clientX: 600, width: 800, legacyGesture: true }), 'legacy');
  assert.equal(touchZoneAction({ clientX: 100, width: 800, legacyGesture: true }), 'move');
});

const coop = readFileSync(new URL('../src/net/coop.js', import.meta.url), 'utf8');
const npc = readFileSync(new URL('../src/world/npc.js', import.meta.url), 'utf8');
const player = readFileSync(new URL('../src/player.js', import.meta.url), 'utf8');

test('v28 visual: mago tem capa solta, cajado inclinado e animateWizard (sem cone rígido)', () => {
  assert.ok(coop.includes('export function animateWizard('), 'animateWizard deve ser exportada');
  assert.ok(coop.includes('capeMat') && coop.includes('staff.rotation.set('), 'mago deve ter capa e cajado inclinado');
  assert.ok(!coop.includes('robe, bulk: 1.05'), 'cone rígido antigo deve ter sido removido do mago');
});

test('v28 visual: Mestre Aldric usa buildWizard articulado e animateWizard', () => {
  assert.ok(npc.includes('buildWizard()') && npc.includes('animateWizard('), 'Aldric deve usar o rig articulado');
});

test('v28 celular: player.js usa touchZoneAction e desarma slashTouch ao soltar', () => {
  assert.ok(player.includes('touchZoneAction('), 'player.js deve usar touchZoneAction');
  assert.ok(player.includes('armTouchSlash(false)'), 'corte no toque deve desarmar ao soltar o dedo');
});

test('v28.1 visual Zelda: engine.js aplica cel-shading 3D + rim light e daynight sincroniza zeldaStyle', () => {
  const engine = readFileSync(new URL('../src/core/engine.js', import.meta.url), 'utf8');
  const dn = readFileSync(new URL('../src/core/daynight.js', import.meta.url), 'utf8');
  assert.ok(engine.includes('export const zeldaStyle') && engine.includes('lights_fragment_end'), 'cel-shading 3D deve estar em engine.js');
  assert.ok(dn.includes('zeldaStyle.value = adv ? 1 : 0'), 'daynight.js deve sincronizar zeldaStyle com Visual Aventura');
});
