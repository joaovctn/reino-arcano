// v174: brecha e ímpeto (parte C). A regra é do servidor (Zone.Gap.cs, testes em WorldV174Tests.cs); aqui ficam o espelho das constantes,
// as contas puras do brilho e a fiação que a tela precisa. O desenho se confere no robô de navegador.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GAP, IMPETO, GAP_HIT_MS, impetoK, impetoRate, hitForce, numStyle, KIND_RANK } from '../src/online/feel_calc.js';
import { GAP_TIP } from '../src/online/kin_calc.js';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), W = 'api/src/ReinoArcano.Api/World/';
const num = (src, name) => { const m = src.match(new RegExp(`\\b${name} = (-?[\\d.]+)`)); assert.ok(m, 'constante ' + name); return +m[1]; };

test('v174: o espelho das constantes bate com Zone.Gap.cs', () => {
  const cs = read(W + 'Zone.Gap.cs');
  assert.equal(GAP.ms, num(cs, 'GapT') * 1000); assert.equal(GAP.mul, num(cs, 'GapMul')); assert.equal(GAP.every, num(cs, 'GapEvery'));
  assert.equal(IMPETO.max, num(cs, 'ImpMax')); assert.equal(IMPETO.step, num(cs, 'ImpStep')); assert.equal(IMPETO.idle, num(cs, 'ImpIdle'));
  assert.ok(Math.abs(IMPETO.max * IMPETO.step - .10) < 1e-9, 'teto de +10%');
});

test('v174: a linha do bestiário diz os números do servidor', () => {
  assert.ok(GAP_TIP.includes(`${GAP.ms / 1000} s`)); assert.ok(GAP_TIP.includes(`${Math.round((GAP.mul - 1) * 100)}%`)); assert.ok(GAP_TIP.includes(`até ${IMPETO.max}`));
  assert.ok(GAP_TIP.includes(`+${Math.round(IMPETO.step * 100)}%`)); assert.ok(GAP_TIP.includes(`${IMPETO.idle} s`)); assert.ok(read('src/online/bestiary.js').includes('GAP_TIP'));
});

test('v174: o brilho do ímpeto cresce com o número e tem teto', () => {
  assert.equal(impetoK(0), 0); assert.equal(impetoK(-3), 0); assert.equal(impetoK(undefined), 0); assert.equal(impetoK('x'), 0); assert.equal(impetoK(5), 1); assert.equal(impetoK(99), 1); assert.equal(impetoRate(0), 0);
  for (let n = 1; n < 5; n++) { assert.ok(impetoK(n + 1) > impetoK(n)); assert.ok(impetoRate(n + 1) > impetoRate(n)); } assert.ok(impetoRate(5) <= 14 && impetoRate(99) === impetoRate(5)); // poucas faíscas: é enfeite, não chuva
});

test('v174: o golpe da brecha é o mais forte dos golpes comuns e tem número próprio', () => {
  const base = { dmg: 100, maxHp: 1000 }; assert.ok(hitForce({ ...base, gap: true }) > hitForce({ ...base, crit: true })); assert.ok(KIND_RANK.gap > KIND_RANK.chain && KIND_RANK.gap < KIND_RANK.kill);
  assert.notDeepEqual(numStyle('gap', .8, true), numStyle('crit', .8, true));
});

test('v174: fiação — o aviso "gap" do servidor chega ao feel, o efeito tem ícone e o herói brilha', async () => {
  const world = read('src/online/world.js'), feel = read('src/online/feel.js'), hud = read('src/online/fight_hud.js'), marks = read('src/online/class_marks.js');
  assert.match(world, /k === 'gap'\) \{ if \(e\) feelGap\(e, b, c, b === online\.pid\)/);
  assert.match(feel, /gap = e\.gapHitT > now && e\.gapBy === \(who\.id \?\? 0\)/); assert.match(feel, /e\.gapT = now \+ ms/); assert.match(feel, /feelWord\(`\$\{tr\('BRECHA'\)\}!`/); // a palavra passa pelo teto de 1 a cada 0,6 s
  assert.match(hud, /impeto: \['⚡'/); assert.match(marks, /effectN\('impeto'\)/); assert.ok(GAP_HIT_MS >= 300 && GAP_HIT_MS <= 1000);
  // o servidor só manda o efeito com número; a fileira mostra ×N desde o 1
  assert.match(hud, /f\.id === 'impeto' && f\.n > 0/); assert.match(read(W + 'Zone.Group.cs'), /now\.Add\(\("impeto", AuraEnd, p\.Imp\)\)/);
});

test('v174: leve — o brilho da brecha e o do ímpeto não criam nada por quadro', () => {
  const feel = read('src/online/feel.js'), marks = read('src/online/class_marks.js');
  const tick = feel.slice(feel.indexOf('function tickGap('), feel.indexOf('export const gapOpenOn')); assert.ok(tick.length > 50);
  assert.ok(!/\bnew\b|\[[^\]]*,[^\]]*\]|=>|\{ *[a-z]+:/.test(tick), 'tickGap sem new, lista, função ou objeto'); assert.match(tick, /glow\.add\(/); assert.match(tick, /GAP_C0, GAP_C1/);
  const open = feel.slice(feel.indexOf('export function feelGap('), feel.indexOf('function tickGap(')); assert.ok(!/\bnew\b|THREE\./.test(open), 'abrir a brecha não monta malha');
  const line = marks.split('\n').find(l => l.includes("effectN('impeto')")); assert.ok(line); assert.ok(!/\bnew\b|THREE\.|=>/.test(line)); assert.match(line, /c\[0\], c\[1\]/); assert.ok(!/\[[\d. ]+,[\d. ]+,[\d. ]+\]/.test(line), 'cores fixas, fora do quadro');
  const fn = read('src/online/fight_hud.js').split('\n').find(l => l.startsWith('export const effectN')); assert.ok(fn && !/\bnew\b|\.filter|\.map|\.find\(/.test(fn));
});
