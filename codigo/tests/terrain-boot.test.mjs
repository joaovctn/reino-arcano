// Travamento em "Gerando o reino..." (?v=62): o jogo ficava na tela inicial sem
// nenhum erro na tela. O texto do print era o placeholder estático do HTML (sem o
// "2%" do setProgress), ou seja, o boot nem chegou a avançar — e não havia nada
// para mostrar a falha, porque os tratadores de erro vivem dentro do main.js,
// que só roda se o módulo carregar e avaliar sem erro.
// Estes testes garantem: (1) a matemática da geração do terreno termina em tempo
// limitado (o modo compatível usa as mesmas funções); (2) o modo compatível é
// fatiado — cede a vez e avança a barra, em vez de congelar a tela de uma vez;
// (3) a vigia de carga existe no HTML e o boot aborta com mensagem clara sem WebGL.
// Roda no Node: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { heightFn, terrainColor, groundFlag, HALF, GF, GN } from '../src/world/mapdata.js';

test('geração do terreno (modo compatível): a matemática termina e os valores são finitos', () => {
  const G = 800, G1 = G + 1, STEP = 200 / 80; // grade cheia no Alto (o celular usa 500, menor)
  const t0 = performance.now();
  const heights = new Float32Array(G1 * G1);
  for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) heights[j * G1 + i] = heightFn(-HALF + i * STEP, -HALF + j * STEP);
  let finite = 0, sampled = 0;
  for (let j = 0; j <= G; j += 7) for (let i = 0; i <= G; i += 7) {
    const k = j * G1 + i, c = terrainColor(-HALF + i * STEP, -HALF + j * STEP, heights[k], 1);
    sampled++;
    if (Number.isFinite(heights[k]) && c.every(Number.isFinite)) finite++;
    if (j % 70 === 0 && i % 70 === 0) assert.ok(Number.isFinite(groundFlag(-HALF + (i + .5) * GF, -HALF + (j + .5) * GF, heights[k])), 'flag finita');
  }
  assert.equal(finite, sampled, 'todas as amostras têm altura e cor finitas');
  assert.ok(performance.now() - t0 < 120000, 'a geração do terreno tem que terminar em tempo limitado');
});

test('modo compatível é fatiado: cede a vez e avança a barra (não congela a tela)', () => {
  const terrain = readFileSync(new URL('../src/world/terrain.js', import.meta.url), 'utf8');
  assert.ok(terrain.includes('export async function generateTerrainCompat'), 'o fallback é uma função própria e assíncrona');
  assert.ok(terrain.includes('await generateTerrainCompat(progress)'), 'o catch do generateTerrain usa o fallback fatiado');
  const body = terrain.slice(terrain.indexOf('export async function generateTerrainCompat'));
  assert.ok(body.includes('await tick()'), 'cada fatia cede a vez para a tela respirar');
  assert.ok(body.includes("progress(.1 +") && body.includes("progress(.4 +") && body.includes("progress(.65 +"), 'a barra avança durante o modo compatível');
  assert.ok(!/catch \(err\) \{[^}]*for \(let j = 0; j <= G; j\+\+\) for \(let i = 0; i <= G; i\+\+\) heights/.test(terrain), 'o catch não tem mais o loop síncrono antigo');
});

test('vigia de carga: o HTML mostra a falha e orienta se o boot não terminar', () => {
  const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes("window.addEventListener('error'"), 'a vigia escuta erros mesmo antes do módulo rodar');
  assert.ok(html.includes("window.addEventListener('unhandledrejection'"), 'a vigia escuta promessas rejeitadas');
  assert.ok(html.includes('__reinoBooted'), 'a vigia sabe quando o jogo terminou de carregar');
  assert.ok(html.includes('Ainda carregando'), 'a vigia orienta o jogador se o boot travar');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes('window.__reinoBooted = true'), 'o boot marca que terminou de carregar');
});

test('sem WebGL o boot aborta com mensagem clara em vez de travar mudo', () => {
  const engine = readFileSync(new URL('../src/core/engine.js', import.meta.url), 'utf8');
  assert.ok(engine.includes('export let rendererError'), 'a falha do WebGL fica registrada');
  assert.ok(engine.includes('new THREE.WebGLRenderer'), 'o renderizador ainda é criado no mesmo lugar');
  assert.ok(/try \{\s*\n?\s*renderer = new THREE\.WebGLRenderer/.test(engine), 'a criação do WebGL está dentro de try/catch');
  assert.ok(engine.includes('} catch (err) { rendererError = err; }'), 'a falha do WebGL é guardada, não lançada');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes('if (rendererError)'), 'o boot verifica o WebGL antes de gerar o mundo');
  assert.ok(main.includes('Feche outras abas do jogo'), 'a mensagem diz o que fazer para recuperar o WebGL');
});
