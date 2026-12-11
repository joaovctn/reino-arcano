import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  GEAR_TIERS, MMO_RARITY, MMO_SLOTS, MMO_SLOT_KEYS,
  adminLegendaryKit, canEquipItem, createMmoItem, describeMmoItem,
  effectivePower, enchantAuraSpec, itemDisplayName, merchantCatalog,
  mmoGearTotals, rollMmoItemForLevel, tierForLevel, tryUpgradeItem, upgradeCost
} from '../src/meta/gear_mmo.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v43 Fase 2: 7 slots de equipamento MMORPG (6 visíveis em 3D, sem asas)', () => {
  assert.deepEqual(MMO_SLOT_KEYS, ['staff', 'armor', 'gloves', 'helm', 'boots', 'cloak', 'ring']);
  assert.equal(MMO_RARITY.length, 6);
  assert.equal(GEAR_TIERS.length, 6);
  assert.equal(GEAR_TIERS[0].reqLv, 1);
  assert.equal(GEAR_TIERS[5].reqLv, 42);
  // Sem asas em nenhum nome de slot ou tier
  for (const k of MMO_SLOT_KEYS) assert.ok(!/asa|wing/i.test(MMO_SLOTS[k].label));
});

test('v43 Fase 2: criação, requisito de nível e poder efetivo (+1..+15)', () => {
  const it = createMmoItem('gloves', 2, 3, () => 0.5, 0);
  assert.equal(it.slot, 'gloves');
  assert.equal(it.reqLv, 12);
  assert.equal(canEquipItem(it, 1, false), false);
  assert.equal(canEquipItem(it, 12, false), true);
  assert.equal(canEquipItem(it, 1, true), true); // ADM pode equipar para testes
  const p0 = effectivePower(it);
  it.plus = 10;
  assert.ok(effectivePower(it) > p0 * 1.9);
  assert.ok(itemDisplayName(it).endsWith('+10'));
  assert.match(describeMmoItem(it), /crítico/i);
});

test('v43 Fase 2: Ferreiro +1 até +15 com Jóia da Bênção (+1..+6) e Jóia da Alma (+7..+15)', () => {
  assert.equal(upgradeCost(0).jewel, 'bless');
  assert.equal(upgradeCost(5).jewel, 'bless');
  assert.equal(upgradeCost(6).jewel, 'soul');
  assert.equal(upgradeCost(14).jewel, 'soul');
  const it = createMmoItem('staff', 1, 2, () => 0.5, 0);
  assert.equal(tryUpgradeItem(it, { gold: 0, bless: 0, soul: 0 }).reason, 'no_gold');
  assert.equal(tryUpgradeItem(it, { gold: 9999, bless: 0, soul: 0 }).reason, 'no_jewel');
  const ok = tryUpgradeItem(it, { gold: 9999, bless: 5, soul: 5 }, () => 0.1);
  assert.equal(ok.ok, true);
  assert.equal(ok.success, true);
  assert.equal(ok.to, 1);
  // Aura 3D começa em +7 e ganha anel em +9..+15
  assert.equal(enchantAuraSpec(6).active, false);
  assert.equal(enchantAuraSpec(7).active, true);
  assert.equal(enchantAuraSpec(7).ring, false);
  assert.equal(enchantAuraSpec(9).ring, true);
  assert.equal(enchantAuraSpec(13).label, 'Aura Mítica');
});

test('v43 Fase 2: Kit Lendário +13 ADM e catálogo da Loja por Nível', () => {
  const kit = adminLegendaryKit();
  assert.equal(Object.keys(kit).length, 7);
  for (const k of MMO_SLOT_KEYS) assert.equal(kit[k].plus, 13);
  const tot = mmoGearTotals(kit);
  assert.ok(tot.dmgMul > 2.5);
  assert.ok(tot.hpFlat > 150);
  assert.ok(tot.critChance > 0.15);
  assert.ok(tot.speedMul > 1.15);
  assert.ok(merchantCatalog(1).length >= 12);
  assert.equal(tierForLevel(45).tier, 5);
  assert.ok(rollMmoItemForLevel(20, { minRar: 2, rnd: () => 0.5 }).rar >= 2);
});

test('v43 Fase 2: Paperdoll 3D, Prévia 3D, Loot 3D e Sync Coop presentes no código', () => {
  const pd = read('../src/world/paperdoll3d.js');
  assert.match(pd, /export function applyPaperdoll3D/);
  assert.match(pd, /u\.armorPlates/);
  assert.match(pd, /u\.gloves/);
  assert.match(pd, /u\.helmGroup/);
  assert.match(pd, /u\.staff/);
  const pl = read('../src/player.js');
  assert.match(pl, /applyPaperdoll3D/);
  assert.match(pl, /onGearLook/);
  const cp = read('../src/net/coop.js');
  assert.match(cp, /d\.eq3d/);
  assert.match(cp, /applyPaperdoll3D/);
  const html = read('../src/index.html');
  assert.match(html, /id="gearprev"/);
  assert.match(html, /id="gearforge"/);
  assert.match(html, /id="gearmmoshop"/);
});
