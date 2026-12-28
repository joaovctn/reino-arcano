import test from 'node:test'; import assert from 'node:assert/strict';
import { defaultRosterForAccount, markBlank, mergeRoster, rosterToSend, createCharacterRecord } from '../src/meta/roster_calc.js';
const ACC = 'cloud:joao', heroes = [{ cls: 'warrior', level: 41 }, { cls: 'archer', level: 12 }];
test('aparelho novo: os heróis da conta aparecem mesmo que o celular nunca tenha mandado a lista', () => {
  const novo = defaultRosterForAccount(ACC), list = mergeRoster(markBlank(novo, heroes, ACC), { list: [], gone: {} }, heroes, ACC);
  assert.deepEqual(list.map(c => [c.heroClass, c.level]), [['warrior', 41], ['archer', 12]]); assert.equal(rosterToSend(list).list.length, 0); // sem nome dado por alguém, não sobe
});
test('lista antiga do notebook (herói vazio sem marca) não atrapalha nem vai para o servidor', () => {
  const { at, blank, ...velho } = defaultRosterForAccount(ACC)[0]; const marked = markBlank([velho], heroes, ACC); assert.equal(rosterToSend(marked).list.length, 0); assert.ok(!mergeRoster(marked, { list: [] }, heroes, ACC).some(c => c.heroClass === 'mage'));
});
test('o nome dado no celular chega no notebook e toma o lugar do provisório', () => {
  const cel = createCharacterRecord({ name: 'Kaelthar', heroClass: 'warrior', level: 41 }), sent = rosterToSend([cel]); assert.equal(sent.list.length, 1);
  const antes = mergeRoster([], { list: [] }, heroes, ACC), depois = mergeRoster(antes, { list: sent.list, gone: {} }, heroes, ACC);
  assert.equal(depois.filter(c => c.heroClass === 'warrior').length, 1); assert.equal(depois[0].name, 'Kaelthar'); assert.equal(depois[0].id, cel.id); assert.equal(depois[0].level, 41);
});
test('excluir vale nos dois aparelhos e o herói não volta sozinho', () => { const list = mergeRoster([], { list: [], gone: { sv_warrior: 5 } }, heroes, ACC); assert.deepEqual(list.map(c => c.heroClass), ['archer']); });
test('conta sem nada: continua com um herói para começar', () => { const l = defaultRosterForAccount(ACC); assert.equal(mergeRoster(markBlank(l, [], ACC), { list: [] }, [], ACC).length, 1); });
