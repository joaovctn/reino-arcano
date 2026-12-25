import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { AFFIXES, ENCHANTS, HUNT, PARRY, PREY_NAMES, canParry, enchantCost, enchantItem, enchantRoom, enchantSum, enchantText, pickAffixes, pickPrey, recycleYield, rollEnchant } from '../src/meta/enchant_calc.js';
import { MMO_MOBS, REALM_ZONES } from '../src/world/mobs_mmo_calc.js'; import { MMO_SLOT_KEYS, createMmoItem, mmoGearTotals } from '../src/meta/gear_mmo.js';
const cs = f => fs.readFileSync(new URL('../api/src/ReinoArcano.Api/World/' + f, import.meta.url), 'utf8');
const it = (slot = 'staff', rar = 2, o = {}) => ({ slot, rar, tier: 1, plus: 0, ...o });

test('todo espaço de equipamento tem encantamentos de sobra para o limite dele', () => { for (const s of MMO_SLOT_KEYS) assert.ok(Object.values(ENCHANTS).filter(e => e.slots.includes(s)).length >= 3, s); for (const e of Object.values(ENCHANTS)) { assert.equal(e.v.length, 3); assert.ok(e.v[0] < e.v[1] && e.v[1] < e.v[2]); } });
test('sorteio respeita o espaço, não repete e o grau 3 é raro', () => {
  let top = 0; for (let i = 0; i < 3000; i++) { const g = rollEnchant(it('staff'), ['forca:2']), [k, n] = g.split(':'); assert.ok(k !== 'forca' && ENCHANTS[k].slots.includes('staff')); if (n === '3') top++; } assert.ok(top > 200 && top < 400);
});
test('encantar: cobra, para no limite e refaz só o escolhido', () => {
  const a = it(); assert.equal(enchantItem(a, -1, { essence: 0, gold: 1e6 }).why, 'essencia'); assert.equal(enchantItem(a, -1, { essence: 99, gold: 1 }).why, 'ouro'); assert.deepEqual(a.enc, []); const full = { essence: 1e6, gold: 1e6 };
  assert.ok(enchantItem(a, -1, full).ok); assert.ok(enchantItem(a, -1, full).ok); assert.equal(a.enc.length, enchantRoom(a)); assert.equal(enchantItem(a, -1, full).why, 'cheio'); const keep = a.enc[0]; for (let i = 0; i < 20; i++) { enchantItem(a, 1, full); assert.equal(a.enc[0], keep); assert.notEqual(a.enc[1].split(':')[0], keep.split(':')[0]); }
  assert.ok(enchantCost(a).essence > enchantCost(it()).essence); assert.ok(recycleYield(it('staff', 5)) > recycleYield(it('staff', 0)));
});
test('reciclar nunca devolve mais do que custou encantar', () => { for (let r = 0; r < 6; r++) { const a = it('staff', r), before = recycleYield(a), c = enchantCost(a).essence; a.enc = ['forca:1']; assert.ok(recycleYield(a) - before < c); } });
test('encantamento entra na conta do equipamento e dado estragado não', () => {
  const s = createMmoItem('staff', 1, 1, () => .5, 0, { weaponStyle: 'staff' }), base = mmoGearTotals({ staff: s }), e = mmoGearTotals({ staff: { ...s, enc: ['forca:3', 'precisao:2', 'nada:1', 'forca:9', null, 'ouro:3'] } }); assert.ok(e.dmgMul > base.dmgMul); assert.ok(Math.abs(e.critChance - base.critChance - .03) < 1e-9); assert.equal(e.goldPct, .12); assert.equal(base.hpPct, 0);
  assert.equal(enchantSum(null, 'forca'), 0); assert.equal(enchantText('nada:1'), ''); assert.match(enchantText('vigor:2'), /Vigor II · \+6% de vida/);
});
test('aparar: golpe comum, salto e tiro sim; golpe pesado e mecânica de chefe não', () => { for (const h of ['', undefined, 'salto', 'investida', 'tiro']) assert.ok(canParry(h)); for (const h of ['golpe pesado', 'fuga', 'abrigo', 'cruz', 'chuva', 'ondas', 'grito', 'espinhos', 'explosão']) assert.ok(!canParry(h), h); assert.ok(PARRY.window < PARRY.cd / 2, 'não dá para ficar aparando sem parar'); });
test('caçada: nome para toda espécie, nível perto do seu, afixos sem repetir', () => {
  for (const id of Object.keys(MMO_MOBS)) assert.ok(PREY_NAMES[id], id); const val = REALM_ZONES.filter(z => z.realm === 'valdoria');
  for (let lv = 1; lv <= 20; lv++) for (let i = 0; i < 40; i++) { const z = pickPrey(val, MMO_MOBS, lv); assert.ok(MMO_MOBS[z.mobId].lv <= lv + 3); if (lv > 14) assert.ok(MMO_MOBS[z.mobId].lv >= 7); const a = pickAffixes(lv); assert.equal(new Set(a).size, lv < 6 ? 1 : 2); } assert.equal(pickPrey([], MMO_MOBS, 5), null); assert.ok(HUNT.see < HUNT.r);
});
test('servidor: mesmos afixos e nomes de presa, e quinze combos sem par repetido', () => {
  const h = cs('Zone.Hunt.cs'); for (const a of Object.keys(AFFIXES)) assert.ok(h.includes(`"${a}"`), a); for (const m of h.matchAll(/\["(\w+)"\] = "([^"]+)"/g)) assert.equal(PREY_NAMES[m[1]], m[2]);
  const c = [...cs('Zone.Parry.cs').matchAll(/new\("(\w+)", "(\w+)", "(\w+)", "/g)]; assert.equal(c.length, 15); assert.equal(new Set(c.map(m => m[2] + m[3])).size, 15); assert.equal(new Set(c.map(m => m[1])).size, 15);
});
