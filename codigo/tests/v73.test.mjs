import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LEAGUES, leagueOf, seasonLeft } from '../src/online/season_calc.js';
import { GATES } from '../src/online/gates_calc.js';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), W = 'api/src/ReinoArcano.Api/World/';
test('ligas da arena: sobem com a pontuação e dizem quanto falta', () => {
  assert.equal(leagueOf(1000).name, 'Bronze'); assert.equal(leagueOf(0).name, 'Pedra'); assert.deepEqual([leagueOf(5000).name, leagueOf(5000).next], ['Lenda', 0]); assert.equal(leagueOf(1059).next, 1060); assert.equal(leagueOf(1060).name, 'Prata');
  for (let i = 1; i < LEAGUES.length; i++) assert.ok(LEAGUES[i][0] > LEAGUES[i - 1][0]);
});
test('temporada: os dias que faltam seguem a temporada de 28 dias em UTC (v171; antes era o mês)', () => { assert.equal(seasonLeft(new Date('2027-01-22T12:00:00Z')), 7); assert.equal(seasonLeft(new Date('2027-01-28T23:59:00Z')), 1); assert.equal(seasonLeft(new Date('2027-01-01T00:00:00Z')), 28); assert.equal(seasonLeft(new Date('2027-01-29T00:00:00Z')), 28); });
test('todo chefe do servidor tem entrada e música própria', () => {
  const show = read('src/online/boss_show.js'), music = read('src/core/music.js'), rows = [...show.matchAll(/\['([^']+)', '(\w+)', '[^']+', '#[0-9a-f]{6}'\]/g)].map(m => [m[1], m[2]]); assert.equal(rows.length, 7); for (const [, t] of rows) assert.match(music, new RegExp(`\\n  ${t}: \\{ chords`), t);
  for (const n of ['Krag, Rei Goblin', 'Malakor, Senhor da Cripta', 'O Guardião Esquecido', 'Vulkar, Coração da Fornalha', 'O Sineiro Afogado', 'Glacius, Titã de Borealis']) { assert.ok(fs.readdirSync(new URL('../' + W, import.meta.url)).some(f => read(W + f).includes(`"${n}"`)), n); assert.ok(rows.some(([k]) => n.startsWith(k)), n); }
});
test('Catedral: os altares do cenário são os do servidor, e o portal existe', () => {
  const srv = [...read(W + 'Zone.Cathedral.cs').match(/Altars => \[(.+?)\];/)[1].matchAll(/CryptX - (\d+), Data\.CryptZ \+ (\d+)/g)].map(m => m.slice(1).join()), cli = [...read('src/online/crypt.js').match(/ALTARS = c => \[(.+?)\];/)[1].matchAll(/c\[0\] - (\d+), c\[1\] \+ (\d+)/g)].map(m => m.slice(1).join());
  assert.equal(srv.length, 3); assert.deepEqual(cli, srv); assert.ok(GATES.some(g => g.id === 'catedral'));
});
test('histórias: todo texto do servidor tem tradução', () => {
  const en = read('src/ui/i18n_en2.js') + read('src/ui/i18n.js'), src = read(W + 'WorldData.Tales.cs').split('new TaleDef[]')[1].split('sem ler Tales')[0], miss = [...src.matchAll(/"([^"\n]*)"/g)].map(m => m[1])  .filter(t => t.length > 8 && !/^(go|boss|job|skill|mat):|^dark_mage$|^cursed_knight$|^tale_/.test(t)).filter(t => !en.includes(`'${t}'`)); assert.deepEqual(miss, []);
});
