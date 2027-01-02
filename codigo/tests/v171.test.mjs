import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CLS_LABEL, LEAGUES, SEASON, balView, boardView, leagueOf, pctText, repeatNote, seasonLeft, seasonNo } from '../src/online/season_calc.js';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), W = 'api/src/ReinoArcano.Api/World/';
const pvp = read(W + 'WorldData.Pvp.cs'), num = (name, src = pvp) => Number(src.match(new RegExp(`\\b${name} = ([\\d.]+)`))[1]);

test('v171: o espelho das ligas e da temporada é igual às constantes do servidor', () => {
  const rows = [...pvp.matchAll(/new\("(\w+)", "([^"]+)", "([^"]+)", (\d+), "([^"]*)"\)/g)].map(m => [Number(m[4]), m[2], m[3]]);
  assert.equal(rows.length, 6); assert.deepEqual(LEAGUES, rows);
  assert.equal(SEASON.days, num('SeasonDays')); assert.equal(SEASON.epoch, num('SeasonEpoch')); assert.equal(SEASON.min, num('SeasonMin')); assert.equal(SEASON.lv, num('PvpLv')); assert.equal(SEASON.balMin, num('BalMin'));
  assert.deepEqual(SEASON.repeat, pvp.match(/PvpRepeat = \[([^\]]+)\]/)[1].split(',').map(Number));
  assert.equal(SEASON.epoch, Date.UTC(2027, 0, 1) / 864e5); // 1º de janeiro de 2027
  // o catálogo leva tudo isso para a tela, e a tela usa o catálogo antes do espelho
  const z = read(W + 'Zone.cs'); assert.match(z, /pvp = new \{ lv = Data\.PvpLv, days = Data\.SeasonDays, epoch = Data\.SeasonEpoch, min = Data\.SeasonMin, balMin = Data\.BalMin, repeat = Data\.PvpRepeat/); assert.doesNotMatch(z, /seasonPrize/);
  const realm = read('src/online/realm.js'); assert.match(realm, /P = online\.cat\.pvp \|\| SEASON, L = leagueOf\(me\.elo \?\? 1000, P\.div \|\| LEAGUES\)/); assert.doesNotMatch(realm, /seasonPrize|de ouro e um título/);
});
test('v171: temporada de 28 dias pelo relógio, igual à conta do servidor', () => {
  const d = s => new Date(s + 'T00:00:00Z'); assert.equal(seasonNo(d('2027-01-01')), 1); assert.equal(seasonNo(d('2027-01-28')), 1); assert.equal(seasonNo(d('2027-01-29')), 2); assert.equal(seasonNo(d('2026-12-31')), 0);
  assert.equal(seasonLeft(d('2027-01-01')), 28); assert.equal(seasonLeft(new Date('2027-01-28T23:59:59Z')), 1); assert.equal(seasonLeft(d('2027-01-29')), 28); assert.equal(seasonLeft(d('2026-12-31')), 1);
  for (let i = 0; i < 400; i++) { const now = new Date(Date.UTC(2027, 0, 1) + i * 864e5 + 3600e3), left = seasonLeft(now); assert.ok(left >= 1 && left <= 28); assert.equal(seasonNo(new Date(now.getTime() + left * 864e5)), seasonNo(now) + 1); }
  assert.equal(seasonLeft(d('2027-01-03'), { days: 7, epoch: SEASON.epoch }), 5); // a tela usa o que vier do catálogo
  assert.match(pvp, /SeasonOf\(int day\) => \(int\)Math\.Floor\(\(day - SeasonEpoch\) \/ \(double\)SeasonDays\) \+ 1/);
  assert.match(read(W + 'WorldService.cs'), /zone\.Season = Data\.SeasonOf\(zone\.Day\)/);
});
test('v171: ligas pelo catálogo, com o que falta para a próxima', () => {
  const cat = LEAGUES.map((l, i) => [...l, ['pedra', 'bronze', 'prata', 'ouro', 'aco', 'lenda'][i], '']);
  assert.deepEqual([leagueOf(1000, cat).name, leagueOf(1000, cat).id, leagueOf(1000, cat).next, leagueOf(1000, cat).up], ['Bronze', 'bronze', 1060, 'Prata']); assert.equal(leagueOf(99999, cat).next, 0); assert.equal(leagueOf(0).name, 'Pedra');
  assert.deepEqual(repeatNote(), { total: 5, full: 3, half: 2 }); assert.deepEqual(repeatNote({ repeat: [1, .5] }), { total: 2, full: 1, half: 1 });
});
test('v171: o placar mostra o topo e a minha linha, mesmo fora do topo', () => {
  const rows = [['Ana', 'mage', 1500, 9, 1, 'lenda', 0], ['Beto', 'warrior', 1200, 4, 4, 'ouro', 0]], v = boardView(rows, [41, 1010, 1, 0, 'bronze', 41], [3, 18]);
  assert.deepEqual(v.top.map(r => [r.pos, r.name, r.me]), [[1, 'Ana', false], [2, 'Beto', false]]); assert.deepEqual(v.me, { pos: 41, elo: 1010, w: 1, l: 0, div: 'bronze', played: 1, listed: false }); assert.deepEqual([v.total, v.season, v.left], [41, 3, 18]);
  const mine = boardView([['Eu', 'archer', 1300, 5, 0, 'aco', 1]], [1, 1300, 5, 0, 'aco', 1], [1, 28]); assert.equal(mine.me.listed, true); assert.equal(mine.top[0].me, true);
  const empty = boardView(null, null, null); assert.deepEqual(empty.top, []); assert.equal(empty.me.played, 0); assert.equal(empty.me.elo, 1000);
});
test('v171: o balanço não inventa taxa: com amostra pequena é "poucos dados"', () => {
  assert.equal(pctText(-1), null); assert.equal(pctText(undefined), null); assert.equal(pctText(74.6), '75%'); assert.equal(pctText(0), '0%');
  const v = balView([['warrior', 20, 25], ['archer', 19, -1], ['mage', 20, 75], ['dark_mage', 0, -1]], [['mage', 'warrior', 20, 75, 40, 1.5, 1.1, 2, .6], ['archer', 'dark_mage', 19, -1, -1, -1, -1, -1, -1], ['mage', 'mage', 50, -1, 40, 1, 1, .5, .5]], [['staff', 'mage', 20, 75], ['katana', 'warrior', 3, -1]], [20, 1, 26]);
  assert.deepEqual(v.cls.map(c => [c.id, c.pct, c.need]), [['warrior', '25%', 0], ['archer', null, 1], ['mage', '75%', 0], ['dark_mage', null, 20]]);
  assert.deepEqual([v.pairs[0].pct, v.pairs[0].rest, v.pairs[0].secs, v.pairs[0].dmg, v.pairs[0].cc, v.pairs[0].need], ['75%', '25%', 40, [1.5, 1.1], [2, .6], 0]);
  assert.deepEqual([v.pairs[1].pct, v.pairs[1].secs, v.pairs[1].dmg, v.pairs[1].need], [null, null, null, 1]); assert.equal(v.pairs[2].mirror, true); assert.equal(v.pairs[2].pct, null); assert.equal(v.pairs[2].secs, 40);
  assert.deepEqual(v.arms.map(a => [a.id, a.pct, a.need]), [['staff', '75%', 0], ['katana', null, 17]]); assert.deepEqual([v.min, v.total, v.season, v.left], [20, 89, 1, 26]);
  assert.deepEqual(Object.keys(CLS_LABEL).sort(), ['archer', 'dark_mage', 'mage', 'warrior']);
  assert.match(read(W + 'Zone.Arena.cs'), /static object Pct\(double n, double w\) => n >= Data\.BalMin \? Math\.Round\(w \/ n \* 100\) : -1;/); // quem esconde é o servidor
});
test('v171: poder nivelado na tela: aviso ao entrar, frase nos painéis e nada novo por cima da luta', () => {
  const w = read('src/online/world.js'), p = read('src/online/pvp.js'), realm = read('src/online/realm.js'), vale = read('src/online/vale.js'), arena = read(W + 'Zone.Arena.cs'), zv = read(W + 'Zone.Vale.cs');
  assert.match(arena, /p\.Say\("pvp", "leveled", Data\.PvpLv, m\.Ranked \? m\.K\[p\] : -1\)/); assert.match(zv, /p\.Say\("pvp", "leveled", Data\.PvpLv, -1\)/);
  assert.match(w, /else if \(k === 'pvp'\) onPvp\(a, b, c, by, ev\[5\]\);/); assert.match(w, /banner\(`⚔️ Rodada \$\{b\}\$\{leveledNote\(b\)\}`, 2\.4\)/); assert.match(p, /if \(what === 'leveled'\) \{\s*leveled = a \| 0; feed\(/);
  assert.match(realm, /⚖️ Poder nivelado: na arena todos lutam no nível \$\{P\.lv\}/); assert.match(vale, /⚖️ Poder nivelado, como na arena/);
  // os painéis abrem pela Arena (um toque cada), e este módulo não cria elemento fixo na tela: só usa o painel que já existe
  assert.match(realm, /mkBtn\('🏆 Placar da temporada', openSeason\), mkBtn\('⚖️ Balanço da temporada', openBalance\)/); assert.doesNotMatch(p, /document\.body|createElement|position:fixed|getElementById/);
  assert.match(p, /openPanel\('🏆 Placar da temporada'/); assert.match(p, /openPanel\('⚖️ Balanço da temporada'/); assert.match(p, /poucos dados/);
  // dentro da partida a tela mostra o kit inteiro e o caminho que vale lá (o servidor manda o mapa efetivo)
  assert.match(w, /if \(me\?\.pvp \|\| me\?\.place === 'arena' \|\| me\?\.place === 'vale'\) return 0;/); assert.match(w, /master: \(!!me\.pvp \|\| techRank\(/);
  assert.match(read(W + 'Zone.cs'), /path = c\.Pristine \? Data\.Paths\.Keys\.Where\(k => Data\.Skills\[k\]\.Cls == c\.Cls\)\.ToDictionary\(k => k, k => PathKey\(c, k\)!\) : c\.Path/);
  const css = read('src/style.css'); assert.match(css, /\.on-pvpnote\{margin:6px 0/); assert.match(css, /\.on-pvpbtn button\{flex:1 1 150px/);
});
test('v171: os ajustes de X1 existem só no servidor e o cliente não manda resultado', () => {
  const duel = read(W + 'WorldData.Duel.cs'), arena = read(W + 'Zone.Arena.cs'), src = ['src/online/pvp.js', 'src/online/realm.js', 'src/online/vale.js'].map(read).join('\n');
  assert.match(duel, /DuelPath = new\(\)/); assert.match(duel, /DuelArm = new\(\)/); assert.match(arena, /Data\.DuelMul\(p\.C\.Cls, Data\.PvpLv, by\) \* Data\.DuelPathMul\(p\.C\.Cls, PathKey\(p\.C, by\)\) \* Data\.DuelArmMul\(Data\.ArmId\(p\.C\)\)/);
  const sent = [...src.matchAll(/act\('arena', '(\w+)'/g)].map(m => m[1]).concat([...read('src/online/pvp.js').matchAll(/act\('(\w+)'\)/g)].map(m => m[1])); assert.deepEqual([...new Set(sent)].sort(), ['ask', 'bal', 'queue', 'top']); // nenhum pedido carrega pontos, vencedor ou dano
  assert.match(arena, /case "top": SeasonBoard\(p\); break;\s*case "bal": BalBoard\(p\); break;/);
});
test('v171: a marca de firmeza (parte 2) cabe no celular: frase curta na tela estreita', async () => {
  const { firmShort, firmText } = await import('../src/online/threat_calc.js'); const cat = { cc: { full: 2 } };
  assert.equal(firmShort(1, cat), 'Firmeza: metade'); assert.equal(firmShort(2, cat), 'Firmeza: resiste'); assert.ok(firmShort(1, cat).length < firmText(1, cat).length / 2);
  const h = read('src/online/fight_hud.js'), css = read('src/style.css'); assert.match(h, /tr\(firmShort\(f\.n, online\.cat\)\)[^\n]*mkEl\('small', 'tmp'\)[^\n]*mkEl\('span', 'w', text\), mkEl\('span', 'n', brief\)/); /* v172: a frase curta virou regra geral (EFFECTS[id][3]) */
  assert.match(css, /\n#onfx \.tmp \.n\{display:none\}/); assert.match(css, /\(max-width:640px\)\{#onfx \.tmp \.w\{display:none\}#onfx \.tmp \.n\{display:inline\}\}/);
});
