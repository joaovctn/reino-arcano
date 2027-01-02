import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FAR, farBonus, streakOf } from '../src/online/marks_calc.js';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('v162: o risco do tiro longo segue o bônus do servidor (+1% por metro além de 15, até 30%)', () => {
  const m = read('api/src/ReinoArcano.Api/World/Zone.Sign.cs').match(/FarFrom = ([\d.]+), FarMax = ([\d.]+)/); assert.deepEqual([FAR.from, FAR.max], [+m[1], +m[2]]);
  assert.equal(farBonus(10), 0); assert.equal(streakOf(15), null); assert.ok(Math.abs(farBonus(25) - .1) < 1e-9); assert.equal(farBonus(80), .3);
  const near = streakOf(18), far = streakOf(45); assert.ok(far.w > near.w && far.life > near.life); assert.deepEqual(streakOf(45), streakOf(60)); // mais longe: mais grosso e mais demorado, até o teto
});
test('v162: os desenhos do Arqueiro estão ligados nos avisos certos e se limpam', () => {
  const w = read('src/online/world.js'), m = read('src/online/class_marks.js');
  assert.match(w, /if \(mine\) \{ marksHit\(e\);/); assert.match(m, /if \(online\.me\?\.cls !== 'archer' \|\| !e\?\.pos\) return;/);
  assert.match(m, /steady\(cls === 'archer' && !dead && hasEffect\('firme'\), dt\)/); assert.match(m, /if \(k === 'trap'\) return trap\(a, b, c, d\);/); assert.match(m, /if \(b\) o\.snap = 0; else untrap\(a\);/);
  assert.match(m, /if \(streaks\.length < STREAK_N\)/); assert.match(m, /STREAK_N = 5/); /* v173: piscina fixa de 5 riscos, montada uma vez */ assert.match(m, /else if \(now\(\) > o\.until\) untrap\(id\)/); assert.match(m, /d === 'guiada'\) rains\.push/);
});
