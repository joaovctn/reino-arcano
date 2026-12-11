import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MMO_GEMS, MMO_GEM_KEYS, WEAPON_STYLES, WEAPON_STYLE_KEYS,
  activeMmoSetBonuses, adminLegendaryKit, createMmoItem, itemRuneColor,
  mmoGearTotals, socketGem, socketsForRarity
} from '../src/meta/gear_mmo.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v47 Onda A (#1): 3 estilos reais de arma 3D (Cajado, Espada+Escudo, Grimório+Orbe)', () => {
  assert.deepEqual(WEAPON_STYLE_KEYS, ['staff', 'sword_shield', 'grimoire_orb']);
  const sw = createMmoItem('staff', 2, 2, () => 0.5, 0, { weaponStyle: 'sword_shield' });
  const gr = createMmoItem('staff', 2, 2, () => 0.5, 0, { weaponStyle: 'grimoire_orb' });
  assert.equal(sw.weaponStyle, 'sword_shield');
  assert.equal(gr.weaponStyle, 'grimoire_orb');
  const tSw = mmoGearTotals({ staff: sw });
  const tGr = mmoGearTotals({ staff: gr });
  assert.ok(tSw.armorMul < 0.9, 'Espada+Escudo deve reduzir dano sofrido');
  assert.ok(tGr.costMul < 0.85, 'Grimório+Orbe deve reduzir custo de mana');
  const pd = read('../src/world/paperdoll3d.js');
  assert.match(pd, /sword_shield/);
  assert.match(pd, /grimoire_orb/);
  assert.match(pd, /u\.offhand/);
});

test('v47 Onda A (#2): Engaste de Gemas (Sockets) soma bônus e altera a cor da runa em 3D', () => {
  assert.equal(MMO_GEM_KEYS.length, 5);
  assert.equal(socketsForRarity(0), 0);
  assert.equal(socketsForRarity(2), 1);
  assert.equal(socketsForRarity(3), 2);
  assert.equal(socketsForRarity(4), 3);
  const staff = createMmoItem('staff', 3, 4, () => 0.5, 0, { weaponStyle: 'staff' });
  const bag = { ruby: 2, onyx: 1 };
  const r1 = socketGem(staff, 'ruby', bag);
  assert.equal(r1.ok, true);
  assert.equal(bag.ruby, 1);
  assert.equal(itemRuneColor(staff), MMO_GEMS.ruby.color);
  socketGem(staff, 'onyx', bag);
  const tot = mmoGearTotals({ staff });
  assert.equal(tot.vamp, 3);
});

test('v47 Onda A (#6): Bônus de Conjunto 2 / 4 / 6 peças + Halo 3D sem asas', () => {
  const kit = adminLegendaryKit('sword_shield');
  const sets = activeMmoSetBonuses(kit);
  assert.equal(sets.length, 1);
  assert.equal(sets[0].rank, 6);
  const tot = mmoGearTotals(kit);
  assert.ok(tot.fullSet && tot.fullSet.rank === 6);
  assert.ok(tot.hpFlat > 400);
});

test('v47 Onda A (#3): Marcos 3D próprios por Reino (Borealis, Tarkan, Abismo)', () => {
  const rp = read('../src/world/realms_props.js');
  assert.match(rp, /borealis/);
  assert.match(rp, /tarkan/);
  assert.match(rp, /abyss/);
  const rm = read('../src/world/realms_mmo.js');
  assert.match(rm, /setRealmVisualProps/);
});
