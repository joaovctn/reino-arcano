import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BLOOD_CASTLE,
  bloodCastleReward,
  clampBloodCastlePos,
  createBloodCastleState,
  insideBloodCastleBridge,
  stepBloodCastleState
} from '../src/world/blood_castle_calc.js';
import {
  TREASURE_GOBLIN_CFG,
  goblinFleeDir,
  treasureGoblinReward
} from '../src/world/treasure_goblin_calc.js';
import {
  MMO_MOUNTS,
  canBuyMmoMount,
  chargeDamageFor,
  mmoMountByCode,
  mmoMountById
} from '../src/world/mmo_mounts_calc.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v48 Onda B (#4): Castelo de Sangue (ponte 3 min, ondas -> Portao -> Estatua -> vitoria/derrota)', () => {
  const st = createBloodCastleState(15);
  assert.equal(st.stage, 'bridge');
  assert.equal(st.timeLeft, BLOOD_CASTLE.duration);
  assert.equal(insideBloodCastleBridge(0, 50), true);
  assert.equal(insideBloodCastleBridge(40, 50), false);

  // Mata os 10 defensores -> avanca para o Portao
  st.waveKills = st.waveTarget;
  stepBloodCastleState(st, 1);
  assert.equal(st.stage, 'gate');
  assert.equal(st.timeLeft, BLOOD_CASTLE.duration - 1);

  // Clampa posicao antes do portao cair vs depois
  const pBlocked = clampBloodCastlePos({ x: 20, z: 110 }, true);
  assert.ok(pBlocked.x <= BLOOD_CASTLE.xMax - 1);
  assert.ok(pBlocked.z < BLOOD_CASTLE.gateZ);
  const pOpen = clampBloodCastlePos({ x: 0, z: 120 }, false);
  assert.equal(pOpen.z, 120);

  // Derruba portao -> Estátua -> Vitória
  st.gateHp = 0;
  stepBloodCastleState(st, 1);
  assert.equal(st.stage, 'statue');
  st.statueHp = 0;
  stepBloodCastleState(st, 1);
  assert.equal(st.stage, 'won');

  const rw = bloodCastleReward(15);
  assert.ok(rw.gold > 1000 && rw.xp > 1000 && rw.gearCount >= 3);

  // Derrota por tempo esgotado
  const stLose = createBloodCastleState(10);
  stepBloodCastleState(stLose, 200);
  assert.equal(stLose.stage, 'lost');
});

test('v48 Onda B (#5): Goblin do Tesouro Dourado foge sem atacar e recompensa com Fonte de Loot', () => {
  assert.ok(TREASURE_GOBLIN_CFG.escapeS >= 20);
  const dir = goblinFleeDir(120, 0, 100, 0, 0);
  assert.ok(dir.x > 0.5, 'deve fugir na direcao oposta ao jogador');
  assert.ok(Math.abs(Math.hypot(dir.x, dir.z) - 1) < 1e-4, 'vetor normalizado');

  const rw1 = treasureGoblinReward(1);
  const rw30 = treasureGoblinReward(30);
  assert.ok(rw30.gold > rw1.gold && rw30.xp > rw1.xp && rw30.gearCount >= 3);

  const tgSrc = read('../src/world/treasure_goblin.js');
  assert.match(tgSrc, /spawnLootFountain/);
  assert.match(tgSrc, /buildGoldSack/);
});

test('v48 Onda B (#7): 3 Montarias Blindadas de Chao + Investida + Sync Coop (codigos 3/4/5)', () => {
  assert.equal(MMO_MOUNTS.length, 3);
  assert.equal(mmoMountById('warhorse').reqLv, 10);
  assert.equal(mmoMountById('dark_steed').reqLv, 22);
  assert.equal(mmoMountById('fenrir').reqLv, 35);

  assert.equal(canBuyMmoMount('warhorse', 5, 5000, [], false).reason, 'level');
  assert.equal(canBuyMmoMount('warhorse', 10, 100, [], false).reason, 'gold');
  assert.equal(canBuyMmoMount('warhorse', 10, 800, [], false).ok, true);
  assert.equal(canBuyMmoMount('fenrir', 1, 0, [], true).ok, true, 'ADM libera qualquer montaria');

  assert.ok(chargeDamageFor('fenrir', 1.5) > chargeDamageFor('warhorse', 1.5));

  // Sync Coop (codigos 3, 4 e 5 no slot d.p[5])
  assert.equal(mmoMountByCode(3).id, 'warhorse');
  assert.equal(mmoMountByCode(4).id, 'dark_steed');
  assert.equal(mmoMountByCode(5).id, 'fenrir');

  const coopSrc = read('../src/net/coop.js');
  assert.match(coopSrc, /buildMmoMountModel/);
  assert.match(coopSrc, /mmoMountCoopCode/);
  assert.match(coopSrc, /sender\.mmoMount/);
});
