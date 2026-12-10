import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  BUBBLE_CFG, CHAOS_POTIONS, DEFAULT_EXTRA_BAR, EXTRA_SPELLS, KATAMARI_CFG,
  SCULPT_MODES, UPSIDE_CFG, VILLAGER_LINES, classifyMicVolume, inTimeBubble,
  katamariGrow, pickVillagerLine, sculptSpec, toggleExtraBar
} from '../src/world/chaos39calc.js';

test('v39.0 #1 Katamari, #2 Bolha do Tempo, #4 Poções Caóticas e #5 Aldeões', () => {
  assert.ok(katamariGrow(KATAMARI_CFG.startR, 1) > KATAMARI_CFG.startR);
  assert.equal(katamariGrow(KATAMARI_CFG.maxR, 5), KATAMARI_CFG.maxR);
  assert.equal(inTimeBubble({ x: 0, z: 0 }, { x: 5, z: 5 }), true);
  assert.equal(inTimeBubble({ x: 0, z: 0 }, { x: 30, z: 0 }), false);
  assert.ok(BUBBLE_CFG.timeScale <= 0.1);
  assert.ok(CHAOS_POTIONS.shrink.scale < 0.3);
  assert.ok(VILLAGER_LINES.panic.length >= 3);
  assert.ok(pickVillagerLine('cheer', () => 0).length > 3);
});

test('v39.0 #6 Escultor, #7 Dimensão Invertida, #8 Sopro/Grito e #9 Barra Unificada', () => {
  assert.equal(SCULPT_MODES.length, 2);
  assert.ok(sculptSpec('raise').depth < 0);
  assert.ok(sculptSpec('dig').depth > 0);
  assert.equal(UPSIDE_CFG.chestReward, 40);
  assert.equal(classifyMicVolume(0.02), 'quiet');
  assert.equal(classifyMicVolume(0.12), 'blow');
  assert.equal(classifyMicVolume(0.35), 'shout');
  assert.ok(EXTRA_SPELLS.length >= 25);
  assert.equal(DEFAULT_EXTRA_BAR.length, 6);
  let bar = toggleExtraBar([], 'katamari');
  assert.deepEqual(bar, ['katamari']);
  bar = toggleExtraBar(bar, 'katamari');
  assert.deepEqual(bar, []);
});

test('v39.0 integração: hotbar.js unificada, loop em main.js e reação dos aldeões em spells.js', () => {
  const hb = fs.readFileSync(new URL('../src/ui/hotbar.js', import.meta.url), 'utf8');
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const sp = fs.readFileSync(new URL('../src/magic/spells.js', import.meta.url), 'utf8');
  assert.match(hb, /renderExtraHotbarButtons/);
  assert.match(hb, /buildExtraBarEditorHtml/);
  assert.match(main, /updateChaos39/);
  assert.match(sp, /triggerVillagerReaction/);
});

test('v39.1 barra sem limite de 8 e modo 2 barras exibe todas as magias especiais em #spells2', () => {
  let bar = [];
  for (const s of EXTRA_SPELLS) bar = toggleExtraBar(bar, s.id);
  assert.equal(bar.length, EXTRA_SPELLS.length);
  const hb = fs.readFileSync(new URL('../src/ui/hotbar.js', import.meta.url), 'utf8');
  assert.match(hb, /renderExtraHotbarButtons\(main, two, !!meta\.hotbar2\)/);
  assert.match(hb, /rest\.length > 0 \|\| extraCount > 0/);
});

test('v39.2 coop emotes recolhíveis no canto superior direito sem cobrir o polegar esquerdo', () => {
  const html = fs.readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  const hud = fs.readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
  assert.match(html, /id="emotebtn"/);
  assert.match(html, /id="emotes" hidden/);
  assert.match(css, /#coopbar\{position:fixed;right:12px;top:144px/);
  assert.match(hud, /\$\('emotebtn'\)\.onclick/);
});


