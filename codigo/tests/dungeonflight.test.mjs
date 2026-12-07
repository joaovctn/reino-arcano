// Contenção do dragão na masmorra (Parte B, item 2): o voo é bloqueado lá
// dentro e o jogador só sai pelo portal — nada de voar por cima das paredes
// e voltar para a cidade. Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DUNGEON, clampInsideDungeon, dungeonCellOf, dungeonToWorld, insideDungeonRect } from '../src/world/dungeonrules.js';

test('limites da masmorra: retângulo 30×30 células de 4 m, chão a -300, teto a 6 m', () => {
  assert.deepEqual(DUNGEON, { ox: 300, oz: 500, n: 30, cell: 4, h: 6, floorY: -300 });
  assert.equal(DUNGEON.n * DUNGEON.cell, 120);
});

test('insideDungeonRect: dentro, borda e fora', () => {
  assert.equal(insideDungeonRect(300, 500), true); // canto inicial
  assert.equal(insideDungeonRect(360, 560), true); // meio
  assert.equal(insideDungeonRect(419.9, 619.9), true); // quase na borda
  assert.equal(insideDungeonRect(420, 560), false); // borda final é fora
  assert.equal(insideDungeonRect(299.9, 560), false);
  assert.equal(insideDungeonRect(360, 499.9), false);
  assert.equal(insideDungeonRect(70, -70), false); // portal do mundo, na superfície
  assert.equal(insideDungeonRect(0, 0), false);
});

test('célula e volta: cellOf/toWorld são inversos no centro da célula', () => {
  assert.deepEqual(dungeonCellOf(360, 560), [15, 15]);
  assert.deepEqual(dungeonToWorld(15, 15), { x: 362, z: 562 });
  const [i, j] = dungeonCellOf(362, 562);
  assert.deepEqual([i, j], [15, 15]);
});

test('clampInsideDungeon: empurra para dentro sem atravessar a parede', () => {
  const p = { x: 500, z: 560 };
  clampInsideDungeon(p);
  assert.equal(p.x, 300 + 120 - .5);
  assert.equal(p.z, 560);
  const q = { x: 200, z: 100 };
  clampInsideDungeon(q);
  assert.deepEqual(q, { x: 300.5, z: 500.5 });
  const r = { x: 360, z: 560 }; // já dentro: não mexe
  clampInsideDungeon(r);
  assert.deepEqual(r, { x: 360, z: 560 });
});

// Fiação: as três camadas de contenção no código do jogo.
const mount = readFileSync(new URL('../src/world/mount.js', import.meta.url), 'utf8');
test('mount.js: montar é recusado dentro da masmorra', () => {
  assert.ok(mount.includes("if (dungeon.on) { banner('🐉 Não dá para voar dentro da masmorra'"), 'toggleMount devia recusar na masmorra');
});
test('mount.js: quem já estava montado desce na hora ao entrar na masmorra', () => {
  assert.ok(mount.includes('if (dungeon.on) { dismount(); return; }'), 'updateMount devia desmontar na masmorra');
  // a desmontagem vem ANTES de qualquer movimento de voo no updateMount
  const up = mount.indexOf('export function updateMount');
  const dis = mount.indexOf('if (dungeon.on) { dismount(); return; }', up);
  const move = mount.indexOf('player.x = clamp(player.x + f.x', up);
  assert.ok(dis > up && dis < move, 'o desmonte devia vir antes do movimento');
});
const dungeon = readFileSync(new URL('../src/world/dungeon.js', import.meta.url), 'utf8');
test('dungeon.js: entrar na masmorra desmonta, e os limites vêm de dungeonrules', () => {
  assert.ok(dungeon.includes('dismount(); // Parte B, item 2'), 'enterDungeon devia desmontar');
  assert.ok(dungeon.includes("from './dungeonrules.js'"), 'os limites deviam vir de dungeonrules.js');
  assert.ok(dungeon.includes('insideDungeonRect(x, z)'), 'o teste de dentro/fora devia usar a regra pura');
  assert.ok(!dungeon.includes('const N = 30, CELL = 4'), 'os números não deviam estar duplicados em dungeon.js');
});
const player = readFileSync(new URL('../src/player.js', import.meta.url), 'utf8');
test('player.js: o mecanismo do bug — voando, o jogador passa por cima das paredes', () => {
  // É por isso que o bloqueio do voo importa: com fly > 4 o pushOut (que chama o
  // dungeonCollide) é pulado, então um dragão voando atravessava a masmorra.
  assert.ok(player.includes("if (!(player.fly > 4)) pushOut(player, .5)"), 'voando, a colisão com as paredes é pulada');
});
test('player.js: rede de segurança (M29) — na masmorra, o jogador é travado no retângulo', () => {
  assert.ok(player.includes('if (dungeon.on) clampInsideDungeon(player, .5);'), 'updatePlayer devia travar o jogador no retângulo da masmorra');
});
