import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { ARM_CELLS, GEAR_CELLS } from '../src/online/item_sheet.js';
import { cellOf } from '../src/online/item_art.js';
import { eqFor3d } from '../src/online/state.js';
// o three.js vem da rede e não existe aqui: as tabelas são lidas do próprio arquivo. A montagem de cada modelo é exercitada por tools/itemphotos.mjs
const src = f => fs.readFileSync(`src/fx/${f}.js`, 'utf8'), keys = (f, name) => { const s = src(f), a = s.indexOf(`export const ${name} = {`); assert.ok(a > 0, name); const end = s.indexOf('\n};', a), one = s.indexOf('};', a), body = s.slice(a, end > 0 && s.slice(a, one).includes('\n') ? end : one); return new Set([...body.matchAll(/(?:^|[{,]|\n)\s*(\w+)(?::|\()/g)].map(m => m[1])); };
const SKIN = (() => { const s = src('weapon_skins'), a = s.indexOf('export const WEAPON_SKIN = ') + 27; return new Function('return ' + s.slice(a, s.indexOf('\n};', a) + 2))(); })();
const lookOf = new Function('return ' + fs.readFileSync('src/online/jewels.js', 'utf8').match(/export const lookOf = (.+);/)[1])();
const dir = 'api/src/ReinoArcano.Api/World', items = [];
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.cs'))) for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/"(\w+)", "[^"]+", "[^"]+", Slot\.(\w+), (\d+), (\d+), \d+, \d+, \d+, \d+, \d+, "([^"]*)", "([^"]*)", "([^"]*)"/g)) items.push({ id: m[1], slot: m[2], tier: +m[3], rar: +m[4], color: m[5], plate: m[6], trim: m[7] });
const of = s => items.filter(i => i.slot === s).map(i => i.id);
test('toda peça do servidor tem visual próprio', () => {
  assert.ok(items.length >= 67); const body = keys('outfit_mats', 'BODY_CUT'), art = keys('ornaments', 'ARMOR_ART'), glove = keys('outfit_mats', 'GLOVE_PAT'), cuff = keys('ornaments', 'GLOVE_ART'), cape = keys('outfit_mats', 'CAPE_CUT'); for (const id of of('Weapon')) assert.ok(SKIN[id], id); for (const id of of('Armor')) assert.ok(body.has(id) && art.has(id), id); for (const id of of('Gloves')) assert.ok(glove.has(id) && cuff.has(id), id); for (const id of of('Cloak')) assert.ok(cape.has(id), id);
});
test('não há duas armas com o mesmo desenho', () => { const k = Object.values(SKIN).map(s => JSON.stringify([s.mat, s.blade, s.guard, s.head, s.glow])); assert.equal(new Set(k).size, k.length); });
test('toda peça tem foto na folha, em todos os tipos de arma', () => {
  for (const i of items) assert.ok(cellOf(i, 'sword_1h'), i.id); assert.deepEqual([...GEAR_CELLS, ...ARM_CELLS].sort(), items.map(i => i.id).sort());
  for (const s of ['gear', 'sword_1h', 'dual_sword', 'sword_shield', 'axe_2h', 'spear', 'greatsword', 'hammer', 'katana', 'bow', 'longbow', 'crossbow', 'knives', 'staff', 'wand', 'spellblade', 'astral', 'grimoire_orb', 'scythe', 'skullstaff', 'athame']) assert.ok(fs.statSync(`public/assets/items/${s}.webp`).size > 5000, s);
});
test('esconder o elmo viaja junto com o visual', () => {
  const me = { eq: { Armor: ['a', 'couraca_aco', 2] }, look: { Helm: 'off' } }, map = Object.fromEntries(items.map(i => [i.id, i])); assert.equal(eqFor3d('warrior', 'sword_1h', lookOf(me), map).noHelm, true); assert.equal(eqFor3d('warrior', 'sword_1h', lookOf({ ...me, look: {} }), map).noHelm, undefined); assert.equal(eqFor3d('warrior', 'sword_1h', lookOf(me), map).armor.id, 'couraca_aco');
});
