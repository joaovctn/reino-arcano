// Sons de passos por superfície e poeira (item 23): que chão é, quando o passo acontece.
// A superfície é pura (core/footsteps.js, só mapdata); o som é procedural (core/audio.js).
// Roda no Node: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { F_BUILD, F_ROAD, F_WATER, LAKE, WATER, heightFn } from '../src/world/mapdata.js';
import { SURFACES, createStepper, stepTick, strideFor, surfaceAt } from '../src/core/footsteps.js';

test('superfície: água rasa, madeira, neve, pedra, lama e grama', () => {
  assert.equal(surfaceAt(0, 100, F_WATER, 50, 0), 'water'); // bandeira de água vence
  assert.equal(surfaceAt(0, 100, F_BUILD, 50, 0), 'wood'); // dentro de construção
  assert.equal(surfaceAt(0, 100, 0, 140, 0), 'snow'); // alto da montanha
  assert.equal(surfaceAt(0, 100, 0, 50, .8), 'snow'); // neve acumulada (nevasca)
  assert.equal(surfaceAt(0, 100, F_ROAD, 50, 0), 'stone'); // estrada
  assert.equal(surfaceAt(LAKE.x + 100, LAKE.z, 0, WATER + 1, 0), 'mud'); // beira do lago, baixo
  assert.equal(surfaceAt(0, 100, 0, 50, 0), 'grass'); // o resto é grama
  assert.equal(new Set(SURFACES).size, 6, 'toda superfície conhecida está na lista');
});

test('superfície: neve vence pedra, água vence tudo', () => {
  assert.equal(surfaceAt(0, 100, F_ROAD, 140, 0), 'snow');
  assert.equal(surfaceAt(0, 100, F_WATER | F_ROAD, 50, 0), 'water');
});

test('passo: parado ou no ar não conta; andando, um passo a cada passada', () => {
  const st = createStepper();
  assert.equal(stepTick(st, 1, 0, true), false); // parado
  assert.equal(stepTick(st, 1, 9, false), false); // no ar
  assert.equal(stepTick(st, .1, 6, true), false); // 0,6 m: ainda não
  assert.equal(stepTick(st, .3, 6, true), true); // 2,4 m: passou dos 2,1 m
  assert.ok(st.acc < strideFor(6), 'o resto da passada fica para o próximo passo');
});

test('passo: correndo a passada é maior', () => {
  assert.ok(strideFor(8.6) > strideFor(6));
  const st = createStepper();
  assert.equal(stepTick(st, .3, 8.6, true), false); // 2,6 m < 2,9 m da corrida
  assert.equal(stepTick(st, .05, 8.6, true), true); // 3,0 m: passo
});

test('fiação: som procedural por superfície e gatilhos no jogador', () => {
  const audio = readFileSync(new URL('../src/core/audio.js', import.meta.url), 'utf8');
  assert.ok(audio.includes('step: (surface, hard = false)'), 'falta sound.step');
  for (const s of ['stone', 'snow', 'wood', 'mud', 'water']) assert.ok(audio.includes(`surface === '${s}'`), `sound.step sem a superfície ${s}`);
  assert.ok(audio.includes('// grama'), 'sound.step sem o padrão (grama)');
  assert.ok(!audio.includes('.mp3') && !audio.includes('.wav'), 'passo devia ser procedural, sem arquivo de áudio');
  const player = readFileSync(new URL('../src/player.js', import.meta.url), 'utf8');
  assert.ok(player.includes("import { createStepper, stepTick, surfaceAt } from './core/footsteps.js'"), 'player sem importar os passos');
  assert.ok(player.includes('stepTick(stepper, dt, spd, walking)'), 'player não dispara o passo ao andar');
  assert.ok(player.includes('sound.step(s, spd > 7.5)'), 'player não toca o som do passo');
  assert.ok(player.includes("if (wasAir && player.jump === 0) { // pousou"), 'player não detecta o pouso');
  assert.ok(player.includes('dust(V(player.x, groundY(player.x, player.z) + .2, player.z), 10, 2, 4)'), 'pouso sem poeira');
  assert.ok(player.includes("sparks(feet, 8, [1.6, 1.9, 2.3], 4, .5)"), 'água rasa sem respingo');
  assert.ok(player.includes('dust(feet, 2, .8, 1.8); // poeira ao correr'), 'corrida sem poeira');
  assert.ok(player.includes('heightAt(player.x, player.z)'), 'superfície devia usar a altura do terreno');
});
