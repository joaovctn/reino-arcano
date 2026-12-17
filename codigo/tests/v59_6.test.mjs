import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SUBCLASSES, subclassesForClass, canChooseSubclass, subclassCombatBonuses,
  GEM_IDS, maxSocketsForRarity, aggregateGemBonuses,
  VAULT_MAX_SLOTS, vaultKeyForAccount, depositVaultItem, withdrawVaultItem,
  resolveCrossClassCombo, bestiaryMasteryFor, dropTableForSpecies,
  ECLIPSE_CRYPT_STAGES, cryptStageByIndex,
  INVASION_GENERALS, invasionBuffMultiplier,
  weatherCombatModifiers, rotatingMarketStock, staminaBarPct
} from '../src/meta/endgame_calc.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v59.6 (#1-#3): Subclasses Nv 20, Gemas/Engastes e Bau Compartilhado da Conta', () => {
  // #1 Subclasses (2 por classe = 8 total)
  assert.equal(Object.keys(SUBCLASSES).length, 8);
  assert.equal(subclassesForClass('warrior').length, 2);
  assert.equal(subclassesForClass('archer').length, 2);
  assert.equal(subclassesForClass('mage').length, 2);
  assert.equal(subclassesForClass('dark_mage').length, 2);
  assert.equal(canChooseSubclass(19, false), false);
  assert.equal(canChooseSubclass(20, false), true);
  assert.ok(subclassCombatBonuses('paladin').armorMul < 1.0);
  assert.ok(subclassCombatBonuses('gladiator').dmgMul > 1.2);

  // #2 Gems & Sockets
  assert.equal(GEM_IDS.length, 4);
  assert.equal(maxSocketsForRarity(4), 2);
  const gSum = aggregateGemBonuses({
    staff: { gems: ['ruby', 'onyx'] },
    armor: { gems: ['emerald'] }
  });
  assert.equal(gSum.count, 3);
  assert.ok(gSum.dmg >= 0.1 && gSum.hp >= 80 && gSum.crit >= 0.06);

  // #3 Shared Account Vault
  assert.equal(VAULT_MAX_SLOTS, 24);
  assert.equal(vaultKeyForAccount('Joao_01'), 'reino-vault-v1:joao_01');
  const d1 = depositVaultItem([], { id: 'eclipse_blade', name: 'Lâmina' });
  assert.equal(d1.ok, true);
  assert.equal(d1.vault.length, 1);
  const w1 = withdrawVaultItem(d1.vault, d1.item.vaultUid);
  assert.equal(w1.ok, true);
  assert.equal(w1.vault.length, 0);
});

test('v59.6 (#4-#7): Combos entre Classes, Maestria do Bestiario, Cripta do Eclipse e Invasoes', () => {
  // #4 Cross-Class Combos
  assert.equal(resolveCrossClassCombo({ poisoned: true }, 'blade').id, 'poison_rupture');
  assert.equal(resolveCrossClassCombo({ frozen: true }, 'shadow').id, 'abyss_shatter');
  assert.equal(resolveCrossClassCombo({ cursed: true }, 'bolt').id, 'storm_execute');
  assert.equal(resolveCrossClassCombo({}, 'blade'), null);

  // #5 Bestiary Mastery & Drops
  assert.equal(bestiaryMasteryFor(0).bonusMul, 1.0);
  assert.equal(bestiaryMasteryFor(25).bonusMul, 1.05);
  assert.equal(bestiaryMasteryFor(100).bonusMul, 1.1);
  assert.equal(bestiaryMasteryFor(250).bonusMul, 1.15);
  assert.ok(dropTableForSpecies('abyss_demon').length >= 3);

  // #6 Eclipse Crypt (3 rooms)
  assert.equal(ECLIPSE_CRYPT_STAGES.length, 3);
  assert.equal(cryptStageByIndex(2).stage, 3);

  // #7 Global Invasions
  assert.ok(INVASION_GENERALS.length >= 3);
  assert.equal(invasionBuffMultiplier(Date.now() + 5000, Date.now()), 1.2);
  assert.equal(invasionBuffMultiplier(0, Date.now()), 1.0);
});

test('v59.6 (#8-#10): Clima Tatico, Mercado Rotativo 15min e Barra de Stamina + Integracao', () => {
  // #8 Weather & Blood Moon
  assert.equal(weatherCombatModifiers({ weatherKind: 'storm', hitKind: 'bolt' }).dmgMul, 1.25);
  assert.equal(weatherCombatModifiers({ weatherKind: 'snow', hitKind: 'ice' }).enemySpeedMul, 0.85);
  assert.equal(weatherCombatModifiers({ bloodMoon: true }).epicDropMul, 2.0);

  // #9 Rotating 15-min Market
  const m1 = rotatingMarketStock(0);
  const m2 = rotatingMarketStock(15 * 60 * 1000);
  assert.equal(m1.items.length, 4);
  assert.notEqual(m1.items[0].id, m2.items[0].id);

  // #10 Stamina Bar
  assert.equal(staminaBarPct(50, 100), 50);
  assert.equal(staminaBarPct(150, 100), 100);

  // Wiring checks
  assert.match(read('../src/enemies/enemies.js'), /checkCrossClassCombo/);
  assert.match(read('../src/world/realms_mmo.js'), /buildEndgameTownNpcs/);
  assert.match(read('../src/main.js'), /updateEndgameSystems/);
  assert.match(read('../src/config.js'), /VERSION = 'v59\.\d+'/);
  assert.match(read('../public/sw.js'), /CACHE = 'reino-v\d+'/);
});
