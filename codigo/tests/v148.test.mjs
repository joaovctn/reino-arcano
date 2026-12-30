// v148: morte pelo elemento, parte do chefe que cai e aura do poder armado (online/looks.js)
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const R = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), looks = R('src/online/looks.js'), world = R('src/online/world.js');
test('os bits de efeito são os mesmos que o mundo já desenha no monstro vivo', () => { assert.match(world, /e\.frozen = f & 1/); for (const b of ['f & 1', 'f & 4', 'f & 8', 'f & 2']) assert.ok(looks.includes(b), b); });
test('a morte e a parte quebrada passam pelo módulo novo', () => { assert.match(world, /dust\(e\.pos, 5, 1, 2\); deathLook\(e\);/); assert.match(R('src/online/sign.js'), /partLook\(m, b\)/); assert.match(world, /looksFrame\(dt, performance\.now\(\), mobs\)/); });
test('nada fica para sempre: pedaço, cinza e ferida têm fim', () => { assert.match(looks, /if \(d\.t <= 0\) \{ scene\.remove\(d\.m\)/); assert.match(looks, /if \(!e\?\.alive\) \{ broken\.delete\(id\)/); assert.match(looks, /ends\.splice\(i, 1\)/); });
test('a aura usa os efeitos que o servidor mandou, não um palpite do jogo', () => { assert.match(looks, /hasEffect\('vinganca'\)/); assert.match(R('src/online/fight_hud.js'), /export const hasEffect = id =>/); });
