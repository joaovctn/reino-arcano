// v172: correções da auditoria da leva v166–v171 (lado do jogo). Os 11 testes que provaram os achados estão em tests/audit.test.mjs;
// aqui ficam as contas puras novas, os espelhos do servidor e a fiação que a tela precisa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { worthNote, SEASON } from '../src/online/season_calc.js';
import { regionThreat, threatOf } from '../src/online/threat_calc.js';
import { brokenAll, deathWear, fixHead, titanCoreLv } from '../src/online/forja_calc.js';
import { leftText, keptText } from '../src/online/risk_calc.js';
import { mstTune, mstOwned } from '../src/online/maestria_calc.js';
import { EN2 } from '../src/ui/i18n_en2.js';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), W = 'api/src/ReinoArcano.Api/World/';

test('v172: a tela diz ANTES quanto a luta de arena vale, com o número que o servidor manda', () => {
  assert.deepEqual(worthNote(1), { id: 'full', text: 'vale pontos cheios' }); assert.deepEqual(worthNote(.5), { id: 'half', text: 'vale metade' }); assert.equal(worthNote(0).id, 'none'); assert.equal(worthNote(-1).text, 'amistosa: não vale pontos');
  assert.equal(worthNote(undefined), null); assert.equal(worthNote(null), null); assert.equal(worthNote(-2), null); // servidor antigo, ou convite de time: não inventa
  for (const k of SEASON.repeat) assert.ok(worthNote(k)); for (const k of [1, .5, 0, -1]) assert.ok(EN2[worthNote(k).text], worthNote(k).text);
  // o servidor manda no fim da linha de "who" e no convite; o jogo lê desses lugares
  assert.match(read(W + 'Zone.Growth.cs'), /case "who":[^\n]*ClanOf\(o\.Account\)\?\.Tag \?\? "", WorthK\(p, o\) \}/); assert.match(read(W + 'Zone.Arena.cs'), /o\.Say\("invite", "arena", p\.Id, \$"[^"]+", a\.Count == 1 \? WorthK\(p, o\) : -2\)/);
  const realm = read('src/online/realm.js'); assert.match(realm, /worthNote\(w\[6\]\)/); assert.match(realm, /export function showInvite\(kind, id, from, worth\)/); assert.match(realm, /if \(kind === 'arena'\) \{ const w = worthNote\(worth\)/); assert.match(read('src/online/world.js'), /else if \(k === 'invite'\) showInvite\(a, b, c, by\);/);
  // a conta do servidor: por PAR de contas, com teto, e a menor entre a do par e a de cada personagem
  const arena = read(W + 'Zone.Arena.cs'); assert.match(arena, /private static string PairKey\(int a, int b\) => a < b \? \$"\{a\}>\{b\}" : \$"\{b\}>\{a\}";/); assert.match(arena, /public const int PairsMax = \d+;/); assert.match(arena, /Math\.Min\(Data\.RepeatK\(p\.C, Day, f\), PairK\(p\.Account, f\)\)/);
});

test('v172: o perigo da região é julgado pelo nível mais baixo da faixa (quem nasce nela não lê "perigoso")', () => {
  assert.equal(regionThreat([1, 10], 1).label, 'no seu nível'); assert.equal(regionThreat([1, 10], 10).label, 'no seu nível'); assert.equal(regionThreat([12, 15], 1).label, 'mortal'); assert.equal(regionThreat([12, 15], 8).label, 'perigoso');
  // abaixo da faixa: o mesmo que um monstro do nível de entrada
  for (const my of [1, 5, 9, 11]) assert.equal(regionThreat([12, 15], my).tier, threatOf(12, my).tier);
  // acima da faixa: pelo mais alto (só é "fraco demais" quando a região inteira é)
  assert.equal(regionThreat([12, 15], 18).tier, threatOf(15, 18).tier); assert.equal(regionThreat([12, 15], 40).label, 'fraco demais'); assert.equal(regionThreat([36, 107], 60).label, 'no seu nível');
  assert.match(read('src/ui/bigmap.js'), /regionThreat\(r\.lv, my, online\.cat\)/); assert.match(read('src/online/regions.js'), /regionThreat\(r\?\.lv, online\.me\?\.lv, online\.cat\)/); // cartão, diário e mapa grande leem a MESMA conta
});

test('v172: cartão de região espera o guia sair, e online há uma faixa só', () => {
  const r = read('src/online/regions.js'); assert.match(r, /const guiding = \(\) => guideUp\(\)/); assert.match(r, /function card\(small, big, pct, r\) \{ if \(guiding\(\)\) \{ held = /); assert.match(r, /\|\| guiding\(\) \|\| \(waitT \+= dt\) < 1\.5\) return;/);
  assert.match(read('src/online/guide.js'), /export const guideUp = \(\) => !!el && !el\.hidden;/); assert.match(read('src/online/risk.js'), /const busy = \(\) =>[^\n]*\|\| guideUp\(\);/);
  assert.match(read('src/world/regions.js'), /if \(cur\) \{ if \(!online\.on\) banner\(`\$\{cur\.icon\} \$\{cur\.name\}`, 3\);/);
});

test('v172: mapa grande, barra de XP e fileira de efeitos: as regras de tela que a auditoria mediu', () => {
  const css = read('src/style.css'), map = read('src/ui/bigmap.js');
  assert.match(css, /#bigmap canvas\{position:static;inset:auto;/); assert.match(css, /@media \(orientation:landscape\)\{#bigmap \.bm-box\{flex-direction:row/); assert.match(css, /#bigmap \.bm-leg\{[^}]*overflow:auto/); assert.match(map, /<div class="bm-box"><canvas width="720" height="720" style="position:static"><\/canvas><div class="bm-leg">/);
  assert.match(css, /#xpstrip span\{font-size:0!important;max-width:108px;overflow:hidden;white-space:nowrap\}#xpstrip span::after\{content:attr\(data-short\)/); assert.match(read('src/ui/hud.js'), /x\.dataset\.short = left \? `XP · \$\{left\}` : `Nv \$\{xpLv\}`/);
  assert.match(css, /#onfx \.fx\{max-width:100%;box-sizing:border-box;min-width:0\}#onfx \.fx small\{min-width:0;overflow:hidden;text-overflow:ellipsis\}/);
  // frase curta: só para efeito que existe, e sempre traduzida
  const hud = read('src/online/fight_hud.js'), short = Object.fromEntries([...hud.match(/export const FX_SHORT = \{([^\n]*)\};/)[1].matchAll(/(\w+): '([^']+)'/g)].map(m => [m[1], m[2]])), fx = new Set([...hud.match(/EFFECTS = \{([\s\S]*?)\n\};/)[1].matchAll(/(\w+): \['/g)].map(m => m[1]));
  assert.ok(short.gasto && short.quebrado); for (const [id, t] of Object.entries(short)) { assert.ok(fx.has(id), id); assert.ok(EN2[t] || read('src/ui/i18n.js').includes(`'${t}':`), t); assert.ok(t.length <= 30, t); }
  assert.ok(fx.has('riscofora')); assert.match(read(W + 'Zone.Group.cs'), /if \(RiskOutside\(p\)\) now\.Add\(\("riscofora", AuraEnd, 0\)\);/); assert.match(read('src/online/risk.js'), /fxLabel\.riscofora = \(\) => \[tr\('saia da luta para guardar'\)/);
});

test('v172: Forja e queda: peças quebradas e gastas separadas, desgaste dito na tela de queda, núcleo do Titã', () => {
  assert.deepEqual(fixHead(2, { broke: 1 }), { broke: 1, worn: 1 }); assert.deepEqual(fixHead(3, { broke: 0 }), { broke: 0, worn: 3 }); assert.deepEqual(fixHead(1, { broke: 1 }), { broke: 1, worn: 0 }); assert.deepEqual(fixHead(0, null), { broke: 0, worn: 0 }); assert.equal(brokenAll({ dur: { a: 0, b: 40, c: 0 } }), 2); assert.equal(brokenAll({}), 0); assert.match(read('src/online/forja.js'), /fixHead\(bill\.n, \{ broke: brokenAll\(me\) \}\)/);
  const cat = { forja: { dur: { max: 1000, death: 100, freeLv: 10 }, titanCoreLv: 30 } }, me = { lv: 12, eq: { Weapon: ['u', 'arma_ferro'] } };
  assert.equal(deathWear(me, cat), 10); assert.equal(deathWear({ ...me, lv: 9 }, cat), 0); assert.equal(deathWear({ ...me, eq: {} }, cat), 0); assert.equal(deathWear({ ...me, pvp: 20 }, cat), 0); assert.equal(deathWear({ ...me, place: 'vale' }, cat), 0); assert.equal(deathWear(me, {}), 0); assert.equal(deathWear(null, cat), 0);
  const data = read(W + 'WorldData.Forja.cs'); assert.equal(+data.match(/DurDeath = (\d+)/)[1] / +data.match(/DurMax = (\d+)/)[1] * 100, deathWear(me, cat)); assert.equal(+data.match(/DurFreeLv = (\d+)/)[1], cat.forja.dur.freeLv);
  assert.equal(titanCoreLv(cat), 30); assert.equal(titanCoreLv({}), 0); assert.equal(+data.match(/public const int TitanCoreLv = (\d+);/)[1], 30); assert.match(data, /risk = TopRisk, titanCoreLv = TitanCoreLv,/);
  assert.match(read(W + 'Zone.Craft.cs'), /if \(m\.Lv >= Data\.TitanCoreLv\) Core\(p, "mundial"\);/); assert.match(read(W + 'Zone.Craft.cs'), /TitanRow\(\) => titan is null \? null : new \{ lv = titan\.Lv,/);
  assert.match(read('src/online/forja.js'), /c\.id === 'nucleo_tita' && titanCoreLv\(online\.cat\)/); assert.match(read('src/online/realm.js'), /w\.lv && w\.lv < titanCoreLv\(online\.cat\) \? ` · \$\{tr\('sem núcleo'\)\}` : ''/); assert.match(read('src/online/ui.js'), /deathWear\(online\.me, online\.cat\) \? \[mkEl\('p', 'on-deadwear'/);
});

test('v172: durabilidade à vista no mercado, na troca e no presente', () => {
  const social = read(W + 'Zone.Social.cs'), trade = read('src/online/trade.js'), realm = read('src/online/realm.js'), forja = read('src/online/forja.js');
  assert.match(social, /l\.End > 0 \? NextBid\(l\) : 0, WearPct\(l\.Wear\) \}\)/); assert.match(social, /new object\[\] \{ b\.Uid, b\.Id, b\.Plus, b\.Enc \?\? \[\], DurPct\(b\) \}/); // o campo novo vai no FIM das duas linhas
  assert.match(trade, /bidder, buy, next, wear\] of list\) \{\n      const r = wearOn\(/); assert.match(trade, /wearOn\(r, durOf\(me, uid\)\);/); assert.match(realm, /for \(const \[, id, plus, enc, wear\] of trade\.theirs\) b\.append\(wearOn\(/); assert.equal(realm.split('wearOn(').length - 1, 3);
  assert.match(forja, /p <= 0 \? `💥 \$\{tr\('QUEBRADA'\)\}/); assert.match(forja, /`🔧 \$\{tr\('durabilidade'\)\} \$\{p\}%`/); assert.match(forja, /if \(p === undefined \|\| p === null \|\| p >= 100\) return null;/); // servidor antigo (sem o campo) e peça inteira: nada na tela
  assert.match(read('src/style.css'), /small\.it-dur\.broke\{color:#f87171/); assert.match(read(W + 'Zone.Notes.cs'), /Data\.Broken\(it\) \? " \(QUEBRADA\)" : it\.Wear > 0 \? \$" \(durabilidade \{DurPct\(it\)\}%\)" : ""/);
});

test('v172: terra de risco: o que não coube no espólio fica, e o aviso diz', () => {
  assert.equal(leftText(0), ''); assert.equal(leftText(undefined), ''); assert.equal(leftText(1), '⚠️ Não coube tudo: 1 material continua no espólio.'); assert.equal(leftText(201), '⚠️ Não coube tudo: 201 materiais continuam no espólio.');
  for (const t of ['Não coube tudo', 'material continua no espólio', 'materiais continuam no espólio', 'saia da luta para guardar']) assert.ok(EN2[t], t); assert.ok(keptText('took', 3, 0).length > 0);
  assert.match(read(W + 'Zone.Risk.cs'), /p\.Say\("risk", "took", s\.Area, n, gold, left\)/); assert.match(read('src/online/risk.js'), /rest = what === 'took' \? leftText\(d, tr\) : ''/);
  // tickRisk: sem nada para fazer por perto, o quadro acaba antes de tocar no DOM
  const tick = read('src/online/risk.js').match(/export function tickRisk[\s\S]*?\n}/)[0]; assert.match(tick, /if \(!w\) \{ if \(btn && !btn\.hidden\) btn\.hidden = true; return; \}/); assert.doesNotMatch(tick.slice(tick.indexOf('nearAct()')), /querySelector/);
});

test('v172: o botão espelha o marco de recarga da maestria, e online.tech guarda a conta por ficha', () => {
  const cat = { mst: { total: Array.from({ length: 50 }, (_, i) => i * 100), marks: [{ at: 10, key: 'dmg', v: .02 }, { at: 25, key: 'cd', v: .02 }], armorMarks: [], armor: 'armor', vars: { bow: [{ at: 15, skill: 'rapid_shot', a: 'x', b: 'y' }] }, mods: { x: { cd: 1.5, name: 'X' } } } };
  const me = lv => ({ cls: 'archer', stance: 'bow', mst: { xp: { bow: (lv - 1) * 100 }, pick: {} } });
  assert.equal(mstTune(me(24), cat, 'rapid_shot'), null); assert.deepEqual(mstTune(me(25), cat, 'rapid_shot'), { cd: .98, cost: 1, buffT: 0, name: '' }); assert.equal(mstTune({ ...me(50), pvp: 20 }, cat, 'rapid_shot'), null); assert.equal(mstTune({ ...me(50), stance: 'daggers' }, cat, 'rapid_shot'), null);
  const pick = { ...me(30), mst: { xp: { bow: 2900 }, pick: { 'bow:15': 'a' } } }; assert.equal(mstTune(pick, cat, 'rapid_shot').cd, 1.5 * .98); assert.equal(mstTune(pick, cat, 'arrow_rain').cd, .98);
  // o servidor: mesma ordem (variação × marco), e o valor do marco vem do catálogo
  assert.match(read(W + 'Zone.cs'), /TalentHaste\(p, s\.Id\) \* \(1 - MstNum\(p, "cd"\)\)/); assert.match(read(W + 'WorldData.Maestria.cs'), /new\(25, "cd", \.02,/);
  assert.deepEqual(mstOwned('bow', 30, cat), [['dano', '+2%'], ['recarga', '−2%']]);
  const w = read('src/online/world.js'); assert.match(w, /let techMe = null, techCat = null; const techMemo = new Map\(\);/); assert.match(w, /if \(me !== techMe \|\| online\.cat !== techCat\) \{ techMe = me; techCat = online\.cat; techMemo\.clear\(\); \}/);
});

test('v172: missões de monstro que só existe em terra de risco: o texto da tela tem tradução e o jogo lê o número do servidor', () => {
  const quests = [read(W + 'WorldData.Swamp.cs'), read(W + 'WorldData.Sky.cs'), read(W + 'WorldData.Rides.cs')].join('\n'), texts = [...quests.matchAll(/"([^"]*\(terra de risco\)[^"]*)"/g)].map(m => m[1]);
  assert.equal(texts.length, 4); for (const t of texts) assert.ok(EN2[t], t);
  assert.match(read(W + 'Zone.cs'), /n = c\.FacN, need = Data\.FacNeedOf\(c\.FacMob\),/); assert.match(read('src/online/social2.js'), /F\.n >= \(F\.need \|\| cat\.facNeed\)/); assert.match(read(W + 'WorldData.Risk.cs'), /RiskOnly\.Contains\(mob\) \? \(n \* 2 \+ 2\) \/ 3 : n;/);
});

test('v172: inglês e pequenos: companheiro some em partida, "guarda aberta" não empilha, frase curta em pé, avisos do servidor traduzidos', () => {
  assert.match(read('src/online/companions.js'), /const pvp = me\?\.place === 'arena' \|\| me\?\.place === 'vale';/); assert.match(read('src/online/kin.js'), /now - \(e\.kinOpenAt \|\| 0\) > 1400/); assert.match(read('src/online/pvp.js'), /feed\(innerWidth < 700 \? `⚖️ \$\{tr\('Poder nivelado'\)\}` : /);
  assert.equal(EN2['falta ${n}'], '${n} to go'); assert.equal(EN2['falta'], undefined); assert.match(read('src/online/maestria.js'), /lang\.cur === 'en' \? v : v\.replace\('\.', ','\)/);
  for (const t of ['Não dá para trocar de equipamento no meio da luta.', 'O rival saiu antes da luta: vitória sem ouro, XP nem maestria.', 'Vitória paga na arena rende', 'Técnica em que você ainda não escolheu caminho luta aqui com o caminho ◆ A.', 'Cada peça vestida perdeu', 'sem núcleo', 'QUEBRADA', 'durabilidade']) assert.ok(EN2[t], t);
  const srv = read(W + 'Zone.cs') + read(W + 'Zone.Arena.cs'); assert.ok(srv.includes('"Não dá para trocar de equipamento no meio da luta."')); assert.ok(srv.includes('"O rival saiu antes da luta: vitória sem ouro, XP nem maestria."'));
});
