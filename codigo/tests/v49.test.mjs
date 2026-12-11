import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  GUILD_COLORS,
  GUILD_CRESTS,
  SIEGE_CFG,
  createGuildCalc,
  createSiegeState,
  donateGuildCalc,
  guildPassives,
  stepSiegeState
} from '../src/meta/guild_calc.js';
import {
  ROYAL_GUARD_POSTS,
  applyKillKarma,
  cleanseCost,
  karmaStatus
} from '../src/meta/karma_calc.js';
import {
  QUICK_CHAT_MSGS,
  sanitizeChatText,
  sanitizeTradePayload
} from '../src/net/coop_social_calc.js';
import {
  RAID_CFG,
  createSoakState,
  stepSoakState
} from '../src/world/raid_mechanics_calc.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v49 Onda C (#8): Guildas, Brasao 3D na Capa (sem asas) e Cerco ao Castelo Real', () => {
  assert.equal(GUILD_CRESTS.length, 6);
  assert.equal(GUILD_COLORS.length, 6);
  const g = createGuildCalc({ name: '<b>Guardioes</b>', tag: 'grd!', crest: 'dragon', color: 'cobalt' });
  assert.equal(g.name, 'bGuardioes/b');
  assert.equal(g.tag, 'GRD');
  assert.equal(g.crest, 'dragon');
  assert.equal(g.color, 'cobalt');

  const d = donateGuildCalc(g, 450);
  assert.equal(d.leveled, true);
  assert.ok(d.guild.level >= 2);
  const p = guildPassives(d.guild.level);
  assert.ok(p.xpMul > 1 && p.goldMul > 1 && p.dropBonus > 0);

  // Maquina de estados do Cerco ao Castelo
  const st = createSiegeState(20);
  assert.equal(st.stage, 'outer_gate');
  st.outerHp = 0;
  stepSiegeState(st, 1, false);
  assert.equal(st.stage, 'inner_gate');
  st.innerHp = 0;
  stepSiegeState(st, 1, false);
  assert.equal(st.stage, 'crown');
  stepSiegeState(st, SIEGE_CFG.crownHoldS, true);
  assert.equal(st.stage, 'won');

  const gsSrc = read('../src/world/guild_siege.js');
  assert.match(gsSrc, /makeGuildCapeTexture/);
  assert.match(gsSrc, /plantGuildBanner/);
  assert.doesNotMatch(gsSrc, /wings/i, 'sem asas na capa da guilda');
});

test('v49 Onda C (#9): Karma / Modo PK, Nome Vermelho e 4 Guardas Reais de Valdoria', () => {
  assert.equal(ROYAL_GUARD_POSTS.length, 4);
  assert.equal(karmaStatus(0), 'peaceful');
  assert.equal(karmaStatus(-20), 'suspect');
  assert.equal(karmaStatus(-60), 'outlaw');

  const afterPk = applyKillKarma({ pkOn: true, targetType: 'infraction', karma: 0 });
  assert.equal(afterPk, -60);
  assert.equal(karmaStatus(afterPk), 'outlaw');
  assert.ok(cleanseCost(afterPk) >= 150);

  // Cacar monstros Nv 15+ limpa Karma negativo
  const afterHunt = applyKillKarma({ pkOn: false, targetType: 'mob', mobLv: 20, karma: -10 });
  assert.equal(afterHunt, 0);
  assert.equal(karmaStatus(afterHunt), 'peaceful');

  const rgSrc = read('../src/world/royal_guards.js');
  assert.match(rgSrc, /buildRoyalGuardMesh/);
  assert.match(rgSrc, /outlawRing/);
});

test('v49 Onda C (#10): Troca Direta sanitizada, Chat de Grupo seguro e Mecanicas de Raide (Soak + Pilar)', () => {
  assert.ok(QUICK_CHAT_MSGS.length >= 6);
  assert.equal(sanitizeChatText('<script>alert(1)</script>  Oi!  '), 'scriptalert(1)/script  Oi!');
  assert.equal(sanitizeChatText('   '), '');

  // Validacao estrita da Troca Direta
  assert.equal(sanitizeTradePayload({ kind: 'gold', amount: 250 }).amount, 250);
  assert.equal(sanitizeTradePayload({ kind: 'gold', amount: 9999999 }), null);
  assert.equal(sanitizeTradePayload({ kind: 'gold', amount: -50 }), null);
  assert.equal(sanitizeTradePayload({ kind: 'jewel', jewelKind: 'soul', amount: 2 }).jewelKind, 'soul');
  assert.equal(sanitizeTradePayload({ kind: 'jewel', jewelKind: 'fake', amount: 1 }), null);
  const trItem = sanitizeTradePayload({
    kind: 'item',
    item: { slot: 'staff', tier: 4, rar: 3, plus: 99, weaponStyle: 'sword_shield', gems: ['ruby', 'fake'], sockets: 2, name: '<b>Espada</b>' }
  });
  assert.equal(trItem.item.plus, 15, 'plus limitado a 15');
  assert.deepEqual(trItem.item.gems, ['ruby'], 'gemas invalidas descartadas');
  assert.equal(trItem.item.weaponStyle, 'sword_shield');

  // Runa de Absorcao ("Soak Circle") de Raide
  const soakOk = createSoakState(10, 10);
  stepSoakState(soakOk, RAID_CFG.soakHoldS + 0.1, 1.5);
  assert.equal(soakOk.status, 'absorbed');

  const soakFail = createSoakState(10, 10);
  stepSoakState(soakFail, RAID_CFG.soakDurationS + 1, 20);
  assert.equal(soakFail.status, 'exploded');

  // Versao e cache atualizados
  const cfg = read('../src/config.js');
  assert.match(cfg, /VERSION = 'v\d+\.\d+'/);
  const sw = read('../public/sw.js');
  assert.match(sw, /CACHE = 'reino-v\d+'/);
});
