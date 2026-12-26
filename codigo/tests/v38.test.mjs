import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  SPELL_LIGHT_POOL, WATER_RIPPLE_CFG, ambientParticleKind, auroraAlpha, buildingDamageStage,
  canSpreadFire, downhillDir, fireSpreadTarget, flagFlutterAngle, groundMistAlpha,
  isSteepSlope, rippleProgress, shorelineFoamAlpha, spellLightIntensity, sunGlitterStrength
} from '../src/fx/visphys38calc.js';

test('v38.0 gráficas: espuma na água, brilho do sol, luzes dinâmicas, aurora, névoa baixa e partículas por bioma', () => {
  assert.ok(shorelineFoamAlpha(0, -0.3) > 0.5);
  assert.equal(shorelineFoamAlpha(0, 1.0), 0);
  assert.ok(sunGlitterStrength(1, 0) > sunGlitterStrength(1, 0.9));
  assert.equal(SPELL_LIGHT_POOL, 4);
  assert.equal(spellLightIntensity(20, 0.5, 1.0), 10);
  assert.ok(auroraAlpha(0.1, 0) > auroraAlpha(0.9, 0));
  assert.ok(groundMistAlpha(0.35) > groundMistAlpha(1.0));
  assert.equal(ambientParticleKind(0.1, false), 'firefly');
  assert.equal(ambientParticleKind(0.8, false), 'pollen');
  assert.equal(ambientParticleKind(0.8, true), 'ash');
});

test('v38.0 físicas: incêndio pelo vento, avalanche em encosta, ondas na água, dano progressivo e bandeiras', () => {
  assert.equal(canSpreadFire(0, 3), true);
  assert.equal(canSpreadFire(0.5, 3), false); // chuva apaga
  const t = fireSpreadTarget({ x: 0, z: 0 }, 3, 0, 10);
  assert.equal(Math.round(t.x), 10);
  assert.equal(isSteepSlope(10, 14, 10, 4), true);
  assert.equal(isSteepSlope(10, 10.1, 10, 4), false);
  const d = downhillDir(10, 14, 10, 4);
  assert.ok(d.x < -0.9);
  assert.equal(WATER_RIPPLE_CFG.rings, 3);
  assert.ok(rippleProgress(0.7).scale > 5);
  assert.equal(buildingDamageStage(2, 3), 'cracked');
  assert.equal(buildingDamageStage(0, 3), 'collapse');
  assert.ok(Math.abs(flagFlutterAngle(1.2, 2.5, 0)) <= 0.6);
});

test('v38.0 integração: updateVisPhys38 em main.js, luzes/ondas em spells.js, rachaduras em destruction.js e água em physics.js', () => {
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const sp = fs.readFileSync(new URL('../src/magic/spells.js', import.meta.url), 'utf8');
  const dest = fs.readFileSync(new URL('../src/fx/destruction.js', import.meta.url), 'utf8');
  const phy = fs.readFileSync(new URL('../src/fx/physics.js', import.meta.url), 'utf8');
  assert.match(main, /updateVisPhys38/);
  assert.match(main, /triggerAvalanche/);
  assert.match(sp, /pulseSpellLight/);
  assert.match(sp, /spawnWaterImpact/);
  assert.match(dest, /onBuildingCracked/);
  assert.match(phy, /spawnWaterImpact/);
});

test('v38.1 shader GPU grass arredonda F_BURN (+0.5) para celular e markArea usa passo GF*0.5', () => {
  const gg = fs.readFileSync(new URL('../src/world/grassgpu.js', import.meta.url), 'utf8');
  const ter = fs.readFileSync(new URL('../src/world/terrain.js', import.meta.url), 'utf8');
  assert.match(gg, /255\.0 \+ 0\.5/);
  assert.match(ter, /GF \* \.5/);
  assert.match(ter, /c\[which\]\.visible = vis/);
});

test('v38.2 câmera nunca afunda abaixo do terreno após tremor (shake) e terrainMat é DoubleSide', () => {
  const pl = fs.readFileSync(new URL('../src/player.js', import.meta.url), 'utf8');
  const ter = fs.readFileSync(new URL('../src/world/terrain.js', import.meta.url), 'utf8');
  assert.match(pl, /Math\.max\(minCamY, lag\.y - dip \+ q\[1\]/); // v74: o tremor é uma onda e a altura passa por um filtro, mas o piso continua valendo
  assert.match(ter, /side: THREE\.DoubleSide/);
});


