import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { WARRIOR_STANCES } from '../src/meta/classes_calc.js'; import { strikeOf, strikeTime } from '../src/fx/strikes.js';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
test('as cinco posturas são as mesmas no cliente e no servidor, com os mesmos números', () => {
  const cs = read('api/src/ReinoArcano.Api/World/WorldData.Arms.cs'); for (const s of WARRIOR_STANCES) { const m = cs.match(new RegExp(`\\["${s.id}"\\] = new\\(([\\d.]+), ([\\d.]+)`)); assert.ok(m, s.id); assert.equal(+m[1], s.dmgMul); assert.equal(+m[2], s.armorMul); }
});
test('machado e lança têm golpes, pose de descanso e corrida próprios', () => {
  const rig = read('src/fx/armrig.js'); for (const w of ['axe_2h', 'spear']) { for (let i = 0; i < 5; i++) { assert.notEqual(strikeOf('swing' + i, w), strikeOf('swing' + i, 'sword_1h'), w + i); assert.equal(strikeOf('swing' + i, w).two, 1); } assert.equal(rig.split(`  ${w}: P(`).length, 3); }
  assert.ok(strikeTime('swing0', 'axe_2h').dur > strikeTime('swing0', 'sword_1h').dur * 1.2);
});
test('toda classe tem finalização, e ela acaba sozinha', () => { const f = read('src/online/finisher.js'); for (const c of ['warrior', 'archer', 'mage', 'dark_mage']) assert.match(f, new RegExp(`\\n  ${c}: \\(e, p, d, H\\)`)); assert.match(f, /t >= DUR \|\| online\.dead \|\| !S\.playing\) return dropFinisher/); });
