// Runa no Corte: quando o Corte acontece, um círculo de runas aparece no ponto
// do corte (meio da linha, no chão), gira, brilha e some em ~1,8 s — nos dois
// modos (com e sem câmera). É um efeito próprio e transitório: reaproveita a
// textura do círculo do escudo, mas NÃO reutiliza o mesh runeCircle (que vive
// no jogador enquanto o escudo está ativo). Duas camadas girando em sentidos
// opostos, como o círculo do vídeo de referência, e um anel dourado que abre
// do ponto do corte.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const spellfx = readFileSync(new URL('../src/fx/spellfx.js', import.meta.url), 'utf8');
const spells = readFileSync(new URL('../src/magic/spells.js', import.meta.url), 'utf8');

// Corpo do slashRune (da exportação até o fim da função)
const fnStart = spellfx.indexOf('export function slashRune');
assert.ok(fnStart >= 0, 'slashRune não encontrada em spellfx.js');
const fnBody = spellfx.slice(fnStart, spellfx.indexOf('\n}\n', fnStart));

test('spellfx.js: slashRune existe e cria um mesh próprio com a textura de runas', () => {
  assert.ok(fnBody.includes('new THREE.Mesh'), 'slashRune devia criar um mesh');
  assert.ok(fnBody.includes('map: runeTex'), 'slashRune devia reaproveitar a textura runeTex');
  assert.ok(!fnBody.includes('runeCircle'), 'slashRune não pode reutilizar o mesh do escudo');
  assert.ok(fnBody.includes('THREE.AdditiveBlending'), 'a runa devia brilhar (aditivo)');
});

test('spellfx.js: a runa é transitória (~1,8 s) e some sozinha no loop de efeitos', () => {
  assert.ok(fnBody.includes('life: 1.8, max: 1.8'), 'a runa devia viver 1,8 s');
  assert.ok(fnBody.includes("kind: 'rune'"), 'a runa devia entrar no live como kind rune');
  assert.ok(spellfx.includes("o.kind === 'rune'"), 'updateSpellFx devia tratar o kind rune');
  assert.ok(spellfx.includes('m.rotation.y += dt * 1.8'), 'a runa devia girar enquanto vive');
  assert.ok(spellfx.includes('o.inner.rotation.y -= dt * 3.6'), 'a camada interna devia girar ao contrário');
  assert.ok(fnBody.includes('shockRing(p,'), 'um anel dourado devia abrir do ponto do corte');
});

test('spells.js: o Corte mostra a runa no ponto médio da linha, no chão', () => {
  assert.ok(spells.includes("import { beam, embers, frostMark, implode, punch, shockRing, slashRune, spike } from '../fx/spellfx.js';"), 'spells.js devia importar o slashRune');
  const slashStart = spells.indexOf('export function slash(a, b');
  const slashBody = spells.slice(slashStart, spells.indexOf('export function chainLightning'));
  assert.ok(slashBody.includes('const mg = groundHit(mid);'), 'o ponto da runa devia ser o meio da linha projetado no chão');
  assert.ok(slashBody.includes('if (mg) slashRune(mg,'), 'o Corte devia chamar slashRune no ponto do chão');
});

test('spells.js: o círculo do escudo continua intacto (não foi mexido para o Corte)', () => {
  assert.ok(spellfx.includes('runeCircle.material.opacity'), 'o escudo devia continuar controlando o runeCircle');
  assert.ok(spellfx.includes('const want = stats.shield ? 1 : 0;'), 'o círculo do escudo devia continuar ligado ao escudo');
});

test('spellfx.js: a geometria da runa do Corte é descartada ao expirar (Q-106, merge visual: duas camadas)', () => {
  // a runa agora é um Group com duas camadas (outer/inner), cada uma com a sua
  // PlaneGeometry — as DUAS geometrias e os DOIS materiais precisam ser descartados
  assert.ok(spellfx.includes("o.outer.geometry.dispose()"), 'a camada externa devia descartar a geometria ao expirar');
  assert.ok(spellfx.includes("o.inner.geometry.dispose()"), 'a camada interna devia descartar a geometria ao expirar');
  assert.ok(spellfx.includes("o.outer.material.dispose()"), 'a camada externa devia descartar o material ao expirar');
  assert.ok(spellfx.includes("o.inner.material.dispose()"), 'a camada interna devia descartar o material ao expirar');
  // os outros kinds usam geometria compartilhada e não podem descartar
  for (const shared of ['ringGeo', 'beamGeo', 'spikeGeo', 'flatGeo']) {
    assert.ok(!spellfx.includes(`${shared}.dispose()`), `${shared} é compartilhada e não pode ser descartada`);
  }
});
