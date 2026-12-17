import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classUsesTargetLock } from '../src/meta/l2_combat_calc.js';
import { MMO_MOBS } from '../src/world/mobs_mmo_calc.js';
import {
  VAELGOR_RAID, RAID_GROUP_GUARDS,
  raidDamageMultiplier, raidBossPhase, isRemoteRaidLocation
} from '../src/world/raid_boss_calc.js';
import { RAID_LORE } from '../src/meta/lore32calc.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v59.2 mira exclusiva do Arqueiro: Guerreiro golpeia sem alvo travado e Mago mantem mira no chao', () => {
  assert.equal(classUsesTargetLock('archer'), true);
  assert.equal(classUsesTargetLock('warrior'), false);
  assert.equal(classUsesTargetLock('mage'), false);
  assert.equal(classUsesTargetLock('dark_mage'), false);

  const csk = read('../src/magic/class_skills.js');
  assert.match(csk, /classUsesTargetLock/);
  assert.match(csk, /executeWarriorSwing\(null\)/);
  const tgt = read('../src/ui/target.js');
  assert.match(tgt, /classUsesTargetLock/);
  const aim = read('../src/aim.js');
  assert.match(aim, /clsId === 'warrior' \|\| clsId === 'archer'/);
  const c34 = read('../src/fx/cinema34.js');
  assert.match(c34, /clsId !== 'warrior' && clsId !== 'archer'/);
  const hud = read('../src/ui/hud.js');
  assert.match(hud, /heroCls === 'warrior'/);
  assert.match(hud, /heroCls === 'archer'/);
});

test('v59.2 dificuldade dos mobs: vida e dano reforcados em todos os tiers', () => {
  assert.ok(MMO_MOBS.wolf.hp >= 24);
  assert.ok(MMO_MOBS.goblin.hp >= 60);
  assert.ok(MMO_MOBS.orc.hp >= 200);
  assert.ok(MMO_MOBS.abyss_demon.hp >= 1200);
  assert.ok(MMO_MOBS.elder_wyvern.hp >= 1800);
  assert.ok(MMO_MOBS.elder_wyvern.dmg >= 90);
});

test('v59.2 Raide em Grupo remota: Vaelgor (ponto afastado, 3 fases, couraca de grupo, guardioes e lore)', () => {
  assert.equal(VAELGOR_RAID.id, 'vaelgor');
  assert.ok(VAELGOR_RAID.lv > 50);
  assert.ok(VAELGOR_RAID.hp >= 40000);
  assert.ok(VAELGOR_RAID.dmg >= 140);
  assert.equal(isRemoteRaidLocation(VAELGOR_RAID.x, VAELGOR_RAID.z), true);
  assert.ok(RAID_GROUP_GUARDS.length >= 5);
  for (const g of RAID_GROUP_GUARDS) {
    assert.ok(g.hp >= 10000);
    assert.ok(g.dmg >= 90);
  }

  // Couraca de Raide: solo reduz dano, grupo de 3+ causa 100%
  assert.ok(raidDamageMultiplier(1) < raidDamageMultiplier(2));
  assert.ok(raidDamageMultiplier(2) < raidDamageMultiplier(3));
  assert.equal(raidDamageMultiplier(3), 1.0);

  // 3 Fases de Vaelgor
  assert.equal(raidBossPhase(42000, 42000).phase, 1);
  assert.equal(raidBossPhase(25000, 42000).phase, 2);
  assert.equal(raidBossPhase(25000, 42000).doubleStrike, true);
  assert.equal(raidBossPhase(10000, 42000).phase, 3);
  assert.ok(raidBossPhase(10000, 42000).telegraphDmg > raidBossPhase(42000, 42000).telegraphDmg);

  // Lore registrada no Codex e marcador no Mapa Grande
  assert.ok(RAID_LORE.text.length > 150);
  assert.match(RAID_LORE.text, /Vaelgor/);
  assert.match(read('../src/meta/lore32.js'), /RAID_LORE/);
  assert.match(read('../src/ui/bigmap.js'), /VAELGOR_RAID/);
  assert.match(read('../src/config.js'), /VERSION = 'v59\.\d+'/);
  assert.match(read('../public/sw.js'), /CACHE = 'reino-v\d+'/);
});
