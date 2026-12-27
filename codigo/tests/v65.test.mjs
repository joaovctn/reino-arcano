// v65: árvore de técnicas, efeitos que valem, chefes, dano por nível
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { CLASS_TREE, MASTER_COST, canMaster, canPassive, canPath, cleanTree, evolved, freePoints, levelPower, masterLv, passiveBonuses, skillLocked, spentPoints } from '../src/meta/skill_tree.js';
import { BOSS_CC_REST, BOSS_STUN, applyFx, bossGuard, dealtMul, fxIcons, takenMul, tickFx } from '../src/enemies/status_calc.js';
import { HERO_CLASSES, classSkillMul } from '../src/meta/classes_calc.js'; import { classEvolutionFor, CLASS_EVOLUTIONS } from '../src/meta/rpg_progression.js';
import { MMO_MOBS, WORLD_BOSSES_MMO, mobStatsForSpecies } from '../src/world/mobs_mmo_calc.js'; import { sweepDist } from '../src/magic/targeting.js'; import { healFor } from '../src/magic/heal.js';
const src = p => readFileSync(new URL('../src/' + p, import.meta.url), 'utf8'), cs = readFileSync(new URL('../api/src/ReinoArcano.Api/World/WorldData.cs', import.meta.url), 'utf8');
const T = () => cleanTree('warrior', {});

test('toda técnica das três classes está na árvore, com dois caminhos e forma mestre', () => {
  for (const c of HERO_CLASSES.filter(c => c.id !== 'mage')) {
    const ids = [...c.skills, ...c.buyableSkills, c.supreme, c.supreme2].map(s => s.id); assert.deepEqual(Object.keys(CLASS_TREE[c.id].skills).sort(), [...ids].sort());
    for (const s of Object.values(CLASS_TREE[c.id].skills)) for (const k of ['a', 'b', 'm']) assert.ok(s[k].name && s[k].text);
    assert.equal(CLASS_TREE[c.id].passives.length, 4);
    assert.ok(c.skills.some(s => CLASS_TREE[c.id].skills[s.id].lv === 1), 'começa com uma técnica'); assert.ok(c.skills.every(s => CLASS_TREE[c.id].skills[s.id].lv <= 9));
  }
});
test('solo e online abrem as técnicas no mesmo nível e chamam os caminhos pelo mesmo nome', () => {
  for (const c of Object.values(CLASS_TREE)) for (const [id, s] of Object.entries(c.skills)) {
    const m = cs.match(new RegExp(`\\["${id}"\\] = (\\d+)`)); if (s.lv > 1) assert.equal(+m[1], s.lv, id); else assert.ok(!m, id);
    for (const k of ['a', 'b']) assert.ok(cs.includes(`new("${id}", "${k}", "${s[k].name}"`), `${id} ${k}`); assert.ok(cs.includes(`new("${id}", "${s.m.name}"`), `${id} mestre`);
  }
});
test('dano cresce a cada nível, e cresce mais no fim', () => {
  assert.equal(levelPower(1), 1); for (let l = 2; l <= 60; l++) assert.ok(levelPower(l) > levelPower(l - 1));
  assert.ok(levelPower(20) > 1.7 && levelPower(44) > 3); assert.ok(levelPower(41) - levelPower(40) > levelPower(2) - levelPower(1)); assert.equal(levelPower(undefined), 1);
});
test('pontos: um por nível, nunca negativos, e comprar gasta', () => {
  const t = T(); assert.equal(freePoints(t, 1), 0); assert.equal(freePoints(t, 20), 19);
  assert.ok(!canPath('warrior', 'heavy_cleave', 'a', 2, t)); assert.ok(canPath('warrior', 'heavy_cleave', 'a', 3, t)); t.path.heavy_cleave = 'a'; assert.equal(freePoints(t, 3), 1);
  assert.ok(canPath('warrior', 'heavy_cleave', 'b', 3, t), 'trocar de caminho não pede ponto novo'); assert.ok(!canPath('warrior', 'heavy_cleave', 'a', 3, t));
  assert.ok(!canMaster('warrior', 'heavy_cleave', masterLv(1) - 1, t)); assert.ok(canMaster('warrior', 'heavy_cleave', masterLv(1), t)); assert.ok(!canMaster('warrior', 'whirlwind', 40, t), 'sem caminho não há forma mestre');
  t.master.push('heavy_cleave'); assert.equal(spentPoints(t), 1 + MASTER_COST); assert.ok(canPassive('warrior', 'pele', 8, t)); assert.ok(!canPassive('warrior', 'olho', 40, t), 'passiva de outra classe');
});
test('dá para completar a árvore antes do nível 40', () => { for (const c of Object.values(CLASS_TREE)) assert.ok(Object.keys(c.skills).length * (1 + MASTER_COST) + c.passives.length * 3 <= 39); });
test('dado gravado estragado não vira poder', () => {
  const t = cleanTree('archer', { path: { rapid_shot: 'z', arrow_rain: 'b', heavy_cleave: 'a', __proto__: 'a' }, master: ['arrow_rain', 'arrow_rain', 'rapid_shot', 7], pas: { olho: 99, corda: -4, x: 2, aljava: 'dois' } });
  assert.deepEqual(t.path, { arrow_rain: 'b' }); assert.deepEqual(t.master, ['arrow_rain']); assert.deepEqual(t.pas, { olho: 3 }); assert.deepEqual(cleanTree('archer', null), { path: {}, master: [], pas: {}, grand: false });
});
test('técnica trancada por nível; quem já jogava continua com todas', () => {
  assert.ok(skillLocked('dark_mage', 'shadow_nova', 8, cleanTree('dark_mage', {}))); assert.ok(!skillLocked('dark_mage', 'shadow_nova', 9, cleanTree('dark_mage', {}))); assert.ok(!skillLocked('dark_mage', 'shadow_nova', 1, cleanTree('dark_mage', { grand: true })));
});
test('caminho, maestria e passivas mudam os números da técnica', () => {
  const t = cleanTree('warrior', { path: { heavy_cleave: 'a', heroic_charge: 'b' }, pas: { folego: 3, braco: 3 } }), z = evolved('warrior', 'heavy_cleave', T(), 0);
  assert.deepEqual([z.dmgMul, z.cdMul, z.costMul], [1, 1, 1]); const a = evolved('warrior', 'heavy_cleave', t, 5); assert.ok(a.dmgMul > 1.45 && a.dmgMul < 1.8); assert.ok(evolved('warrior', 'heroic_charge', t, 0).cdMul < .6);
  assert.ok(passiveBonuses(t).dmgMul > 1.1 && passiveBonuses(null).dmgMul === 1);
});

const mob = (o = {}) => ({ alive: true, hp: 100, maxHp: 100, stun: 0, frozen: 0, ...o });
test('veneno tira vida uma vez por segundo, pelo tempo certo, e acaba', () => {
  const e = mob(); let sum = 0, n = 0; assert.ok(applyFx(e, 'poison', 10)); assert.ok(!applyFx(e, 'poison', 4), 'renovar não é novidade'); assert.equal(e.poisonD, 5, 'veneno mais fraco não rebaixa o mais forte');
  for (let t = 0; t < 8; t += .05) tickFx(e, .05, (id, d) => { assert.equal(id, 'poison'); sum += d; n++; }); assert.ok(n >= 4 && n <= 5); assert.equal(sum, n * 5); assert.equal(e.poisonT, 0);
});
test('maldição, fraqueza e exposição mudam o dano, e o frio passa', () => {
  const e = mob(); assert.equal(takenMul(e) * dealtMul(e), 1); applyFx(e, 'curse'); assert.ok(takenMul(e) > 1 && dealtMul(e) < 1); applyFx(e, 'expose'); assert.ok(takenMul(e) > 1.3); applyFx(e, 'weak'); assert.ok(dealtMul(e) < .65);
  e.chill = 1; tickFx(e, 1, () => {}); assert.ok(e.chill < 1 && e.chill > 0); for (let i = 0; i < 10; i++) tickFx(e, 1, () => {}); assert.equal(e.chill, 0); assert.equal(takenMul(e) * dealtMul(e), 1);
  assert.equal(applyFx({ alive: false }, 'curse'), false); assert.equal(applyFx(e, 'nada'), false);
});
test('chefe cai em um atordoamento curto e depois resiste; monstro comum não', () => {
  const b = mob({ huge: true, stun: 5 }); assert.equal(bossGuard(b, .1), ''); assert.ok(b.stun <= BOSS_STUN); for (let t = 0; t < 1; t += .1) { b.stun = 5; bossGuard(b, .1); } b.stun = 5; assert.equal(bossGuard(b, .1), 'resist'); assert.equal(b.stun, 0);
  b.stun = 0; for (let t = 0; t < BOSS_CC_REST; t += .1) bossGuard(b, .1); b.stun = 5; assert.equal(bossGuard(b, .1), ''); assert.ok(b.stun > 0, 'passado o descanso, aceita de novo');
  const m = mob({ stun: 5 }); bossGuard(m, .1); assert.equal(m.stun, 5);
});
test('ícones mostram o que está valendo, no solo e no online', () => { assert.equal(fxIcons(mob()), ''); assert.ok(fxIcons(mob({ poisonT: 2, curseT: 1 })).includes('☠️')); assert.ok(fxIcons({ online: true, fx: 2 | 64 }).includes('🎯')); });
test('projétil rápido não pula por cima do alvo', () => { assert.ok(sweepDist(0, 0, -1.1, 0, 1.1, 0) < .01); assert.ok(Math.abs(sweepDist(0, 3, -1, 0, 1, 0) - 3) < 1e-9); assert.equal(sweepDist(3, 4, 0, 0, 0, 0), 5); });
test('Despertar enche pela força do golpe, não pelo número: não fica ligado o tempo todo no nível alto', () => { assert.ok(src('magic/power.js').includes('dmg / (mods.dmg || 1)')); assert.ok(src('enemies/enemies.js').indexOf('addFury(') < src('enemies/enemies.js').indexOf('levelPower(lvl.level); //')); });
test('curas acompanham a vida', () => { assert.equal(healFor(100), 40); assert.equal(healFor(1000), 280); });

test('monstros: vida e dano sobem com o nível; chefe dá luta longa sem virar fábrica de experiência', () => {
  const all = Object.values(MMO_MOBS).sort((a, b) => a.lv - b.lv); for (let i = 1; i < all.length; i++) { assert.ok(all[i].hp > all[i - 1].hp, all[i].id); assert.ok(all[i].dmg > all[i - 1].dmg, all[i].id); }
  for (const b of WORLD_BOSSES_MMO) { const s = mobStatsForSpecies(b.species, b.hpMul, b.xpMul), base = MMO_MOBS[b.species]; assert.ok(s.hp >= base.hp * 8); assert.ok(s.xp <= base.xp * 15); }
});
test('evolução de classe tem nome da classe do herói', () => {
  const seen = new Set(); for (const h of ['mage', 'warrior', 'archer', 'dark_mage']) for (const c of CLASS_EVOLUTIONS) { const x = classEvolutionFor(c.id, h); assert.equal(x.id, c.id); assert.deepEqual(x.bonus, c.bonus); assert.ok(!seen.has(h + x.name)); seen.add(h + x.name); if (h !== 'mage') assert.ok(!/mágico|Arquimago/.test(x.name + x.desc), x.name); }
});
test('fiação: um crítico só, dano por nível num lugar só, e nada de meta.xp (campo que nunca existiu)', () => {
  const k = src('magic/class_skills.js'), en = src('enemies/enemies.js'); assert.ok(!/meta\.xp\b/.test(k)); assert.ok(!k.includes('calcClassSkillDamage(')); assert.equal(en.match(/levelPower\(lvl\.level\); \/\//g)?.length, 1); assert.ok(en.includes('classCritExtra()'));
  assert.ok(!/e\.hp -= [^;]*dt/.test(src('magic/spells.js')), 'nenhuma magia tira vida por fora da conta'); assert.ok(!/\/\/[^\n]*e\.chill = 0/.test(src('magic/spells.js')), 'zerar o frio não pode estar em comentário');
  assert.ok(!/camera\.position\.y/.test(en.slice(en.indexOf('function shoot('), en.indexOf('function updateShots('))), 'tiro mira no herói, não na câmera');
  for (const id of ['heavy_cleave', 'shadow_nova', 'arrow_rain']) assert.ok(classSkillMul(id) > 1);
});
