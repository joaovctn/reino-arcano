import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('v158: os mortos nascem da sombra do mago, de joelho, e se levantam; o mago chama com a mão livre', () => {
  const a = read('src/magic/army.js'), cs = read('src/magic/class_skills.js'), w = read('src/online/world.js'), rig = read('src/fx/armrig.js');
  assert.match(a, /BIRTH = \{ reach: \.25, rise: \.7, kneel: \.35, stand: \.3 \}/); assert.match(a, /rise: BIRTH_T, kneel: 1, from: \{ x: owner\?\.x \?\? x, z: owner\?\.z \?\? z \}/);
  assert.match(a, /if \(sk\.rise > 0\) \{ sk\.rise -= dt; if \(sk\.rise > 0\) birth\(sk, own, dt\); else endBirth\(sk\); continue; \}/);
  assert.match(a, /if \(role === 'archer'\) aimPose\(sk\); kneelPose\(sk\);/); // a pose entra depois da animação, para todas as funções
  assert.match(a, /if \(sk\.pool\) \{ scene\.remove\(sk\.pool\); sk\.pool\.material\.dispose\(\); sk\.pool = null; \}/); // a poça não fica órfã quando o morto some antes de nascer
  assert.ok(!/dust\(V\(x, y, z\), 10, 1\.2, 2\.4\)/.test(a)); // não sai mais da terra
  assert.match(cs, /playMove\('command', 1\.3\)/); assert.match(w, /raise_dead: \['command', 1\.3\]/); assert.match(rig, /\n  command: \[\[0, \{\}\]/);
});
