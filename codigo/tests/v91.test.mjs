import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { HERO_CLASSES, classSkillById, allSkills } from '../src/meta/classes_calc.js'; import { CLASS_TREE } from '../src/meta/skill_tree.js';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8'), data = read('api/src/ReinoArcano.Api/World/WorldData.cs'), sup = read('src/magic/supreme2.js'), show = read('src/magic/legend_show.js'), sky = read('api/src/ReinoArcano.Api/World/WorldData.Sky.cs');
test('segunda suprema: abre no 60, igual no cliente e no servidor, e tem desenho', () => {
  for (const c of HERO_CLASSES.filter(c => c.id !== 'mage')) { const s = c.supreme2; assert.equal(classSkillById(c.id, s.id), s); assert.ok(allSkills(c).includes(s)); assert.equal(CLASS_TREE[c.id].skills[s.id].lv, 60);
    const m = data.match(new RegExp(`new\\("${s.id}", "${c.id}", [\\d.]+, ([\\d.]+), ([\\d.]+)`)); assert.equal(m[1] * 1000, s.cd); assert.equal(+m[2], s.cost); }
  const reg = sup.slice(sup.indexOf('Object.assign(KIND')); for (const id of ['war_titan', 'arc_dragon', 'dk_gate', 'singularity']) { assert.match(data, new RegExp(`\\["${id}"\\] = 60`)); assert.ok(reg.includes(id), id); }
});
test('cada lendário do céu tem desenho próprio na técnica que ele muda', () => {
  const l = [...sky.matchAll(/new\("(leg_[a-z]+)", "(?:warrior|archer|mage|dark_mage)", "([a-z_]+)"/g)]; assert.equal(l.length, 4); for (const [, perk, skill] of l) { assert.ok(show.includes(`'${perk}'`), perk); assert.match(show, new RegExp(`\\n  ${skill}: `), skill); }
});
