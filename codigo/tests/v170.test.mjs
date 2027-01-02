import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deathNote, entryCard, keptText, lootText, matIcons, mmss, riskAction, riskArea, riskAreaAt, riskAreas, riskBag, riskChip, riskOn, spoilNear, spoilOf } from '../src/online/risk_calc.js';
import { matWhere, topRows, whereParts } from '../src/online/forja_calc.js';
import { ISLES } from '../src/world/sky_isles_calc.js';
import { regionOf } from '../src/online/regions_calc.js';
import { EN2 } from '../src/ui/i18n_en2.js';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const W = 'api/src/ReinoArcano.Api/World/', data = read(W + 'WorldData.Risk.cs'), zone = read(W + 'Zone.Risk.cs'), forja = read(W + 'WorldData.Forja.cs'), main = read(W + 'Zone.cs');
const num = (name, src = data) => { const m = src.match(new RegExp(`\\b${name} = (-?[\\d.]+)`)); assert.ok(m, name); return +m[1]; };
// o catálogo "risk" refeito a partir do .cs: a tela não guarda número de regra, então o teste confere a LEITURA do que o servidor manda
const areas = [...data.matchAll(/new\("(\w+)", "([^"]+)", "(\w+)", (-?[\d.]+), (-?[\d.]+), ([\d.]+), "(\w+)"\)/g)].map(m => ({ id: m[1], name: m[2], region: m[3], x: +m[4], z: +m[5], r: +m[6], mat: m[7] }));
const LV = { ronda: [28, 28], ninho: [68, 76], grande: [101, 107] };
const cat = {
  risk: { hyst: num('RiskHyst'), takeR: num('RiskTakeR'), fireR: num('CampR', read(W + 'Zone.Camp.cs')), stashT: num('RiskStashT'), fireCd: num('RiskFireCd'), spoilSecs: num('RiskSpoilSecs'), matChance: num('RiskMatChance'), onlyChance: num('RiskOnlyChance'), areas: areas.map(a => ({ ...a, lv: LV[a.id] })) },
  mats: { lodo: { name: 'raiz do lodo', icon: '🌱' }, mascara: { name: 'máscara sem rosto', icon: '🎭' } },
  threat: { gray: -9, green: -5, orange: 3, red: 6, mul: [.1, .32, .49, .66, .83, 1, 1, 1, 1, 1, 1, 1, 1.1, 1.15, 1.2, 1.3] },
};
const T = s => EN2[s] ?? null;

test('v170: o .cs tem a forma que o teste refez, e o servidor manda o que a tela lê', () => {
  assert.deepEqual(areas.map(a => a.id), ['ronda', 'ninho', 'grande']); assert.deepEqual(areas.map(a => a.mat), ['mascara', 'ovo', 'aureola']);
  assert.match(data, /hyst = RiskHyst, takeR = RiskTakeR, fireR = Zone\.CampR, stashT = RiskStashT, fireCd = RiskFireCd, spoilSecs = RiskSpoilSecs, matChance = RiskMatChance, onlyChance = RiskOnlyChance,/);
  assert.match(data, /areas = RiskAreas\.Select\(a => new \{ a\.Id, a\.Name, a\.Region, a\.X, a\.Z, a\.R, a\.Mat, lv = RiskLv\[a\.Id\] \}\)/);
  assert.match(main, /risk = Data\.RiskCatalog\(\)/); assert.match(main, /mats = c\.Mats, risk = RiskRow\(p\), dur = /);
  assert.match(zone, /return new \{ area = c\.Risk, mats = c\.RiskMats, n = RiskCount\(c\.RiskMats\), gold = c\.RiskGold, fire = .*spoil = c\.Spoil is \{ \} s \? new \{ area = s\.Area, x = s\.X, z = s\.Z, left = Math\.Max\(0, s\.Until - Clock\), n = RiskCount\(s\.Mats\), mats = s\.Mats, gold = s\.Gold \} : null \};/);
  // os avisos que a tela trata, com os campos na ordem em que ela lê
  for (const re of [/p\.Say\("risk", "in", a\.Id\)/, /p\.Say\("risk", left \? "out" : "kept", area, n, gold\)/, /p\.Say\("risk", "fell", area, n, gold, Data\.RiskSpoilSecs, why, lost \? 1 : 0\)/, /p\.Say\("risk", "took", s\.Area, n, gold, left\)/, /p\.Say\("risk", "gone"\)/, /p\.Say\("risk", "stash", Data\.RiskStashT\)/, /p\.Say\("risk", "stashno"\)/]) assert.match(zone, re);
  assert.match(read('src/online/world.js'), /else if \(k === 'risk'\) riskEvent\(a, b, c, by, ev\[5\], ev\[6\], ev\[7\]\);/);
  // as áreas: a do Pântano fica no Pântano; as do céu são ilhas inteiras, as mesmas que o jogo desenha
  assert.equal(regionOf(areas[0].x, areas[0].z), 'pantano'); assert.deepEqual([areas[0].x, areas[0].z, areas[0].r], [842, 728, 44]);
  for (const a of areas.slice(1)) { assert.equal(regionOf(a.x, a.z), 'ceu'); assert.ok(ISLES.some(i => i[0] === a.x && i[1] === a.z && i[2] === a.r), a.id); }
  // os dois únicos números que a tela tem de reserva (servidor antigo) são os do servidor
  const calc = read('src/online/risk_calc.js'), ui = read('src/online/risk.js'); assert.match(calc, /cat\?\.risk\?\.takeR \?\? 5\b/); assert.equal(cat.risk.takeR, 5); assert.match(ui, /cat\?\.risk\?\.fireR \?\? 6\b/); assert.equal(cat.risk.fireR, 6);
  // e nenhum outro número de regra mora na tela: prazo, chance e tempo de guarda só vêm do catálogo ou dos avisos
  for (const src of [calc, ui]) for (const n of ['300', '0.6', '.60', '180']) assert.ok(!new RegExp(`(^|[^\\d.#\\w])${n.replace('.', '\\.')}(?![\\d.])`).test(src.replace(/\/\/.*$/gm, '')), 'número de regra na tela: ' + n);
});
test('v170: as receitas de topo das três faixas pedem o material que só cai em terra de risco', () => {
  assert.equal(num('TopRisk', forja), 12); const fams = [...forja.matchAll(/new\("(\w+)", "(\w+)", "(\w+)", "(\w+)", "(\w+)", "(nucleo_\w+)", "(\w+)"\)/g)].map(m => [m[1], m[7]]);
  assert.deepEqual(fams, [['real', 'mascara'], ['alturas', 'ovo'], ['ultimo_ceu', 'aureola']]);
  for (const a of areas) { const m = forja.match(new RegExp(`new\\("${a.mat}", "([^"]+)", "([^"]+)", \\[[^\\]]+\\], Hint: "[^"]+", Risk: true\\)`)); assert.ok(m, a.mat); assert.ok(T(m[1]), 'sem tradução: ' + m[1]); }
  assert.match(forja, /MatDefs\.Where\(m => m\.Boss is null && !m\.Risk\)/); // material de risco não entra na queda comum
  // a Forja lê a receita de quatro ingredientes e diz ONDE: a área, não a região inteira
  const fc = { ...cat, forja: { fams: [{ id: 'real', weapon: 'lamina_vazia', armor: 'couraca_real' }], src: { lodo: { from: [['kingsguard', 'Guarda Sem Rosto', 28, 28, 'pantano']], risk: false }, mascara: { from: [['kingsguard', 'Guarda Sem Rosto', 28, 28, 'pantano']], risk: true, area: 'A Ronda dos Afogados', hint: 'x' } } }, regions: [{ id: 'pantano', name: 'Pântano Sombrio' }], items: { lamina_vazia: { id: 'lamina_vazia', lv: 27, slot: 'Weapon' } }, recipes: [{ id: 'lamina_vazia', item: 'lamina_vazia', top: true, gold: 2800, cost: { lodo: 60, mascara: 12 } }] };
  const row = topRows({ lv: 27, gold: 9999, mats: { lodo: 60, mascara: 11 } }, fc)[0], c = row.cost.find(x => x.id === 'mascara'); assert.equal(row.ok, false); assert.equal(c.miss, 1); assert.equal(c.risk, true); assert.equal(row.cost.find(x => x.id === 'lodo').risk, false);
  assert.equal(whereParts(matWhere('mascara', fc, 27)[0])[3], 'A Ronda dos Afogados'); assert.equal(whereParts(matWhere('lodo', fc, 27)[0])[3], 'Pântano Sombrio');
  assert.equal(topRows({ lv: 27, gold: 9999, mats: { lodo: 60, mascara: 12 } }, fc)[0].ok, true);
  assert.match(read('src/online/forja.js'), /if \(c\.risk\) box\.append\(mkEl\('small', 'fj-warn', 'Só cai lá dentro/);
});
test('v170: em que terra de risco um ponto cai, com a folga da saída', () => {
  assert.equal(riskOn(cat), true); assert.equal(riskOn({}), false); assert.equal(riskOn(null), false); assert.deepEqual(riskAreas({}), []); assert.equal(riskArea(cat, 'ronda').name, 'A Ronda dos Afogados'); assert.equal(riskArea(cat, 'nada'), null);
  assert.equal(riskAreaAt(cat, 842, 728).id, 'ronda'); assert.equal(riskAreaAt(cat, 842 - 43.9, 728).id, 'ronda'); assert.equal(riskAreaAt(cat, 842 - 44.1, 728), null); assert.equal(riskAreaAt(cat, 842 - 49, 728, cat.risk.hyst).id, 'ronda'); assert.equal(riskAreaAt(cat, 842 - 51, 728, cat.risk.hyst), null);
  assert.equal(riskAreaAt(cat, 0, 0), null); assert.equal(riskAreaAt(cat, 790, 706), null); /* Morvane fica de fora */ assert.equal(riskAreaAt(cat, 1545, -1654), null); /* Azhurel também */ assert.equal(riskAreaAt(cat, 1545, -1600).id, 'grande'); assert.equal(riskAreaAt({}, 842, 728), null);
});
test('v170: o aviso permanente diz o que está em risco, largo no computador e curto no celular', () => {
  const none = riskBag({ risk: { area: '', n: 0, gold: 0 } }, cat); assert.equal(none.open, false); assert.equal(riskChip(none), null); assert.equal(riskBag(null, cat).open, false); assert.equal(riskBag({}, cat).open, false);
  const empty = riskBag({ risk: { area: 'ronda', n: 0, gold: 0 } }, cat); assert.equal(empty.open, true); assert.equal(empty.empty, true); assert.equal(empty.area.id, 'ronda'); assert.deepEqual(riskChip(empty), ['terra de risco', 'terra de risco']);
  const bag = riskBag({ risk: { area: 'ronda', n: 12, gold: 340 } }, cat); assert.deepEqual(riskChip(bag), ['em risco: 12 materiais · 340 ouro', 'em risco: 12 📦 · 340 🪙']);
  assert.deepEqual(riskChip(riskBag({ risk: { area: 'ronda', n: 1, gold: 0 } }, cat)), ['em risco: 1 material', 'em risco: 1 📦']); assert.deepEqual(riskChip(riskBag({ risk: { area: 'ronda', n: 0, gold: 7 } }, cat)), ['em risco: 7 ouro', 'em risco: 7 🪙']);
  assert.ok(riskChip(riskBag({ risk: { area: 'ronda', n: 999, gold: 9999999 } }, cat))[1].length <= 30); // cabe em cima da barra de vida no celular deitado
  assert.deepEqual(riskChip(bag, T), ['at risk: 12 materials · 340 gold', 'at risk: 12 📦 · 340 🪙']);
  assert.equal(lootText(12, 340), '12 materiais e 340 de ouro'); assert.equal(lootText(1, 0), '1 material'); assert.equal(lootText(0, 5), '5 de ouro'); assert.equal(lootText(0, 0), ''); assert.equal(matIcons({ lodo: 12, mascara: 3, x: 2, gelo: 0 }, cat), '🌱 12  🎭 3  📦 2'); assert.equal(matIcons(null, cat), '');
  // a fileira de efeitos ganhou o texto que fica, e os dois efeitos novos do servidor têm ícone e explicação
  const hud = read('src/online/fight_hud.js'); assert.match(hud, /risco: \['⚠️', '[^']+', 0\], espolio: \['💰', '[^']+', 0\]/); assert.match(hud, /export const fxLabel = \{\};/); assert.match(read('src/online/risk.js'), /fxLabel\.risco = \(\) => riskChip\(bagNow\(\), tr\);/);
  assert.match(read(W + 'Zone.Group.cs'), /if \(RiskOpen\(p\)\) now\.Add\(\("risco", AuraEnd, 0\)\); if \(p\.C\.Spoil is not null && p\.SpoilEnd > Now && p\.Inst == 0\) now\.Add\(\("espolio", p\.SpoilEnd, 0\)\);/);
  const css = read('src/style.css'); assert.match(css, /#onfx \.keep \.n\{display:none\}/); assert.match(css, /@media \(orientation:landscape\) and \(max-height:500px\),\(max-width:640px\)\{#onfx \.keep \.w\{display:none\}#onfx \.keep \.n\{display:inline\}\}/);
});
test('v170: o espólio conta o prazo sozinho entre uma ficha e outra, e some quando zera', () => {
  const me = { risk: { area: '', spoil: { area: 'ronda', x: 840, z: 730, left: 300, n: 15, gold: 340, mats: { lodo: 12, mascara: 3 } } } };
  assert.equal(spoilOf(me, 1000, 1000).left, 300); assert.equal(Math.round(spoilOf(me, 1000, 61000).left), 240); assert.equal(spoilOf(me, 1000, 301000), null); assert.equal(spoilOf({ risk: {} }, 0, 0), null); assert.equal(spoilOf(null, 0, 0), null);
  assert.equal(mmss(300), '5:00'); assert.equal(mmss(299.2), '5:00'); assert.equal(mmss(61), '1:01'); assert.equal(mmss(9), '0:09'); assert.equal(mmss(-4), '0:00');
  const s = spoilOf(me, 0, 0); assert.equal(spoilNear(s, 840, 730, cat), true); assert.equal(spoilNear(s, 844.9, 730, cat), true); assert.equal(spoilNear(s, 845.2, 730, cat), false); assert.equal(spoilNear(null, 840, 730, cat), false); assert.equal(spoilNear(s, 843, 730, {}), true);
});
test('v170: o cartão de entrada diz a regra em uma frase e avisa quando o lugar é mortal para mim', () => {
  const ok = entryCard(riskArea(cat, 'ronda'), 28, cat); assert.equal(ok.name, 'A Ronda dos Afogados'); assert.equal(ok.lv, 'nível 28'); assert.equal(ok.th.tier, 2); assert.equal(ok.deadly, false); assert.match(ok.rule, /fica em risco até sair a pé ou guardar na sua fogueira/);
  assert.equal(entryCard(riskArea(cat, 'ronda'), 25, cat).th.sym, '▲'); const bad = entryCard(riskArea(cat, 'ronda'), 20, cat); assert.equal(bad.deadly, true); assert.equal(bad.th.sym, '☠');
  assert.equal(entryCard(riskArea(cat, 'ninho'), 70, cat).lv, 'níveis 68–76'); assert.equal(entryCard(null, 10, cat), null);
  const ui = read('src/online/risk.js'); assert.match(ui, /if \(c\.deadly\) cardEl\.append\(/); assert.match(ui, /const busy = \(\) => document\.body\.classList\.contains\('in-fight'\)/); assert.match(ui, /if \(busy\(\)\) \{ banner\(/); // em luta vai a faixa de uma linha, não o cartão
});
test('v170: a tela de "Você caiu" diz o que ficou no espólio e quanto tempo há', () => {
  assert.deepEqual(deathNote({ n: 12, gold: 340, secs: 300 }), ['Ficou no espólio, onde você caiu: 12 materiais e 340 de ouro.', 'Você tem 5:00 para voltar e pegar. Depois disso, some.']);
  assert.equal(deathNote({ n: 0, gold: 50, secs: 300, lost: true }).length, 3); assert.match(deathNote({ n: 1, gold: 0, secs: 300, lost: true })[2], /sumiu/);
  assert.equal(deathNote(null), null); assert.equal(deathNote({ n: 0, gold: 0, secs: 300 }), null); // caiu de sacola vazia: a tela de sempre
  assert.deepEqual(deathNote({ n: 2, gold: 0, secs: 90 }, T), ['Left in your spoils, where you fell: 2 materials.', 'You have 1:30 to go back and grab it. After that, it is gone.']);
  const ui = read('src/online/ui.js'); assert.match(ui, /const rk = riskDeathBox\(\);/); assert.match(ui, /\.\.\.\(rk \? \[rk\] : \[\]\)/);
  assert.equal(keptText('out', 12, 340), '✅ Guardado: agora é seu: 12 materiais e 340 de ouro.'); assert.equal(keptText('kept', 3, 0), '✅ Guardado na fogueira: 3 materiais.'); assert.match(keptText('took', 3, 9), /^💰 Espólio recuperado: 3 materiais e 9 de ouro\. Ainda está em risco/); assert.equal(keptText('kept', 0, 0), '');
});
test('v170: o botão só aparece onde o pedido vale: em cima do espólio, ou ao lado da MINHA fogueira com algo na sacola', () => {
  const bag = { open: true, empty: false }, spoil = { x: 0, z: 0 };
  assert.equal(riskAction({ spoil, near: true, bag, fire: null }), 'take'); assert.equal(riskAction({ spoil, near: false, bag: { open: false }, fire: null }), null); assert.equal(riskAction({ spoil, near: true, bag, fire: { d: 1 }, dead: true }), null);
  assert.equal(riskAction({ spoil: null, near: false, bag, fire: { d: 5.9 }, fireR: 6 }), 'stash'); assert.equal(riskAction({ spoil: null, near: false, bag, fire: { d: 6.1 }, fireR: 6 }), null); assert.equal(riskAction({ spoil: null, near: false, bag, fire: null }), null);
  assert.equal(riskAction({ spoil: null, near: false, bag: { open: true, empty: true }, fire: { d: 1 } }), null); assert.equal(riskAction({ spoil: null, near: false, bag: { open: false, empty: false }, fire: { d: 1 } }), null);
  assert.equal(riskAction({ spoil, near: true, bag, fire: { d: 1 } }), 'take'); // os dois ao mesmo tempo: pegar primeiro
  // o pedido não leva número nem lugar: o servidor é quem sabe onde o herói está
  const ui = read('src/online/risk.js'); assert.match(ui, /if \(w === 'take'\) act\('take'\); else if \(!stash\) act\('stash'\);/); assert.match(ui, /const act = \(\.\.\.a\) => online\.act\('Act', 'risk', a\.map\(String\)\);/);
  assert.match(read('src/online/camp.js'), /rows\.find\(q => q\.id === online\.pid && q\.until > now\)/); // só a própria fogueira
  assert.match(read('src/ui/pc_keys.js'), /!gatherNearest\(\) && !riskNearest\(\)/);
});
test('v170: a borda aparece no mapa grande e no minimapa, e o espólio vira marca (bússola, minimapa e mapa)', () => {
  const big = read('src/ui/bigmap.js'), hud = read('src/ui/hud.js'), marks = read('src/ui/marks.js');
  assert.match(big, /for \(const a of riskRings\(\)\) \{ if \(inSky\(a\.x\)\) continue;/); assert.match(big, /for \(const a of riskRings\(\)\) if \(inSky\(a\.x\)\)/); assert.match(hud, /for \(const a of riskRings\(\)\) \{ const ax = \(a\.x - player\.x\) \* k/); assert.match(marks, /ruinMarks\(\), riskMarks\(\)\)/);
  assert.match(read('src/online/world.js'), /tickRegions\(dt\); tickRisk\(dt\);/); assert.match(read('src/online/world.js'), /dropRegions\(\); dropRisk\(\);/);
});
test('v170: todo texto novo tem tradução', () => {
  for (const s of ['terra de risco', 'Terra de risco', 'em risco', 'material', 'materiais', 'ouro', 'de ouro', 'Seu espólio', 'Pegar espólio', 'Guardar na fogueira', 'Guardando', 'Espólio recuperado', 'Guardado na fogueira', 'Guardado: agora é seu', 'O tempo acabou: seu espólio sumiu.', 'Chegue mais perto do espólio.', 'Para guardar, fique ao lado da SUA fogueira acesa.', 'Não dá para guardar no meio da luta.', 'Não há nada em risco para guardar.', 'máscara sem rosto', 'ovo de serpe', 'auréola partida', 'A Ronda dos Afogados', 'Degrau das Serpes', 'Ilha do Coro Mudo']) assert.ok(T(s), 'sem tradução: ' + s);
  // toda mensagem que o servidor manda por "msg" nesta parte está no dicionário
  for (const m of zone.matchAll(/p\.Say\("msg", "([^"]+)"\)/g)) assert.ok(T(m[1]), 'sem tradução: ' + m[1]); for (const m of zone.matchAll(/Dequeue\(q, "([^"]+)"\)/g)) assert.ok(T(m[1]), 'sem tradução: ' + m[1]);
});
