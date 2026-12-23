import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  TAUNT_CFG, isTankStance,
  recordRaidContribution, rankedRaidBoard, raidBonusReward,
  ECLIPSE_RAID_SET, eclipseSetBonus, nextUnownedEclipsePiece,
  COUNTER_WINDOW, mobTelegraphProfile,
  forgeWeaponBonuses, computeGuideTarget,
  DODGE_CFG, canDodgeRoll, stepStamina,
  GROUP_SUPPORT_CFG, REGION_GLB_PRELOAD, musicMoodForPosition,
  formatRespawnTimer, buildRaidRecruitMessage
} from '../src/world/raid_systems_calc.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v59.3 (#1-#3): Provocacao Tanque, Medidor de Contribuicao de Raide e Conjunto Mitico do Eclipse', () => {
  // #1 Taunt & Tank stance
  assert.equal(isTankStance('warrior', 'sword_shield'), true);
  assert.equal(isTankStance('warrior', 'dual_sword'), false);
  assert.ok(TAUNT_CFG.radius >= 15 && TAUNT_CFG.durS >= 5);

  // #2 DPS / Tank / Heal contribution board
  const board = {};
  recordRaidContribution(board, 'a1', 'Kael', { dmg: 12000, tanked: 200 });
  recordRaidContribution(board, 'a2', 'Bram', { dmg: 4000, tanked: 6500 });
  const ranked = rankedRaidBoard(board);
  assert.equal(ranked[0].id, 'a1');
  assert.equal(ranked[0].isTopDps, true);
  assert.equal(ranked[1].isTopTank, true);
  assert.ok(raidBonusReward(1, true).crystals > raidBonusReward(2, false).crystals);

  // #3 Eclipse Raid Set
  assert.equal(ECLIPSE_RAID_SET.length, 4);
  assert.equal(eclipseSetBonus({}).bossDmgMul, 1.0);
  assert.equal(eclipseSetBonus({ staff: ECLIPSE_RAID_SET[0], armor: ECLIPSE_RAID_SET[1] }).bossDmgMul, 1.18);
  const full = eclipseSetBonus({
    staff: ECLIPSE_RAID_SET[0], armor: ECLIPSE_RAID_SET[1],
    helm: ECLIPSE_RAID_SET[2], ring: ECLIPSE_RAID_SET[3]
  });
  assert.equal(full.bossDmgMul, 1.35);
  assert.equal(full.crimsonAura, true);
  const next = nextUnownedEclipsePiece([ECLIPSE_RAID_SET[0]], {});
  assert.equal(next.id, 'eclipse_robe');
});

test('v59.3 (#4-#7): Telegraphs Cone/Linha + Contra-Ataque, Forja +1..+15, Seta Guia 3D e Rolamento com Stamina', () => {
  // #4 Mob telegraphs + Counter-Attack
  assert.equal(mobTelegraphProfile('orc').shape, 'cone');
  assert.equal(mobTelegraphProfile('minotaur').shape, 'cone');
  assert.equal(mobTelegraphProfile('necro').shape, 'line');
  assert.equal(mobTelegraphProfile('gargoyle').shape, 'line');
  assert.equal(COUNTER_WINDOW.dmgMul, 1.5);

  // #5 Forge +1..+15 real weapon evolution
  const f0 = forgeWeaponBonuses(0);
  const f9 = forgeWeaponBonuses(9);
  const f15 = forgeWeaponBonuses(15);
  assert.ok(f15.rangeMul > f9.rangeMul && f9.rangeMul > f0.rangeMul);
  assert.ok(f15.speedMul < f9.speedMul && f9.speedMul < f0.speedMul);
  assert.equal(f9.auraTier, 1);
  assert.equal(f15.auraTier, 3);

  // #6 3D Guide Arrow target
  const g1 = computeGuideTarget({ raidTrack: { x: 590, z: -560, label: 'Vaelgor' }, playerPos: { x: 0, z: 0 } });
  assert.ok(g1 && g1.dist > 800 && g1.color === '#ef4444');
  assert.equal(computeGuideTarget({ raidTrack: { x: 2, z: 2 }, playerPos: { x: 0, z: 0 } }), null);

  // #7 Dodge Roll & Stamina
  assert.equal(canDodgeRoll({ stamina: 50, cd: 0 }), true);
  assert.equal(canDodgeRoll({ stamina: 10, cd: 0 }), false);
  assert.equal(canDodgeRoll({ stamina: 100, cd: 1 }), false);
  assert.ok(stepStamina(50, 1) > 50);
  assert.equal(stepStamina(100, 1), DODGE_CFG.maxStamina);
});

test('v59.3 (#8-#10): Totem/Ressurreicao, Preload por Regiao + Musica de Raide e Mural de Valdoria', () => {
  // #8 Group Support
  assert.ok(GROUP_SUPPORT_CFG.totemRadius >= 8 && GROUP_SUPPORT_CFG.reviveHpPct >= 0.5);

  // #9 Region GLB preload & Raid music mood
  assert.ok(REGION_GLB_PRELOAD.valdoria.length >= 4);
  assert.ok(REGION_GLB_PRELOAD.abyss.length >= 3);
  assert.equal(musicMoodForPosition({ x: 590, z: -560 }), 'raid');
  assert.equal(musicMoodForPosition({ x: 0, z: 0, hasWorldBoss: true }), 'boss');
  assert.equal(musicMoodForPosition({ x: 0, z: 0 }), 'explore');

  // #10 Raid Board helpers & wiring
  assert.equal(formatRespawnTimer(0), 'DISPONÍVEL');
  assert.equal(formatRespawnTimer(125), '02:05');
  assert.match(buildRaidRecruitMessage({ heroName: 'Aldric', lv: 45 }), /Vaelgor/);

  // Integration checks
  assert.match(read('../src/core/music.js'), /setRaidMusicLevel/);
  assert.match(read('../src/enemies/enemies.js'), /e\.tauntT > 0/);
  assert.match(read('../src/enemies/boss_telegraph.js'), /shape === 'cone'/);
  assert.match(read('../src/world/realms_mmo.js'), /buildRaidBoardNpc/);
  assert.match(read('../src/world/realms_mmo.js'), /preloadRegionGlbs/);
  assert.match(read('../src/config.js'), /VERSION = 'v\d+\.\d+'/);
  assert.match(read('../public/sw.js'), /CACHE = 'reino-v\d+'/);
});
