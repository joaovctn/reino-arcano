import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { BONES, BONE_R, BEAT_OPEN, SPURT_FUSE, SPURT_R, TIDE_HOLD, TIDE_WARN, onBone, pulseAt, rebornK, tideAt } from '../src/online/carcass_calc.js'; import { GATES, gateOf } from '../src/online/gates_calc.js';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8'), cs = read('api/src/ReinoArcano.Api/World/WorldData.Carcass.cs'), n = k => +cs.match(new RegExp(`\\b${k} = ([\\d.]+)`))[1];
test('ossos, maré e batida: os mesmos números no desenho e no servidor', () => {
  const list = [...cs.match(/Bones = \[(.*?)\];/)[1].matchAll(/\((-?\d+), (-?\d+)\)/g)].map(m => [+m[1], +m[2]]); assert.deepEqual(list, BONES);
  for (const [a, b] of [['BoneR', BONE_R], ['TideWarn', TIDE_WARN], ['TideHold', TIDE_HOLD], ['BeatOpen', BEAT_OPEN], ['SpurtFuse', SPURT_FUSE], ['SpurtR', SPURT_R]]) assert.equal(n(a), b, a);
});
test('o ácido só está alto enquanto morde, e de qualquer ponto dá tempo de chegar a um osso', () => {
  assert.equal(tideAt(0), 0); assert.ok(tideAt(TIDE_WARN) > .99 && tideAt(TIDE_WARN + TIDE_HOLD) > .99); assert.ok(tideAt(TIDE_WARN - 1.2) === 0 && tideAt(TIDE_WARN + TIDE_HOLD + 1.5) === 0);
  let worst = 0; for (let x = -26; x <= 26; x += 2) for (let z = 10; z <= 100; z += 2) worst = Math.max(worst, Math.min(...BONES.map(([a, b]) => Math.hypot(x - a, z - b) - BONE_R))); assert.ok(worst / 9 < TIDE_WARN, `${worst} m`); assert.ok(onBone(...BONES[0]) && !onBone(0, 24));
});
test('a batida tem duas pancadas e sossega', () => { assert.equal(pulseAt(-1), 0); assert.ok(pulseAt(.05) > .5 && pulseAt(.28) > .3 && pulseAt(1.4) < .01); });
test('renascer soma até cinco vezes', () => { assert.equal(rebornK(0), 1); assert.ok(Math.abs(rebornK(9, { bonus: n('RebornBonus'), max: n('RebornMax') }) - 1.15) < 1e-9); assert.match(read('src/online/reborn.js'), /Toque de novo: isto não tem volta/); });
test('a carcaça tem portal, corpo para cada criatura e história no bestiário', () => { assert.equal(gateOf('carcaca').id, 'carcaca'); assert.equal(new Set(GATES.map(g => g.id)).size, GATES.length); const m = read('src/enemies/carcass_models.js'), b = read('src/online/bestiary.js'); for (const id of ['marrow_worm', 'rib_warden', 'clot', 'serpe_heart']) { assert.match(m, new RegExp(`\\n  ${id}:`)); assert.match(b, new RegExp(`\\n  ${id}: \\[`)); assert.ok(cs.includes(`"${id}"`)); } });
