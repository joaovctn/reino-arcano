import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('v157: ao erguer um exército novo, os mortos velhos correm para o monstro e explodem (antes só sumiam)', () => {
  const a = read('src/magic/army.js'), cs = read('src/magic/class_skills.js'), w = read('src/online/world.js'), srv = read('api/src/ReinoArcano.Api/World/Zone.Chain.cs');
  assert.match(cs, /life = \(35 \+ pasNow\(\)\.boneLife\) \* \(v\.master \? 2 : 1\); sacrifice\(player, 'army'\)/); assert.match(w, /own = o\.g\.position; sacrifice\(own, 'army'\)/); // o meu e o dos outros jogadores
  assert.match(a, /export function sacrifice\(owner, tag = 'army'\)/); assert.match(a, /if \(sk\.sacr\) \{/); assert.match(a, /blast\(sk\); continue;/);
  assert.equal(+a.match(/SACR_R = (\d+)/)[1], +srv.match(/SacrR = (\d+)/)[1]); // mesma distância do golpe do servidor
  assert.match(a, /if \(!target\) \{ sk\.life = 0; continue; \}/); // sem monstro perto não há golpe: só desmancham
  assert.match(a, /slot: army\.filter\(a => a\.owner === owner && !a\.sacr\)\.length/); assert.match(a, /armyOf = owner => army\.filter\(a => a\.owner === owner && !a\.sacr\)/); // quem está correndo para explodir não ocupa lugar na formação
});
