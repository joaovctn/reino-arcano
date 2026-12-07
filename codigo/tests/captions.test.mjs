// Legendas de som expandidas (item 12): direção da legenda e fiação dos avisos.
// Roda no Node puro: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { relDir } from '../src/core/math.js';

// yaw 0 olha para −Z (norte): à frente é z menor, à direita é x maior
test('relDir: frente, trás, direita e esquerda com yaw 0', () => {
  assert.equal(relDir(0, 0, 0, 0, -10), ' ↑');
  assert.equal(relDir(0, 0, 0, 0, 10), ' ↓');
  assert.equal(relDir(0, 0, 0, 10, 0), ' →');
  assert.equal(relDir(0, 0, 0, -10, 0), ' ←');
});

test('relDir: gira junto com o jogador', () => {
  assert.equal(relDir(Math.PI / 2, 0, 0, -10, 0), ' ↑'); // olhando para −X: −X é frente
  assert.equal(relDir(Math.PI / 2, 0, 0, 0, -10), ' →'); // −Z virou direita
  assert.equal(relDir(Math.PI, 0, 0, 0, 10), ' ↑'); // olhando para +Z: +Z é frente
});

test('relDir: diagonais caem no eixo dominante', () => {
  assert.equal(relDir(0, 0, 0, 8, -10), ' ↑'); // mais à frente que ao lado
  assert.equal(relDir(0, 0, 0, 10, -8), ' →'); // mais ao lado que à frente
});

// ---------- fiação: access.js não importa no Node (three) — checagem de trecho ----------
const access = readFileSync(new URL('../src/ui/access.js', import.meta.url), 'utf8');
for (const [nome, trecho] of [
  ['chefe chegando (rugido)', "roar: '👑 Chefe chegando'"],
  ['recompensa (perk)', "perk: '✨ Recompensa'"],
  ['cura (heal)', "heal: '💚 Cura recebida'"],
  ['showCaption exportada', 'export function showCaption'],
  ['showCaption respeita o interruptor', 'if (!settings.captions) return'],
  ['wrapCaptions usa showCaption', 'showCaption(label, a.find'],
  ['direção usa relDir', 'relDir(player.yaw, player.x, player.z']
]) test(`access.js: ${nome}`, () => assert.ok(access.includes(trecho), 'falta: ' + trecho));

const nemesis = readFileSync(new URL('../src/meta/nemesis.js', import.meta.url), 'utf8');
test('nemesis.js: volta do nêmesis legenda "por perto"', () => {
  assert.ok(nemesis.includes("showCaption('😈 Nêmesis por perto!')"));
});

const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
test('hud.js: vida baixa legenda uma vez por queda (borda, não a cada quadro)', () => {
  assert.ok(hud.includes("showCaption('❤️ Vida baixa!')"));
  assert.ok(hud.includes('lowHpCap'), 'falta a trava de borda lowHpCap');
  assert.ok(hud.includes('hp > 35'), 'falta o rearme ao recuperar vida');
});

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
test('main.js: missão vencida legenda "objetivo concluído" e toca o som de recompensa', () => {
  assert.ok(main.includes("showCaption('✅ Objetivo concluído!')"));
  assert.ok(main.includes('sound.perk?.()'));
});
