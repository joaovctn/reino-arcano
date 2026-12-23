// v59.8: poses das armas, sons por criatura, LOD, gemas, baú e replay
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { buildingLod, ASSET_CATALOG } from '../src/core/assets3d_calc.js';
import { mergeVaults, depositVaultItem, withdrawVaultItem } from '../src/meta/endgame_calc.js';
import { MMO_GEMS, mmoGearTotals } from '../src/meta/gear_mmo.js';
import { HERO_CLASSES, WARRIOR_STANCES, heroAvatarAssetForClass } from '../src/meta/classes_calc.js';
import { recKill, replay, startReplay } from '../src/meta/replay.js';
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('gema conta UMA vez: só em mmoGearTotals', () => {
  const it = gems => ({ staff: { mmo: true, slot: 'staff', rar: 2, tier: 1, v: 1, plus: 0, gems } });
  const a = mmoGearTotals(it([])), b = mmoGearTotals(it(['ruby']));
  assert.ok(Math.abs(b.dmgMul / a.dmgMul - (1 + MMO_GEMS.ruby.dmgPct)) < .02 || Math.abs(b.dmgMul - a.dmgMul - MMO_GEMS.ruby.dmgPct) < .02, `${a.dmgMul} → ${b.dmgMul}`);
  assert.doesNotMatch(read('../src/enemies/enemies.js'), /getEquippedGemBonuses|aggregateGemBonuses/);
});
test('LOD troca com a distância e não pisca na fronteira', () => {
  for (const q of [0, 1, 2]) { assert.equal(buildingLod(0, -1, q), 0); assert.equal(buildingLod(400, -1, q), 2); }
  const near = [...Array(100).keys()].find(d => buildingLod(d, 0, 1) === 1), back = [...Array(100).keys()].reverse().find(d => buildingLod(d, 1, 1) === 0);
  assert.ok(near > back + 1, `sobe em ${near} m e só desce em ${back} m`);
});
test('baú: juntar o antigo com o da conta não duplica item', () => {
  const d = depositVaultItem([], { uid: 'a', name: 'x' }).vault;
  assert.equal(mergeVaults(d, d).length, 1); assert.equal(mergeVaults(d, depositVaultItem([], { uid: 'b' }).vault).length, 2);
  const w = withdrawVaultItem(d, 'a'); assert.equal(w.ok, true); assert.equal(w.vault.length, 0); assert.equal(withdrawVaultItem(w.vault, 'a').ok, false);
});
test('replay avisa o servidor quando os pontos dobram', () => {
  startReplay(); recKill('knight', 1); recKill('knight', 2, 1, 2); recKill('knight', 3, 1, 2); recKill('knight', 4);
  assert.deepEqual(replay.ev.map(e => e[1]), ['k', 'x', 'k', 'k', 'x', 'k']); assert.equal(replay.ev[1][2], 2); assert.equal(replay.ev[4][2], 1); replay.on = false;
});
test('todo inimigo que dá ponto na batalha existe na tabela do servidor', () => {
  const cs = read('../api/src/ReinoArcano.Api/Replay.cs'), pts = Object.fromEntries([...cs.matchAll(/\["(\w+)"\] = (\d+)/g)].map(m => [m[1], +m[2]]));
  for (const f of ['../src/enemies/enemies.js', '../src/enemies/variety.js']) for (const m of read(f).matchAll(/^ {2}(\w+): \{ hp: .*?points: (\d+)/gm)) assert.equal(pts[m[1]], +m[2], m[1]);
});
test('cada classe tem modelo e cada arma tem pose', async () => {
  const src = read('../src/fx/armrig.js'), man = JSON.parse(read('../public/assets/manifest.json')).models;
  for (const c of HERO_CLASSES) { const id = heroAvatarAssetForClass(c.id); assert.ok(man[id], id); assert.ok(ASSET_CATALOG.some(a => a.id === id), id); }
  for (const s of [...WARRIOR_STANCES.map(x => x.id), ...HERO_CLASSES.map(c => c.weaponStyle)]) assert.equal(src.match(new RegExp(`^  ${s}: P\\(`, 'gm'))?.length, 2, s); // parado e correndo
});
test('todo golpe tocado pelas classes existe na tabela de movimentos', () => {
  const rig = read('../src/fx/armrig.js'), cs = read('../src/magic/class_skills.js');
  for (const m of cs.matchAll(/playMove\('(\w+)'/g)) assert.match(rig, new RegExp(`^  ${m[1]}: \\[\\[0`, 'm'), m[1]);
});
test('todo som chamado no jogo existe', async () => {
  const { readdirSync, statSync } = await import('node:fs'); const files = []; (function w(d) { for (const f of readdirSync(new URL(d, import.meta.url))) { const p = d + '/' + f; statSync(new URL(p, import.meta.url)).isDirectory() ? w(p) : p.endsWith('.js') && files.push(p); } })('../src');
  const defs = new Set([...(read('../src/core/audio.js') + read('../src/core/sfx_pack.js')).matchAll(/^ {2}(\w+): (?:\(|\w+ =>|async)/gm)].map(m => m[1])), miss = new Set();
  for (const f of files) for (const m of read(f).matchAll(/\bsound\.(\w+)(?:\?\.)?\(/g)) if (!defs.has(m[1])) miss.add(m[1]);
  assert.deepEqual([...miss], []);
});
