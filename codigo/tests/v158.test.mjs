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
test('v159: Erguer Mortos sem mãos de osso nem lápides; o morto afunda na sombra ao acabar; manto de sombra aos pés do mago', () => {
  const a = read('src/magic/army.js'), show = read('src/magic/class_show.js');
  assert.match(show, /\n  raise_dead: \(\) => \{ \/\*/); assert.match(show, /abyss_pit: \(p, d, o\) =>[\s\S]{0,3000}graspHand/); // as mãos continuam no Poço do Abismo
  assert.match(a, /if \(sk\.dying > 0\) \{ sk\.dying -= dt; if \(sk\.dying <= 0\) dismiss\(sk\); else sink\(sk\); continue; \}/); assert.match(a, /sk\.pool \|\|= poolAt\(sk\.pos\.x, sk\.pos\.z/);
  assert.match(a, /function updateMantles\(dt\)/); assert.match(a, /if \(!on && m\.material\.opacity <= 0\) \{ scene\.remove\(m\); m\.material\.dispose\(\); mantles\.delete\(o\); \}/); // o manto some e é descartado quando o exército acaba
  assert.match(a, /c\[i \* 4 \+ 3\] = Math\.hypot\(p\.getX\(i\), p\.getY\(i\)\) > \.85 \? 0 : 1/); // borda da poça se desfaz
});
test('v160: sacrifício corre dentro da sombra; olhos do mago acendem com o exército de pé, presos no osso da cabeça', () => {
  const a = read('src/magic/army.js'), l = read('src/online/looks.js');
  assert.match(a, /sk\.pool \|\|= poolAt\(sk\.pos\.x, sk\.pos\.z, 1\.1 \* \(sk\.R\.h \/ 1\.9\)\); sk\.pool\.position\.set\(sk\.pos\.x, sk\.pos\.y \+ \.07, sk\.pos\.z\); sk\.g\.position\.y = sk\.pos\.y - sk\.R\.h \* \.5/);
  assert.match(l, /const army = hasEffect\('exercito'\); eyes\(\(army \|\| !!eyeAsk\) && !online\.dead, dt, army \? '#8a2be2'/); // v163: o Mago também pede olhos, na cor do elemento assert.match(l, /head\.add\(g\); eyeRig = \{ bone: head, g \}/);
  assert.match(l, /if \(eyeRig && eyeRig\.bone !== b\?\.Head\) \{ eyeRig\.g\.removeFromParent\(\); eyeRig = null; \}/); // herói trocou de corpo: os olhos são refeitos
  assert.match(l, /dot\(_f\) > \.3/); // só de frente: a luz atravessa a viseira, não a nuca
});
