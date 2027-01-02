import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FOCUS_HIT_MS, FOCUS_RANGE, REGION_SPOT, THREAT_DEF, THREAT_TIERS, firmText, forYou, lvRange, pickFocus, regionThreat, rewardText, threatMul, threatOf, threatTier } from '../src/online/threat_calc.js';
import { regionOf } from '../src/online/regions_calc.js';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const W = 'api/src/ReinoArcano.Api/World/', data = read(W + 'WorldData.Threat.cs');
const num = name => { const m = data.match(new RegExp(`\\b${name} = (-?[\\d.]+)`)); assert.ok(m, name); return +m[1]; };
// a conta do servidor, refeita a partir das constantes do .cs (ThreatOf e ThreatReward)
const srvTier = d => d <= num('ThreatGray') ? 0 : d <= num('ThreatGreen') ? 1 : d < num('ThreatOrange') ? 2 : d < num('ThreatRed') ? 3 : 4;
const srvMul = d => [num('ThreatGrayMul'), Math.round((1 - (num('ThreatGreen') + 1 - d) * num('ThreatStep')) * 100) / 100, 1, Math.round((1 + num('ThreatBonus') * (d - 1)) * 100) / 100, num('ThreatRedMul')][srvTier(d)];

test('v167: os cortes de cor e a tabela de recompensa do jogo são os do servidor', () => {
  assert.deepEqual([THREAT_DEF.gray, THREAT_DEF.green, THREAT_DEF.orange, THREAT_DEF.red], [num('ThreatGray'), num('ThreatGreen'), num('ThreatOrange'), num('ThreatRed')]);
  assert.equal(THREAT_DEF.mul.length, THREAT_DEF.red - THREAT_DEF.gray + 1);
  for (let d = -40; d <= 40; d++) { assert.equal(threatTier(d), srvTier(d), `cor d=${d}`); assert.equal(threatMul(d), srvMul(d), `recompensa d=${d}`); }
  // o servidor manda a tabela no catálogo com estes nomes, e o jogo lê a dele quando vem
  assert.match(read(W + 'Zone.cs'), /threat = new \{ gray = Data\.ThreatGray, green = Data\.ThreatGreen, orange = Data\.ThreatOrange, red = Data\.ThreatRed, mul = /);
  const cat = { threat: { gray: -3, green: -1, orange: 2, red: 3, mul: [0, .5, .5, 1, 1, 2, 3] } };
  assert.equal(threatTier(-3, cat), 0); assert.equal(threatTier(1, cat), 2); assert.equal(threatTier(2, cat), 3); assert.equal(threatMul(-9, cat), 0); assert.equal(threatMul(9, cat), 3); assert.equal(threatMul(-2, cat), .5);
  assert.equal(threatTier(0, {}), 2); assert.equal(threatTier(0, { threat: { mul: [] } }), 2); // servidor antigo: vale o espelho
});
test('v167: cada cor tem símbolo próprio (daltônico lê o desenho) e texto curto', () => {
  assert.equal(THREAT_TIERS.length, 5); assert.equal(new Set(THREAT_TIERS.map(t => t.sym)).size, 5); assert.equal(new Set(THREAT_TIERS.map(t => t.color)).size, 5); assert.equal(new Set(THREAT_TIERS.map(t => t.label)).size, 5);
  for (const t of THREAT_TIERS) { assert.ok([...t.sym].length === 1, t.id); assert.match(t.color, /^#[0-9a-f]{6}$/); assert.ok(t.label.length <= 14, t.label); }
  assert.deepEqual(THREAT_TIERS.map(t => t.id), ['cinza', 'verde', 'branco', 'laranja', 'vermelho']);
  const a = threatOf(21, 12), b = threatOf(6, 18), c = threatOf(10, 10), d = threatOf(0, 0);
  assert.equal(a.sym, '☠'); assert.ok(a.skull); assert.equal(a.mul, 1.3); assert.equal(a.label, 'mortal'); assert.equal(b.sym, '○'); assert.equal(b.mul, .1); assert.equal(c.sym, '◆'); assert.equal(c.mul, 1); assert.equal(d.tier, 2);
  assert.equal(threatOf(15, 12).sym, '▲'); assert.equal(threatOf(6, 12).sym, '▽'); assert.equal(threatOf(6, 12).mul, .66);
  assert.equal(rewardText(1), ''); assert.equal(rewardText(1.15), '+15% de XP e ouro'); assert.equal(rewardText(.49), '49% do XP e do ouro'); assert.equal(rewardText(.1), '10% do XP e do ouro');
  assert.equal(forYou(a), 'mortal para você'); assert.equal(forYou(c), 'no seu nível');
});
test('v167: a placa do monstro usa a cor e o símbolo do perigo sem perder os ícones de família', () => {
  const hud = read('src/ui/hud.js');
  assert.match(hud, /threatOf\(mLv, myLv, online\.cat\)/); assert.match(hud, /KINS\[e\.kin\]\.icon \+ ' ' : ''\}\$\{sym\}\[Nv \$\{mLv\}\] \$\{label\}/); // ícone da família, símbolo, nível, nome
  assert.match(hud, /guardDown\(e, kinNow\) \? '🔓' : jobI\.icon/); assert.match(hud, /const tw = Math\.min\(220, g2d\.measureText\(tag\)\.width \+ 10\)/); // a placa continua limitada a 220 px
  assert.match(hud, /falta/); // o XP que falta aparece escrito
  // o símbolo soma no máximo 2 caracteres ao nome mais comprido do jogo
  for (const t of THREAT_TIERS) assert.ok((t.sym + ' ').length <= 2);
});
test('v167: a região é julgada pelo meio da faixa e cada uma tem lugar no mapa', () => {
  assert.equal(lvRange([21, 28]), 'níveis 21–28'); assert.equal(lvRange([5, 5]), 'nível 5');
  assert.equal(regionThreat([21, 28], 12).sym, '☠'); assert.equal(regionThreat([21, 28], 24).sym, '◆'); assert.equal(regionThreat([21, 28], 60).sym, '○'); assert.equal(regionThreat([1, 10], 9).sym, '◆'); assert.equal(regionThreat([12, 15], 10).sym, '◆'); assert.equal(regionThreat([12, 15], 9).sym, '▲'); assert.equal(regionThreat([1, 10], 1).sym, '◆'); assert.equal(regionThreat([36, 107], 50).sym, '◆'); assert.equal(regionThreat([36, 107], 30).sym, '☠'); /* v172: julga pelo nível mais baixo; dentro da faixa é "no seu nível"; acima dela, pelo mais alto */
  assert.equal(regionThreat(null, 10), null); assert.equal(regionThreat([3], 10), null);
  const ids = [...read(W + 'Zone.Regions.cs').match(/Regions => regions \?\?=\s*\[(.*?)\];/s)[1].matchAll(/new\("(\w+)"/g)].map(m => m[1]); assert.equal(ids.length, 5);
  for (const id of ids) if (id !== 'ceu') { const at = REGION_SPOT[id]; assert.ok(at, id); assert.equal(regionOf(at[0], at[1]), id, `o rótulo de ${id} cai dentro dela`); }
  assert.match(read(W + 'Zone.cs'), /lv = Data\.RegionLv\[r\.Id\]/); assert.match(read('src/online/regions.js'), /card\(r\.icon, tr\(r\.name\), pctOf\(r\), r\)/); assert.match(read('src/ui/bigmap.js'), /regionThreat\(r\.lv, my, online\.cat\)/);
});
test('v167: ficha do alvo: quem apanhou agora ganha de quem só está na mira', () => {
  const a = { alive: true, n: 'a' }, b = { alive: true, n: 'b' }, now = 100000;
  assert.equal(pickFocus([{ e: a, dist: 10, px: 40 }, { e: b, dist: 5, px: 20 }], null, now), b); // o mais perto do meio da tela
  assert.equal(pickFocus([{ e: a, dist: 10, px: 40 }, { e: b, dist: 5, px: 20 }], { e: a, t: now - 1000, dist: 10 }, now), a); // acertei o outro há 1 s
  assert.equal(pickFocus([{ e: b, dist: 5, px: 20 }], { e: a, t: now - FOCUS_HIT_MS - 1, dist: 10 }, now), b); // faz tempo: volta a valer a mira
  assert.equal(pickFocus([{ e: b, dist: 5, px: 20 }], { e: { alive: false }, t: now, dist: 3 }, now), b); // morreu
  assert.equal(pickFocus([{ e: b, dist: 5, px: 20 }], { e: a, t: now, dist: FOCUS_RANGE + 30 }, now), b); // ficou longe
  assert.equal(pickFocus([{ e: a, dist: 10, px: 200 }], null, now), null); assert.equal(pickFocus([{ e: a, dist: FOCUS_RANGE + 1, px: 5 }], null, now), null); assert.equal(pickFocus([], null, now), null);
  const t = read('src/ui/target.js'); assert.match(t, /KINS\[kinOf\(e\.job \|\| e\.kin\)\]/); assert.match(t, /tr\(K\.answer\)/); // reaproveita os textos da parte 1
  assert.match(t, /toggle\('hastarget', showF && e === lock\)/); assert.match(read('src/style.css'), /body\.bannering #tgtframe\.read,body\.hasboss #tgtframe\.read/); // só leitura: não empurra nada nem pega toque
  assert.match(read('src/online/world.js'), /marksHit\(e\); noteHit\(e\);/);
});
test('v167: controle em sequência: os números do texto são os do servidor e o aviso tem desenho', () => {
  assert.equal(num('CcFull'), 2); assert.equal(num('CcHalf'), .5); assert.ok(num('CcWindow') >= 4 && num('CcWindow') <= 15);
  assert.match(read('src/online/fight_hud.js'), /firmeza: \['🧱', '[^']+', 1\]/); assert.match(read('src/online/fight_hud.js'), /f\.id === 'firmeza' \? tr\(firmText\(f\.n, online\.cat\)\)/); assert.match(firmText(1), /metade/); assert.match(firmText(2), /resiste/); assert.match(firmText(3, { cc: { full: 4 } }), /metade/);
  const srv = read(W + 'Zone.Arena.cs') + read(W + 'Zone.Group.cs'), world = read('src/online/world.js');
  assert.match(srv, /Say\("resist", m\.Id, t\.Id/); assert.match(world, /k === 'resist'/); assert.match(world, /'RESISTIU'/); assert.match(srv, /\("firmeza", p\.CcUntil, p\.CcN\)/);
  assert.match(read(W + 'Zone.cs'), /cc = new \{ window = Data\.CcWindow, full = Data\.CcFull, half = Data\.CcHalf \}/);
});
test('v167: os textos montados com número também têm tradução', () => {
  const src = read('src/ui/i18n.js');
  for (const [pt, rule] of [[rewardText(1.15), String.raw`[/^\+(\d+)% de XP e ouro$/, '+$1% XP and gold']`], [rewardText(.49), String.raw`[/^(\d+)% do XP e do ouro$/, '$1% of the XP and gold']`], [lvRange([21, 28]), String.raw`[/^níveis (\d+)–(\d+)$/, 'levels $1–$2']`], [lvRange([5, 5]), String.raw`[/^nível (\d+)$/, 'level $1']`]]) {
    assert.ok(src.includes(rule), rule); const re = new RegExp(rule.slice(2, rule.indexOf('/, '))); assert.ok(re.test(pt), pt);
  }
});
