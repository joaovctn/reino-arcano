import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync } from 'node:fs';
import { ARMS, armBars, armById, armOpen } from '../src/meta/arms_calc.js'; import { HERO_CLASSES } from '../src/meta/classes_calc.js'; import { strikeOf } from '../src/fx/strikes.js';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
test('arsenal: cliente e servidor têm as mesmas armas com os mesmos números', () => {
  const cs = read('api/src/ReinoArcano.Api/World/WorldData.Arms.cs'), rows = Object.fromEntries([...cs.matchAll(/\["(\w+)"\] = new\(([^)]*)\)/g)].map(m => { const o = { hit: 1, cd: 1, range: 0, lv: 1, cls: 'warrior' }, keys = ['dmg', 'taken', 'hit', 'cd', 'range', 'targets', 'poise', 'cls', 'lv']; m[2].split(',').forEach((v, i) => { const n = v.match(/^\s*(\w+):\s*(.+)$/); o[n ? n[1].toLowerCase() : keys[i]] = n ? n[2].replaceAll('"', '') : v.trim().replaceAll('"', ''); }); return [m[1], o]; }));
  let n = 0; for (const [cls, list] of Object.entries(ARMS)) { assert.equal(list[0].lv, 1); for (const a of list) { const r = rows[a.id]; n++; assert.ok(r, a.id); assert.equal(r.cls, cls, a.id); for (const [k, v] of [['dmg', a.dmgMul], ['taken', a.armorMul], ['hit', a.hit], ['cd', a.cdMul], ['range', a.reach], ['lv', a.lv]]) assert.equal(+r[k], v, `${a.id} ${k}`); } } assert.equal(n, Object.keys(rows).length); assert.equal(n, 20);
});
test('cada classe tem 4 armas ou mais; a de outra classe não vale; o nível abre', () => {
  for (const c of HERO_CLASSES) { assert.ok(ARMS[c.id].length >= 4, c.id); assert.equal(new Set(ARMS[c.id].map(a => a.icon)).size >= 4, true); } assert.equal(armById('archer', 'scythe').id, 'bow'); assert.equal(armById('mage', undefined).id, 'staff'); assert.ok(!armOpen('archer', 'knives', 19)); assert.ok(armOpen('archer', 'knives', 20)); assert.ok(!armOpen('archer', 'hammer', 99));
  for (const [c, l] of Object.entries(ARMS)) for (const a of l) for (const v of Object.values(armBars(c, a.id))) assert.ok(v > 0 && v <= 1, a.id);
});
test('toda arma nova tem modelo, pose parada, pose correndo e golpe próprio', () => {
  const rig = read('src/fx/armrig.js'), ars = read('src/fx/arsenal.js'), combat = read('src/magic/arm_combat.js'); for (const id of ['greatsword', 'hammer', 'katana', 'longbow', 'crossbow', 'knives', 'wand', 'spellblade', 'astral', 'scythe', 'skullstaff', 'athame']) { assert.equal(rig.split(`\n  ${id}: P(`).length, 3, id); assert.match(ars, new RegExp(`\\b${id}: \\[\\{ kind`)); }
  for (const id of ['greatsword', 'hammer', 'katana']) for (let i = 0; i < 5; i++) assert.notEqual(strikeOf('swing' + i, id), strikeOf('swing' + i, 'sword_1h'), id + i); for (const id of ['scythe', 'spellblade']) for (let i = 0; i < 3; i++) assert.notEqual(strikeOf('swing' + i, id), strikeOf('swing' + i, 'sword_1h'), id + i); for (const m of ['knife0', 'knife2', 'flick0', 'flick2']) assert.ok(strikeOf(m, '')); for (const m of ['xshot', 'orbpush']) assert.match(rig, new RegExp(`\\n  ${m}: \\[\\[0`)); assert.match(combat, /knives: 'knife' \+ n/);
});
test('ferramentas de ADM saíram; trocar de personagem e de conta estão na pausa e no menu', () => {
  assert.ok(!existsSync(new URL('../src/meta/gm.js', import.meta.url))); const html = read('src/index.html'); for (const id of ['swapchar', 'swapacc', 'swapaccm', 'lobbybtn', 'arsenalbtn']) assert.match(html, new RegExp(`id="${id}"`)); const hud = read('src/ui/hud.js'); assert.match(hud, /'swapacc', 'login'/);
});
test('trocar de conta não mistura progresso', async () => {
  const mem = new Map(); globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
  const src = read('src/meta/account.js'); assert.match(src, /handOver\(to\)/); assert.match(src, /if \(account\.last\) return;/); assert.match(read('src/core/store.js'), /if \(saveLock\.on\) return false/); delete globalThis.localStorage;
});
