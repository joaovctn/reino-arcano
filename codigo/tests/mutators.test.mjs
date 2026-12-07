// Mutadores de batalha (item 7): escolha, validação e bônus de cristais.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_MUTATORS, MUTATORS, MUTATOR_BONUS, hasMut, mutBonus, validMutators } from '../src/enemies/mutators.js';

test('são 6 mutadores, ids únicos, cada um com +25% de cristais', () => {
  assert.equal(MUTATORS.length, 6);
  assert.equal(new Set(MUTATORS.map(m => m.id)).size, 6);
  for (const m of MUTATORS) { assert.ok(m.icon && m.name && m.desc); assert.equal(m.bonus, .25); }
  assert.equal(MUTATOR_BONUS, .25);
  assert.equal(MAX_MUTATORS, 3);
});

test('mutBonus: 0, 25, 50 e 75% por 0–3 mutadores', () => {
  assert.equal(mutBonus([]), 0);
  assert.equal(mutBonus(['swift']), .25);
  assert.equal(mutBonus(['swift', 'mana']), .5);
  assert.equal(mutBonus(['swift', 'mana', 'night']), .75);
  assert.equal(mutBonus(null), 0);
});

test('validMutators: só ids conhecidos, sem repetição, no máximo 3', () => {
  assert.deepEqual(validMutators(['swift', 'mana']), ['swift', 'mana']);
  assert.deepEqual(validMutators(['swift', 'swift', 'mana', 'night', 'horde']), ['swift', 'mana', 'night']);
  assert.deepEqual(validMutators(['swift', 'invalido', 'mana']), ['swift', 'mana']);
  assert.deepEqual(validMutators('swift'), []);
  assert.deepEqual(validMutators(null), []);
  assert.deepEqual(validMutators([]), []);
});

test('hasMut: pertence ou não à lista', () => {
  assert.equal(hasMut(['swift'], 'swift'), true);
  assert.equal(hasMut(['swift'], 'mana'), false);
  assert.equal(hasMut(null, 'swift'), false);
});

// Fiação: aplicar, efeitos e bônus no fim da partida.
const director = readFileSync(new URL('../src/enemies/director.js', import.meta.url), 'utf8');
for (const [nome, trecho] of [
  ['aplica a lista validada', 'director.mutators = validMutators(list)'],
  ['mana dobrada', 'mods.manaRegen *= 2'],
  ['mago de vidro com 60 de vida', 'stats.maxHp = 60'],
  ['noite eterna trava a meia-noite', 'day.force = 0'],
  ['noite solta quando a batalha acaba', 'day.force = null'],
  ['vento gelado deixa lento', 'player.slowT = 3'],
  ['bônus de cristais por mutador', 'mutCrystalBonus']
]) test(`director.js: ${nome}`, () => assert.ok(director.includes(trecho), 'falta: ' + trecho));
const battle = readFileSync(new URL('../src/enemies/battle.js', import.meta.url), 'utf8');
test('battle.js: startBattle aplica mutadores e a horda aumenta as ondas', () => {
  assert.ok(battle.includes('applyMutators(mutators)'), 'startBattle devia aplicar mutadores');
  assert.ok(battle.includes('mutHorde()'), 'nextWave devia usar mutHorde');
});
const enemies = readFileSync(new URL('../src/enemies/enemies.js', import.meta.url), 'utf8');
test('enemies.js: mutador de velocidade no nascimento', () => assert.ok(enemies.includes('mutSpeed()'), 'spawn devia usar mutSpeed'));
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
test('main.js: fim de partida paga o bônus e limpa a noite', () => {
  assert.ok(main.includes('mutCrystalBonus(S.score)'), 'game over devia pagar o bônus');
  assert.ok(main.includes('clearMutators()'), 'falta limpar mutadores ao sair/morrer');
});
const coop = readFileSync(new URL('../src/net/coop.js', import.meta.url), 'utf8');
test('coop.js: host manda os mutadores e o hóspede valida', () => {
  assert.ok(coop.includes("send({ start: mode, mut: coop.mutators })"), 'host devia mandar mut');
  assert.ok(coop.includes('coop.mutators = validMutators(d.mut)'), 'hóspede devia validar mut');
});
const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
test('index.html tem o seletor de mutadores', () => {
  for (const id of ['mutov', 'mutlist', 'mutstart']) assert.ok(html.includes(`id="${id}"`), 'falta #' + id);
});

// Correção de revisão I8: mutadores não podem vazar para fora da batalha.
test('I8: todo fim de batalha limpa os mutadores', () => {
  const battle = readFileSync(new URL('../src/enemies/battle.js', import.meta.url), 'utf8');
  assert.ok(battle.includes('battle.on = false; clearMutators(); battle.onDone?.();'), 'limite de ondas devia limpar mutadores');
  const missions = readFileSync(new URL('../src/meta/missions.js', import.meta.url), 'utf8');
  assert.ok(missions.includes('battle.on = false; clearMutators();'), 'fim de missão devia limpar mutadores');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes('battle.on = false; clearMutators(); clearEnemies();'), 'amanhecer da sobrevivência devia limpar mutadores');
  const director = readFileSync(new URL('../src/enemies/director.js', import.meta.url), 'utf8');
  assert.ok(director.includes("battle.on && hasMut(director.mutators, 'cold')"), 'vento gelado devia exigir battle.on');
});
