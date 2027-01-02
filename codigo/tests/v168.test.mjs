import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mstBar, mstCards, mstChoices, mstLevel, mstMerge, mstNext, mstOn, mstOwned, mstPending, mstTune, mstUpText } from '../src/online/maestria_calc.js';
import { ARMS, ARM_IDS } from '../src/meta/arms_calc.js';
import { HERO_CLASSES, allSkills } from '../src/meta/classes_calc.js';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const W = 'api/src/ReinoArcano.Api/World/', data = read(W + 'WorldData.Maestria.cs'), zone = read(W + 'Zone.Maestria.cs');
const num = name => { const m = data.match(new RegExp(`\\b${name} = (-?[\\d.]+)`)); assert.ok(m, name); return +m[1]; };
const block = name => { const i = data.indexOf(name); assert.ok(i > 0, name); const j = data.slice(i + 1).search(/\n {4}(public|private) /); return data.slice(i, j < 0 ? data.length : i + 1 + j); }; // da declaração até a próxima
// o catálogo que o servidor manda, refeito a partir do .cs (Data.MstCatalog): a tela não guarda número nenhum, então o teste confere a LEITURA
const marks = name => [...block(name).matchAll(/new\((\d+), "(\w+)", ([\d.]+), "([^"]+)"\)/g)].map(m => ({ at: +m[1], key: m[2], v: +m[3], text: m[4] }));
const mods = Object.fromEntries([...block('MstMods = new MstMod[]').matchAll(/new\("(\w+)", "([^"]+)", "([^"]+)"([^)]*)\)/g)].map(m => {
  const rest = m[4], pos = rest.split(',').map(s => s.trim()).filter(s => s && !s.includes(':')).map(Number), named = k => { const r = rest.match(new RegExp(`\\b${k}: (-?[\\d.]+)`)); return r ? +r[1] : null; };
  return [m[1], { name: m[2], text: m[3], cd: named('Cd') ?? pos[1] ?? 1, cost: named('Cost') ?? 1, buffT: named('BuffT') ?? 0, mult: pos[0] ?? 1 }];
}));
const vars = {}; for (const m of block('MstVars =').matchAll(/new\("(\w+)", (\d+), "(\w+)", "(\w+)", "(\w+)"\)/g)) (vars[m[1]] ||= []).push({ at: +m[2], skill: m[3], a: m[4], b: m[5] });
const max = num('MstMax'), per = num('MstPer'), killM = data.match(/MstKill = \[([\d, ]+)\]/), choiceM = data.match(/MstChoiceAt = \[([\d, ]+)\]/);
const cat = { mst: { max, total: Array.from({ length: max }, (_, i) => per * (i + 1) * i / 2), kill: killM[1].split(',').map(Number), boss: num('MstBoss'), prey: num('MstPrey'), arena: num('MstArenaWin'), swap: num('MstSwap'), armor: data.match(/MstArmor = "(\w+)"/)[1], armorMin: num('MstArmorMin'), choiceAt: choiceM[1].split(',').map(Number), marks: marks('MstMarks ='), armorMarks: marks('MstArmorMarks ='), mods, vars } };
const T = lv => cat.mst.total[lv - 1];

test('v168: o catálogo refeito do .cs tem a forma que o servidor manda', () => {
  assert.match(data, /public static int MstTotal\(int lv\) => MstPer \* lv \* \(lv - 1\) \/ 2;/); assert.equal(max, 50); assert.equal(T(1), 0); assert.equal(T(10), 9900); assert.equal(T(50), 269500);
  assert.match(data, /max = MstMax, total = Enumerable\.Range\(1, MstMax\)\.Select\(MstTotal\), kill = MstKill, boss = MstBoss, prey = MstPrey, arena = MstArenaWin, swap = MstSwap, armor = MstArmor, armorMin = MstArmorMin, choiceAt = MstChoiceAt,/);
  assert.match(data, /mods = MstMods\.Values\.ToDictionary\(m => m\.Id, m => new \{ name = m\.Name, text = m\.Text, cd = m\.Cd, cost = m\.Cost, buffT = m\.BuffT \}\)/); assert.match(data, /new \{ at = v\.At, skill = v\.Skill, a = v\.A, b = v\.B \}/);
  const z = read(W + 'Zone.cs'); assert.match(z, /mst = Data\.MstCatalog\(\)/); assert.match(z, /mst = new \{ xp = c\.Mst, pick = c\.MstPick \}/);
  assert.equal(Object.keys(mods).length, 12); assert.equal(cat.mst.marks.length, 7); assert.equal(cat.mst.armorMarks.length, 5); assert.deepEqual(cat.mst.kill, [0, 3, 10, 13, 16]); assert.deepEqual(cat.mst.choiceAt, [15, 30, 45]);
  assert.equal(mods.peso.cd, 1.2); assert.equal(mods.peso.mult, 1.2); assert.equal(mods.cadencia.cd, .85); assert.equal(mods.gana.cost, 1.3); assert.equal(mods.gana.cd, .88); assert.equal(mods.poupa.cost, .7); assert.equal(mods.longo.buffT, 1); assert.equal(mods.curto.buffT, -1); assert.equal(mods.lento.cd, 1);
});
test('v168: todo tipo de arma do jogo tem as três escolhas, e toda técnica citada existe na classe dona da arma', () => {
  assert.deepEqual(Object.keys(vars).sort(), [...ARM_IDS].sort()); assert.equal(ARM_IDS.length, 20);
  const spells = read('src/magic/spells.js'); assert.match(read('src/online/maestria.js'), /online\.me\?\.cls === 'mage' \? SPELL\[id\] : null/); // o Mago lê o nome em SPELL, como a árvore de habilidades
  for (const [cls, arms] of Object.entries(ARMS)) for (const a of arms) {
    assert.deepEqual(vars[a.id].map(v => v.at), cat.mst.choiceAt, a.id); const c = HERO_CLASSES.find(x => x.id === cls), own = new Set([c.basicAttack, ...allSkills(c)].filter(Boolean).map(s => s.id));
    for (const v of vars[a.id]) { assert.ok(cls === 'mage' ? new RegExp(`\\{ id: '${v.skill}', icon: '[^']+', name: '[^']+'`).test(spells) : own.has(v.skill), `${a.id}: ${v.skill} tem nome na tela`); assert.ok(mods[v.a] && mods[v.b] && v.a !== v.b, `${a.id}:${v.at}`); }
  }
});
test('v168: nível, barra e próximo marco saem da tabela do servidor', () => {
  assert.equal(mstOn(cat), true); assert.equal(mstOn({}), false); assert.equal(mstOn(null), false); assert.equal(mstLevel(5000, {}), 1); // servidor antigo: a tela nem abre
  for (const [pts, lv] of [[0, 1], [undefined, 1], [219, 1], [220, 2], [9899, 9], [9900, 10], [269499, 49], [269500, 50], [9e9, 50]]) assert.equal(mstLevel(pts, cat), lv, `pontos ${pts}`);
  assert.deepEqual(mstBar(0, cat), { lv: 1, top: false, into: 0, need: 220, pct: 0 }); assert.deepEqual(mstBar(330, cat), { lv: 2, top: false, into: 110, need: 440, pct: .25 }); assert.deepEqual(mstBar(T(50), cat), { lv: 50, top: true, into: 0, need: 0, pct: 1 });
  assert.deepEqual(mstNext('axe_2h', 1, cat), { at: 5, text: '+4% de dano no golpe básico' }); assert.deepEqual(mstNext('axe_2h', 10, cat), { at: 15, choice: true, skill: 'heavy_cleave' }); assert.deepEqual(mstNext('scythe', 29, cat), { at: 30, choice: true, skill: 'dk_abyss_chains' });
  assert.equal(mstNext('axe_2h', 45, cat).at, 50); assert.equal(mstNext('axe_2h', 50, cat), null); assert.deepEqual(mstNext('armor', 1, cat), { at: 10, text: '−1% de dano recebido' }); assert.equal(mstNext('armor', 50, cat), null);
  // de 5 em 5, do 5 ao 50, todo nível redondo é marco de alguma coisa: nunca passam 5 níveis sem novidade
  for (let lv = 0; lv < 50; lv += 5) assert.equal(mstNext('bow', lv, cat).at, lv + 5);
  assert.deepEqual(mstOwned('bow', 4, cat), []); assert.deepEqual(mstOwned('bow', 50, cat), [['golpe básico', '+4%'], ['dano', '+7%'], ['crítico', '+3%'], ['recarga', '−2%']]); assert.deepEqual(mstOwned('armor', 35, cat), [['dano recebido', '−3%']]); assert.deepEqual(mstOwned('bow', 20, cat)[2], ['crítico', '+1.5%']); // v172: o número sai com ponto; a tela troca por vírgula em português (maestria.js)
  assert.equal(mstUpText('bow', 10, cat), '+2% de dano das técnicas e golpes'); assert.equal(mstUpText('bow', 11, cat), ''); assert.equal(mstUpText('bow', 15, cat), ''); assert.equal(mstUpText('armor', 20, cat), '−1% de dano recebido');
});
const me = (over = {}) => ({ cls: 'warrior', stance: 'axe_2h', lv: 14, gold: 0, eq: { Weapon: [], Armor: [], Cloak: [], Gloves: [] }, mst: { xp: { axe_2h: T(16), sword_1h: T(31), armor: T(12) }, pick: { 'sword_1h:15': 'b' } }, ...over });
test('v168: a tela mostra o tipo em uso primeiro, todos os da classe lado a lado e a armadura por último', () => {
  const cards = mstCards(me(), cat); assert.equal(cards.length, 9); assert.equal(cards[0].id, 'axe_2h'); assert.ok(cards[0].cur); assert.equal(cards.filter(c => c.cur).length, 1); assert.equal(cards.at(-1).id, 'armor');
  assert.deepEqual(cards.slice(1, -1).map(c => c.id), ARMS.warrior.map(a => a.id).filter(id => id !== 'axe_2h')); // os outros ficam na ordem do Arsenal
  const axe = cards[0], sword = cards.find(c => c.id === 'sword_1h'), kat = cards.find(c => c.id === 'katana'), arm = cards.at(-1);
  assert.equal(axe.lv, 16); assert.equal(axe.next.at, 20); assert.deepEqual(axe.choices.map(k => [k.at, k.open, k.picked]), [[15, true, ''], [30, false, ''], [45, false, '']]); assert.equal(axe.choices[0].opts[0].name, 'Peso'); assert.ok(axe.choices[0].opts[1].text.length > 10);
  assert.equal(sword.lv, 31); assert.deepEqual(sword.choices.map(k => [k.open, k.picked]), [[true, 'b'], [true, ''], [false, '']]);
  assert.equal(kat.locked, 20); assert.equal(kat.lv, 1); assert.equal(cards.find(c => c.id === 'greatsword').locked, 0); // arma que o nível ainda não abriu aparece fechada, mas aparece
  assert.ok(arm.armor && arm.on); assert.equal(arm.worn, 3); assert.equal(arm.lv, 12); assert.deepEqual(arm.choices, []); assert.equal(mstCards(me({ eq: { Weapon: [], Armor: [] } }), cat).at(-1).on, false);
  assert.equal(mstPending(me(), cat), 2); assert.equal(mstPending(me({ mst: { xp: {}, pick: {} } }), cat), 0); assert.equal(mstPending(me(), {}), 0); assert.equal(mstPending(null, cat), 0);
  assert.equal(mstCards(me({ cls: 'dark_mage', stance: 'scythe' }), cat).length, 5); assert.equal(mstCards(me({ cls: 'dark_mage', stance: 'scythe' }), cat)[0].id, 'scythe'); assert.deepEqual(mstCards(null, cat), []);
  assert.equal(mstChoices('armor', 50, me(), cat).length, 0);
});
test('v168: recarga e custo no botão seguem a variação escolhida, só com aquele tipo na mão', () => {
  const m = me({ stance: 'sword_1h', mst: { xp: { sword_1h: T(45) }, pick: { 'sword_1h:15': 'a', 'sword_1h:45': 'a' } } });
  const mk = 1 - .02; /* v172: maestria 45 já tem o marco 25, "técnicas recarregam 2% mais rápido": o botão passou a espelhar */ assert.deepEqual(mstTune(m, cat, 'heavy_cleave'), { cd: 1.2 * mk, cost: 1, buffT: 0, name: 'Peso' }); assert.deepEqual(mstTune(m, cat, 'war_flame_blade'), { cd: .88 * mk, cost: 1.3, buffT: 0, name: 'Gana' });
  const bare = { cd: mk, cost: 1, buffT: 0, name: '' }; assert.deepEqual(mstTune(m, cat, 'heroic_charge'), bare); assert.deepEqual(mstTune(m, cat, 'whirlwind'), bare); assert.equal(mstTune({ ...m, pvp: 20 }, cat, 'whirlwind'), null); assert.equal(mstTune({ ...m, pvp: 20 }, cat, 'heavy_cleave').cd, 1.2); /* v172: sem variação sobra só o marco de recarga; em partida (me.pvp) nem ele */ // marco 30 sem escolha; técnica sem variação neste tipo
  assert.equal(mstTune({ ...m, stance: 'axe_2h' }, cat, 'heavy_cleave'), null); assert.equal(mstTune({ ...m, mst: { xp: { sword_1h: T(14) }, pick: m.mst.pick } }, cat, 'heavy_cleave'), null); // outra arma na mão · nível perdido não vale
  assert.equal(mstTune(m, {}, 'heavy_cleave'), null); assert.equal(mstTune(null, cat, 'heavy_cleave'), null); assert.equal(mstTune({ stance: 'sword_1h' }, cat, 'heavy_cleave'), null);
  const sh = me({ stance: 'sword_shield', mst: { xp: { sword_shield: T(15) }, pick: { 'sword_shield:15': 'a' } } }); assert.deepEqual(mstTune(sh, cat, 'shield_wall'), { cd: 1.25, cost: 1, buffT: 1, name: 'Fôlego' });
  // junta com o caminho da técnica no formato que o jogo já lê (online.tech)
  assert.equal(mstMerge(null, null), null); const path = { key: 'b', cd: .6, cost: 1, buffT: 0, master: true }; assert.equal(mstMerge(path, null), path);
  assert.deepEqual(mstMerge(null, { cd: 1.2, cost: 1.3, buffT: 1 }), { key: '', master: false, cd: 1.2, cost: 1.3, buffT: 1 }); assert.deepEqual(mstMerge(path, { cd: 1.2, cost: 1.3, buffT: 1 }), { key: 'b', master: true, cd: .72, cost: 1.3, buffT: 1 });
  const w = read('src/online/world.js'); assert.match(w, /function techOf\(me, id\) \{[^\n]*mstMerge\([^\n]*mstTune\(me, online\.cat, id\)\)/); assert.match(w, /online\.tech = id => \{[^\n]*techMemo\.get\(id\)[^\n]*techOf\(me, id\)/); /* v172: a conta mora em techOf e online.tech guarda o resultado por ficha */ assert.match(w, /else if \(k === 'mst'\) mstEvent\(a, b, c\);/);
  // o servidor aplica no mesmo ponto dos caminhos, e o golpe básico nunca recebe molde que mude a cadência (quem manda nela é o tipo de arma)
  assert.match(read(W + 'Zone.cs'), /s = Tuned\(p\.C, Legendary\(Mastered\(Evolved\(s, path\), ms\), LegendFor\(p, s\.Id\)\)\);/);
  for (const list of Object.values(vars)) for (const v of list) if (v.skill.startsWith('basic_')) for (const k of [v.a, v.b]) assert.ok(mods[k].cd === 1 && mods[k].cost === 1, `${v.skill}: ${k}`);
});
test('v168: a tela é alcançável pela gaveta ✨ e pelo menu, avisa quando sobe e explica a regra', () => {
  const qb = read('src/ui/quickbar.js'), realm = read('src/online/realm.js'), ui = read('src/online/maestria.js'), css = read('src/style.css');
  assert.match(qb, /\{ id: 'mastery', icon: '⚜️', name: 'Maestria', show: \(\) => online\.on && mstOn\(online\.cat\), go: \(\) => openMaestria\(\) \}/); assert.match(qb, /b\.id === 'mastery'\) \{ const k = online\.on \? mstPending\(online\.me, online\.cat\) : 0/);
  assert.match(realm, /add\(`⚜️ Maestria\$\{n \? ` \(\$\{n\}\)` : ''\}`, openMaestria\)/); // ⚜️ Reino e ☰ desenham a mesma lista (realmActions)
  assert.match(ui, /online\.act\('Act', 'mst', a\.map\(String\)\)/); assert.match(ui, /act\('pick', c\.id, k\.at, o\.key\)/); assert.ok(!/me\.mst\.\w+\s*=[^=]|\.xp\[[^\]]+\]\s*[+\-]?=[^=]/.test(ui), 'a tela não muda maestria sozinha');
  assert.match(ui, /Monstro cinza não rende/); assert.match(ui, /Na arena e no Vale os bônus de número não valem; as variações valem\./); assert.match(ui, /m\.kill\[2\]/); assert.match(ui, /m\.swap/); // a regra, em duas frases, com os números do servidor
  assert.match(ui, /if \(pick\) \{ const t = [^\n]*; banner\(t, 7\); feed\(t\); sound\.perk\(\); \}/); assert.match(ui, /Toque de novo para confirmar/); // marco com escolha: aviso demorado; trocar (custa ouro) pede dois toques
  assert.match(css, /\.mst-row\{display:flex;gap:10px;overflow-x:auto/); assert.match(css, /\.mst-card\.on\{border-color:#facc15/); assert.match(css, /\.on-box\.on-mst\{width:min\(1262px,100%\)/); assert.match(css, /@media \(max-height:500px\)\{\.on-box\.on-mst\{max-height:96dvh\}/);
  // o pedido existe no servidor e é o único; ganhar ponto não é pedido (Zone.MstGain só é chamada pela simulação)
  assert.match(read(W + 'Zone.Growth.cs'), /case "mst": MstAct\(p, A\(0\), A\(1\), N\(2\), A\(3\)\); break;/); assert.match(zone, /if \(what != "pick" \|\| p\.Dead \|\| key is not \("a" or "b"\)/);
  assert.match(zone, /public bool MstLeveled\(Player p\) => MatchOf\(p\) is not null;/); assert.match(zone, /public double MstNum\(Player p, string key\) => Data\.MstBonus\(p\.C, key, MstLeveled\(p\)\);/);
});
test('v168: todo texto que o servidor manda para a tela de Maestria tem tradução', () => {
  const en = read('src/ui/i18n.js') + read('src/ui/i18n_en2.js'), has = t => en.includes(`'${t}':`) || en.includes(`"${t}":`);
  for (const d of Object.values(mods)) { assert.ok(has(d.name), d.name); assert.ok(has(d.text), d.text); }
  for (const m of [...cat.mst.marks, ...cat.mst.armorMarks]) assert.ok(has(m.text), m.text);
  for (const t of ['Maestria', 'Próximo marco', 'escolha de variação', 'Armadura', 'Trocar por', 'Nível máximo']) assert.ok(has(t), t);
  assert.match(en, /Esta escolha abre no nível \(\\d\+\) de maestria/); assert.match(en, /Trocar de variação custa \(\\d\+\) de ouro/); assert.ok(has('Não dá para mudar a variação no meio da luta.'));
});
