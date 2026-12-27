import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { LEGENDS, dropLegend, legendsOf, makeLegend, questLegend, withLegend, wornLegend } from '../src/meta/legends_calc.js';
import { TRIALS, cleanTrial, soloStep, trialStep } from '../src/meta/trials_calc.js'; import { SECRETS, secretNear } from '../src/world/secrets_calc.js';
import { ONLINE_MAGE, TEMPLATES, runTemplate, templateOf, templatePaths } from '../src/meta/templates_calc.js';
import { CLASS_TREE, canMaster, canPassive, canPath, cleanTree, evolved, freePoints, masterLv, passiveLv } from '../src/meta/skill_tree.js';
import { createMmoItem, tierForLevel } from '../src/meta/gear_mmo.js'; import { LEAPS } from '../src/enemies/tactics_calc.js'; import { unlockedHeroTitles } from '../src/meta/titles_calc.js';
const cs = f => fs.readFileSync(new URL('../api/src/ReinoArcano.Api/World/' + f, import.meta.url), 'utf8'), frost = cs('WorldData.Frost.cs'), read = f => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

test('lendários: dois por classe, cada um numa técnica diferente, e iguais aos do servidor', () => {
  for (const c of ['warrior', 'archer', 'mage', 'dark_mage']) { const l = legendsOf(c); assert.equal(l.length, 2); assert.notEqual(LEGENDS[l[0]].skill, LEGENDS[l[1]].skill); assert.equal(questLegend(c), l[0]); assert.equal(dropLegend(c), l[1]); assert.ok(frost.includes(`["${c}"] = "${l[1]}"`)); }
  for (const [id, l] of Object.entries(LEGENDS)) { assert.ok(frost.includes(`new("${id}", "${l.cls}", "${l.skill}", "${l.name}"`), id); if (l.echo) assert.ok(new RegExp(`"${id}", "${l.cls}".*?Echo: ${String(l.echo).replace(/^0/, '')}\\b`).test(frost), id); }
});
test('lendário só vale na classe e na técnica dele, e muda os números', () => {
  const it = makeLegend('leg_urso', 12, { createMmoItem, tierForLevel }); assert.equal(it.slot, 'armor'); assert.equal(it.rar, 4); assert.ok(it.reqLv <= 12); const eq = { armor: it };
  assert.equal(wornLegend(eq, 'warrior', 'heavy_cleave'), null); assert.equal(wornLegend(eq, 'archer', 'heroic_charge'), null); const l = wornLegend(eq, 'warrior', 'heroic_charge'); assert.ok(l); const v = evolved('warrior', 'heroic_charge', cleanTree('warrior', null)); assert.ok(Math.abs(withLegend(v, l).cdMul - v.cdMul * .7) < 1e-9); assert.equal(withLegend(v, null), v); assert.equal(wornLegend({ a: null, b: { leg: 'nada' } }, 'warrior', 'x'), null);
  for (const id of Object.keys(LEGENDS)) for (const lv of [1, 10, 20, 40]) assert.ok(makeLegend(id, lv, { createMmoItem, tierForLevel }).reqLv <= lv, id);
});
test('missão de classe: mesmos passos no servidor, conta só o objetivo do passo e termina', () => {
  for (const [c, t] of Object.entries(TRIALS)) { assert.ok(frost.includes(`new("${c}", "${t.name}", "${t.intro}"`), c); for (const [a, g, n] of t.steps) assert.ok(frost.includes(`new("${a}", "${g}", ${n})`), a); assert.ok(frost.includes(`"${t.title}"`));
    const st = { s: 0, n: 0 }; assert.equal(trialStep(c, st, 'parry'), ''); st.s = 1; assert.equal(trialStep(c, st, 'nada'), ''); for (let i = 0; i < 3; i++) { const s = soloStep(t.steps[i]); let r; for (let k = 0; k < s[2]; k++) r = trialStep(c, st, s[1]); assert.equal(r, i < 2 ? 'step' : 'ready'); } assert.equal(st.s, 3); assert.equal(trialStep(c, st, soloStep(t.steps[2])[1]), ''); }
  assert.deepEqual(cleanTrial({ s: 99, n: -4 }), { s: 4, n: 0 }); assert.deepEqual(cleanTrial(null), { s: 0, n: 0 });
});
test('segredos: doze, longe da cidade, longe uns dos outros e iguais aos do servidor', () => {
  assert.equal(new Set(SECRETS.map(s => s.id)).size, 12); for (const s of SECRETS) { assert.ok(Math.hypot(s.x, s.z) > 100); assert.ok(frost.includes(`new("${s.id}", "${s.name}", ${s.x}, ${s.z}, "${s.hint}", "${s.text}")`), s.id); for (const o of SECRETS) if (o !== s) assert.ok(Math.hypot(o.x - s.x, o.z - s.z) > 60); }
  assert.equal(secretNear(105, 241, []).s.id, 'trigo'); assert.notEqual(secretNear(105, 241, ['trigo']).s.id, 'trigo'); assert.equal(secretNear(0, 0, SECRETS.map(s => s.id)), null);
});
const buyer = (cls, t, lv) => (op, nth) => { const [k, id, key] = op.split(':'), pts = freePoints(t, lv), s = CLASS_TREE[cls].skills[id];
  if (k === 'p') { if (t.path[id]) return 'skip'; if (canPath(cls, id, key, lv, t)) { t.path[id] = key; return 'ok'; } return lv >= Math.max(3, s.lv) && !pts ? 'wait' : 'skip'; }
  if (k === 'm') { if (t.master.includes(id)) return 'skip'; if (canMaster(cls, id, lv, t)) { t.master.push(id); return 'ok'; } return t.path[id] && lv >= masterLv(s.lv) && pts < 2 ? 'wait' : 'skip'; }
  if ((t.pas[id] || 0) >= nth) return 'skip'; if (canPassive(cls, id, lv, t)) { t.pas[id] = (t.pas[id] || 0) + 1; return 'ok'; } return lv >= passiveLv(nth) && !pts ? 'wait' : 'skip'; };
test('modelos: subindo nível a nível nunca sobra ponto com algo aberto, e no fim a árvore fecha', () => {
  for (const cls of Object.keys(CLASS_TREE)) for (const m of TEMPLATES[cls]) { const t = cleanTree(cls, null); for (let lv = 1; lv <= 100; lv++) { runTemplate(m, buyer(cls, t, lv)); if (lv >= 3 && lv <= 20) assert.ok(freePoints(t, lv) <= 4, `${m.id} nv${lv} sobra ${freePoints(t, lv)}`); }
    const base = Object.entries(CLASS_TREE[cls].skills).filter(([, s]) => !s.shop).map(([k]) => k); for (const k of base) { assert.ok(t.path[k], m.id + k); assert.ok(t.master.includes(k), m.id + k); } for (const p of CLASS_TREE[cls].passives) assert.equal(t.pas[p.id], 3, `${m.id} ${p.id}`); }
});
test('modelos: tudo que eles compram existe, no solo e no servidor', () => {
  const prog = read('meta/progress.js'), grim = read('meta/grimoire.js'), srv = cs('WorldData.cs'); for (const [cls, list] of Object.entries(TEMPLATES)) { assert.ok(list.length >= 2); for (const t of list) { assert.equal(templateOf(cls, t.id), t); for (const op of t.order) { const [k, id, x] = op.split(':'); if (k === 'u') assert.ok(new RegExp(`\\b${id}: \\{ level`).test(grim), op); else if (k === 'e') assert.ok(new RegExp(`id: '${id}${+x + 1}'`).test(prog), op); else if (k === 's') assert.ok(CLASS_TREE[cls].passives.some(p => p.id === id), op); else assert.ok(CLASS_TREE[cls].skills[id], op); }
    for (const [k, v] of Object.entries(cls === 'mage' ? ONLINE_MAGE[t.id] : templatePaths(t))) assert.ok(srv.includes(`new("${k}", "${v}", "`), k + v); } }
});
test('gestos: pose existe, volta ao descanso e o número bate com o servidor', async () => {
  const src = read('fx/armrig.js'), pure = 'class X {} const THREE = { Vector3: X, Quaternion: X, Matrix4: X, Euler: X };' + src.slice(0, src.indexOf('// ---------- modelos feitos aqui')).replace(/import .*\n/g, ''), { MOVE_NAMES, samplePose } = await import('data:text/javascript,' + encodeURIComponent(pure)); // só a parte pura: o three não vem do npm
  const g = [...read('ui/gestures.js').matchAll(/move: '(g_\w+)', dur: ([\d.]+)/g)]; assert.equal(g.length, 8); assert.ok(frost.includes('Gestures = 8')); for (const [, m] of g) { assert.ok(MOVE_NAMES.includes(m), m); for (const st of ['sword_1h', 'bow', 'staff', 'grimoire_orb', 'dual_sword', 'sword_shield']) { const rest = samplePose(st, {}), a = samplePose(st, { move: m, u: 0 }), z = samplePose(st, { move: m, u: 1 }); for (const f of ['r', 'l', 's']) for (let i = 0; i < 3; i++) { assert.ok(Math.abs(a[f][i] - rest[f][i]) < 1e-6); assert.ok(Math.abs(z[f][i] - rest[f][i]) < 1e-6); } } }
});
test('Picos: saltos do troll e da gárgula iguais no navegador e no servidor', () => { const t = cs('Tactics.cs'); for (const k of ['troll', 'gargoyle']) { const m = t.match(new RegExp(`\\["${k}"\\] = new\\("(\\w+)", ([\\d.]+), ([\\d.]+), ([\\d.]+), ([\\d.]+), ([\\d.]+), ([\\d.]+), ([\\d.]+)\\)`)), l = LEAPS[k]; assert.deepEqual([m[1], ...m.slice(2).map(Number)], [l.kind, l.min, l.max, l.wind, l.air, l.cd, l.r, l.mul]); } });
test('títulos novos pedem feito, não nível', () => { const ids = c => unlockedHeroTitles(c).map(t => t.id); assert.ok(!ids({ level: 40 }).includes('andarilho')); assert.ok(ids({ found: Array(6).fill('x') }).includes('andarilho')); assert.ok(ids({ trial: { mage: { s: 4 } } }).includes('guardiao_pagina')); });
