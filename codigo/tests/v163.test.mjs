import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ELEM_COLOR, TRINITY_T, elemColor, orbsAdd, orbsNow } from '../src/online/marks_calc.js';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('v163: as brasas do Mago acompanham a conta do servidor (repetir não conta, 8 s, três armam)', () => {
  const srv = read('api/src/ReinoArcano.Api/World/Zone.Sign.cs'); assert.equal(TRINITY_T, +srv.match(/TrinityT = ([\d.]+)/)[1]); assert.match(srv, /p\.Say\("sign", "elem", p\.Elems\.Count, p\.Id, e\)/);
  let l = orbsAdd([], 'fogo', 1, 0); l = orbsAdd(l, 'gelo', 2, 1); assert.deepEqual(l.map(o => o.e), ['fogo', 'gelo']);
  l = orbsAdd(l, 'fogo', 2, 2); assert.deepEqual(l.map(o => o.e), ['gelo', 'fogo']); // o mesmo elemento de novo só renova o tempo dele
  assert.deepEqual(orbsNow(l, 9.5).map(o => o.e), ['fogo']); assert.deepEqual(orbsNow(l, 11), []); // cada uma apaga 8 s depois de acesa
  assert.deepEqual(orbsAdd(l, 'raio', 1, 20).map(o => o.e), ['raio']); // o servidor disse que agora é 1: as velhas saíram
  for (const e of [...new Set([...read('api/src/ReinoArcano.Api/World/WorldData.React.cs').matchAll(/"(fogo|gelo|agua|raio|terra|vento|veneno|sombra|luz)"/g)].map(m => m[1]))]) assert.ok(ELEM_COLOR[e], e); // todo elemento do servidor tem cor
  assert.equal(elemColor('coisa nova'), ELEM_COLOR.arcano);
});
test('v163: os desenhos do Mago estão ligados e os olhos dividem a vez com o Mago das Trevas', () => {
  const m = read('src/online/class_marks.js'), l = read('src/online/looks.js');
  assert.match(m, /a === 'elem' && mine\) \{ orbs = orbsAdd\(orbs, d, b, now\(\)\)/); assert.match(m, /a === 'trinity' && mine\) \{ over = now\(\) \+ TRINITY_T; orbs = \[\]; \}/); assert.match(m, /if \(k === 'circle'\) return sigil\(a, b, c, d\);/);
  assert.match(m, /if \(!on\) \{ for \(const m of orbRig\.list\) \{ scene\.remove\(m\); m\.material\.dispose\(\); \} orbRig = null; setEyeGlow\(null\); return; \}/); // trocou de classe: some tudo e os olhos apagam
  assert.match(l, /eyes\(\(army \|\| !!eyeAsk\) && !online\.dead, dt, army \? '#8a2be2' : eyeAsk \|\| undefined\)/);
});
