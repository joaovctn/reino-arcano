// Barra de magias: clicar no ícone só SELECIONA; lançar é no clique no mundo.
// Bug reportado pelo João testando a versão publicada: no modo sem câmera, clicar
// numa magia na barra já lançava na hora. O certo: a barra seleciona (destaque) e o
// lançamento acontece só no clique seguinte dentro do mundo do jogo.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
const player = readFileSync(new URL('../src/player.js', import.meta.url), 'utf8');
const spells = readFileSync(new URL('../src/magic/spells.js', import.meta.url), 'utf8');

// Trecho da barra de magias no hud.js (do comentário até o fim do for dos ícones)
const barStart = hud.indexOf('barra de magias:');
const barEnd = hud.indexOf('export function updateCrystals');
const bar = hud.slice(barStart, barEnd);

test('barra: o clique no ícone seleciona (selectSpell), não lança', () => {
  assert.ok(bar.includes('selectSpell(s.id)'), 'a barra devia chamar selectSpell');
  assert.ok(!bar.includes('pressSpell'), 'a barra não pode chamar pressSpell (lançaria na hora)');
});

test('barra: com o jogo pausado, o clique não faz nada', () => {
  assert.ok(bar.includes("if (!S.playing || S.paused) return"), 'a guarda de pausa sumiu da barra');
});

test('barra: selecionar dá feedback (banner com o nome da magia)', () => {
  assert.ok(bar.includes('selecionada — clique no mundo para lançar'), 'falta o aviso de seleção na barra');
});

test('barra: magias de traço (corte/telecinese) continuam mostrando a dica ao selecionar', () => {
  assert.ok(bar.includes("s.id === 'slash'"), 'falta a dica do Corte na seleção');
  assert.ok(bar.includes("s.id === 'grab'"), 'falta a dica da Telecinese na seleção');
});

// Trecho do keydown em player.js (do início do listener até o keyup)
const kdStart = player.indexOf("addEventListener('keydown'");
const kdEnd = player.indexOf("addEventListener('keyup'");
const keydown = player.slice(kdStart, kdEnd);

test('teclado: as teclas 1-9 só selecionam, não lançam na hora', () => {
  assert.ok(keydown.includes('selectSpell(dn)'), 'a tecla devia selecionar a magia');
  for (const call of ['castMeteor(', 'castWave(', 'castQuake(', 'castTornado(', 'castBlink(', 'castRoots(']) {
    assert.ok(!keydown.includes(call), `tecla não pode lançar direto: ${call} ainda está no keydown`);
  }
});

test('mundo: o clique esquerdo com pointer lock continua lançando a selecionada', () => {
  assert.ok(player.includes('pressSpell(selected.id, center())'), 'o clique no mundo devia lançar a magia selecionada');
});

test('mundo: magias de segurar continuam ativas enquanto o botão está apertado', () => {
  assert.ok(player.includes('castHeld = true'), 'falta o castHeld no clique do mundo');
  assert.ok(player.includes('releaseSpell(selected.id)'), 'falta soltar a magia de segurar no pointerup');
});

test('spells.js: selectSpell é só seleção — não lança nada', () => {
  const body = spells.slice(spells.indexOf('export function selectSpell'), spells.indexOf('export function pressSpell'));
  assert.ok(body.includes('selected.id = id'), 'selectSpell devia marcar a selecionada');
  assert.ok(!body.includes('cast'), 'selectSpell não pode lançar magia');
});

test('spells.js: pressSpell continua sendo o único caminho de lançamento (usado pelo clique no mundo)', () => {
  assert.ok(spells.includes('export function pressSpell(id, pt)'), 'pressSpell sumiu de spells.js');
  assert.ok(player.includes('pressSpell(selected.id'), 'o clique no mundo devia usar pressSpell');
});
