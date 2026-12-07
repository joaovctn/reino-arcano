// Progressão por nível com esforço (Parte B, item 1): XP, pontos de status,
// teto por nível, escala de inimigos e migração do progresso antigo.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STAT_POINTS_PER_LEVEL, TALENT_MAX_LEVEL, enemyLevelScale, levelForTalentLevel, migrateLevels, talentCap, xpNeed } from '../src/meta/levels.js';
import { TALENTS, buy, level as tLevel, meta } from '../src/meta/talents.js';

test('xpNeed: cada nível pede mais XP', () => {
  assert.equal(xpNeed(1), 105);
  assert.equal(xpNeed(10), 510);
  assert.ok(xpNeed(20) > xpNeed(10) && xpNeed(10) > xpNeed(1));
});

test('talentCap: teto de cada status sobe 1 a cada 5 níveis, até 5', () => {
  assert.equal(talentCap(1), 1);
  assert.equal(talentCap(5), 1);
  assert.equal(talentCap(6), 2);
  assert.equal(talentCap(10), 2);
  assert.equal(talentCap(11), 3);
  assert.equal(talentCap(16), 4);
  assert.equal(talentCap(21), 5);
  assert.equal(talentCap(100), 5);
  assert.equal(talentCap(0), 1); // nível inválido não quebra
});

test('levelForTalentLevel: nível de jogador para liberar cada nível de status', () => {
  assert.equal(levelForTalentLevel(1), 1);
  assert.equal(levelForTalentLevel(2), 6);
  assert.equal(levelForTalentLevel(3), 11);
  assert.equal(levelForTalentLevel(5), 21);
});

test('enemyLevelScale: inimigos ficam mais fortes com o nível do jogador', () => {
  assert.deepEqual(enemyLevelScale(1), { hpMul: 1, dmgMul: 1 });
  assert.deepEqual(enemyLevelScale(11), { hpMul: 1.6, dmgMul: 1.3 });
  assert.deepEqual(enemyLevelScale(21), { hpMul: 2.2, dmgMul: 1.6 });
  assert.deepEqual(enemyLevelScale(0), { hpMul: 1, dmgMul: 1 });
});

test('chegar ao máximo exige muitas horas: 9 status × 5 níveis = 45 pontos = nível 46', () => {
  assert.equal(TALENTS.length, 9);
  assert.equal(TALENT_MAX_LEVEL, 5);
  assert.equal(STAT_POINTS_PER_LEVEL, 1);
  const totalXp = Array.from({ length: 45 }, (_, i) => xpNeed(i + 1)).reduce((a, b) => a + b, 0);
  assert.equal(totalXp, 49275); // XP para ir do nível 1 ao 46
  assert.ok(totalXp > 40000, 'maximar tudo devia custar dezenas de milhares de XP');
});

test('migrateLevels: níveis antigos viram nível de jogador, sem perder nada', () => {
  // veterano: Vigor 3 + Dano 2, nível 3 → nível 11: o teto (3) cobre o Vigor 3 (M28)
  assert.deepEqual(migrateLevels({ level: 3, statPoints: 0 }, { vida: 3, dano: 2 }), { level: 11, statPoints: 0, spent: 5 });
  // dois status no nível 1: o total manda (1 + 2 = 3), o teto já cobre (1)
  assert.deepEqual(migrateLevels({ level: 1, statPoints: 0 }, { vida: 1, dano: 1 }), { level: 3, statPoints: 0, spent: 2 });
  // quem já tem nível alto não volta para trás
  assert.deepEqual(migrateLevels({ level: 30, statPoints: 4 }, { vida: 3 }), { level: 30, statPoints: 4, spent: 3 });
  // jogador novo: nada muda
  assert.deepEqual(migrateLevels({ level: 1, statPoints: 0 }, {}), { level: 1, statPoints: 0, spent: 0 });
  // valores estragados não quebram a migração
  assert.deepEqual(migrateLevels({ level: NaN, statPoints: -2 }, { vida: 'x', dano: 2 }), { level: 6, statPoints: 0, spent: 2 });
  assert.deepEqual(migrateLevels(undefined, undefined), { level: 1, statPoints: 0, spent: 0 });
});

// Compra de status com pontos (buy real, em cima do meta carregado em memória).
const keepLvl = meta.lvl, keepLevels = { ...meta.levels }, keepCrystals = meta.crystals;
function withMeta(level, points, levels = {}) {
  meta.lvl = { level, statPoints: points, xp: 0, points: 0, evo: [] };
  meta.levels = { ...levels };
}
test('buy: gasta 1 ponto de status e sobe o status', () => {
  withMeta(6, 2);
  assert.equal(buy('vida'), true);
  assert.equal(tLevel('vida'), 1);
  assert.equal(meta.lvl.statPoints, 1);
  assert.equal(meta.crystals, keepCrystals); // cristais não entram na compra
  withMeta(6, 0, { vida: 1 });
  assert.equal(buy('vida'), false); // sem ponto, não compra
  assert.equal(tLevel('vida'), 1);
});

test('buy: teto por nível trava a compra até subir de nível', () => {
  withMeta(5, 9); // nível 5: teto 1
  assert.equal(buy('dano'), true);
  assert.equal(buy('dano'), false); // 2º nível só no nível 6
  withMeta(6, 9, { dano: 1 });
  assert.equal(buy('dano'), true); // nível 6: teto 2
  assert.equal(buy('dano'), false);
});

test('buy: máximo absoluto é 5, mesmo com pontos sobrando e nível alto', () => {
  withMeta(30, 9, { gelo: 4 });
  assert.equal(buy('gelo'), true);
  assert.equal(tLevel('gelo'), 5);
  assert.equal(buy('gelo'), false);
  withMeta(30, 9);
  assert.equal(buy('inexistente'), false);
  assert.equal(buy('vida'), true);
});

// Restaura o meta para não vazar estado para outros arquivos de teste.
meta.lvl = keepLvl; meta.levels = keepLevels; meta.crystals = keepCrystals;

// Fiação: o resto do sistema usa as fórmulas novas.
const progress = readFileSync(new URL('../src/meta/progress.js', import.meta.url), 'utf8');
test('progress.js: subir de nível dá ponto de magia E de status, e migra o save antigo', () => {
  assert.ok(progress.includes('lvl.statPoints = (lvl.statPoints ?? 0) + STAT_POINTS_PER_LEVEL'), 'level-up devia dar ponto de status');
  assert.ok(progress.includes('migrateLevels(lvl, meta.levels)'), 'migração devia rodar no carregamento');
  assert.ok(progress.includes("lvl.migrated = true"), 'migração devia marcar que já rodou');
});
const enemies = readFileSync(new URL('../src/enemies/enemies.js', import.meta.url), 'utf8');
test('enemies.js: nascimento aplica a escala do nível do jogador', () => {
  assert.ok(enemies.includes('enemyLevelScale(lvl.level)'), 'spawn devia calcular a escala do nível');
  assert.ok(enemies.includes('lvlScale.hpMul') && enemies.includes('lvlScale.dmgMul'), 'vida e dano deviam escalar');
});
const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
test('HUD: barra de XP com nível e pontos de status', () => {
  assert.ok(html.includes('id="xpbar"') && html.includes('id="xpl"') && html.includes('id="xpp"'), 'falta a barra de XP no HTML');
  assert.ok(html.includes('ponto(s) de status'), 'a barra devia mostrar os pontos de status');
  assert.ok(css.includes('#bars .xp'), 'falta o estilo da barra de XP');
  assert.ok(hud.includes("$('xp').style.width"), 'updateHud devia atualizar a barra de XP');
  assert.ok(hud.includes("$('xpl').textContent = lvl.level"), 'updateHud devia mostrar o nível');
  assert.ok(hud.includes("$('xpp').textContent = lvl.statPoints"), 'updateHud devia mostrar os pontos de status');
  assert.ok(hud.includes('talentCap(lv)') && hud.includes('TALENT_MAX_LEVEL'), 'a tela de Talentos devia usar teto e máximo novos');
});
