import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8'), cs = read('api/src/ReinoArcano.Api/World/WorldData.Wild.cs'), comp = read('src/online/companions.js');
test('a hora do servidor é a mesma do cliente', () => { const c = +read('src/core/daynight.js').match(/const DAY_SECONDS = (\d+)/)[1], s = +cs.match(/DaySeconds = (\d+)/)[1]; assert.equal(c, s); });
test('todo companheiro tem corpo e o ataque só sai do botão ou da tecla', () => {
  for (const [, id] of cs.matchAll(/new\("(lobo|corvo|esqueleto)", "/g)) assert.ok(id === 'corvo' || comp.includes(`${id}: ['mob_`), id);
  const tick = comp.slice(comp.indexOf('export function tickCompanions'), comp.indexOf('export function petAttack')); assert.ok(!tick.includes("'go'") && !tick.includes('petAttack')); assert.equal(comp.split("['go',").length, 2);
});
test('as criaturas da madrugada têm modelo, nível e história', () => { const m = read('src/enemies/night_models.js'), b = read('src/online/bestiary.js'); for (const id of ['night_stalker', 'hanged', 'hunger_moon']) { assert.match(m, new RegExp(`\\n  ${id}: +\\{ hp`)); assert.ok(m.slice(m.indexOf('Object.assign(MORE_MODELS')).includes(id)); assert.match(b, new RegExp(`\\n  ${id}: \\[`)); assert.ok(cs.includes(`new("${id}"`)); } });
