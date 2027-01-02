// v173: "o golpe sentido" (parte A) e "sequências, variações e caminhos com cara própria" (parte B).
// Aqui ficam as contas puras (src/online/feel_calc.js), os espelhos do servidor e a fiação que a tela precisa. O desenho se confere no robô de navegador.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lifeMax, FEEL, FEEL_LEVEL, KIND_RANK, hitForce, feelLevel, feelPlan, stopGate, newGate, recoilAt, RECOIL_T, joltAt, JOLT_T, numStyle, numGroup, groupGrow, wordGate, numDodge, SIGNATURE, signOf, soundPlan, SKILL_ELEM, FX_ELEM, elemOfSkill, hdr, CHAIN_LOOK, CHAIN_CHORD, chordFreqs, MOD_TRAIT, modTrait, pathTrait, traitCss } from '../src/online/feel_calc.js';
import { CHAINS } from '../src/online/chain_hint.js';
import { mstModId, mstTune } from '../src/online/maestria_calc.js';
import { ELEM_COLOR } from '../src/online/marks_calc.js';
import { EN2 } from '../src/ui/i18n_en2.js';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), W = 'api/src/ReinoArcano.Api/World/';

test('v173 A1: a força do golpe sai da fatia de vida tirada, do crítico, da sequência e do abate, sempre entre 0 e 1', () => {
  const weak = hitForce({ dmg: 10, maxHp: 1000 }), mid = hitForce({ dmg: 110, maxHp: 1000 }), big = hitForce({ dmg: 400, maxHp: 1000 });
  assert.ok(weak < .2 && weak > 0, 'fraco ' + weak); assert.ok(mid > weak && mid < big); assert.ok(Math.abs(big - .72) < 1e-9, 'acima de 22% da vida a fatia não sobe mais: ' + big);
  assert.ok(hitForce({ dmg: 10, maxHp: 1000, crit: true }) > weak + .19); assert.ok(hitForce({ dmg: 10, maxHp: 1000, chain: true }) > hitForce({ dmg: 10, maxHp: 1000, crit: true }));
  assert.ok(hitForce({ dmg: 10, maxHp: 1000, gap: true }) > hitForce({ dmg: 10, maxHp: 1000, chain: true }), 'a brecha (parte C) pesa mais que a sequência');
  assert.ok(hitForce({ dmg: 1, maxHp: 1000, kill: true }) >= .72, 'abate nunca é fraco'); assert.equal(hitForce({ dmg: 9e9, maxHp: 1, crit: true, chain: true, gap: true, kill: true }), 1);
  assert.ok(hitForce({ dmg: 40, maxHp: 1000, boss: true }) > hitForce({ dmg: 40, maxHp: 1000 }), 'chefe tem régua própria: 3,5% da vida já é golpe cheio');
  assert.ok(hitForce({ dmg: 400, maxHp: 1000, resist: true }) < .3, 'aparado pelo escudo bate fraco');
  // entrada torta (servidor velho, monstro sem vida máxima, número negativo) não vira NaN nem passa de 1
  for (const a of [{}, { dmg: -5, maxHp: 0 }, { dmg: NaN, maxHp: 10 }, { dmg: 1e12, maxHp: 1e-9 }, undefined]) { const f = hitForce(a); assert.ok(f >= 0 && f <= 1, JSON.stringify(a) + ' → ' + f); }
});

test('v173 A1: a vida cheia do alvo é estimada pelo que a tela já recebe (dano do pacote ÷ queda da fração de vida)', () => {
  assert.equal(lifeMax(300, .3), 1000); assert.equal(lifeMax(0, .3, 800), 800); assert.equal(lifeMax(50, 0, 800), 800); assert.equal(lifeMax(50, -1), 0); assert.equal(lifeMax(NaN, .2, 7), 7);
  assert.equal(lifeMax(1e9, 5), 1e9, 'queda acima de 100% não existe: conta como 100%'); const near = lifeMax(12, .011, 1000); assert.ok(near > 1000 && near < 1030, 'queda pequena (arredondada) mexe pouco na estimativa: ' + near);
  assert.ok(Math.abs(lifeMax(500, .05, 2000) - 10000) < 1e-6, 'queda de 5% ou mais: vale a conta nova inteira');
  const w = read('src/online/world.js'); assert.match(w, /e\.drop = e\.hp \/ e\.maxHp - hp; e\.hp = Math\.max\(\.001, hp\) \* e\.maxHp;/); assert.match(w, /lifeScale\(d\.ev\);[^\n]*\n  for \(const ev of d\.ev\) try/, 'a estimativa sai ANTES de os golpes do pacote passarem pelo ponto único');
  assert.match(read('src/online/feel.js'), /hitForce\(\{ dmg, maxHp: e\.realMax \|\| 0, crit/); assert.ok(hitForce({ dmg: 50, maxHp: 0 }) < .4, 'sem estimativa ainda: golpe médio, nunca forte');
});

test('v173 A2: pausa de impacto só em golpe forte (40 a 90 ms), nunca no básico comum, e só no golpe do próprio herói', () => {
  for (let f = 0; f <= 1.001; f += .05) { const p = feelPlan('hit', f); if (f < .7) assert.equal(p.stop, 0, 'golpe comum com força ' + f + ' não pausa'); assert.ok(p.stop === 0 || p.stop >= FEEL.stopMin - 1e-9 && p.stop <= FEEL.stopMax + 1e-9, 'fora de 40–90 ms: ' + p.stop); }
  assert.equal(feelPlan('hit', hitForce({ dmg: 30, maxHp: 1000 })).stop, 0, 'básico comum'); assert.equal(feelPlan('crit', hitForce({ dmg: 30, maxHp: 1000, crit: true })).stop, 0, 'crítico fraco também não');
  const crit = feelPlan('crit', hitForce({ dmg: 220, maxHp: 1000, crit: true })); assert.ok(crit.stop >= .04 && crit.stop <= .09, 'crítico forte: ' + crit.stop);
  assert.ok(Math.abs(feelPlan('kill', 1).stop - .09) < 1e-9); assert.equal(FEEL.stopMin, .04); assert.equal(FEEL.stopMax, .09);
  for (const k of ['hit', 'crit', 'chain', 'kill', 'gap', 'back']) { const o = feelPlan(k, 1, { mine: false }); assert.equal(o.stop, 0, k); assert.equal(o.shake, 0, k); assert.equal(o.jolt, 0, k); assert.ok(o.flash > 0 && o.recoil > 0, 'o alvo reage mesmo no golpe do outro'); }
  for (const k of ['resist', 'dot']) { const o = feelPlan(k, 1); assert.equal(o.stop + o.shake + o.jolt + o.recoil + o.sparks, 0, k + ' não mexe na câmera nem empurra'); }
  // cresce com a força, sem saltos para trás
  let last = feelPlan('crit', 0); for (let f = .05; f <= 1.001; f += .05) { const p = feelPlan('crit', f); for (const k of ['stop', 'shake', 'jolt', 'flash', 'flinch', 'recoil', 'tier', 'sparks']) assert.ok(p[k] >= last[k] - 1e-9, k + ' caiu em ' + f); last = p; }
  assert.ok(feelPlan('kill', 1).jolt <= FEEL.joltMax + 1e-9 && feelPlan('kill', 1).recoil <= FEEL.recoilMax + 1e-9); assert.ok(feelPlan('hit', 1, { boss: true }).recoil < feelPlan('hit', 1).recoil * .3, 'chefe quase não recua');
  assert.deepEqual([0, .33, .34, .66, .67, 1].map(f => feelPlan('hit', f).tier), [0, 0, 1, 1, 2, 2]);
});

test('v173 A2: teto de frequência da pausa — uma a cada 320 ms e no máximo 3 em 2 s', () => {
  const g = newGate(); assert.equal(stopGate(g, 1000, .08), .08); assert.equal(stopGate(g, 1100, .08), 0, 'cedo demais'); assert.equal(stopGate(g, 1319, .08), 0); assert.equal(stopGate(g, 1320, .06), .06);
  assert.equal(stopGate(g, 1700, .05), .05); assert.equal(stopGate(g, 2100, .09), 0, 'a quarta em 2 s não sai'); assert.equal(stopGate(g, 2900, .09), 0); assert.equal(stopGate(g, 3001, .09), .09, 'janela nova');
  const h = newGate(); assert.equal(stopGate(h, 5, 0), 0); assert.equal(stopGate(h, 5, -1), 0); assert.equal(stopGate(h, 5, NaN), 0); assert.equal(stopGate(h, 5, 9), FEEL.stopMax, 'nunca passa de 90 ms, peça o que pedir');
  // 200 golpes fortes seguidos, um a cada 100 ms: o total pausado fica abaixo de 14% do tempo
  const k = newGate(); let sum = 0; for (let i = 0; i < 200; i++) sum += stopGate(k, 10000 + i * 100, .09); assert.ok(sum <= 20 * .135, 'pausou ' + sum.toFixed(2) + ' s em 20 s');
});

test('v173 A2: recuo do alvo e tranco da câmera vão, voltam e terminam em zero', () => {
  assert.equal(recoilAt(0, .3), 0); assert.ok(Math.abs(recoilAt(.04, .3) - .3) < 1e-9, 'pico em 40 ms'); assert.ok(recoilAt(.1, .3) < .3 && recoilAt(.1, .3) > 0); assert.equal(recoilAt(RECOIL_T, .3), 0); assert.equal(recoilAt(9, .3), 0); assert.equal(recoilAt(-1, .3), 0);
  assert.ok(Math.abs(joltAt(0, .2) - .2) < 1e-9); assert.ok(Math.abs(joltAt(.2, .2)) < .2 * .07, 'amortecido'); assert.equal(joltAt(JOLT_T, .2), 0); let neg = false; for (let t = 0; t < JOLT_T; t += .01) { assert.ok(Math.abs(joltAt(t, .2)) <= .2 + 1e-9); if (joltAt(t, .2) < 0) neg = true; } assert.ok(neg, 'a câmera passa do ponto e volta');
});

test('v173: ajuste "Impacto dos golpes" — cheio por padrão; modo calmo e o pedido do sistema dão suave; a escolha do jogador manda', () => {
  assert.equal(feelLevel(undefined, false, false), 'full'); assert.equal(feelLevel(undefined, true, false), 'soft'); assert.equal(feelLevel(undefined, false, true), 'soft'); assert.equal(feelLevel('full', true, true), 'full'); assert.equal(feelLevel('off', false, false), 'off'); assert.equal(feelLevel('lixo', false, false), 'full'); assert.equal(feelLevel('constructor', false, true), 'soft');
  const f = feelPlan('kill', 1), s = feelPlan('kill', 1, { level: 'soft' }), o = feelPlan('kill', 1, { level: 'off' });
  assert.equal(s.stop, 0); assert.equal(o.stop, 0); assert.ok(s.shake < f.shake * .4 && s.jolt < f.jolt * .4); assert.equal(o.shake, 0); assert.equal(o.jolt, 0); assert.ok(o.flash > 0 && o.flash < f.flash, 'desligado ainda mostra que acertou');
  assert.equal(s.recoil, f.recoil, 'o alvo continua reagindo: é informação, não tremor de tela'); assert.deepEqual(Object.keys(FEEL_LEVEL), ['full', 'soft', 'off']);
  const html = read('src/index.html'), hud = read('src/ui/hud.js'), feel = read('src/online/feel.js');
  assert.match(html, /<select id="setfeel"><option value="full">Cheio<\/option><option value="soft">[^<]+<\/option><option value="off">Desligado<\/option><\/select>/);
  assert.match(hud, /\$\('setfeel'\)\.onchange = e => \{ settings\.feel = e\.target\.value; saveSettings\(\); \}/); assert.match(hud, /\$\('setfeel'\)\.value = feelNow\(\)/);
  assert.match(feel, /matchMedia\('\(prefers-reduced-motion: reduce\)'\)/); assert.match(feel, /export const feelNow = \(\) => feelLevel\(settings\.feel, settings\.calm, !!reduced\?\.matches\);/);
  for (const k of ['💥 Impacto dos golpes', 'Cheio', 'Suave (sem pausa, câmera quase parada)', 'Desligado']) assert.ok(EN2[k], k);
});

test('v173 A3: número de dano — cor e tamanho por tipo, os dos outros menores e cinza', () => {
  const kinds = ['hit', 'crit', 'back', 'chain', 'gap', 'resist', 'dot'], cols = kinds.map(k => numStyle(k, .5).color); assert.equal(new Set(cols).size, kinds.length, 'cada tipo com a sua cor: ' + cols);
  assert.ok(numStyle('crit', .5).size > numStyle('hit', .5).size); assert.ok(numStyle('chain', .5).size > numStyle('crit', .5).size); assert.ok(numStyle('gap', .5).size > numStyle('chain', .5).size); assert.ok(numStyle('resist', 1).size < numStyle('hit', 0).size + .01);
  assert.ok(numStyle('hit', 1).size > numStyle('hit', 0).size); assert.equal(numStyle('crit', 0).tail, '!'); assert.equal(numStyle('hit', 0).tail, ''); assert.equal(numStyle('hit', .5, false).color, '#9fb3c8'); assert.ok(numStyle('crit', .5, false).size < numStyle('crit', .5).size);
  assert.deepEqual(numStyle('tipo que não existe', .5), numStyle('hit', .5)); for (const k of kinds) assert.ok(k in KIND_RANK, k);
  const hudSrc = read('src/ui/hud.js'); assert.match(hudSrc, /export function popDmg\(x, y, z, value, color, size = 1\) \{ if \(nums\.length >= 40\) return null;/, 'teto de números na tela'); assert.match(hudSrc, /numDodge\(s\.x, s\.y, hb,/);
  assert.match(read('src/online/feel.js'), /Math\.min\(2\.1, st\.size \* groupGrow\(g\.hits\)\)/, 'o número agrupado tem teto de tamanho');
});

test('v173 A3: golpes rápidos no mesmo alvo viram UM número que soma e cresce (sem chuva de números)', () => {
  let g = numGroup(null, 1000, 40, 'hit'); assert.equal(g.fresh, true); assert.equal(g.sum, 40); const first = g;
  g = numGroup(g, 1100, 35, 'hit'); assert.equal(g, first, 'o MESMO grupo: nenhum número novo'); assert.equal(g.fresh, false); assert.equal(g.sum, 75); assert.equal(g.hits, 2);
  g = numGroup(g, 1400, 50, 'crit'); assert.equal(g.sum, 125); assert.equal(g.kind, 'crit', 'fica com o tipo mais forte que entrou'); g = numGroup(g, 1500, 10, 'hit'); assert.equal(g.kind, 'crit'); assert.equal(g.hits, 4);
  const later = numGroup(g, 1500 + FEEL.groupMs + 1, 9, 'hit'); assert.equal(later.fresh, true); assert.equal(later.sum, 9); assert.notEqual(later, g);
  assert.equal(numGroup(g, 1501, 9, 'hit', false).fresh, true, 'o número antigo já sumiu da tela: começa outro');
  assert.equal(groupGrow(1), 1); assert.ok(groupGrow(3) > groupGrow(2)); assert.equal(groupGrow(50), 1.5, 'cresce até +50% e para');
  // 20 golpes de uma técnica de vários acertos em 1,5 s: um número só
  let n = 0, q = null; for (let i = 0; i < 20; i++) { q = numGroup(q, 2000 + i * 75, 12, 'hit'); if (q.fresh) n++; } assert.equal(n, 1); assert.equal(q.sum, 240);
});

test('v173 A3: o número não cobre o herói e a palavra de destaque sai no máximo 1× a cada 0,6 s por herói', () => {
  const box = { l: 380, r: 460, t: 150, b: 300 }; assert.equal(numDodge(420, 200, box), 146, 'sobe para cima da cabeça'); assert.equal(numDodge(300, 200, box), 200); assert.equal(numDodge(420, 100, box), 100); assert.equal(numDodge(370, 200, box, 20), 146, 'conta a largura do texto'); assert.equal(numDodge(420, 200, null), 200);
  const g = { at: -1e9 }; assert.equal(wordGate(g, 1000), true); assert.equal(wordGate(g, 1300), false); assert.equal(wordGate(g, 1599), false); assert.equal(wordGate(g, 1600), true); assert.equal(FEEL.wordMs, 600);
  let n = 0; const h = { at: -1e9 }; for (let t = 0; t < 6000; t += 50) if (wordGate(h, t)) n++; assert.equal(n, 10, 'em 6 s, 10 palavras no máximo');
});

test('v173 A5/A6: cada classe tem assinatura e som em camadas (leve, médio, pesado) só com o que já existe', () => {
  const table = read('src/core/sfx_table.js');
  for (const cls of ['warrior', 'archer', 'mage', 'dark_mage']) {
    const s = SIGNATURE[cls]; assert.ok(s, cls); assert.equal(s.rgb.length, 3); if (s.snd[0]) assert.match(table, new RegExp('\\n\\s+' + s.snd[0] + ':'), 'amostra que não existe: ' + s.snd[0]);
    const [a, b, c] = [0, 1, 2].map(t => soundPlan(cls, t)); assert.ok(a.rate > b.rate && b.rate > c.rate, cls + ': mais grave quanto mais forte'); assert.ok(a.gain < b.gain && b.gain < c.gain, cls + ': mais alto quanto mais forte'); assert.equal(a.crack, false); assert.equal(c.crack, true);
    const k = soundPlan(cls, 2, true); assert.equal(k.tail, true); assert.ok(k.rate < c.rate, 'o abate soa mais grave'); assert.equal(soundPlan(cls, 0).tail, false);
  }
  assert.ok(SIGNATURE.warrior.ground && SIGNATURE.archer.stick && SIGNATURE.mage.burst && SIGNATURE.dark_mage.bite); assert.equal(signOf('classe nova'), SIGNATURE.warrior); assert.deepEqual(soundPlan('archer', 9), soundPlan('archer', 2)); assert.deepEqual(soundPlan('archer', -3), soundPlan('archer', 0));
  assert.equal(soundPlan('archer', 2).sub, 0, 'flecha é estalo seco, sem grave'); assert.ok(soundPlan('warrior', 2).sub > 0 && soundPlan('warrior', 0).sub === 0);
  // nenhum arquivo de som novo no repositório por causa desta leva
  const feel = read('src/online/feel.js'); assert.ok(!/new Audio\(|\.mp3|\.ogg|\.wav/.test(feel)); assert.match(feel, /smp\(sp\.smp,/);
});

test('v173 A6: o elemento de cada técnica é espelho do servidor (a cor do estouro do Mago)', () => {
  const cs = read(W + 'WorldData.React.cs'), block = cs.split('private static readonly Dictionary<string, string> elems')[1].split('};')[0], srv = {}; for (const m of block.matchAll(/\["(\w+)"\] = "(\w+)"/g)) srv[m[1]] = m[2];
  assert.ok(Object.keys(srv).length >= 20); assert.deepEqual(SKILL_ELEM, srv);
  const fx = {}; for (const m of cs.match(/fx switch \{([^}]*)\}/)[1].matchAll(/"(\w+)" => "(\w+)"/g)) fx[m[1]] = m[2]; assert.deepEqual(FX_ELEM, fx);
  for (const e of new Set(Object.values(srv))) assert.ok(ELEM_COLOR[e], 'elemento sem cor: ' + e);
  assert.equal(elemOfSkill('meteor'), 'fogo'); assert.equal(elemOfSkill('basic_arrow', 'burn'), 'fogo'); assert.equal(elemOfSkill('basic_sword'), null);
  assert.deepEqual(hdr('#ff0000', 3), [3, 0, 0]); assert.deepEqual(hdr('#000000'), [0, 0, 0]); assert.deepEqual(hdr('lixo'), [0, 0, 0]);
});

test('v173 B1: as 12 sequências têm cara própria (tinta, marca, acorde) e batem com a lista do servidor', () => {
  const ids = CHAINS.map(c => c.id); assert.equal(ids.length, 12); assert.deepEqual(Object.keys(CHAIN_LOOK).sort(), [...ids].sort());
  const srv = [...read(W + 'Zone.Chain.cs').matchAll(/new\("(\w+)", "(\w+)", "(\w+)", "(\w+)", ([\d.]+), "([^"]+)"/g)].map(m => m[1]); assert.deepEqual(Object.keys(CHAIN_LOOK).sort(), srv.sort());
  for (const c of CHAINS) { const L = CHAIN_LOOK[c.id]; assert.match(L.color, /^#[0-9a-f]{6}$/); assert.ok(L.r >= 2 && L.r <= 6, c.id); assert.ok(['', 'crack', 'mark', 'vortex', 'rune', 'ice'].includes(L.decal), c.id + ': marca que a piscina de classfx não tem'); assert.ok(EN2[c.name], 'sem tradução: ' + c.name); if (L.back) assert.equal(c.cls, 'dark_mage', 'só a sombra volta ao mago'); }
  assert.equal(new Set(CHAINS.filter(c => c.cls === 'mage').map(c => CHAIN_LOOK[c.id].color)).size, 3, 'as três do Mago, três cores'); assert.ok(CHAINS.filter(c => c.cls === 'dark_mage').some(c => CHAIN_LOOK[c.id].back));
  for (const cls of ['warrior', 'archer', 'mage', 'dark_mage']) { const f = chordFreqs(cls); assert.ok(f.length >= 3 && f.every(x => x > 60 && x < 1400), cls); assert.equal(f[0], CHAIN_CHORD[cls][0]); } assert.deepEqual(chordFreqs('?'), chordFreqs('warrior'));
  // fiação: o aviso "sign chain" do servidor (1× por fechamento) é quem dispara; a tela não adivinha sequência
  const w = read('src/online/world.js'), feel = read('src/online/feel.js'), zc = read(W + 'Zone.Chain.cs');
  assert.match(zc, /if \(Now - p\.ChainTold > \.4\) \{ p\.ChainTold = Now; Near\(m\.X, m\.Z, m\.Inst, o => o\.Say\("sign", "chain", m\.Id, p\.Id, c\.Id\)\); \}/);
  assert.match(w, /if \(k === 'sign' && a === 'chain'\) \{ const foe = mobs\.get\(b\); if \(foe\) feelChain\(by, foe, c, c === online\.pid, whoHit\(c\)\); \}/);
  assert.match(feel, /feelWord\(`\$\{tr\(chainName\(id\)\)\}!`, L\.color,/); assert.match(feel, /if \(!first\) return false; if \(g\.n\) g\.n\.t = 0;/, 'a palavra da sequência tira a que estava na tela em vez de empilhar'); assert.match(read('src/online/sign.js'), /a === 'steady' && foe && mine\) feelWord\(/); assert.match(feel, /e\.chainT = now \+ 1500; e\.chainBy = by; e\.chainThen = chainThen\(id\);/); assert.match(feel, /\(!who\.skill \|\| who\.skill === e\.chainThen\)/, 'um básico logo depois da sequência não vira golpe de sequência'); assert.ok(!/chainHot\(/.test(feel), 'nada de prever a sequência no cliente: só o confirmado');
});

test('v173 B2: cada variação de maestria do servidor tem um traço visual, e o id do traço sai da ficha (nunca do pedido do cliente)', () => {
  const md = read(W + 'WorldData.Maestria.cs'), ids = [...md.split('MstMods = new MstMod[]')[1].split('}.ToDictionary')[0].matchAll(/new\("(\w+)", "([^"]+)"/g)].map(m => m[1]);
  assert.equal(ids.length, 12); assert.deepEqual(Object.keys(MOD_TRAIT).sort(), [...ids].sort());
  const shapes = new Set(), colors = new Set(); for (const id of ids) { const t = modTrait(id); assert.match(t.color, /^#[0-9a-f]{6}$/, id); assert.ok(t.icon && t.text && t.n > 0 && t.n <= 16 && t.size >= .7 && t.size <= 1.4, id); assert.ok(EN2[t.text], 'sem tradução: ' + t.text); shapes.add(t.shape); colors.add(t.color); }
  assert.equal(shapes.size, 12, 'cada molde com o seu desenho'); assert.equal(colors.size, 12); assert.ok(MOD_TRAIT.peso.size > 1 && MOD_TRAIT.cadencia.size < 1 && MOD_TRAIT.foco.size < 1 && MOD_TRAIT.leque.size > 1, 'coerente com o que a variação faz');
  assert.equal(modTrait('lixo'), null); assert.equal(modTrait(undefined), null); assert.equal(modTrait('__proto__') || null, null);
  const feel = read('src/online/feel.js'); for (const s of shapes) if (s !== 'short') assert.ok(feel.includes(`case '${s}':`), 'feel.js não desenha ' + s);
  // o id que vale agora: mesma conferência de mstTune (arma na mão, nível alcançado, opção escolhida)
  const cat = { mst: { total: Array.from({ length: 50 }, (_, i) => 110 * (i + 1) * i), marks: [], armorMarks: [], armor: 'armor', vars: { bow: [{ at: 15, skill: 'rapid_shot', a: 'peso', b: 'cadencia' }] }, mods: { peso: { name: 'Peso', cd: 1.2 }, cadencia: { name: 'Cadência', cd: .85 } } } };
  const me = (lv, pick, stance = 'bow') => ({ stance, mst: { xp: { bow: 110 * lv * (lv - 1) }, pick } });
  assert.equal(mstModId(me(15, { 'bow:15': 'a' }), cat, 'rapid_shot'), 'peso'); assert.equal(mstModId(me(15, { 'bow:15': 'b' }), cat, 'rapid_shot'), 'cadencia'); assert.equal(mstModId(me(14, { 'bow:15': 'a' }), cat, 'rapid_shot'), '', 'abaixo do marco não vale');
  assert.equal(mstModId(me(30, { 'bow:15': 'a' }), cat, 'arrow_rain'), ''); assert.equal(mstModId(me(30, { 'bow:15': 'a' }, 'longbow'), cat, 'rapid_shot'), '', 'só com aquela arma na mão'); assert.equal(mstModId(me(30, {}), cat, 'rapid_shot'), ''); assert.equal(mstModId(me(30, { 'bow:15': 'zz' }), cat, 'rapid_shot'), '', 'opção forjada');
  assert.equal(mstModId(null, cat, 'rapid_shot'), ''); assert.equal(mstModId(me(30, { 'bow:15': 'a' }), {}, 'rapid_shot'), ''); assert.equal(mstTune(me(15, { 'bow:15': 'a' }), cat, 'rapid_shot').name, 'Peso', 'o botão e o traço leem a mesma escolha');
  // os outros jogadores veem: o servidor acrescenta UM campo curto no fim do aviso de lançamento, tirado da ficha e da tabela dele
  const z = read(W + 'Zone.cs'), zm = read(W + 'Zone.Maestria.cs'), w = read('src/online/world.js');
  assert.match(z, /o\.Say\("cast", p\.Id, s\.Id, Math\.Round\(p\.Yaw, 2\), [^\n]*, held, CastTrait\(p, s\.Id\)\); \}\);/); assert.match(zm, /public static string CastTrait\(Player p, string skill\) => Data\.MstModOf\(p\.C, skill\)\?\.Id \?\? "";/);
  assert.match(w, /mod = modTrait\(ev\[6\]\)/, 'o que chega passa pela tabela: texto estranho vira nada'); assert.match(w, /if \(mod && distXZ\(o\.g\.position, player\) < 45\) traitShow\(mod,/);
  assert.match(w, /const t = modTrait\(mstModId\(online\.me, online\.cat, c\)\); if \(t\) traitShow\(t, player\.x,/);
});

test('v173 B3: o caminho a/b deixa um traço mais sutil, tirado do que ele faz', () => {
  const hot = pathTrait({ key: 'a', mult: 1.45 }), bleed = pathTrait({ key: 'b', leech: .12, fx: 'bleed' }), stun = pathTrait({ key: 'a', stun: 1.2 }), quick = pathTrait({ key: 'b', cd: .6 }), fan = pathTrait({ key: 'a', mult: 1.35, targets: 6 }), heal = pathTrait({ key: 'b', heal: .22 }), longer = pathTrait({ key: 'a', buffT: 3 }), burn = pathTrait({ key: 'a', fx: 'burn' });
  assert.equal(hot.shape, 'heavy'); assert.equal(bleed.shape, 'bleed'); assert.equal(stun.shape, 'lock'); assert.equal(quick.shape, 'quick'); assert.equal(fan.shape, 'fan'); assert.equal(heal.shape, 'leech'); assert.equal(heal.color, '#4ade80'); assert.equal(longer.shape, 'long'); assert.equal(burn.color, '#ff6a1a');
  for (const t of [hot, bleed, stun, quick, fan, heal, longer, burn]) { assert.equal(t.subtle, true); assert.ok(t.n < 6, 'caminho usa menos partículas que a maestria'); assert.match(t.color, /^#[0-9a-f]{6}$/); assert.ok(t.icon); }
  assert.ok(Math.min(...Object.values(MOD_TRAIT).map(t => t.n)) > hot.n, 'mais sutil que qualquer variação de maestria'); assert.equal(pathTrait(null), null); assert.equal(pathTrait(undefined), null); assert.equal(pathTrait({ key: 'a' }).shape, 'heavy'); assert.equal(pathTrait({ key: 'b' }).shape, 'quick');
  // todo caminho que o servidor tem ganha um traço, e os dois de uma técnica não saem iguais
  const lines = read(W + 'WorldData.cs').split('Paths = new PathDef[]')[1].split('}.GroupBy')[0], num = (s, k) => { const m = s.match(new RegExp(k + ': ([\\d.]+)')); return m ? +m[1] : 0; }, by = {}; let n = 0;
  for (const m of lines.matchAll(/new\("(\w+)", "([ab])", "[^"]+", "[^"]+"((?:, [^()]+?)?)\)/g)) { const rest = m[3], pos = rest.match(/^, ([\d.]+)/), p = { key: m[2], mult: pos ? +pos[1] : num(rest, 'Mult') || 1, cd: num(rest, 'Cd') || 1, cost: num(rest, 'Cost') || 1, targets: num(rest, 'Targets'), stun: num(rest, 'Stun'), leech: num(rest, 'Leech'), heal: num(rest, 'Heal'), buffT: num(rest, 'BuffT'), range: num(rest, 'Range'), dot: num(rest, 'Dot') || 1, spread: num(rest, 'Spread'), fx: (rest.match(/Fx: "(\w+)"/) || [])[1] }; const t = pathTrait(p); assert.ok(t && t.color, m[1] + ':' + m[2]); (by[m[1]] ||= {})[m[2]] = t; n++; }
  assert.ok(n >= 40, 'li ' + n + ' caminhos'); let same = 0; for (const id in by) if (by[id].a && by[id].b && by[id].a.color === by[id].b.color && by[id].a.shape === by[id].b.shape) same++; assert.ok(same <= 2, same + ' técnicas com os dois caminhos iguais na tela');
  const w = read('src/online/world.js'); assert.match(w, /L\.accent = mod \|\| pathTrait\(tag\[0\] === 'a' \|\| tag\[0\] === 'b' \? online\.cat\?\.paths\?\.\[b\]\?\.find\(x => x\.key === tag\[0\]\) : null\)/, 'o caminho do outro jogador vem do aviso do servidor');
});

test('v173 B4: as telas de técnicas e de maestria mostram uma prévia parada do traço', () => {
  const ui = read('src/online/ui.js'), ms = read('src/online/maestria.js'), sb = read('src/online/skill_board.js'), css = read('src/style.css');
  assert.match(ui, /export function traitChip\(t, label = true\)/); assert.match(ms, /const t = modTrait\(o\.id\); if \(t\) x\.append\(traitChip\(t\)\);/); assert.match(sb, /const t = pathTrait\(p\); if \(t\) x\.append\(traitChip\(t\)\);/);
  assert.match(css, /\.trait\{display:flex/); assert.match(css, /\.trait-dot\{[^}]*width:18px;height:18px/); assert.ok(!/\.trait[^{]*\{[^}]*animation/.test(css), 'prévia PARADA: sem animação');
  assert.match(traitCss(MOD_TRAIT.peso), /^radial-gradient\(circle at 35% 35%, #ff7a3a,/); assert.equal(traitCss(null), ''); for (const k of ['Visual', 'toque discreto de cor no acerto']) assert.ok(EN2[k], k);
});

test('v173: leve — um ponto só, piscinas montadas uma vez, nada criado nem descartado por golpe', () => {
  const feel = read('src/online/feel.js'), w = read('src/online/world.js'), m = read('src/online/class_marks.js');
  assert.match(feel, /export function hitImpact\(kind, strength, pos, dir, o = NONE\)/);
  // o evento de dano e o de abate passam pelo ponto único; nada de pausa ou tremor decidido fora dele no caminho do golpe
  const dmg = w.split("if (k === 'dmg' && e) {")[1].split("} else if (k === 'die' && e)")[0]; assert.ok(!/S\.hitStop|S\.shake|popNumber\(e\.pos\.clone\(\)\.add\(V\(rv\(\.5\)/.test(dmg), 'o evento de dano ainda mexe na câmera por fora'); assert.match(dmg, /force = feelHit\(e, b, c, mine, who\)/);
  const die = w.split("} else if (k === 'die' && e)")[1].split('\n')[0]; assert.match(die, /feelNow\(\) === 'full'\) \{ S\.hitStop = Math\.max\(S\.hitStop \|\| 0, \.6\)/, 'o instante lento do abate de chefe continua, só no nível cheio'); assert.match(w, /deathBurst\(e, f, hit\?\.crit\); feelKill\(e, hit\);/);
  // dentro de hitImpact e dos caminhos por golpe: nenhum new de malha/material/geometria/textura e nenhum dispose
  const hot = feel.split('// ---------- som em camadas')[1]; assert.ok(!/new THREE\.(Mesh|Group|[A-Za-z]*Material|[A-Za-z]*Geometry|[A-Za-z]*Texture|Vector3|Color)\(/.test(hot), 'objeto novo no caminho do golpe'); assert.ok(!/\.dispose\(\)/.test(feel.replace('for (const p of parts) p.dispose();', '')), 'nada é descartado: os programas ficam prontos');
  for (const f of ['function ring(', 'function bite(', 'function wisp(', 'function stick(', 'function burst(']) { const body = f === 'function burst(' ? feel.split(f)[1].split('\n')[0] : feel.split(f)[1].split('\n}')[0]; assert.ok(!/new THREE\.|\.clone\(\)|\[\.\.\.|\.map\(|\.filter\(/.test(body), f + ' aloca'); }
  assert.match(feel, /ringM = new THREE\.InstancedMesh\(RING_GEO, [^\n]*, RINGS\)/); assert.match(feel, /biteM = new THREE\.InstancedMesh\(jawGeo\(\), [^\n]*, BITES \* 2\)/); assert.match(feel, /RINGS = 6/); assert.match(feel, /BITES = 4/); /* anéis = 1 chamada de desenho, mordidas = 1, flechas = 2: o teto não cresce com a luta */ assert.match(feel, /new THREE\.InstancedMesh\(p\.geometry, p\.material, ARROWS\)/);
  assert.match(feel, /export function feelWarm\(\) \{\n  build\(\);[^\n]*\n[^\n]*\n[^\n]*\n  try \{ warm\(root\); \}/, 'aquece os shaders ao entrar, fora da luta'); assert.match(w, /online\.on = true; feelWarm\(\);/); assert.match(w, /marksReset\(\); feelReset\(\);/);
  // a cada quadro: sem new, sem lista nova, sem closure
  const frame = feel.split('export function feelFrame(dt) {')[1].split('\n}')[0] + feel.split('function tickBites(dt) {')[1].split('\n}')[0] + feel.split('function tickWisps(dt) {')[1].split('\n}')[0] + feel.split('function tickArrows(dt) {')[1].split('\n}')[0] + feel.split('function tickRings(dt) {')[1].split('\n}')[0];
  assert.ok(!/new |=>|\.map\(|\.filter\(|\[\.\.\.|getBoundingClientRect|querySelector/.test(frame), 'lixo por quadro em feel.js');
  // o risco do Arqueiro virou piscina fixa (antes: geometria e material novos a cada tiro de longe)
  const st = m.split('function streak(a, b, w, life) {')[1].split('\n}')[0]; assert.ok(!/new THREE\.|\.clone\(\)/.test(st), 'o risco do tiro longo ainda cria objeto por tiro'); assert.match(m, /STREAK_N = 5/);
  // o recuo é só do desenho e a câmera lê o tranco de S (sem importar feel.js no jogador)
  assert.match(w, /if \(e\.rcA > 0\) \{ const k = feelRecoil\(e, dt\); e\.kx = e\.rcX \* k; e\.kz = e\.rcZ \* k;/); assert.match(read('src/player.js'), /q\[0\] \* \.3 \+ \(S\.joltX \|\| 0\)/);
});

test('v173: o ponto único aceita a "brecha" da parte C sem mudar nada aqui', () => {
  const p = feelPlan('gap', hitForce({ dmg: 60, maxHp: 1000, gap: true })); assert.ok(p.stop > 0, 'brecha aproveitada pausa'); assert.ok(p.tier >= 1); assert.equal(numStyle('gap', 1).tail, '!!'); assert.ok(KIND_RANK.gap > KIND_RANK.chain);
  const feel = read('src/online/feel.js'); assert.match(feel, /gap = e\.gapHitT > now && e\.gapBy === \(who\.id \?\? 0\)/, 'v174: o evento "gap" marca e.gapT / e.gapBy (janela) e, ao gastar, e.gapHitT: só o golpe que o servidor confirmou sai como brecha'); assert.match(feel, /'hit' \| 'crit' \| 'back' \| 'chain' \| 'gap' \(brecha\) \| 'kill' \| 'resist' \| 'dot'/);
});
