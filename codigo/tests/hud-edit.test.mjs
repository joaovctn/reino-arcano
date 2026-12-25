import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { HUD_ITEMS, O_MIN, S_MAX, S_MIN, clashes, cleanLayout, keepIn, layoutCss, mirrored, orient, touching } from '../src/ui/hud_calc.js'; import { touchZoneAction } from '../src/ui/touchlogic.js';
test('editor: ajuste estragado no aparelho não quebra a tela', () => {
  for (const v of [null, 5, 'x', [], { atk: null }, { atk: { x: 'a', y: 1 } }, { nada: { x: .5, y: .5 } }, { atk: { x: NaN, y: 1 } }]) assert.deepEqual(cleanLayout(v), {});
  assert.deepEqual(cleanLayout({ atk: { x: 9, y: -3, s: 99, o: 0, w: 88, h: 88 } }), { atk: { x: 1, y: 0, s: S_MAX, o: O_MIN, w: 88, h: 88 } }); assert.equal(cleanLayout({ atk: { x: .5, y: .5, s: '1;}body{display:none' } }).atk.s, 1);
  assert.equal(cleanLayout({ atk: { x: .5, y: .5, s: .01 } }).atk.s, S_MIN);
});
test('editor: nenhum botão sai da tela', () => { assert.equal(keepIn(-50, 88, 390), 48); assert.equal(keepIn(999, 88, 390), 342); assert.equal(keepIn(10, 500, 390), 195); assert.ok(layoutCss(cleanLayout({ atk: { x: 1, y: 1, s: 1, w: 88, h: 88 } })).includes('left:clamp(min(48px,50vw),100vw,max(calc(100vw - 48px),50vw))')); });
test('editor: sem ajuste não muda nada, e só escreve o que foi mexido', () => { assert.equal(layoutCss({}), ''); const c = layoutCss(cleanLayout({ jump: { x: .5, y: .5, o: .5 } })); assert.ok(c.includes('#jumpbtn') && c.includes('opacity:0.5') && !c.includes('#dashbtn')); });
test('editor: encostar mede redondo pelo raio', () => { const a = { id: 'a', x: 0, y: 0, w: 60, h: 60, round: true }, b = { ...a, id: 'b', x: 45, y: 45 }; assert.equal(touching(a, b), false); assert.equal(touching(a, { ...b, round: false }), true); assert.deepEqual([...clashes([a, { ...b, x: 30, y: 30 }])].sort(), ['a', 'b']); });
test('canhoto: espelha embaixo, mantém o topo e troca o lado de andar', () => {
  const m = mirrored([{ id: 'atk', x: 800, y: 330, s: 1, o: 1, bw: 88, bh: 88 }, { id: 'map', x: 800, y: 50, s: 1, o: 1, bw: 84, bh: 84 }], 844, 390); assert.ok(Math.abs(m.atk.x * 844 - 44) < 1e-6); assert.ok(!m.map);
  assert.equal(touchZoneAction({ clientX: 10, width: 100 }), 'move'); assert.equal(touchZoneAction({ clientX: 10, width: 100, swap: true }), 'look'); assert.equal(touchZoneAction({ clientX: 90, width: 100, swap: true }), 'move');
});
test('editor: ids únicos e em pé/deitado separados', () => { assert.equal(new Set(HUD_ITEMS.map(i => i.id)).size, HUD_ITEMS.length); assert.equal(orient(390, 844), 'p'); assert.equal(orient(844, 390), 'l'); assert.ok(fs.readFileSync(new URL('../src/index.html', import.meta.url), 'utf8').includes('id="hudeditbtn"')); });
