import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  SKY_ISLAND, skyIslandReached, SPARK_ENDINGS, endingBonuses,
  SUPREME_POWERS, supremeReady, detectFusion,
  TOWER_LEVELS, canUpgradeTower, towerBonuses,
  PHOTO_FILTERS, photoCamPos
} from '../src/world/grand35calc.js';

test('v35.0 #1 Ilha Flutuante da Pedra das Marés e 2 Finais da Centelha', () => {
  assert.equal(skyIslandReached(SKY_ISLAND.x, SKY_ISLAND.y + 3, SKY_ISLAND.z), true);
  assert.equal(skyIslandReached(SKY_ISLAND.x, 10, SKY_ISLAND.z), false);
  assert.equal(Object.keys(SPARK_ENDINGS).length, 2);
  assert.equal(endingBonuses('seal').manaMul, 1.25);
  assert.equal(endingBonuses('free').dmgMul, 1.2);
});

test('v35.0 #2 Poderes Supremos e #3 Fusão Elemental Física', () => {
  assert.equal(SUPREME_POWERS.length, 3);
  assert.equal(supremeReady(0, 30000, 28000), true);
  assert.equal(supremeReady(10000, 20000, 28000), false);

  assert.equal(detectFusion('fire', 'tornado', 10)?.id, 'fire_tornado');
  assert.equal(detectFusion('ice', 'hole', 12)?.id, 'cryo_nova');
  assert.equal(detectFusion('bolt', 'water', 0)?.id, 'electro_lake');
  assert.equal(detectFusion('earth', 'fire', 5)?.id, 'magma_volcano');
  assert.equal(detectFusion('fire', 'tornado', 50), null);
});

test('v35.0 #4 Torre do Mago Evoluível (3 níveis) e #5 Modo Foto Cinematográfico', () => {
  assert.equal(TOWER_LEVELS.length, 3);
  assert.equal(canUpgradeTower(0, 20), true);
  assert.equal(canUpgradeTower(0, 10), false);
  assert.equal(canUpgradeTower(3, 999), false);
  assert.equal(towerBonuses(3).hpAdd, 35);

  assert.equal(PHOTO_FILTERS.length, 4);
  const p = photoCamPos(0, 5, 0, 0, 0, 10);
  assert.deepEqual(p, { x: 0, y: 5, z: 10 });
});

test('v35.0 integração: Torre no menu, Supremos e Foto na quickbar, fusões nas magias', () => {
  const html = fs.readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
  const qb = fs.readFileSync(new URL('../src/ui/quickbar.js', import.meta.url), 'utf8');
  const spells = fs.readFileSync(new URL('../src/magic/spells.js', import.meta.url), 'utf8');
  assert.match(html, /id="towerbtn"/);
  assert.match(qb, /id: 'supremes'/);
  assert.match(qb, /id: 'photo35'/);
  assert.match(spells, /checkElementalFusions/);
});

test('v35.1 Rewind total, Expansão de Domínio 2,2×/1,6× e Asteroide das Estrelas colossal', () => {
  const rew = fs.readFileSync(new URL('../src/magic/rewind33.js', import.meta.url), 'utf8');
  const g35 = fs.readFileSync(new URL('../src/world/grand35.js', import.meta.url), 'utf8');
  const en = fs.readFileSync(new URL('../src/enemies/enemies.js', import.meta.url), 'utf8');
  assert.match(rew, /rewindRubble/);
  assert.match(rew, /clearFires/);
  assert.match(rew, /clearDecals/);
  assert.match(g35, /domainDmgMul/);
  assert.match(g35, /domainBlastMul/);
  assert.match(g35, /starAsteroids/);
  assert.match(en, /domainDmgMul/);
});

test('v35.3 auditoria de segurança e bugs: SW ancorado, RTC JSON protegido, CSPRNG, toast ativo, GPU importado e disposal', () => {
  const sw = fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
  const rtc = fs.readFileSync(new URL('../src/net/rtc.js', import.meta.url), 'utf8');
  const wand = fs.readFileSync(new URL('../src/net/wand.js', import.meta.url), 'utf8');
  const coop = fs.readFileSync(new URL('../src/net/coop.js', import.meta.url), 'utf8');
  const ach = fs.readFileSync(new URL('../src/meta/achievements.js', import.meta.url), 'utf8');
  const diag = fs.readFileSync(new URL('../src/ui/diag.js', import.meta.url), 'utf8');
  const duel = fs.readFileSync(new URL('../src/world/duel.js', import.meta.url), 'utf8');
  assert.match(sw, /\^\(cdn\\\.jsdelivr\\\.net\|storage\\\.googleapis\\\.com\|unpkg\\\.com\)\$/);
  assert.match(rtc, /try \{ m = JSON\.parse\(p\); \} catch/);
  const roomcode = fs.readFileSync(new URL('../src/net/roomcode.js', import.meta.url), 'utf8');
  assert.match(roomcode, /crypto\.getRandomValues/);
  assert.match(wand, /generateRoomCode/);
  assert.match(wand, /\$\{esc\(url\)\}/);
  assert.match(coop, /generateRoomCode/);
  assert.match(ach, /\n\s*el\.classList\.remove\('go'\)/);
  assert.match(diag, /import \{ GPU as GPU_INFO \} from '\.\.\/config\.js'/);
  assert.match(duel, /disposeMesh/);
  assert.match(duel, /onCancel/);
});

