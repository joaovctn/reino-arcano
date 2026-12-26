import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { keepIn, ISLES, RETURN_GATE, SKY_BRIDGES, SKY_GATE, SKY_LV, holdSky, isleAt, onSky, skyY } from '../src/world/sky_isles_calc.js'; import { onlineGoal } from '../src/meta/quest_path_calc.js';
const read = p => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8'), sky = read('api/src/ReinoArcano.Api/World/WorldData.Sky.cs');
test('o jogo e o servidor desenham as mesmas ilhas', () => {
  const nums = [...sky.slice(sky.indexOf('Isles ='), sky.indexOf('SkyBridges')).matchAll(/\((\d+), (-\d+), (\d+), (\d+)\)/g)].map(m => m.slice(1).map(Number)); assert.deepEqual(nums, ISLES); assert.match(sky, new RegExp(`SkyLv = ${SKY_LV};`)); assert.match(sky, new RegExp(`SkyGateX = ${SKY_GATE.x}, SkyGateZ = ${SKY_GATE.z}`));
  assert.deepEqual([...sky.match(/SkyBridges = \[(.*?)\];/)[1].matchAll(/\((\d), (\d)\)/g)].map(m => [+m[1], +m[2]]), SKY_BRIDGES); assert.ok(ISLES[5][2] >= 90, 'a ilha grande é grande'); assert.equal(isleAt(RETURN_GATE.x, RETURN_GATE.z), 0);
});
test('o chão é contínuo do cais até o trono: nenhum degrau alto nem buraco no caminho', () => {
  for (const [a, b] of SKY_BRIDGES) { const [ax, az] = ISLES[a], [bx, bz] = ISLES[b], n = Math.ceil(Math.hypot(bx - ax, bz - az) * 4); let last = skyY(ax, az); for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; assert.ok(onSky(x, z), `buraco ${a}-${b} em ${i}/${n}`); const y = skyY(x, z); assert.ok(Math.abs(y - last) < .45, `degrau ${a}-${b}: ${(y - last).toFixed(2)}`); last = y; } }
});
test('ninguém cai: quem força a borda escorrega por ela', () => {
  for (let k = 0; k < 400; k++) { const [cx, cz, r] = ISLES[k % 7], a = k * .7, x = cx + Math.cos(a) * (r + 1.2), z = cz + Math.sin(a) * (r + 1.2), [nx, nz] = holdSky(x, z, cx, cz); assert.ok(onSky(nx, nz)); assert.ok(Math.hypot(nx - x, nz - z) < 2.5); }
  const [ax, az] = ISLES[4], [bx, bz] = ISLES[5], l = Math.hypot(bx - ax, bz - az), mx = ax + (bx - ax) * 46 / l, mz = az + (bz - az) * 46 / l, [px, pz] = holdSky(mx + (bz - az) / l * 5, mz - (bx - ax) / l * 5, mx, mz); assert.ok(onSky(px, pz) && Math.hypot(px - mx, pz - mz) < 4);
});
test('salto do Mago lá em cima não joga para fora do mundo', () => { const t = keepIn({ x: 1600, z: -1200 }, { x: 1446, z: -1290 }, 940); assert.ok(onSky(t.x, t.z)); assert.deepEqual(keepIn({ x: 990, z: 5 }, { x: 930, z: 0 }, 940), { x: 940, z: 5 }); });
test('a missão leva até o anel do lago, e quem está em cima é guiado de volta', () => {
  const cat = { camps: [{ id: 'ceu1', x: 1346, z: -1332, mob: 'storm_wolf', lv: 36 }, { id: 'lobos', x: 120, z: 0, mob: 'wolf' }], mobs: [{ id: 'storm_wolf', lv: 38 }, { id: 'wolf', lv: 1 }], quests: { vento: { minLv: 30 }, x: {} } }, c = me => ({ me, lv: 40, titan: null, free: () => true, minute: 3, bossUp: () => true }), q = { id: 'vento', mob: 'storm_wolf', n: 0, count: 12 };
  const g = onlineGoal(q, cat, c({ x: 0, z: 14 })); assert.deepEqual([g.x, g.z, g.go], [SKY_GATE.x, SKY_GATE.z, 'sky']); assert.equal(onlineGoal(q, cat, c({ x: 1290, z: -1290 })).x, 1346); assert.equal(onlineGoal({ id: 'x', mob: 'wolf', n: 0, count: 5 }, cat, c({ x: 1290, z: -1290 })).x, RETURN_GATE.x);
});
test('toda criatura do céu tem corpo, lenda e nome de caçada', () => { const m = read('src/enemies/sky_models.js'), l = read('src/online/bestiary.js'), p = read('src/meta/enchant_calc.js'), h = read('api/src/ReinoArcano.Api/World/Zone.Hunt.cs'); for (const id of ['storm_wolf', 'sky_golem', 'high_wyvern', 'ash_lord', 'broken_seraph', 'star_eater', 'hollow_giant']) { assert.match(m, new RegExp(`\\n  ${id}:`)); assert.match(l, new RegExp(`\\n  ${id}: \\[`)); assert.ok(p.includes(id + ':')); assert.ok(h.includes(`["${id}"]`)); } });
test('partícula de fumaça é chamada do jeito certo', () => { for (const f of ['src/online/swamp.js', 'src/online/sky_isles.js', 'src/enemies/sky_models.js']) assert.doesNotMatch(read(f), /\bsmoke\.add/); });
