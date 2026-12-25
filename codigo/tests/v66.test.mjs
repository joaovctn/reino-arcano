import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { BOSS_MECHS, GUARD, HEAL, JOBS, LEAPS, MECH, MECHS, MECH_TEXT, PACK_JOBS, SHOT, LEAP_GAP, chaseMul, chasePoint, fromFront, inRing, leadPoint, nextJob, onCross, pickHurt, softArmor, softBonus } from '../src/enemies/tactics_calc.js';
import { MMO_MOBS, WORLD_BOSSES_MMO } from '../src/world/mobs_mmo_calc.js';
import { createMmoItem, mmoGearTotals } from '../src/meta/gear_mmo.js';
import { FIGHT_TIPS, HOW_NAME, fight, fightDealt, fightReport, fightTaken, onlineReport, resetFight, tickFight } from '../src/meta/fight_log.js';
const cs = fs.readFileSync(new URL('../api/src/ReinoArcano.Api/World/Tactics.cs', import.meta.url), 'utf8');

test('previsão: reta, curva e alcance máximo', () => {
  assert.deepEqual(leadPoint({ x: 0, z: 0 }, { x: 10, z: 0 }, 0, 5, 1), { x: 10, z: 5 });
  const a = leadPoint({ x: 0, z: 0 }, { x: 14, z: 0 }, 0, 9, .9, 1e9, 9 / 14); assert.ok(Math.abs(Math.hypot(a.x, a.z) - 14) < .01, 'quem corre em círculo continua no círculo');
  const m = leadPoint({ x: 0, z: 0 }, { x: 30, z: 0 }, 0, 0, 1, 12); assert.ok(Math.abs(m.x - 12) < 1e-9);
});
test('cerco: um atrás, os outros na frente de quem foge; parado, todos vão nele', () => {
  const t = { x: 0, z: 0 }; assert.deepEqual(chasePoint(3, t, 0, 1), { x: 0, z: 0 }); assert.ok(chasePoint(0, t, 0, 9).z < 3); assert.ok(chasePoint(3, t, 0, 9).z > 14); assert.ok(chasePoint(1, t, 0, 9).x * chasePoint(2, t, 0, 9).x < 0);
  assert.ok(chasePoint(3, t, 0, 60).z <= 16); assert.equal(chaseMul(20, 1), 1); assert.ok(chaseMul(20, 9) > 1.4 && chaseMul(2, 9) === 1);
});
test('todo salto avisa pelo menos 0,45 s antes e nenhuma espécie corpo a corpo ficou sem', () => { for (const [id, l] of Object.entries(LEAPS)) { assert.ok(MMO_MOBS[id], id); assert.ok(l.wind >= .45 && l.min < l.max && l.r < 4); } for (const id of Object.keys(MMO_MOBS)) assert.ok(LEAPS[id] || id === 'necro', id); });
test('funções: cada bando repõe a que falta, sem repetir', () => {
  assert.equal(nextJob('skeleton', []), 'escudeiro'); assert.equal(nextJob('skeleton', ['escudeiro', 'curandeiro']), 'atirador'); assert.equal(nextJob('goblin', ['atirador', 'curandeiro']), null); assert.equal(nextJob('wolf', []), null);
  for (const l of Object.values(PACK_JOBS)) for (const j of l) assert.ok(JOBS[j]);
});
test('escudo só vale de frente; cura vai no mais ferido', () => {
  assert.ok(fromFront({ x: 0, z: 0 }, 0, { x: 0, z: 5 })); assert.ok(!fromFront({ x: 0, z: 0 }, 0, { x: 0, z: -5 })); assert.ok(!fromFront({ x: 0, z: 0 }, 0, { x: 5, z: 0 })); assert.ok(fromFront({ x: 0, z: 0 }, Math.PI, { x: .1, z: -5 }));
  assert.equal(pickHurt([{ hp: 99, maxHp: 100 }]), null); assert.equal(pickHurt([{ hp: 50, maxHp: 100, n: 1 }, { hp: 60, maxHp: 1000, n: 2 }]).n, 2);
});
test('cada chefe do reino tem uma mecânica só dele, com texto', () => {
  const k = WORLD_BOSSES_MMO.map(b => BOSS_MECHS[b.id]); assert.equal(new Set(k).size, 5); for (const x of [...k, BOSS_MECHS.mundial]) assert.ok(MECHS[x] && MECH_TEXT[x] && FIGHT_TIPS[x === 'escudo' ? 'grito' : x], x);
});
test('dá para escapar correndo a 9 m/s de toda área de chefe', () => {
  const f = MECHS.fuga.zones[0]; assert.ok(f.r1 / 9 < f.fuse - .5); const a = MECHS.abrigo.zones[0]; assert.ok((a.r1 - a.r0) / 9 < a.fuse); for (const z of MECHS.chuva.zones) assert.ok(z.r1 / 9 < z.fuse - .5);
  const o = MECHS.ondas.zones; for (let i = 1; i < o.length; i++) { assert.equal(o[i].r0, o[i - 1].r1); assert.ok(o[i].at > o[i - 1].at); } assert.ok(inRing(10, o[1]) && !inRing(8, o[1]));
});
test('cruz: acerta no feixe, poupa entre dois, e quem anda junto escapa', () => { const s = 5 * Math.SQRT2 / 2 * 2; assert.ok(onCross(0, 10, 0)); assert.ok(!onCross(s, s, 0)); assert.ok(onCross(s, s, Math.PI / 4)); assert.ok(!onCross(0, 40, 0)); assert.ok(MECHS.cruz.spin * 10 < 9, 'a 10 m do centro o feixe é mais lento que o herói'); });

test('o servidor tem os mesmos números', () => {
  const nums = s => s.match(/-?\d*\.?\d+/g).map(Number);
  for (const [id, l] of Object.entries(LEAPS)) { const m = cs.match(new RegExp(`\\["${id}"\\] = new\\("(\\w+)", ([^)]*)\\)`)); if (!m) continue; assert.equal(m[1], l.kind); assert.deepEqual(nums(m[2]), [l.min, l.max, l.wind, l.air, l.cd, l.r, l.mul], id); }
  assert.ok((cs.match(/new\("(salto|investida)"/g) || []).length >= 10);
  const c = n => Number(cs.match(new RegExp(`\\b${n} = ([\\d.]+)`))[1]);
  assert.deepEqual([c('LeapGap'), c('HealCd'), c('HealCast'), c('HealR'), c('HealPct')], [LEAP_GAP, HEAL.cd, HEAL.cast, HEAL.range, HEAL.pct]);
  assert.deepEqual([c('GuardFront'), c('GuardBlock'), c('GuardArea'), c('GuardBack'), c('GuardBreak'), c('GuardStun')], [GUARD.front, GUARD.block, GUARD.area, GUARD.back, GUARD.breakPct, GUARD.stun]);
  assert.deepEqual([c('ShotCd'), c('MechFirst'), c('MechEvery'), c('MechFury'), c('ShieldDur'), c('ShieldPct'), c('ShieldMul'), c('ShieldR'), c('ShieldOpen')], [SHOT.cd, MECH.first, MECH.every, MECH.fury, MECHS.escudo.dur, MECHS.escudo.pct, MECHS.escudo.mul, MECHS.escudo.r, MECHS.escudo.open]);
  for (const k of ['fuga', 'abrigo', 'ondas']) { const z = [...cs.match(new RegExp(`\\["${k}"\\] = \\(([\\d.]+), \\[(.*?)\\]\\)`))[2].matchAll(/new\(([^)]*)\)/g)].map(m => nums(m[1])); assert.deepEqual(z, MECHS[k].zones.map(q => [q.at, q.r0, q.r1, q.fuse, q.mul]), k); }
});

const kit = (tier, rar, plus) => Object.fromEntries(['staff', 'armor', 'gloves', 'helm', 'boots', 'cloak', 'ring'].map(k => [k, createMmoItem(k, tier, rar, () => .5, plus, { weaponStyle: 'staff' })]));
test('conjunto completo ajuda sem virar invencibilidade, e item melhor sempre rende mais', () => {
  let last = 1; for (let t = 0; t < 6; t++) { const r = mmoGearTotals(kit(t, 2, 3)); assert.ok(r.dmgMul > last); last = r.dmgMul; assert.ok(r.dmgMul >= 1.4 && r.dmgMul < 2.4, `tier ${t}: ${r.dmgMul}`); assert.ok(r.armorMul >= .55); }
  const top = mmoGearTotals(kit(5, 5, 15)); assert.ok(top.dmgMul < 3.6 && top.armorMul >= .45); for (let p = 1; p <= 15; p++) assert.ok(mmoGearTotals(kit(3, 3, p)).dmgMul > mmoGearTotals(kit(3, 3, p - 1)).dmgMul);
  assert.ok(softBonus(.1) > .09); assert.equal(softBonus(-1), 0); assert.equal(softArmor(0), 1);
});

test('resumo da luta: soma, cura, últimos golpes e recomeço depois da pausa', () => {
  resetFight(); assert.equal(fightReport('dead', ''), null); fightDealt('basic_sword', 40); fightDealt('basic_sword', 10); fightDealt('fire', 30); tickFight(.1, 100, 100);
  fightTaken({ mmoName: 'Orc' }, 'salto', 30); tickFight(.1, 70, 100); tickFight(.1, 80, 100); for (let i = 0; i < 5; i++) fightTaken({ mmoName: 'Goblin' }, 'tiro', i + 1); tickFight(.1, 65, 100); fightTaken(null, '', 4);
  const r = fightReport('dead', 'x'); assert.equal(r.dealt, 80); assert.equal(r.taken, 49); assert.equal(r.healed, 10); assert.deepEqual(r.by[0], ['basic_sword', 50]); assert.deepEqual(r.from[0], ['Orc|salto', 30]); assert.equal(r.end.length, 4); assert.deepEqual(r.end[3], ['Perigo do mundo', '', 4]);
  fightDealt('a', 5); for (let i = 0; i < 100; i++) tickFight(.1, 50, 100); assert.equal(fight.cur, null, 'parou de lutar: a próxima conta começa do zero');
});
test('subir a vida máxima não conta como cura', () => { resetFight(); fightDealt('a', 1); tickFight(.1, 100, 100); tickFight(.1, 160, 160); assert.equal(fightReport('', '').healed, 0); });
test('resumo do servidor vira o mesmo formato', () => { const r = onlineReport(['fight', 'boss', 'Krag', 40, 9, 8, 7, [['a', 9]], [['b|', 8]], []]); assert.equal(r.name, 'Krag'); assert.equal(r.taken, 8); for (const k of Object.keys(FIGHT_TIPS)) if (k) assert.ok(HOW_NAME[k], k); });
