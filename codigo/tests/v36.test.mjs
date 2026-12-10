import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  ARCANA_CARDS, AVATAR_FORMS, CLASH_CFG, FISHING_SPOTS, MAX_ARCANA, SANDBOX_PIECES,
  SKY_RACE_RINGS, avatarBonus, canExecuteBoss, clashOutcome, clashStep, clashTap,
  cloneOffsets, colossalOrbitPos, portalDest, rollFishCatch, skyRaceMedal,
  toggleArcanaList, tsunamiHits
} from '../src/world/epic36calc.js';

test('v36.0 #1 Choque de Poderes (Beam Clash) e #2 Portais Duplos', () => {
  let m = CLASH_CFG.start;
  m = clashTap(m);
  assert.ok(m > CLASH_CFG.start);
  assert.equal(clashOutcome(0.99, 2), 'win');
  assert.equal(clashOutcome(0.01, 2), 'lose');
  assert.equal(clashOutcome(0.6, 0), 'win');
  assert.ok(clashStep(0.5, 1) < 0.5);
  const dst = portalDest(true, { x: 0, y: 0, z: 0 }, { x: 40, y: 2, z: -20 });
  assert.equal(dst.x, 40);
  assert.equal(dst.y, 2);
});

test('v36.0 #3 Clones, #4 Tsunami e #5 Telecinese Colossal', () => {
  const offs = cloneOffsets(0, 4);
  assert.equal(offs.length, 2);
  assert.ok(Math.abs(offs[0].x + offs[1].x) < 1e-6);
  assert.equal(tsunamiHits({ x: 0, z: 0 }, { x: 0, z: -1 }, { x: 3, z: -1 }), true);
  assert.equal(tsunamiHits({ x: 0, z: 0 }, { x: 0, z: -1 }, { x: 30, z: -1 }), false);
  const orb = colossalOrbitPos(10, 0, 20, 0);
  assert.ok(orb.y > 5);
});

test('v36.0 #6 Corrida de Dragão, #7 Arquiteto, #8 Avatar, #9 Cartas Arcanas e #10 Pesca', () => {
  assert.equal(SKY_RACE_RINGS.length, 10);
  assert.equal(skyRaceMedal(28).id, 'gold');
  assert.equal(skyRaceMedal(40).id, 'silver');
  assert.equal(skyRaceMedal(60).id, 'bronze');
  assert.equal(SANDBOX_PIECES.length, 5);
  assert.equal(AVATAR_FORMS.length, 3);
  assert.ok(avatarBonus('flame').dmgMul > 1.5);
  assert.ok(avatarBonus('storm').speedMul > 1.4);
  assert.equal(ARCANA_CARDS.length, 6);
  let deck = toggleArcanaList([], 'sol');
  deck = toggleArcanaList(deck, 'lua');
  deck = toggleArcanaList(deck, 'torre');
  deck = toggleArcanaList(deck, 'morte'); // limite 3
  assert.equal(deck.length, MAX_ARCANA);
  deck = toggleArcanaList(deck, 'lua'); // remove
  assert.equal(deck.length, 2);
  assert.equal(FISHING_SPOTS.length, 4);
  assert.equal(rollFishCatch(0.1).boss, true);
  assert.equal(rollFishCatch(0.8).boss, false);
  assert.equal(canExecuteBoss({ alive: true, boss: true, hp: 10, maxHp: 100 }), true);
  assert.equal(canExecuteBoss({ alive: true, boss: true, hp: 50, maxHp: 100 }), false);
});

test('v36.0 integração: Arsenal v36 na quickbar, loop em main.js, clones/portais/cartas nas magias e polimento do Familiar', () => {
  const qb = fs.readFileSync(new URL('../src/ui/quickbar.js', import.meta.url), 'utf8');
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const sp = fs.readFileSync(new URL('../src/magic/spells.js', import.meta.url), 'utf8');
  const duel = fs.readFileSync(new URL('../src/world/duel.js', import.meta.url), 'utf8');
  const fam = fs.readFileSync(new URL('../src/magic/familiar.js', import.meta.url), 'utf8');
  assert.match(qb, /openEpic36Modal/);
  assert.match(main, /updateEpic36/);
  assert.match(sp, /redirectThroughPortal/);
  assert.match(sp, /mirrorSpellWithClones/);
  assert.match(duel, /triggerBeamClash/);
  assert.match(fam, /lvl - 1/);
});
