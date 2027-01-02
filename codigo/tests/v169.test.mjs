import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { durOf, durState, fixBill, fixText, forjaOn, matWhere, questMats, topRows, topShown, whereParts, whereText, wornState } from '../src/online/forja_calc.js';
import { THREAT_TIERS } from '../src/online/threat_calc.js';
import { EN2 } from '../src/ui/i18n_en2.js';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const W = 'api/src/ReinoArcano.Api/World/', data = read(W + 'WorldData.Forja.cs'), zone = read(W + 'Zone.Forja.cs'), main = read(W + 'Zone.cs');
// fight_hud.js puxa o three: os dois efeitos são lidos do texto
const EFFECTS = Object.fromEntries([...read('src/online/fight_hud.js').match(/EFFECTS = \{([\s\S]*?)\n\};/)[1].matchAll(/(\w+): \['([^']+)', '([^']+)', (\d)\]/g)].map(m => [m[1], [m[2], m[3], +m[4]]]));
const num = name => { const m = data.match(new RegExp(`\\b${name} = (-?[\\d.]+)`)); assert.ok(m, name); return +m[1]; };
// o catálogo "forja" refeito a partir do .cs: a tela não guarda número de regra, então o teste confere a LEITURA do que o servidor manda
const matDefs = [...data.matchAll(/new\("(\w+)", "([^"]+)", "([^"]+)", \[([^\]]*)\](?:, "(\w+)")?(?:, (?:Hint: )?"([^"]+)")?\)/g)].map(m => ({ id: m[1], name: m[2], icon: m[3], from: [...m[4].matchAll(/"(\w+)"/g)].map(x => x[1]), boss: m[5] || null, hint: m[6] || null }));
const fams = [...data.matchAll(/new\("(\w+)", "(\w+)", "(\w+)", "(\w+)", "(\w+)", "(nucleo_\w+)"(?:, "\w+")?\)/g)].map(m => ({ id: m[1], weapon: m[2], armor: m[3], main: m[4], second: m[5], core: m[6] })); // v170: três famílias ganharam um sétimo campo (material de terra de risco), conferido em tests/v170.test.mjs
const MOB = { orc: ['Orc Brutamontes', 12, 12, 'fronteira'], skeleton: ['Esqueleto Guerreiro', 8, 8, 'campos'], spider: ['Aranha Sombria', 10, 10, 'campos'], cursed_knight: ['Cavaleiro Amaldiçoado', 15, 15, 'fronteira'], necro: ['Necromante Sombrio', 16, 16, 'picos'], troll: ['Troll de Gelo', 18, 18, 'picos'], gargoyle: ['Gárgula de Basalto', 19, 19, 'picos'], drowned: ['Afogado da Capital', 21, 21, 'pantano'], bogtoad: ['Sapo do Lodo', 23, 23, 'pantano'], hag: ['Bruxa do Brejo', 25, 25, 'pantano'], kingsguard: ['Guarda Sem Rosto', 28, 28, 'pantano'], storm_wolf: ['Lobisomem da Tempestade', 36, 44, 'ceu'] };
const BOSS = { glacius: ['Glacius, Titã de Borealis', 20, 'picos'], morvane: ['Morvane, a Primeira Bruxa', 27, 'pantano'], azhurel: ['Azhurel, o que Engoliu o Céu', 112, 'ceu'] };
const src = Object.fromEntries(matDefs.map(m => [m.id, { from: m.from.map(s => [s, ...(MOB[s] || [s, 0, 0, null])]), boss: m.boss, bossName: BOSS[m.boss]?.[0] ?? null, bossLv: BOSS[m.boss]?.[1] ?? 0, bossAt: BOSS[m.boss]?.[2] ?? null, hint: m.hint, risk: false }]));
const ITEM = (id, slot, lv, price) => ({ id, name: id, icon: '⚔️', slot, lv, rar: 4, price, atk: 1, def: 1, hp: 1 });
const lvOf = { troll: 16, meianoite: 25, real: 27, tempestade: 36, ceu_partido: 52, alturas: 68, fome_lua: 75, cinzas: 84, ultimo_ceu: 100 };
const items = {}; for (const f of fams) { items[f.weapon] = ITEM(f.weapon, 'Weapon', lvOf[f.id], 5600); items[f.armor] = ITEM(f.armor, 'Armor', lvOf[f.id] + (f.id === 'troll' ? 1 : 0), 5400); }
const cat = {
  forja: { main: num('TopMain'), second: num('TopSecond'), core: num('TopCore'), minLv: num('TopMinLv'), chance: num('MatChance'), loot: num('TopLootMats'), fams, src, dur: { max: num('DurMax'), death: num('DurDeath'), low: num('DurLow'), freeLv: num('DurFreeLv'), brokenK: num('DurBrokenK'), topStep: num('DurTopStep') } },
  mats: { ferro: { name: 'minério', icon: '🪨' }, ...Object.fromEntries(matDefs.map(m => [m.id, { name: m.name, icon: m.icon }])) }, items,
  recipes: [{ id: 'pedra', cost: { ferro: 6 }, gold: 40, item: null, top: false }, ...fams.flatMap(f => [f.weapon, f.armor].map(id => ({ id, item: id, top: true, gold: items[id].price / 2, cost: { [f.main]: num('TopMain'), [f.second]: num('TopSecond'), [f.core]: num('TopCore') } })))],
  regions: [{ id: 'campos', name: 'Campos de Valdória' }, { id: 'fronteira', name: 'Fronteira Sombria' }, { id: 'picos', name: 'Picos Gelados' }, { id: 'pantano', name: 'Pântano Sombrio' }, { id: 'ceu', name: 'Ilhas do Céu Partido' }],
  threat: { gray: -9, green: -5, orange: 3, red: 6, mul: [.1, .32, .49, .66, .83, 1, 1, 1, 1, 1, 1, 1, 1.1, 1.15, 1.2, 1.3] },
};

test('v169: o .cs tem a forma que o teste refez, e o servidor manda o que a tela lê', () => {
  assert.equal(matDefs.length, 14); assert.equal(fams.length, 9); assert.equal(cat.recipes.filter(r => r.top).length, 18); assert.equal(matDefs.filter(m => m.boss).length, 5);
  assert.deepEqual([cat.forja.main, cat.forja.second, cat.forja.core, cat.forja.minLv, cat.forja.chance], [60, 20, 1, 16, .3]); assert.deepEqual([cat.forja.dur.max, cat.forja.dur.death, cat.forja.dur.low, cat.forja.dur.freeLv, cat.forja.dur.brokenK], [1000, 100, 250, 10, .5]);
  assert.match(data, /main = TopMain, second = TopSecond, core = TopCore, minLv = TopMinLv, chance = MatChance, loot = TopLootMats,/); assert.match(data, /fams = TopFams\.Select\(f => new \{ f\.Id, f\.Weapon, f\.Armor, f\.Main, f\.Second, f\.Core(?:, f\.Risk)? \}\)/);
  assert.match(data, /dur = new \{ max = DurMax, death = DurDeath, low = DurLow, freeLv = DurFreeLv, brokenK = DurBrokenK, rate = RepairRate, topStep = DurTopStep \}/);
  assert.match(data, /from = m\.From\.Select\(s => new object\?\[\] \{ s, MobById\[s\]\.Name, LvOfMob\(s\)\[0\], LvOfMob\(s\)\[1\], RegionOfMob\(s\) \}\), boss = m\.Boss, bossName = .*bossLv = .*bossAt = .*hint = m\.Hint, risk = m\.Risk/);
  assert.match(main, /forja = Data\.ForjaCatalog\(\)/); assert.match(main, /r\.Pts, r\.Top \}\)/); assert.match(main, /dur = c\.Eq\.Values\.Concat\(c\.Bag\)\.Where\(b => b\.Wear > 0\)\.ToDictionary\(b => b\.Uid, DurPct\), fix = RepairBill\(c\)/);
  assert.match(main, /Item = Data\.IsTop\(q\.Item\) \? null : q\.Item, mats = Data\.QuestBundle\(q\.Item\) is \{ \} qb \? new object\[\] \{ qb\.Mat, qb\.N \} : null/);
  assert.match(zone, /return \[gold, n, mats\];/); assert.match(zone, /p\.Say\("dur", "broke", b\.Id, 0\)/); assert.match(zone, /p\.Say\("dur", "low", b\.Id, DurPct\(b\)\)/); assert.match(zone, /p\.Say\("repair", done, spent, skip\)/);
  // os ganchos das partes 5 e 6 estão onde a spec pediu
  assert.match(zone, /private int AddMat\(Player p, string k, int n(?:, bool field = false)?\)/); assert.match(zone, /public double DurK\(Player p, BagItem b\) => MatchOf\(p\) is not null \? 1 : Data\.DurK\(b\);/);
  const all = ['Zone.Craft.cs', 'Zone.Hunt.cs', 'Zone.Rift.cs', 'Zone.Events.cs', 'Zone.Wild.cs', 'Enchants.cs', 'Zone.Social.cs', 'Zone.Notes.cs', 'Zone.cs'].map(f => read(W + f)).join('\n'); assert.equal((all.match(/\.Mats\[[^\]]+\] = [^;]*\+/g) || []).filter(l => !/c\.Mats\[a\]|box\.Mats/.test(l)).length, 0, 'material entrando na mochila fora de AddMat');
});
test('v169: o aviso de equipamento gasto usa a fileira de efeitos que já existe (nada novo sobre a tela)', () => {
  assert.ok(EFFECTS.gasto && EFFECTS.quebrado); assert.equal(EFFECTS.gasto[2], 0); assert.equal(EFFECTS.quebrado[2], 0); assert.match(read(W + 'Zone.Group.cs'), /if \(DurFlag\(p\) is \{ \} worn\) now\.Add\(\(worn, AuraEnd, 0\)\);/);
  assert.match(zone, /return worst <= 0 \? "quebrado" : worst < Data\.DurLow \? "gasto" : null;/);
});
test('v169: durabilidade lida da ficha — só as gastas vêm; abaixo de 25% avisa; 0 é quebrada', () => {
  const me = { eq: { Weapon: ['u1', 'arma_gelo'], Armor: ['u2', 'couraca_troll'], Cloak: ['u3', 'x'] }, bag: [['u4', 'x']], dur: { u1: 24, u2: 0, u4: 3 } };
  assert.equal(durOf(me, 'u1'), 24); assert.equal(durOf(me, 'u3'), 100); assert.equal(durOf({}, 'zz'), 100);
  assert.equal(durState(100, cat), 'ok'); assert.equal(durState(25, cat), 'ok'); assert.equal(durState(24, cat), 'low'); assert.equal(durState(1, cat), 'low'); assert.equal(durState(0, cat), 'broke');
  assert.deepEqual(wornState(me, cat), { low: 1, broke: 1, worst: 0 }); assert.deepEqual(wornState({ eq: {}, dur: { u4: 3 } }, cat), { low: 0, broke: 0, worst: 100 }); // peça gasta na mochila não acende o aviso
  assert.deepEqual(wornState({ eq: { Weapon: ['u1'] }, dur: { u1: 60 } }, cat), { low: 0, broke: 0, worst: 60 });
});
test('v169: a conta do conserto vem pronta do servidor e o botão diz o custo inteiro', () => {
  const me = { gold: 500, mats: { lodo: 2 }, fix: [336, 3, { lodo: 3 }] }, b = fixBill(me, cat);
  assert.equal(b.gold, 336); assert.equal(b.n, 3); assert.equal(fixText(b), '336 🪙 + 3 🌱'); assert.equal(b.ok, false); assert.equal(b.poor, false); assert.deepEqual(b.lack.map(m => [m.id, m.n - m.have]), [['lodo', 1]]);
  assert.equal(fixBill({ ...me, mats: { lodo: 3 } }, cat).ok, true); const p = fixBill({ ...me, gold: 335, mats: { lodo: 9 } }, cat); assert.equal(p.ok, false); assert.equal(p.poor, true);
  const none = fixBill({ gold: 10, mats: {} }, cat); assert.equal(none.n, 0); assert.equal(none.ok, false); assert.equal(fixText(fixBill({ gold: 10, fix: [37, 3, {}] }, cat)), '37 🪙');
});
test('v169: receita de topo — o que falta, de quanto, e se dá para fazer', () => {
  assert.equal(forjaOn(cat), true); assert.equal(forjaOn({}), false); assert.deepEqual(topRows({ lv: 20 }, {}), []);
  const me = { lv: 27, gold: 3000, mats: { lodo: 48, gelo: 20 } }, rows = topRows(me, cat); assert.equal(rows.length, 18); assert.deepEqual(rows.map(r => r.item.lv), [...rows.map(r => r.item.lv)].sort((a, b) => a - b)); // por nível
  const r = rows.find(x => x.id === 'lamina_vazia'); assert.equal(r.fam, 'real'); assert.equal(r.gold, 2800); assert.equal(r.poor, false); assert.equal(r.ok, false); assert.equal(r.lacks, 2); assert.equal(r.far, false);
  assert.deepEqual(r.cost.map(c => [c.id, c.need, c.have, c.miss, c.core]), [['lodo', 60, 48, 12, false], ['gelo', 20, 20, 0, false], ['nucleo_morvane', 1, 0, 1, true]]); // o núcleo por último
  const full = topRows({ lv: 27, gold: 2800, mats: { lodo: 60, gelo: 20, nucleo_morvane: 1 } }, cat).find(x => x.id === 'lamina_vazia'); assert.equal(full.ok, true); assert.equal(full.lacks, 0);
  const poor = topRows({ lv: 27, gold: 2799, mats: { lodo: 60, gelo: 20, nucleo_morvane: 1 } }, cat).find(x => x.id === 'lamina_vazia'); assert.equal(poor.ok, false); assert.equal(poor.poor, true);
  assert.equal(rows.find(x => x.id === 'arma_tempestade').far, true);
  // o que cabe na tela: as duas faixas de baixo e a próxima de cima (arma e couraça de cada)
  assert.deepEqual(topShown(rows, 27, false).map(x => x.id), ['arma_meianoite', 'couraca_meianoite', 'lamina_vazia', 'couraca_real', 'arma_tempestade', 'couraca_tempestade']);
  assert.deepEqual(topShown(rows, 5, false).map(x => x.id), ['arma_gelo']); assert.equal(topShown(rows, 100, false).length, 6); assert.equal(topShown(rows, 27, true).length, 18);
});
test('v169: "onde conseguir" — nome do monstro, nível, região e a cor de perigo para o MEU nível', () => {
  const w = matWhere('gelo', cat, 16); assert.deepEqual(w.map(x => x.name), ['Necromante Sombrio', 'Troll de Gelo', 'Gárgula de Basalto']); assert.ok(w.every(x => x.region === 'Picos Gelados' && !x.boss));
  assert.equal(w[0].color, THREAT_TIERS[2].color); assert.equal(w[2].color, THREAT_TIERS[3].color); assert.equal(matWhere('gelo', cat, 40)[0].color, THREAT_TIERS[0].color); // no nível, perigoso, cinza
  assert.equal(whereText(w[1]), '◆ Troll de Gelo · nível 18 · Picos Gelados'); assert.equal(whereText(matWhere('pelo', cat, 36)[0]), '◆ Lobisomem da Tempestade · níveis 36–44 · Ilhas do Céu Partido');
  const e = matWhere('estilhaco', cat, 12); assert.deepEqual(e.map(x => x.region), ['Campos de Valdória', 'Campos de Valdória', 'Fronteira Sombria', 'Fronteira Sombria']);
  const c = matWhere('nucleo_morvane', cat, 20); assert.equal(c.length, 1); assert.equal(c[0].boss, true); assert.equal(whereText(c[0]), '☠ Chefe: Morvane, a Primeira Bruxa · nível 27 · Pântano Sombrio');
  // sem acampamento fixo: vale o texto do servidor (noite e chefe mundial)
  const n = matWhere('breu', cat, 30); assert.equal(n.length, 3); assert.deepEqual(whereParts(n[0]), ['◆', 'night_stalker', 'no seu nível', 'À noite, em qualquer lugar do mundo aberto']);
  const t = matWhere('nucleo_tita', cat, 30); assert.equal(t[0].boss, true); assert.match(whereText(t[0]), /^★ Astério, o Titã de Ferro: o chefe mundial/); assert.deepEqual(matWhere('ferro', cat, 5), []); assert.deepEqual(matWhere('nada', cat, 5), []);
  for (const f of fams) for (const k of [f.main, f.second, f.core]) assert.ok(matWhere(k, cat, 30).length > 0, k); // nenhuma receita pede coisa sem "onde"
});
test('v169: missão que dava peça de topo mostra o fardo de material', () => {
  assert.equal(questMats({ mats: ['gelo', 20] }, cat), '20 🧊 gelo eterno'); assert.equal(questMats({ item: 'veu_brejo' }, cat), ''); assert.equal(questMats({ mats: ['nada', 3] }, cat), ''); assert.equal(questMats(null, cat), '');
});
test('v169: a tela está ligada — Forja no menu, eventos tratados, textos traduzidos', () => {
  const realm = read('src/online/realm.js'), world = read('src/online/world.js'), forja = read('src/online/forja.js'), css = read('src/style.css');
  assert.match(realm, /add\('⚒️ Forja', openOnlineForge\)/); assert.match(realm, /if \(forjaHead\(b\)\) return;/); assert.match(realm, /giftMats\(b, what => \{ act\('gift', acc, what\); closePanel\(\); \}\);/);
  assert.match(world, /k === 'dur'\) durEvent\(a, b, c\); else if \(k === 'repair'\) repairEvent\(a, b, c\);/); assert.match(forja, /act\('repair'\)/); assert.match(forja, /act\('craft', r\.id\)/);
  assert.equal((forja.match(/act\('repair'/g) || []).length, 1); assert.ok(!/act\('repair', /.test(forja), 'o conserto não leva argumento: o servidor decide tudo');
  assert.match(read('src/online/trade.js'), /cat\.recipes\.filter\(r => !r\.top && /); for (const k of ['.fj-fix', '.fj-rec', '.fj-chips', '.fj-where', '.it>.it-dur', 'small.it-dur.broke']) assert.ok(css.includes(k), k);
  for (const m of matDefs) { assert.ok(EN2[m.name], m.name); if (m.hint) assert.ok(EN2[m.hint], m.hint); }
  for (const t of ['Falta ouro ou material para o conserto.', 'Nada para consertar.', 'O ferreiro fica na praça de Valdória.', EFFECTS.gasto[1], EFFECTS.quebrado[1], 'Consertar tudo', 'Receitas de topo', '📍 Onde conseguir']) assert.ok(EN2[t], t);
  for (const m of zone.matchAll(/p\.Say\("msg", (?:skip > 0 \? )?"([^"]+)"(?: : "([^"]+)")?\)/g)) for (const t of [m[1], m[2]].filter(Boolean)) assert.ok(EN2[t], t);
});
