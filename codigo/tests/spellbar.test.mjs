// Barra de magias: clicar no ícone LANÇA na hora; a tecla também lança direto.
// Esquema final decidido pelo João (reverte 6d1a43b e 3a6ef63): a barra e as teclas
// remapeáveis lançam a magia na hora; o clique esquerdo no mundo NÃO lança nada
// (só trava o ponteiro); o Corte e a Telecinese são de traço e só são armados.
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

test('barra: o clique no ícone lança na hora (pressSpell), não só seleciona', () => {
  assert.ok(bar.includes('pressSpell(s.id)'), 'a barra devia chamar pressSpell');
  assert.ok(!bar.includes('selectSpell(s.id)'), 'a barra não pode só selecionar');
});

test('barra: com o jogo pausado, o clique não faz nada', () => {
  assert.ok(bar.includes("if (!S.playing || S.paused) return"), 'a guarda de pausa sumiu da barra');
});

test('barra: magias de traço (corte/telecinese) só são armadas — pressSpell devolve false e mostra a dica', () => {
  assert.ok(bar.includes("if (!pressSpell(s.id)) banner(s.id === 'slash' ? selectHint('slash')"), 'a barra devia mostrar a dica quando a magia é de traço');
  assert.ok(bar.includes("'Telecinese: pinça parada sobre o alvo'"), 'falta a dica da Telecinese na barra');
});

test('barra: segurar o ícone canaliza a magia de segurar e soltar para (releaseSpell); a instantânea carrega e solta lança', () => {
  assert.ok(bar.includes('el.onpointerup = () => { if (spellCharge.state.id === s.id) releaseCharge(s.id); else releaseSpell(s.id); };'), 'falta soltar a magia de segurar no pointerup');
  assert.ok(bar.includes('el.onpointerleave = () => { if (spellCharge.state.id === s.id) cancelCharge(); else releaseSpell(s.id); };'), 'sair do ícone com carga devia cancelar sem lançar');
  assert.ok(bar.includes('beginCharge(s.id)'), 'o ícone da instantânea devia iniciar a carga');
});

// Trecho do keydown em player.js (do início do listener até o keyup)
const kdStart = player.indexOf("addEventListener('keydown'");
const kdEnd = player.indexOf("addEventListener('keyup'");
const keydown = player.slice(kdStart, kdEnd);

test('teclado: a tecla remapeada lança direto (pressSpell via carga), não só seleciona', () => {
  assert.ok(keydown.includes('selectSpell(dn)'), 'a tecla devia deixar a magia selecionada');
  assert.ok(keydown.includes('beginCharge(dn)'), 'a tecla devia iniciar a carga (o lançamento sai no keyup)');
  assert.ok(player.includes('releaseCharge(dn, center())'), 'o keyup devia lançar com releaseCharge');
  assert.ok(spells.includes('try { return pressSpell(id, pt); } finally { chargeCtx.k = 1; }'), 'o releaseCharge devia lançar por pressSpell');
  for (const call of ['castMeteor(', 'castWave(', 'castQuake(', 'castTornado(', 'castBlink(', 'castRoots(']) {
    assert.ok(!keydown.includes(call), `o lançamento devia passar por pressSpell, não direto: ${call}`);
  }
});

test('teclado: o Corte só é armado pela tecla (dica de arrastar), não lançado', () => {
  assert.ok(keydown.includes("if (dn === 'slash') banner(selectHint('slash'), 2.5)"), 'a tecla do Corte devia mostrar a dica de arrastar');
});

test('teclado: magias de segurar não passam por pressSpell (canalizam enquanto a tecla fica apertada)', () => {
  assert.ok(keydown.includes("!SPELL[dn]?.hold && dn !== 'storm'"), 'o keydown devia pular as de segurar e a Tempestade no pressSpell');
});

// Trechos de mouse em player.js
const downStart = player.indexOf('world.onpointerdown');
const downEnd = player.indexOf('world.onpointermove');
const downBlock = player.slice(downStart, downEnd);

test('mundo: o clique esquerdo NÃO lança nada — nem travado, nem destravado', () => {
  assert.ok(!downBlock.includes('pressSpell(selected.id'), 'nenhum clique no mundo pode lançar a selecionada');
  assert.ok(!player.includes('castHeld'), 'não devia restar o castHeld do clique que lançava');
});

test('mundo: travado, o botão ESQUERDO desenha o traço — o direito não faz nada', () => {
  const lockedStart = downBlock.indexOf("locked())");
  const lockedBlock = downBlock.slice(lockedStart, downBlock.indexOf('tryLock()'));
  assert.ok(lockedBlock.includes("if (e.button === 0) { vc = { x: innerWidth / 2, y: innerHeight / 2 }; strokeDown({ ...vc }, performance.now(), 'mouse'); }"), 'o esquerdo travado devia iniciar o traço na seta virtual');
  assert.ok(!lockedBlock.includes('button === 2'), 'o botão direito travado não pode desenhar o traço');
});

test('mundo: a rodinha continua só selecionando (não lança)', () => {
  const wheelStart = player.indexOf("addEventListener('wheel'");
  const wheel = player.slice(wheelStart, player.indexOf('function tryLock()'));
  assert.ok(wheel.includes('selectSpell(ids['), 'a rodinha devia trocar a seleção');
  assert.ok(!wheel.includes('pressSpell'), 'a rodinha não pode lançar');
});

test('spells.js: selectSpell é só seleção — não lança nada', () => {
  const body = spells.slice(spells.indexOf('export function selectSpell'), spells.indexOf('export function pressSpell'));
  assert.ok(body.includes('selected.id = id'), 'selectSpell devia marcar a selecionada');
  assert.ok(!body.includes('cast'), 'selectSpell não pode lançar magia');
});

test('spells.js: pressSpell é o caminho de lançamento da barra e do teclado (via carga)', () => {
  assert.ok(spells.includes('export function pressSpell(id, pt)'), 'pressSpell sumiu de spells.js');
  assert.ok(player.includes('releaseCharge(dn, center())'), 'o teclado devia lançar por releaseCharge');
  assert.ok(spells.includes('try { return pressSpell(id, pt); } finally { chargeCtx.k = 1; }'), 'o releaseCharge devia chamar pressSpell');
  assert.ok(hud.includes('pressSpell(s.id)'), 'a barra devia usar pressSpell');
});
