// v27 lote A: alvo travado, barra personalizável, diário + bússola, portais e névoa do mapa.
// Esses módulos mexem em three.js e no DOM, então aqui conferimos a "fiação" pelo código-fonte
// (o comportamento de verdade foi conferido no navegador com o roteiro de QA).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

test('alvo travado tem prioridade sobre a mira assistida comum', () => {
  assert.ok(src('aim.js').includes('lockedTarget() || pickAssistTarget(p, enemies, r)'));
});
test('teclas: U troca o alvo a pé (montado continua sendo o sopro), . diário, , barra', () => {
  const p = src('player.js');
  assert.ok(p.includes("if (e.code === 'KeyU') { if (mount.on) castDragonBreath(); else cycleTarget(); }"));
  assert.ok(p.includes("if (e.code === 'Period') toggleQuestLog();"));
  assert.ok(p.includes("if (e.code === 'Comma') openHotbarEditor();"));
});
test('o laço do jogo atualiza alvo, bússola e portais', () => {
  const m = src('main.js');
  assert.ok(m.includes('updateTarget(dt, now); updateQuestLog();'));
  assert.ok(m.includes("sys('portais', () => updateTravel(dt, now));"));
});
test('a barra aplica a personalização depois de criar os botões', () => {
  assert.ok(src('ui/hud.js').includes('applyHotbar();'));
});
test('portais: lista calculada só quando pedida (evita REGIONS indefinido no carregamento)', () => {
  const t = src('world/travel.js');
  assert.ok(t.includes('export const portals = () => PL ??='));
  assert.ok(!/^export const PORTALS/m.test(t));
});
test('névoa: grade 64×64 em bits cabe em 512 bytes', () => {
  assert.equal(64 * 64 / 8, 512);
  assert.ok(src('world/travel.js').includes('new Uint8Array(G * G / 8)'));
});
