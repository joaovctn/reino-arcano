import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('v164: sair do mundo não deixa desenho de classe, morto nem poça na cena', () => {
  const w = read('src/online/world.js'), m = read('src/online/class_marks.js'), a = read('src/magic/army.js');
  assert.match(w, /function clearWorld\(\) \{ clearMechFx\(\); dropFightHud\(\); marksReset\(\); feelReset\(\); dismissAll\(\); chainReset\(\);/);
  const r = m.split('export function marksReset()')[1].split('\n}')[0]; for (const k of ['emberDrop(mineMk)', 'domes.length = 0', 'scene.remove(AIM)', 'scene.remove(o.m)', 'untrap(id)', 'rains.length = 0', 'orbDrop(mineMk)', 'setEyeGlow(null)', 'unsigil(id)']) assert.ok(r.includes(k), k);
  assert.match(a, /export function dismissAll\(\) \{ for \(const sk of \[\.\.\.army\]\) dismiss\(sk\); for \(const m of mantles\.values\(\)\)/);
});
test('v164: cair zera a Vingança e as brasas dos dois lados; fio da mira é fita (aparece no celular); chuva guiada é risco do céu', () => {
  const z = read('api/src/ReinoArcano.Api/World/Zone.cs'), m = read('src/online/class_marks.js');
  assert.match(z, /p\.StunT = 0; p\.Venge = 0; p\.Elems\.Clear\(\);/); assert.match(m, /if \(dead && \(heat\.v \|\| orbs\.length \|\| over\)\) \{ heat = \{ v: 0, at: 0 \}; orbs = \[\]; over = 0; \}/);
  assert.match(m, /AIM = new THREE\.Mesh\(/); assert.ok(!/new THREE\.Line\(/.test(m)); assert.match(m, /o\.next = \.11;[^\n]*streak\(_sa\.set\(x \+ 1\.6, p\.y \+ 11/);
  assert.match(read('api/src/ReinoArcano.Api/World/Zone.cs'), /Venge\(p, dmg\);[^\n]*p\.Say\("hurt", dmg, m\.Id\)/); // o calor da tela soma o mesmo número que a Vingança do servidor
});
