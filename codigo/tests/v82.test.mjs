// v82: Mago — trocar magia de botão, evolução com desenho próprio e recarga igual à do servidor
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { ONLINE_PAD, mageOrder, placeSpell } from '../src/ui/combat_pad_calc.js';
const src = p => fs.readFileSync(new URL('../src/' + p, import.meta.url), 'utf8'), srv = fs.readFileSync(new URL('../api/src/ReinoArcano.Api/World/WorldData.cs', import.meta.url), 'utf8');
test('trocar magia: as duas trocam de lugar e nada some', () => {
  const o = mageOrder(['storm'], () => true, true); assert.equal(o.length, ONLINE_PAD.length);
  const n = placeSpell(o, 'meteor', 3); assert.equal(n[3], 'meteor'); assert.equal(n[o.indexOf('meteor')], o[3]); assert.deepEqual([...n].sort(), [...o].sort());
  assert.deepEqual(placeSpell(o, 'grab', 0), o); assert.deepEqual(placeSpell(o, 'meteor', 99), o);
});
test('toda magia do online tem número, dois caminhos, mestre no servidor e três desenhos na tela', () => {
  const forms = src('magic/mage_forms.js'), draw = forms.slice(forms.indexOf('const DRAW'));
  for (const id of [...ONLINE_PAD, 'storm']) {
    assert.match(srv, new RegExp(`new\\("${id}", "mage"`), id); for (const k of ['a', 'b']) assert.match(srv, new RegExp(`new\\("${id}", "${k}"`), id + k);
    if (id === 'tornado') continue; const i = draw.indexOf(`\n  ${id}: {`); assert.ok(i > 0, id); const body = draw.slice(i, draw.indexOf('\n  }', i)); for (const k of ['a', 'b', 'm']) assert.match(body, new RegExp(`\\n    ${k}: `), id + '.' + k);
  }
});
test('a tela usa a recarga do servidor', () => { const s = src('magic/spells.js'); assert.doesNotMatch(s, /now0\(\) \+ SPELL\.\w+\.cd/); assert.match(s, /online\.cat\?\.skills/); });
