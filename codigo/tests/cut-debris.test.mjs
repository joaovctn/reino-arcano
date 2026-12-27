// Corte soltando pedra em tudo, inclusive no ar (?v=65, 2026-12-07):
// João cortava o ar e chovia pedra cinza; o campo ficava lotado de pedras.
// Causas: (1) kindOf() classificava QUALQUER material desconhecido como pedra
// ('rock') — grama/terra de morro, metal escuro, clone de folha; (2) o teste de
// acerto usava o raio inteiro de margem — um traço no céu perto de um morro
// grande "cortava" o morro; (3) morro/muro não tinham mats certos; (4) o
// entulho durava 7-11 s e o topo do morro 45 s.
// Roda no Node puro, sem navegador: node --test
// (three não está no node_modules, então os módulos 3D entram como texto.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { slashPlaneTol, slashReachR } from '../src/magic/slashcalc.js';

const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const rubble = src('fx/rubble.js');
const spells = src('magic/spells.js');
const destruction = src('fx/destruction.js');

// --- margens do acerto: regras puras, testadas de verdade ---
test('slashReachR: redondo grande limita em 4 m; pequeno e caixa mantêm o raio', () => {
  assert.equal(slashReachR(18, false), 4); // morro: antes 18 m de margem
  assert.equal(slashReachR(4, false), 4);
  assert.equal(slashReachR(0.5, false), 0.5); // árvore: igual a antes
  assert.equal(slashReachR(10, true), 10); // casa com caixa: igual a antes
});

test('slashPlaneTol: redondo grande tolera no máximo 6 m + 1,5; caixa mantém r + 1,5', () => {
  assert.equal(slashPlaneTol(18, false), 7.5); // morro: antes 19,5 m
  assert.equal(slashPlaneTol(6, false), 7.5);
  assert.equal(slashPlaneTol(0.5, false), 2);
  assert.equal(slashPlaneTol(10, true), 11.5); // casa com caixa: igual a antes
});

// --- destroço com o material certo ---
test('kindOf: morro solta grama/terra, árvore madeira/folha — nunca pedra de árvore', () => {
  assert.ok(rubble.includes("[M.moundGrass, 'leaf']"), 'grama do morro devia virar tufo (leaf)');
  assert.ok(rubble.includes("[M.moundDirt, 'gravel']"), 'terra do morro devia virar torrão (gravel)');
  assert.ok(rubble.includes("[M.bark, 'log']"), 'casca devia continuar tora');
  assert.ok(rubble.includes("[M.leaves, 'leaf']"), 'folha devia continuar tufo');
  assert.ok(rubble.includes("[M.stone, 'rock']"), 'pedra de verdade devia continuar pedra');
});

test('kindOf: material desconhecido NÃO vira pedra', () => {
  assert.ok(rubble.includes('return KIND.get(m) || null;'), 'desconhecido devia voltar null, não rock');
  assert.ok(!rubble.includes("? 'rock' : null"), 'não pode restar o fallback que classificava tudo como pedra');
});

test('burst: sem material mapeável, usa o material dado — nunca inventa pedra', () => {
  assert.ok(rubble.includes("kinds.push(['rock', mats[0]])"), 'o fallback devia usar mats[0]');
  assert.ok(!rubble.includes("kinds.push(['rock', M.stone])"), 'não pode restar o fallback de pedra inventada');
  assert.ok(rubble.includes('if (!mats.length) return;'), 'sem material nenhum, não devia soltar nada');
});

test('throwDebris: sem mats, deriva do kind (árvore/morro) em vez de pedra', () => {
  assert.ok(destruction.includes('const DEBRIS_MATS = { tree: [M.bark, M.leaves], hill: [M.moundGrass, M.moundDirt] };'), 'falta o mapa de destroço por kind');
  assert.ok(destruction.includes('burst(t.mats || DEBRIS_MATS[t.kind] || [M.stone]'), 'throwDebris devia derivar do kind');
  assert.ok(!destruction.includes('burst(t.mats || [M.stone]'), 'não pode restar o fallback direto para pedra');
});

test('M define os materiais do morro e buildings.js usa eles', () => {
  const mats = src('core/materials.js');
  assert.ok(mats.includes('moundGrass:'), 'M devia ter moundGrass');
  assert.ok(mats.includes('moundDirt:'), 'M devia ter moundDirt');
  const buildings = src('world/buildings.js');
  assert.ok(buildings.includes('mats: [M.moundGrass, M.moundDirt]'), 'o morro devia declarar os mats certos');
  assert.ok(!buildings.includes('const moundGrass'), 'não pode restar o material local fora do mapa');
});

test('muro da torre: tem mats de pedra (é pedra de verdade) e não quebra o claim', () => {
  const towers = src('world/towers.js');
  assert.equal((towers.match(/kind: 'wall', solid: true, hp: 99, mats: \[M\.stone\]/g) || []).length, 2, 'os dois muros deviam ter mats [M.stone]');
  const things = src('world/things.js');
  assert.ok(things.includes("if (typeof t.take !== 'function') return null;"), 'claim devia recusar coisa sem grupo para fatiar');
});

// --- corte sem acerto não solta destroço sólido ---
test('slash: throwDebris só dentro do ramo de acerto; o chão só ganha poeira/faísca', () => {
  const start = spells.indexOf('export function slash');
  const slash = spells.slice(start, spells.indexOf('  return cuts;\n}', start) + '  return cuts;\n}'.length); // a função INTEIRA (o teste anterior parava no loop de inimigos e não via o 2º throwDebris)
  const hitsBranch = slash.slice(slash.indexOf('if (hits(t.pos'));
  assert.ok(hitsBranch.includes('throwDebris(t, camera.position'), 'o destroço devia sair só no acerto');
  assert.equal((slash.match(/throwDebris\(/g) || []).length, 1, 'slash não devia ter outro throwDebris fora do acerto');
  const impact = slash.slice(slash.indexOf('if (cuts > 0)'));
  assert.ok(!impact.includes('throwDebris'), 'o impacto do acerto não devia chover pedra no ar (hitP, 18 m à frente da câmera)');
  const power = src('magic/power.js');
  const scar = power.slice(power.indexOf('export function cutScar'), power.indexOf('// golpe perfeito'));
  assert.ok(!scar.includes('throwDebris') && !scar.includes('burst(') && !scar.includes('spawnRubble'), 'a cicatriz no chão não devia soltar destroço');
});

// --- o teste de acerto não fatia coisa fora do traço visível ---
test('slash: redondo grande ganha colunas laterais e margens limitadas; caixa não muda', () => {
  assert.ok(spells.includes('else if (r > 2) cols = [-1, -.5, 0, .5, 1].map(f => side.clone().multiplyScalar(f * r * .95))'), 'morro devia ganhar colunas laterais');
  assert.ok(spells.includes('hits(t.pos, r, t.height, cols, slashReachR(r, boxed), slashPlaneTol(r, boxed))'), 'o acerto devia usar as margens limitadas');
  assert.ok(spells.includes('if (typeof t.take !== \'function\') continue;'), 'coisa sem grupo não devia ser cortada');
  assert.ok(spells.includes('hits(e.pos, e.radius, e.height, [V()])'), 'inimigo devia manter o acerto de antes');
});

// --- entulho não lota o campo para sempre ---
test('rubble some mais rápido; topo do morro não fica 45 s no chão', () => {
  assert.ok(rubble.includes('life = rand(5, 8)'), 'o entulho devia durar 5-8 s, não 7-11 s');
  assert.ok(!rubble.includes('life = rand(7, 11)'), 'não pode restar a vida longa do entulho');
  assert.ok(destruction.includes("kind === 'hill' ? 20 : kind === 'tree' ? 8 : 12"), 'o topo do morro devia durar 20 s, não 45 s');
  assert.ok(!destruction.includes("kind === 'hill' ? 45 : 12"), 'não pode restar os 45 s do topo do morro');
});
