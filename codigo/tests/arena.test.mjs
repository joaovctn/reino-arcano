// Arena de treino de combate (item 8): alvo de vida conhecida, mana infinita, DPS.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARENA_HP, ARENA_WINDOW, arena, arenaDps, arenaElapsed, arenaHit, arenaStart, arenaStop, createArena } from '../src/magic/arena.js';

test('alvo com 1000 de vida e janela de DPS de 5 s', () => {
  assert.equal(ARENA_HP, 1000);
  assert.equal(ARENA_WINDOW, 5);
});

test('DPS: dano dos últimos 5 s dividido por 5', () => {
  const a = createArena(); arenaStart(a, 0);
  arenaHit(a, 100, 1000); arenaHit(a, 50, 3000);
  assert.equal(arenaDps(a, 3000), 30); // (100+50)/5
  assert.equal(arenaDps(a, 6001), 10); // o golpe de t=1000 saiu da janela; só os 50 ficaram
  assert.equal(arenaDps(a, 9000), 0); // janela vazia
});

test('total acumula tudo e o melhor DPS é guardado', () => {
  const a = createArena(); arenaStart(a, 0);
  arenaHit(a, 100, 1000); arenaHit(a, 200, 2000);
  assert.equal(a.total, 300);
  assert.equal(a.best, 60); // (100+200)/5
  arenaHit(a, 0, 3000); // golpe sem dano não soma nem zera
  assert.equal(a.total, 300);
});

test('parado não registra; recomeço zera tudo', () => {
  const a = createArena(); arenaStart(a, 0);
  arenaStop(a); arenaHit(a, 100, 1000);
  assert.equal(a.total, 0); assert.equal(arenaDps(a, 1000), 0);
  arenaStart(a, 5000); arenaHit(a, 50, 6000);
  assert.equal(a.total, 50); assert.equal(arenaElapsed(a, 9000), 4);
});

test('tempo decorrido só conta com a arena ligada', () => {
  const a = createArena();
  assert.equal(arenaElapsed(a, 10000), 0);
  arenaStart(a, 2000);
  assert.equal(arenaElapsed(a, 7000), 5);
});

// Fiação: alvo, mana infinita, barra e saída.
const enemies = readFileSync(new URL('../src/enemies/enemies.js', import.meta.url), 'utf8');
test('enemies.js: alvo não se move/ataca, dano alimenta o DPS e a morte não dá prêmio', () => {
  assert.ok(enemies.includes('if (e.dummy) continue;'), 'alvo devia ficar parado');
  assert.ok(enemies.includes('arenaHit(arena,'), 'dano no alvo devia alimentar o DPS');
  assert.ok(enemies.includes('if (e.dummy) { tokens.delete(e);'), 'morte do alvo não devia dar prêmio');
});
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
test('main.js: arena com mana infinita, alvo de 1000 e barra de DPS', () => {
  assert.ok(main.includes('mods.cost = 0'), 'arena devia zerar o custo das magias');
  assert.ok(main.includes('d.maxHp = d.hp = ARENA_HP'), 'alvo devia ter vida conhecida');
  assert.ok(main.includes('arenaDps(arena,'), 'barra devia mostrar o DPS');
  assert.ok(main.includes("sys('arena', () => updateArena(dt))"), 'updateArena devia rodar no laço');
  assert.ok(main.includes('stopArena()'), 'sair da arena devia parar tudo');
});
const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
test('index.html tem o botão da arena e a barra de DPS', () => {
  for (const id of ['arena', 'arenabar']) assert.ok(html.includes(`id="${id}"`), 'falta #' + id);
});

// Correções da revisão em tempo real (I9, M14, M15).
test('I9: o temporizador de renascimento é armado na morte (2 s de espera)', () => {
  assert.ok(main.includes('else arenaRespawnT = 2;'), 'morte devia armar 2 s antes de renascer');
  assert.ok(main.includes('arenaRespawnT = arenaDummy ? 0 : 2'), 'falha no nascimento devia tentar de novo em 2 s');
});
test('M14: morrer na arena para a arena', () => assert.ok(main.includes('battle.on = false; stopArena();'), 'game over devia parar a arena'));
test('M15: alvo morto mostra 0 de HP na barra', () => assert.ok(main.includes('arena.dummyHp = 0;'), 'dummyHp devia zerar com o alvo morto'));
