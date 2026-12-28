import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { onlineGoal, soloGoal, titanWait, SELENE, VAREK } from '../src/meta/quest_path_calc.js'; import { MMO_QUESTS, questStatus } from '../src/meta/rpg_progression.js'; import { MMO_MOBS, REALM_ZONES, WORLD_BOSSES_MMO } from '../src/world/mobs_mmo_calc.js'; import { canTravelRealm } from '../src/world/realms_calc.js';
const cs = f => fs.readFileSync(new URL('../api/src/ReinoArcano.Api/World/' + f, import.meta.url), 'utf8'), wd = cs('WorldData.cs'), fr = cs('WorldData.Frost.cs');
// as mesmas tabelas do servidor, lidas do código dele
const quests = [...wd.matchAll(/new\("(\w+)", "[^"]+", "[^"]+", "([\w:]+)", (\d+), \d+, \d+([^\n]*?)\),?\n/g)].map(m => ({ id: m[1], mob: m[2], count: +m[3], minLv: +(m[4].match(/MinLv: (\d+)/)?.[1] || m[4].match(/, \d+, (\d+)$/)?.[1] || 1) }));
const camps = [...(wd + fr).matchAll(/new\("(\w+)", (-?\d+), (-?\d+), \d+, "(\w+)", \d+, \d+(, "[^"]+")?/g)].map(m => ({ id: m[1], x: +m[2], z: +m[3], mob: m[4], boss: m[5] || null })), mobs = [...(wd + fr).matchAll(/new\("(\w+)", "[^"]+", (\d+), \d+, \d+, [\d.]+, \d+, \d+, (?:true|false)/g)].map(m => ({ id: m[1], lv: +m[2] }));
const nodes = [...wd.matchAll(/new\((-?\d+), (-?\d+), "(\w+)"\)/g)].map(m => [+m[1], +m[2], m[3]]), cat = { camps, mobs, nodes, quests: Object.fromEntries(quests.map(q => [q.id, q])) }, ctx = o => ({ me: { x: 0, z: 14 }, lv: 20, titan: null, free: () => true, minute: 3, bossUp: () => true, ...o });
test('online: as 21 missões têm lugar e frase em todas as etapas', () => {
  assert.equal(quests.length, 21); assert.ok(camps.length >= 15 && nodes.length >= 26);
  for (const q of quests) for (const n of [-1, 0, q.count]) for (const lv of [1, 20]) for (const me of [{ x: 0, z: 14 }, { x: 300, z: 300 }, { x: -521, z: -407 }]) { const g = onlineGoal({ id: q.id, mob: q.mob, n, count: q.count }, cat, ctx({ lv, me })); assert.ok(g && Number.isFinite(g.x) && Number.isFinite(g.z) && g.text, `${q.id} ${n} ${lv}`); }
});
test('online: masmorra mostra a porta, minério mostra o minério e nunca o Capitão', () => {
  const go = (id, o) => { const q = cat.quests[id]; return onlineGoal({ id, mob: q.mob, n: 0, count: q.count }, cat, ctx(o)); };
  assert.equal(go('vozes').go, 'run:cripta'); assert.equal(go('fornalha').go, 'run:fornalha'); assert.equal(go('vozes', { me: { x: 200, z: 0 } }).go, undefined);
  const f = go('ferro', { free: () => false }); assert.ok(nodes.some(([x, z, k]) => k === 'ferro' && x === f.x && z === f.z)); assert.equal(go('tita', { titan: { x: 60, z: 175 } }).z, 175); assert.match(go('tita').text, /12 min/);
  for (const id of ['inverno', 'pontes', 'vigias', 'glacius']) { assert.equal(go(id).go, 'frost'); assert.ok(go(id).z < -440); assert.equal(go(id, { me: { x: -521, z: -407 } }).go, undefined); }
  assert.match(go('krag', { me: { x: 26, z: -230 }, bossUp: () => false }).text, /volta aqui/); assert.deepEqual([0, 14, 15, 44, 45, 59].map(titanWait), [15, 1, 30, 1, 30, 16]);
});
test('online: missão trancada por nível manda caçar, e no lugar certo para o nível', () => { const g = onlineGoal({ id: 'tita', mob: 'boss:mundial', n: -1, count: 1 }, cat, ctx({ lv: 8 })); const c = camps.find(k => k.x === g.x && k.z === g.z); assert.equal(c.mob, 'skeleton'); assert.notDeepEqual([g.x, g.z], [VAREK.x, VAREK.z]); });
const solo = (o = {}) => { const quests = { active: {}, done: [], ...o.quests }, lv = o.lv || 45; return soloGoal({ quests: MMO_QUESTS, status: q => questStatus(q, quests, lv, false), realm: o.realm || 'valdoria', lv, me: { x: 0, z: 14 }, zones: REALM_ZONES, bosses: WORLD_BOSSES_MMO, mobLv: id => MMO_MOBS[id].lv, realmName: id => id, canGo: id => canTravelRealm(id, lv, false) }); };
test('solo: as 12 missões têm caminho no nível em que abrem, em qualquer reino', () => {
  for (const q of MMO_QUESTS) for (const realm of ['valdoria', 'borealis', 'tarkan', 'abyss']) { const g = solo({ lv: q.reqLv, realm, quests: { active: { [q.id]: 0 } } }); assert.ok(g && g.text, q.id); const zone = REALM_ZONES.find(z => z.x === g.x && z.z === g.z && z.realm === realm) || WORLD_BOSSES_MMO.find(b => b.x === g.x && b.z === g.z && b.realm === realm); assert.ok(zone || g.x === SELENE.x && g.z === SELENE.z, `${q.id} em ${realm}: ${g.text}`); }
  const t = solo({ lv: 20, quests: { active: { q08_trolls: 0 } } }); assert.match(t.text, /Selene.*borealis/); const b = solo({ lv: 20, realm: 'borealis', quests: { active: { q08_trolls: 0 } } }); assert.ok(REALM_ZONES.some(z => z.x === b.x && z.realm === 'borealis' && ['troll', 'gargoyle'].includes(z.mobId)));
});
test('solo: pronta volta ao Capitão, nova chama, trancada manda caçar e no fim não sobra estrela', () => {
  assert.equal(solo({ quests: { active: { q01_wolves: 5 } } }).x, VAREK.x); assert.match(solo({ lv: 1 }).text, /nova/); const l = solo({ lv: 2, quests: { done: ['q01_wolves'] } }); assert.match(l.text, /nível 3/); assert.notEqual(l.x, VAREK.x); assert.equal(solo({ quests: { done: MMO_QUESTS.map(q => q.id) } }), null);
});

test('solo: chefe caído avisa que volta, e a estrela prefere o chefe que está de pé', () => {
  const go = (realm, down) => soloGoal({ quests: MMO_QUESTS, status: q => questStatus(q, { active: { q12_ignis: 1 }, done: [] }, 45, false), realm, lv: 45, me: { x: 0, z: 14 }, zones: [], bosses: WORLD_BOSSES_MMO, mobLv: () => 1, realmName: id => id, canGo: () => true, bossWait: id => (down.includes(id) ? 60 : 0) });
  assert.match(go('abyss', ['ignis']).text, /caiu há pouco/); assert.match(go('abyss', []).text, /Siga/); const k = go('valdoria', ['krag']); assert.match(k.text, /Siga/); assert.equal(k.x, -360);
});
