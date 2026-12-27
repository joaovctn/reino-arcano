// v83: evolução com desenho nas quatro classes, amigo vê a forma certa, sugestão de gráfico e começo guiado
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { NEED, perfAdvice } from '../src/ui/perf_calc.js'; import { GUIDE, forMe, guideStep } from '../src/online/guide_calc.js';
const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
test('todo caminho do servidor tem desenho nas outras três classes', () => {
  const srv = read('api/src/ReinoArcano.Api/World/WorldData.cs'), src = read('src/magic/class_forms.js'), draw = src.slice(src.indexOf('Object.assign(FORMS')); let n = 0;
  for (const m of srv.matchAll(/new\("([a-z_]+)", "(?:warrior|archer|dark_mage)"/g)) { const id = m[1]; if (id.startsWith('basic_') || !srv.includes(`new("${id}", "a"`)) continue; n++; const i = draw.indexOf(`\n  ${id}: {`); assert.ok(i > 0, id); const body = draw.slice(i, draw.indexOf('\n  }', i)); for (const k of ['a', 'b', 'm']) assert.match(body, new RegExp(`\\n    ${k}: `), id + '.' + k); }
  assert.equal(n, 27);
});
test('a sugestão de gráfico só aparece quando muda alguma coisa', () => {
  const f = v => Array(NEED).fill(v); assert.equal(perfAdvice(f(20), 1, false).to, 0); assert.equal(perfAdvice(f(60), 1, true).to, 2); assert.equal(perfAdvice(f(60), 1, false), null); assert.equal(perfAdvice(f(45), 1, true), null); assert.equal(perfAdvice(f(15), 0, false), null); assert.equal(perfAdvice([10, 10], 1, false), null);
  assert.equal(perfAdvice([...Array(21).fill(50), 12, 12, 12, 12], 2, false).to, 1); // engasgo conta, mesmo com média boa
});
test('o começo ensina a evoluir, e a trocar magia só para o Mago', () => {
  const s = { walked: 9, turned: 2, quest: 0, done: 1, worn: 1, basics: 3, kills: 2, skills: 1, dodges: 1, foe: 5, need: 1, tree: 1, slots: 0 };
  assert.equal(guideStep(0, s), GUIDE.length); assert.equal(GUIDE[guideStep(0, { ...s, mage: true })].id, 'trocar'); assert.equal(forMe(GUIDE.at(-1), {}), false);
});
