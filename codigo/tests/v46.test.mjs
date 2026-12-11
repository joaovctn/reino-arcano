import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EDGE, SIZE } from '../src/world/mapdata.js';
import {
  MMO_REALMS, MMO_REALM_IDS, canTravelRealm, partyXpMultiplier, realmById
} from '../src/world/realms_calc.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v46 Fase 5: Mapa expandido (EDGE=940) e 5 Reinos Conectados (Nv 1 até Nv 50)', () => {
  assert.equal(SIZE, 2000);
  assert.equal(EDGE, 940);
  assert.equal(MMO_REALMS.length, 5);
  assert.deepEqual(MMO_REALM_IDS, ['valdoria', 'borealis', 'tarkan', 'abyss', 'lost_tower']);
  assert.equal(realmById('abyss').minLv, 34);
  assert.equal(realmById('lost_tower').dungeon, true);
});

test('v46 Fase 5: Teleporte por nível entre os 5 Reinos + liberação ADM + Bônus +15% XP em Grupo', () => {
  assert.equal(canTravelRealm('valdoria', 1, false), true);
  assert.equal(canTravelRealm('borealis', 5, false), false);
  assert.equal(canTravelRealm('borealis', 10, false), true);
  assert.equal(canTravelRealm('abyss', 20, false), false);
  assert.equal(canTravelRealm('abyss', 30, false), true);
  assert.equal(canTravelRealm('abyss', 1, true), true); // ADM pode testar todos os mapas
  assert.equal(partyXpMultiplier(0), 1.0);
  assert.equal(partyXpMultiplier(1), 1.15);
  assert.equal(partyXpMultiplier(3), 1.15);
});

test('v46 Fase 5: Guardiã dos Portais Selene, Party HUD, Sync Coop e Versão v46.0 / reino-v85', () => {
  const rl = read('../src/world/realms_mmo.js');
  assert.match(rl, /Guardiã dos Portais Selene/);
  assert.match(rl, /travelToRealm/);
  assert.match(rl, /openWorldMapModal/);
  const ph = read('../src/ui/party_hud.js');
  assert.match(ph, /partyhud/);
  assert.match(ph, /\+15% XP/);
  const cp = read('../src/net/coop.js');
  assert.match(cp, /coopPartyPeers/);
  assert.match(cp, /d\.party/);
  const cfg = read('../src/config.js');
  assert.match(cfg, /VERSION = 'v4[6-9]\.\d+'/);
  const sw = read('../public/sw.js');
  assert.match(sw, /CACHE = 'reino-v8[6-9]'/);
  // Regressões v46.1: vol() defensivo em audio.js, gaveta #quickmore e #potionbar fora do #pausebtn
  const aud = read('../src/core/audio.js');
  assert.match(aud, /typeof p\.distanceTo === 'function'/);
  const qb = read('../src/ui/quickbar.js');
  assert.match(qb, /quickmore/);
  const css = read('../src/style.css');
  assert.match(css, /#potionbar\{position:fixed;right:58px;top:138px/);
});
