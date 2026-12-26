import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { HERO_CLASSES, allSkills, classSkillById } from '../src/meta/classes_calc.js'; import { GATES, gateOf } from '../src/online/gates_calc.js'; import { onlineGoal } from '../src/meta/quest_path_calc.js'; import { ONLINE_PAD, mageOrder } from '../src/ui/combat_pad_calc.js';
const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8'), W = 'api/src/ReinoArcano.Api/World/', data = read(W + 'WorldData.cs'), bog = read(W + 'WorldData.Swamp.cs');
test('cada classe tem uma suprema que abre no 20, igual no cliente e no servidor', () => {
  const ids = [...HERO_CLASSES.filter(c => c.id !== 'mage').map(c => { assert.equal(classSkillById(c.id, c.supreme.id), c.supreme); assert.ok(allSkills(c).includes(c.supreme)); return [c.supreme.id, c.id, c.supreme.cd, c.supreme.cost]; }), ['cataclysm', 'mage', 32000, 50]], fx = read('src/magic/supreme.js');
  for (const [id, cls, cd, cost] of ids) { const m = data.match(new RegExp(`new\\("${id}", "${cls}", [\\d.]+, ([\\d.]+), ([\\d.]+)`)); assert.ok(m, id); assert.equal(m[1] * 1000, cd); assert.equal(+m[2], cost); assert.match(data, new RegExp(`\\["${id}"\\] = 20`)); assert.ok(bog.includes(`"${id}"`)); assert.match(fx, new RegExp(id)); }
  assert.ok(ONLINE_PAD.includes('cataclysm')); assert.ok(mageOrder(['storm'], () => true, true).includes('cataclysm'));
});
test('a Raiz e o Trono têm porta, e a missão do pântano mostra o caminho', () => {
  assert.equal(GATES.length, 5); assert.equal(gateOf('trono').id, 'raiz');
  const cat = { mobs: [{ id: 'drowned', lv: 21 }], camps: [{ id: 'afogados', x: 586, z: 668, mob: 'drowned' }], quests: { agua: { minLv: 20 } }, nodes: [] }, c = { lv: 21, me: { x: 0, z: 0 }, free: () => true, minute: 0, bossUp: () => true };
  assert.equal(onlineGoal({ id: 'agua', mob: 'drowned', n: 0, count: 10 }, cat, c).go, 'bog'); assert.equal(onlineGoal({ id: 'agua', mob: 'drowned', n: 0, count: 10 }, cat, { ...c, me: { x: 522, z: 652 } }).go, undefined);
});
test('toda criatura nova tem corpo', () => { const m = read('src/enemies/deep_models.js'), al = read('src/core/assets3d_calc.js'); for (const [, id] of bog.matchAll(/new\("(\w+)", "[^"]+", \d+, \d+, \d+, [\d.]+, \d+, \d+, false/g)) { assert.match(m, new RegExp(`\\n  ${id}:`), id); assert.ok(al.includes(`mob_${id}:`) || m.includes(`'${id}'`), id); } });
