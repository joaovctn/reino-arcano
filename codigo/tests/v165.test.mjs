import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('v165: os outros jogadores recebem e desenham a marca (calor, brasas, olhos) e ela some com eles', () => {
  const w = read('src/online/world.js'), m = read('src/online/class_marks.js'), z = read('api/src/ReinoArcano.Api/World/Zone.cs'), s = read('api/src/ReinoArcano.Api/World/Zone.Sign.cs');
  assert.match(z, /var mk = Lit\(o\); ps\.Add\(mk is null \?/); assert.match(s, /internal string\? Lit\(Player o\)/); assert.match(s, /if \(o\.Dead\) return null;/);
  assert.match(w, /for \(const \[id, x, z, r, hp, st, mk\] of d\.p\)[^\n]*o\.mark = mk \|\| '';/); assert.match(w, /marksOthers\(others, dt\)/); assert.match(w, /function dropOther\(o\) \{ marksDrop\(o\);/);
  const parse = m.match(/export function parseMark\(mk\) \{[^\n]*\}/)[0]; for (const k of ["k === 'h'", "k === 'e'", "k === 'o'", "k === 'a'"]) assert.ok(parse.includes(k), k);
  assert.match(m, /export function marksDrop\(o\) \{ if \(!o\.mk\) return; emberDrop\(o\.mk\); orbDrop\(o\.mk\); eyesDrop\(o\.mk\.eyes\); o\.mk = null; \}/);
});
test('v165: o titã do Guerreiro é montado uma vez e as quatro supremas 2 são aquecidas antes do uso', () => {
  const s2 = read('src/magic/supreme2.js'), w = read('src/online/world.js'), b = read('src/fx/bake.js');
  assert.match(s2, /if \(TITAN\) return TITAN;/); assert.match(s2, /bakeGroup\(g, \[hd, arms\]\)/); assert.match(s2, /core\.userData\.loose = true/); assert.match(b, /\|\| o\.userData\.loose\) return;/);
  assert.match(s2, /id === 'dk_gate' \? gateTemplate\(\) : id === 'war_titan' \? titanTemplate\(\) : id === 'arc_dragon' \? dragonWarm\(\) : id === 'singularity' \? singWarm\(\)/);
  assert.match(w, /if \(online\.on && online\.me\?\.cls === 'mage'\) warmSup2\('singularity'\)/);
});
