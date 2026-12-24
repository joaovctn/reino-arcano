// Mundo online: contas do navegador (posição suave, equipamento, magias) e combinação com o servidor
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { eqFor3d, mageSkill, pushSample, sample } from '../src/online/state.js';
import { HERO_CLASSES } from '../src/meta/classes_calc.js'; import { MMO_MOBS } from '../src/world/mobs_mmo_calc.js';
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8'), data = read('../api/src/ReinoArcano.Api/World/WorldData.cs');
test('posição suave fica entre duas fotos e gira pelo lado curto', () => {
  const b = []; pushSample(b, { t: 0, x: 0, z: 0, r: 3.1 }); pushSample(b, { t: 200, x: 10, z: 4, r: -3.1 });
  const s = sample(b, 100); assert.equal(s.x, 5); assert.equal(s.z, 2); assert.ok(Math.abs(Math.abs(s.r) - Math.PI) < .01, String(s.r));
  assert.equal(sample(b, 900).x, 10); assert.equal(sample(b, -50).x, 0); assert.equal(sample([], 1), null); for (let i = 0; i < 50; i++) pushSample(b, { t: 300 + i, x: 0, z: 0, r: 0 }); assert.equal(b.length, 8);
});
test('equipamento do servidor vira o formato do modelo 3D', () => {
  const items = { a: { slot: 'Weapon', tier: 3, plate: '#fff' }, b: { slot: 'Cloak', tier: 1, color: '#123456' } }, e = eqFor3d('warrior', 'dual_sword', [['a', 9], 'b', 'sumiu'], items);
  assert.equal(e.staff.weaponStyle, 'dual_sword'); assert.equal(e.staff.tier, 3); assert.equal(e.cloak.color, '#123456'); assert.equal(eqFor3d('archer', null, [], {}).staff.weaponStyle, 'bow');
});
test('toda técnica das classes existe no servidor, para a classe certa', () => {
  for (const c of HERO_CLASSES.filter(c => c.id !== 'mage')) for (const s of [c.basicAttack, ...c.skills, ...c.buyableSkills]) assert.match(data, new RegExp(`new\\("${s.id}", "${c.id}"`), s.id);
  for (const id of ['slash', 'meteor', 'phoenix', 'blackhole', 'inventada']) assert.match(data, new RegExp(`new\\("${mageSkill(id)}", "mage"`));
});
test('servidor nunca é mais lento que o botão do jogo: golpe honesto não é recusado', () => {
  for (const c of HERO_CLASSES.filter(c => c.id !== 'mage')) for (const s of [...c.skills, ...c.buyableSkills]) { const [, cd, cost] = data.match(new RegExp(`"${s.id}", "${c.id}", [\\d.]+, ([\\d.]+), ([\\d.]+)`)); assert.ok(+cd * 1000 <= s.cd, `${s.id}: ${cd}s × ${s.cd}ms`); assert.ok(+cost <= s.cost, s.id); }
});
test('todo monstro do servidor tem modelo e nome no jogo', () => { for (const [, id, name] of data.matchAll(/new\("(\w+)", "([^"]+)", \d+, \d+, \d+, [\d.]+, \d+, \d+, (?:true|false)/g)) { assert.ok(MMO_MOBS[id], id); assert.equal(MMO_MOBS[id].name, name); } });
test('texto de outro jogador nunca entra como HTML', () => assert.doesNotMatch(read('../src/online/ui.js') + read('../src/online/world.js'), /innerHTML|insertAdjacentHTML/));

// ---------- v61 ----------
test('nível da técnica acompanha a tabela do servidor', async () => {
  const { techRank } = await import('../src/online/state.js'); const at = [30, 120, 320, 700];
  assert.deepEqual([0, 29, 30, 119, 120, 700, 9999].map(u => techRank(u, at)), [1, 1, 2, 2, 3, 5, 5]); assert.equal(techRank(undefined, at), 1);
  const cs = readFileSync(new URL('../api/src/ReinoArcano.Api/World/WorldData.cs', import.meta.url), 'utf8'); assert.match(cs, /RankAt = \[30, 120, 320, 700\]/);
});
test('os comandos que os painéis mandam existem no servidor', () => {
  const ui = read('../src/online/realm.js') + read('../src/online/craft.js'), dir = new URL('../api/src/ReinoArcano.Api/World/', import.meta.url);
  const cs = ['Zone.Growth.cs', 'Zone.Social.cs', 'Zone.Events.cs', 'Zone.Craft.cs', 'Zone.Arena.cs', 'Zone.Story.cs'].map(f => readFileSync(new URL(f, dir), 'utf8')).join('\n');
  const used = new Set([...ui.matchAll(/(?<!\.)act\('(\w+)'/g)].map(m => m[1])); assert.ok(used.size >= 9);
  for (const c of used) assert.match(cs, new RegExp(`case "${c}"`), `falta "${c}" no servidor`);
});
test('texto de outro jogador nunca vira HTML nos painéis', () => {
  for (const f of ['realm.js', 'ui.js', 'world.js', 'craft.js']) assert.doesNotMatch(readFileSync(new URL('../src/online/' + f, import.meta.url), 'utf8'), /innerHTML|insertAdjacentHTML/, f);
});

// ---------- v62 ----------
test('o mundo nasce igual para todos: a semente repete e o sorteio normal volta depois', async () => {
  const { seeded } = await import('../src/core/seed.js'); const real = Math.random, roll = () => seeded(7, () => [Math.random(), Math.random(), seeded(9, Math.random), Math.random()]);
  assert.deepEqual(roll(), roll()); assert.equal(Math.random, real); assert.throws(() => seeded(1, () => { throw new Error('x'); })); assert.equal(Math.random, real);
  const main = read('../src/main.js'), boot = main.slice(main.indexOf('await generateTerrain'), main.indexOf('buildMapBase();')); assert.match(boot, /seeded\(WORLD_SEED \+ i, f\)/); assert.doesNotMatch(boot, /[;\s]buildWorld\(\)/);
});
test('mapa de paredes: caixa girada, coluna, tronco ignorado e o tamanho que o servidor espera', async () => {
  const { bakeWalls, WALL_N, WALL_CELL } = await import('../src/online/walls_calc.js'); const at = (b, x, z) => { const h = WALL_N * WALL_CELL / 2, k = Math.floor((z + h) / WALL_CELL) * WALL_N + Math.floor((x + h) / WALL_CELL); return b[k >> 3] >> (k & 7) & 1; };
  const b = bakeWalls([{ solid: true, kind: 'building', pos: { x: 0, z: 0 }, box: { hw: 10, hd: 1 }, rot: Math.PI / 2 }, { solid: true, kind: 'tree', pos: { x: 50, z: 0 }, radius: 3 }, { solid: true, kind: 'hill', pos: { x: -50, z: 0 }, radius: 6 }, { solid: false, kind: 'building', pos: { x: 90, z: 0 }, radius: 6 }]);
  assert.equal(at(b, 0, 9), 1); assert.equal(at(b, 9, 0), 0); assert.equal(at(b, 50, 0), 0); assert.equal(at(b, -50, 4), 1); assert.equal(at(b, 90, 0), 0);
  const cs = read('../api/src/ReinoArcano.Api/World/Walls.cs'); assert.match(cs, new RegExp(`N = ${WALL_N}; .*Cell = ${WALL_CELL};`));
});

test('renascer: a foto do servidor tira a tela de morte', () => { const w = read('../src/online/world.js'); assert.match(w.slice(w.indexOf('function snapshot'), w.indexOf('function addMob')), /online\.dead && !d\.dead\) online\.dead = false/); });

test('personagens da praça ficam fora das paredes e a pé se chega neles', async () => {
  const { inflateSync } = await import('node:zlib'), { WALL_N, WALL_CELL } = await import('../src/online/walls_calc.js'); const bits = inflateSync(Buffer.from(read('../api/src/ReinoArcano.Api/World/Walls.g.cs').match(/Packed = "([^"]+)"/)[1], 'base64')), h = WALL_N * WALL_CELL / 2, cell = v => Math.floor((v + h) / WALL_CELL), wall = (i, j) => bits[(j * WALL_N + i) >> 3] >> ((j * WALL_N + i) & 7) & 1;
  const seen = new Set(), q = [[cell(0), cell(14)]]; while (q.length) { const [i, j] = q.pop(), k = i + ',' + j; if (seen.has(k) || wall(i, j) || Math.abs(i - cell(0)) > 70 || Math.abs(j - cell(0)) > 70) continue; seen.add(k); q.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
  const npcs = [...read('../src/world/town_npcs.js').matchAll(/^ {4}x: (-?[\d.]+), z: (-?[\d.]+),/gm)]; assert.equal(npcs.length, 4); for (const [, x, z] of npcs) assert.ok(seen.has(cell(+x) + ',' + cell(+z)), `${x}, ${z}`);
});
