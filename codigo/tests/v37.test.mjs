import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  BOW_CFG, DRONE_CFG, ECLIPSE_CFG, GRAPPLE_CFG, GUARDIAN_CFG, MIRROR_CFG, PRISON_CFG,
  SYMPHONY_NOTES, TREASURE_CFG, ZEROG_CFG, bowLineHit, checkSymphonyInput, clampInsidePrison,
  droneCameraPos, eclipseBonuses, generateSymphonySeq, grappleStep, inZeroGDome, mirrorHits,
  prisonPillarCoords, treasurePulseRate, treasureTempLabel
} from '../src/world/epic37calc.js';

test('v37.0 #1 Gravidade Zero, #2 Gancho Arcano e #3 Espelho Dimensional', () => {
  assert.equal(inZeroGDome({ x: 0, z: 0 }, { x: 10, z: 10 }), true);
  assert.equal(inZeroGDome({ x: 0, z: 0 }, { x: 40, z: 40 }), false);
  const g1 = grappleStep({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 50 }, 0.5);
  assert.equal(g1.done, false);
  assert.ok(g1.z > 20);
  const g2 = grappleStep({ x: 0, y: 0, z: 48 }, { x: 0, y: 0, z: 50 }, 0.5);
  assert.equal(g2.done, true);
  assert.equal(mirrorHits({ x: 0, z: -5 }, { x: 0, z: -1 }, { x: 1, z: -5 }), true);
  assert.equal(mirrorHits({ x: 0, z: -5 }, { x: 0, z: -1 }, { x: 20, z: -5 }), false);
  assert.equal(MIRROR_CFG.dmgMul, 2.0);
});

test('v37.0 #4 Arco Celestial, #5 Eclipse Solar e #6 Prisão de Cristais', () => {
  assert.equal(bowLineHit({ x: 0, z: 0 }, { x: 0, z: -1 }, { x: 1, z: -30 }), true);
  assert.equal(bowLineHit({ x: 0, z: 0 }, { x: 0, z: -1 }, { x: 10, z: -30 }), false);
  assert.equal(BOW_CFG.rainCount, 20);
  assert.equal(eclipseBonuses(true).crystalMul, 2);
  assert.equal(eclipseBonuses(false).crystalMul, 1);
  assert.equal(prisonPillarCoords(0, 0).length, PRISON_CFG.pillars);
  const cl = clampInsidePrison({ x: 0, z: 0 }, { x: 20, z: 0 });
  assert.equal(cl.hitWall, true);
  assert.ok(cl.x < PRISON_CFG.radius);
});

test('v37.0 #7 Colosso, #8 Sinfonia Rúnica, #9 Radar de Tesouro e #10 Câmera Drone', () => {
  assert.equal(GUARDIAN_CFG.height, 12);
  assert.equal(SYMPHONY_NOTES.length, 4);
  const seq = generateSymphonySeq(() => 0);
  assert.equal(seq.length, 4);
  assert.equal(checkSymphonyInput(seq, 0, seq[0]).ok, true);
  assert.equal(checkSymphonyInput(seq, 3, seq[3]).done, true);
  assert.equal(checkSymphonyInput(seq, 0, 'invalid').ok, false);
  assert.ok(treasurePulseRate(10) < treasurePulseRate(80));
  assert.match(treasureTempLabel(10), /PELANDO/);
  const cam = droneCameraPos({ x: 0, y: 0, z: 0 }, 0, 0.3, 20);
  assert.ok(cam.y > 4 && cam.z > 10);
  assert.ok(DRONE_CFG.timeScale < 0.2);
});

test('v37.0 integração: loop em main.js, Espelho no Duelo, Eclipse no dano, Tesouro no Meteoro e botão v37 no Arsenal', () => {
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const duel = fs.readFileSync(new URL('../src/world/duel.js', import.meta.url), 'utf8');
  const en = fs.readFileSync(new URL('../src/enemies/enemies.js', import.meta.url), 'utf8');
  const sp = fs.readFileSync(new URL('../src/magic/spells.js', import.meta.url), 'utf8');
  const e36 = fs.readFileSync(new URL('../src/world/epic36.js', import.meta.url), 'utf8');
  assert.match(main, /updateEpic37/);
  assert.match(duel, /checkMirrorReflect/);
  assert.match(en, /eclipseDmgMul/);
  assert.match(sp, /checkTreasureDig/);
  assert.match(e36, /openEpic37Modal/);
});

test('v37.1 árvores cortadas não flutuam: corte diagonal cai com gravidade e colisor compacto deita no chão', () => {
  const dest = fs.readFileSync(new URL('../src/fx/destruction.js', import.meta.url), 'utf8');
  assert.match(dest, /kind === 'tree' \? cut\.normal\.y < -\.65/);
  assert.match(dest, /floor - h \* \.34/);
  assert.match(dest, /h \* \.16/);
});

test('v37.2 cratera sem gramado flutuando: rebuild lo imediato, F_BURN expandido e flores atualizadas no carve', () => {
  const ter = fs.readFileSync(new URL('../src/world/terrain.js', import.meta.url), 'utf8');
  const veg = fs.readFileSync(new URL('../src/world/vegetation.js', import.meta.url), 'utf8');
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(ter, /c\.r \* 1\.35, F_BURN/);
  assert.match(ter, /if \(big\) rebuild\(ch, 'lo'\)/);
  assert.match(veg, /flagAt\(x, z\) & F_BURN/);
  assert.match(main, /refreshFlowers\(\)/);
});


