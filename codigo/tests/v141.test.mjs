// v141: a marca de cada classe. O servidor decide (Zone.Sign.cs); aqui confere que a tela mostra tudo o que ele manda.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const R = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), srv = R('api/src/ReinoArcano.Api/World/Zone.Sign.cs'), sign = R('src/online/sign.js');
test('todo aviso de marca que o servidor manda tem resposta na tela', () => {
  const kinds = new Set([...srv.matchAll(/Say\("sign", "(\w+)"/g)].map(m => m[1])); for (const w of [...srv.matchAll(/what = "(\w+)"/g)]) kinds.add(w[1]); assert.ok(kinds.size >= 7, [...kinds].join());
  for (const k of kinds) assert.ok(sign.includes(`a === '${k}'`), k);
  const world = R('src/online/world.js'); for (const k of ['trap', 'snap', 'circle', 'plague']) { assert.ok(srv.includes(`Say("${k}"`), k); assert.ok(sign.includes(`k === '${k}'`) && world.includes(`k === '${k}'`), k); }
});
test('o Mago das Trevas sem mana não é barrado no jogo quando o servidor aceitaria o sangue', () => {
  const c = R('src/magic/class_skills.js'); assert.match(c, /stats\.mp < cost && !blood/); assert.match(c, /stats\.maxHp \* \.004 >= stats\.maxHp \* \.2/);
  assert.match(srv, /BloodPerMana = \.004, BloodFloor = \.2/); // a mesma conta dos dois lados
});
test('os anéis do chão somem sozinhos e são um desenho só cada', () => { assert.match(sign, /if \(left <= 0\) \{ drop\(key\)/); assert.match(sign, /new THREE\.RingGeometry/); });
