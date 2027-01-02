// Auditoria do CLIENTE, leva v166–v171. Cada teste aqui FALHA de propósito enquanto o achado existir.
// v172: trazido para dentro da suíte; cada teste cobra um achado da auditoria.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const ROOT = '../', read = f => readFileSync(new URL(ROOT + f, import.meta.url), 'utf8'), W = 'api/src/ReinoArcano.Api/World/';
const { HERO_CLASSES, allSkills } = await import(ROOT + 'src/meta/classes_calc.js');
const { EN2 } = await import(ROOT + 'src/ui/i18n_en2.js');
const { regionThreat, threatOf } = await import(ROOT + 'src/online/threat_calc.js');
const { mstOwned } = await import(ROOT + 'src/online/maestria_calc.js');
const i18n = read('src/ui/i18n.js'), hasEn = s => s in EN2 || i18n.includes(`'${s}':`) || i18n.includes(`"${s}":`);

test('A1 [ALTO] item 2: o anúncio do mercado leva a durabilidade da peça até o comprador', () => {
  const row = read(W + 'Zone.Social.cs').match(/MarketList\(Player p\) => p\.Say\("market",[^\n]*/)[0];
  assert.match(row, /l\.Wear/, 'o servidor guarda Listing.Wear mas NÃO manda no anúncio: o comprador recebe peça quebrada sem aviso');
  assert.match(read('src/online/trade.js'), /durTag|durState|wear/i, 'a tela do mercado não desenha durabilidade');
});

test('A2 [MÉDIO] item 5: skillName conhece todas as técnicas que o servidor tem (Mago incluído)', () => {
  const data = read(W + 'WorldData.cs'), retired = new Set([...data.match(/Retired = \[([^\]]+)\]/)[1].matchAll(/"(\w+)"/g)].map(m => m[1]));
  const server = [...data.matchAll(/new\("(\w+)", "(mage|warrior|archer|dark_mage)", [\d.]+,/g)].map(m => m[1]).filter(id => !retired.has(id));
  const known = new Set(HERO_CLASSES.flatMap(c => [c.basicAttack, ...allSkills(c)].filter(Boolean).map(s => s.id)));
  for (const m of read('src/online/world.js').match(/export function skillName\(id\)[^\n]*/)[0].matchAll(/(\w+): '/g)) known.add(m[1]);
  const missing = server.filter(id => !known.has(id));
  assert.deepEqual(missing, [], 'skillName devolve o id cru (ex.: "🔒 horizon abre no nível 12") para: ' + missing.join(', '));
});

test('A3 [BAIXO] item 9: a recarga do botão espelha o marco de maestria "recarga −2%" do servidor', () => {
  assert.match(read(W + 'Zone.cs'), /\(1 - MstNum\(p, "cd"\)\)/); // o servidor aplica
  const cli = read('src/magic/spells.js').match(/const onlineCd = [^\n]*/)[0] + read('src/magic/class_skills.js').match(/export function skillCd[^\n]*/)[0] + read('src/online/maestria_calc.js').match(/export function mstTune[\s\S]*?\n}/)[0];
  assert.match(cli, /marks|mstOwned|mstNum|'cd'\)|key === 'cd'/, 'nenhuma conta de recarga do cliente lê o marco "cd" da maestria: o botão libera 2% DEPOIS do servidor (com maestria 25+)');
});

test('A4 [MÉDIO] região inicial não pode dizer "perigoso para você" a quem acabou de nascer', () => {
  const th = regionThreat([1, 10], 1, null); // Campos de Valdória (níveis 1–10) para um herói de nível 1
  assert.ok(th.tier <= 2, `o cartão de entrada e o mapa dizem "${th.sym} ${th.label}" para a região onde o jogador NASCE (julga pelo meio da faixa: nível 6 contra 1)`);
});

test('A5 [BAIXO] inglês: nomes de técnica usados na tela Maestria têm tradução', () => {
  const miss = []; for (const c of HERO_CLASSES) for (const s of allSkills(c)) if (!hasEn(s.name)) miss.push(`${c.id}:${s.name}`);
  assert.deepEqual(miss, [], 'ficam em português no meio da tela em inglês: ' + miss.join(', '));
});

test('A6 [BAIXO] inglês: "falta N" não pode virar "to go N", e o número decimal não usa vírgula', () => {
  assert.notEqual(EN2['falta'], 'to go', 'forja.js e hud.js montam `${tr("falta")} ${n}` → "to go 53" / "XP · to go 11656"');
  assert.doesNotMatch(read('src/online/maestria_calc.js'), /replace\('\.', ','\)/, 'mstOwned devolve "+1,5%" também em inglês');
});

test('A7 [MÉDIO] item 14: a Arena e o convite dizem ANTES da luta quanto ela vale contra a mesma conta', () => {
  const realm = read('src/online/realm.js'), arena = realm.slice(realm.indexOf('export function openArena'), realm.indexOf('export function openArena') + 4000);
  assert.match(arena, /repeatNote|RepeatK|mesmo adversário|foes/, 'openArena não mostra o limite (só o painel Placar, em texto geral); o jogador descobre dentro da partida');
});

test('A8 [BAIXO] item 11: o companheiro do OUTRO jogador some na arena e no Vale, como o meu', () => {
  const src = read('src/online/companions.js').match(/for \(const o of others\.values\(\)\) keep\([^\n]*/)[0];
  assert.match(src, /arena|vale|place|pvp/, 'o meu lobo some em arena/vale/casa, mas o do adversário é desenhado ao lado dele dentro da arena');
});

test('A9 [BAIXO] peso: online.tech não refaz a conta de maestria a cada chamada (27 chamadas por quadro medidas)', () => {
  const line = read('src/online/world.js').match(/online\.tech = id => [^\n]*/)[0];
  assert.doesNotMatch(line, /mstMerge\([^\n]*mstTune\(me, online\.cat, id\)\)/, 'cada chamada percorre a tabela de níveis, monta até 3 chaves de texto e cria 2 objetos; vale guardar por (me, id)');
});

test('A10 [BAIXO] peso: tickRisk não consulta o DOM todo quadro fora de terra de risco', () => {
  const tick = read('src/online/risk.js').match(/export function tickRisk[\s\S]*?\n}/)[0];
  assert.doesNotMatch(tick, /other = document\.querySelector\('\.on-gather:not\(\.on-riskbtn\):not\(\[hidden\]\)'\)/, 'seletor composto rodando 1× por quadro em todo lugar do mundo, mesmo sem espólio nem sacola');
});

test('A11 [MÉDIO] item 3: a legenda do mapa grande não fica atrás do mapa', () => {
  const css = read('src/style.css'), map = read('src/ui/bigmap.js');
  assert.match(css, /^canvas\{position:fixed;inset:0/m); // a regra geral que puxa TODO canvas para o canto
  assert.ok(/#bigmap canvas\{[^}]*position:(static|relative)/.test(css) || /<canvas[^>]*style="[^"]*position:(static|relative)/.test(map), 'o canvas do mapa herda position:fixed e cobre a legenda (celular deitado e computador): o texto novo "⚠️ círculo vermelho: terra de risco · 💰 seu espólio" nunca aparece');
});
