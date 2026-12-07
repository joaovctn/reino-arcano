// Corte dimensional (polimento final): as regras puras do traço e a fiação do brilho.
// Roda no Node: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isPerfectCut, SLASH_MIN_PX, slashK, slashStroke } from '../src/magic/slashcalc.js';
import { DEFAULT_KEYS, spellKey } from '../src/core/settings.js';

test('isPerfectCut: traço com 60% da largura em até 300 ms', () => {
  assert.equal(isPerfectCut(600, 1000, 300), true); // no limite: perfeito
  assert.equal(isPerfectCut(601, 1000, 299), true);
  assert.equal(isPerfectCut(599, 1000, 300), false); // curto demais
  assert.equal(isPerfectCut(600, 1000, 301), false); // lento demais
  assert.equal(isPerfectCut(0, 1000, 0), false);
  assert.equal(isPerfectCut(1000, 1000, 0), true);
});

test('slashK: piso 0,25, traço longo e cortes somam, teto 1', () => {
  assert.equal(slashK(0, 0), 0.25); // qualquer corte tem alguma encenação
  assert.equal(slashK(0, 1), 0.45); // cada corte soma 0,2
  assert.equal(slashK(0, 2), 0.65);
  assert.equal(slashK(0.5, 0), 0.7); // meio traço: 0,25 + 0,45
  assert.equal(slashK(1, 0), 1); // traço de tela cheia: 0,25 + 0,9 passa de 1
  assert.equal(slashK(0, 5), 1); // muitos cortes também batem no teto
  assert.equal(slashK(0.5, 2), 1); // 0,25 + 0,45 + 0,4 passa de 1
});

// Fiação: o traço volta a ter miolo branco com halo, o corte explode em luz e as
// regras puras são usadas onde antes estava a conta inline.
const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

// Impacto do corte no chão (passe visual): poeira + faíscas violeta/douradas
// no ponto da runa + tremor leve — o clarão já existia, a poeira não.
test('impacto do Corte: poeira, faíscas violeta/douradas e tremor no ponto do corte', () => {
  const spells = src('magic/spells.js');
  const slash = spells.slice(spells.indexOf('if (mg) slashRune'), spells.indexOf('S.lastSlash = { a, b, t: .35 }'));
  assert.ok(slash.includes('dust(mg.clone().add(V(0, .5, 0)), 16, 5, 4)'), 'devia levantar poeira no ponto do corte');
  assert.ok(slash.includes('CUTCOL.rgb'), 'faíscas deviam usar o dourado do corte');
  assert.ok(slash.includes('[1.6, 1, 3]'), 'faíscas deviam alternar com o violeta da nossa paleta');
  assert.ok(slash.includes('S.shake = Math.max(S.shake, cuts > 0 ? .6 : .3)'), 'corte com acerto devia tremer mais que sem acerto');
  assert.ok(slash.includes('slashRune(mg'), 'a runa de duas camadas no ponto do corte devia continuar');
});
test('hud.js: o traço do gesto tem miolo branco e halo', () => {
  const hud = src('ui/hud.js');
  assert.ok(hud.includes("line(trail, 1.6, '#fff')"), 'o miolo branco devia voltar');
  assert.ok(!hud.includes("// cor do corte (Visual do mago) line(trail, 1.6, '#fff');"), 'o miolo não devia continuar comentado');
  assert.ok(hud.includes("g2d.shadowColor = '#f59e0b'; g2d.shadowBlur = 18;"), 'o traço devia ter halo dourado');
});

test('spells.js: o corte ganha clarão e faíscas no ponto médio', () => {
  const spells = src('magic/spells.js');
  assert.ok(spells.includes("flashLight(hitP, '#ffd97a', 900, .25)"), 'o corte devia dar um clarão no ponto médio');
  assert.ok(spells.includes('sparks(hitP, 24, SPARK, 12)'), 'o corte devia soltar faíscas');
  assert.ok(spells.includes('slashK(Math.hypot(b.x - a.x, b.y - a.y) / Math.max(innerWidth, innerHeight), cuts)'), 'a encenação devia usar o slashK');
  assert.ok(!spells.includes('k = Math.min(1, .25 + len * .9 + cuts * .2)'), 'a conta inline antiga não devia restar');
});

test('power.js: o golpe perfeito usa a regra pura', () => {
  const power = src('magic/power.js');
  assert.ok(power.includes('if (!isPerfectCut(len, innerWidth, ms)) return false;'), 'o perfeito devia usar o isPerfectCut');
  assert.ok(!power.includes('len < innerWidth * .6 || ms > 300'), 'a conta inline antiga não devia restar');
});

// Corte como magia selecionável (pedido do João): tecla I ou ícone da barra
// seleciona o Corte; com ele selecionado, arrastar com o botão ESQUERDO corta.
// Com outra magia selecionada, o arraste não corta — e o traço curto demais,
// sem mana ou em recarga avisa em vez de falhar em silêncio.
test('slashStroke: veredicto do traço (mínimo 70 px)', () => {
  assert.equal(SLASH_MIN_PX, 70);
  assert.equal(slashStroke(0, true), 'short');
  assert.equal(slashStroke(70, true), 'short'); // no limite: curto demais
  assert.equal(slashStroke(71, true), 'cut');
  assert.equal(slashStroke(500, true), 'cut');
  assert.equal(slashStroke(500, false), 'not-armed'); // outra magia selecionada
  assert.equal(slashStroke(0, false), 'not-armed');
});

test('tecla: Corte está no mapa de teclas (I) e aparece na barra', () => {
  assert.equal(DEFAULT_KEYS.slash, 'KeyI');
  assert.equal(spellKey('slash'), 'KeyI');
  const spells = src('magic/spells.js');
  assert.ok(spells.includes("key: 'I'"), 'o registro do Corte devia ter key I');
});

const spellsSrc = readFileSync(new URL('../src/magic/spells.js', import.meta.url), 'utf8');
const playerSrc = readFileSync(new URL('../src/player.js', import.meta.url), 'utf8');
const hudSrc = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');

test('spells.js: o traço só corta com o Corte selecionado (ou com a mão)', () => {
  assert.ok(spellsSrc.includes("export const slashArmed = () => selected.id === 'slash' || !!S.landmarker"), 'falta o slashArmed (seleção ou pinça)');
  assert.ok(spellsSrc.includes('slashStroke(d, slashArmed())'), 'o strokeUp devia decidir pelo slashStroke');
  assert.ok(spellsSrc.includes('slashArmed() && ready'), 'o brilho de carga não devia prometer corte sem o Corte selecionado');
});

test('spells.js: traço curto, sem mana e em recarga avisam em vez de falhar em silêncio', () => {
  for (const hint of ['Arraste mais longe para cortar', 'Corte recarregando…', 'Sem mana para o Corte', 'Selecione o Corte para cortar arrastando']) {
    assert.ok(spellsSrc.includes(hint), `falta a dica: ${hint}`);
  }
  assert.ok(spellsSrc.includes('cd.slashHint'), 'a dica devia ter limite para não encher a tela');
});

test('spells.js: telecinese continua no traço parado (não mexe no grab)', () => {
  assert.ok(spellsSrc.includes('if (ptr.held) throwHeld();'), 'o arremesso da telecinese sumiu');
  assert.ok(spellsSrc.includes("if (ptr.still && now - ptr.t0 > 380)"), 'o agarrar parado por 0,38 s sumiu');
});

test('player.js: tecla e rodinha selecionam o Corte com a dica certa', () => {
  assert.ok(playerSrc.includes("if (dn === 'slash') banner(selectHint('slash'), 2.5)"), 'a tecla do Corte devia mostrar a dica de arrastar');
  assert.ok(playerSrc.includes("selected.id === 'slash' ? selectHint('slash')"), 'a rodinha devia avisar do Corte ao selecioná-lo');
});

test('hud.js: clicar no ícone do Corte só o arma (pressSpell devolve false e mostra a dica)', () => {
  assert.ok(hudSrc.includes("if (!pressSpell(s.id)) banner(s.id === 'slash' ? selectHint('slash')"), 'a barra devia mostrar a dica do Corte ao armar');
  assert.ok(hudSrc.includes('selectHint'), 'falta importar o selectHint no hud');
});

test('spells.js: selectHint explica o Corte (apontar + arrastar) e as outras (tecla lança)', () => {
  assert.ok(spellsSrc.includes("'✂️ Corte: aponte para sacar a lâmina · arraste com o botão esquerdo e solte para cortar'"), 'falta o texto de seleção do Corte (rework: apontar + arrastar)');
  assert.ok(spellsSrc.includes('selecionada — tecla ${'), 'falta o texto de seleção das outras magias');
  assert.ok(spellsSrc.includes('keyLabel(spellKey(id))'), 'o texto devia usar a tecla remapeada');
});

// Traço no botão ESQUERDO (pedido do João): apertar e arrastar com o esquerdo
// desenha a linha e soltar corta; o botão direito não corta mais — nem inicia,
// nem arrasta, nem fecha o traço.
test('player.js: o traço é do botão ESQUERDO — o direito não corta mais', () => {
  const down = playerSrc.slice(playerSrc.indexOf('world.onpointerdown'), playerSrc.indexOf('world.onpointermove'));
  const move = playerSrc.slice(playerSrc.indexOf('world.onpointermove'), playerSrc.indexOf('world.onpointerup'));
  const up = playerSrc.slice(playerSrc.indexOf('world.onpointerup'), playerSrc.indexOf('// ---------- terceira pessoa'));
  assert.ok(down.includes("if (e.button === 0) { vc = { x: innerWidth / 2, y: innerHeight / 2 }; strokeDown({ ...vc }, performance.now(), 'mouse'); }"), 'o esquerdo travado devia iniciar o traço na seta virtual');
  assert.ok(!down.includes('e.button === 2'), 'nenhum botão direito pode iniciar o traço no pointerdown');
  assert.ok(move.includes('(e.buttons & 1)'), 'o arraste do traço devia seguir o botão esquerdo segurado');
  assert.ok(!move.includes('(e.buttons & 2)'), 'o arraste não pode seguir o botão direito');
  assert.ok(up.includes('if (e.button === 0 && vc) { strokeUp(); vc = null; }'), 'soltar o esquerdo travado devia fechar o traço');
  assert.ok(!up.includes('e.button === 2'), 'nenhum botão direito pode fechar o traço no pointerup');
});

test('spells.js: clique simples com o Corte armado mostra a dica de arrastar (não corta)', () => {
  assert.ok(spellsSrc.includes("strokeHint('✂️ Corte: arraste com o botão esquerdo para cortar')"), 'falta a dica do clique simples com o Corte armado');
  assert.ok(spellsSrc.includes("ptr.still && ptr.src === 'mouse' && slashArmed()"), 'a dica devia valer só para o clique do mouse com o Corte armado');
});
