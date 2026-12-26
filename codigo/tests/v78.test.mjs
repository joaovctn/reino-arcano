import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const read = p => fs.readFileSync(new URL('../src/' + p, import.meta.url), 'utf8');
test('mira de chão acompanha a ladeira em vez de flutuar', () => {
  const s = read('aim.js'), a = s.indexOf('export function drape'), body = s.slice(a, s.indexOf('\n}\n', a) + 2).replace('export ', ''), groundY = (x, z) => x * .5 + z * .2, drape = new Function('groundY', body + '; return drape;')(groundY);
  const pts = [[1, 0, 0], [0, 0, 1], [-1, 0, 0]], p = { count: 3, getX: i => pts[i][0], getZ: i => pts[i][2], setY: (i, y) => { pts[i][1] = y; } }, g = { position: { x: 10, y: 5, z: 0 }, scale: { x: 4 }, rotation: { y: 0 }, userData: {}, children: [{ geometry: { attributes: { position: p } } }] };
  drape(g, .1); for (const [x, y, z] of pts) assert.ok(Math.abs(5 + y * 4 - (groundY(10 + x * 4, z * 4) + .1)) < 1e-9);
  p.needsUpdate = false; drape(g, .1); assert.equal(p.needsUpdate, false); // parado, não refaz a conta
});
test('a fortaleza não ganha a caixa de longe enquanto o modelo bom aparece', () => { assert.match(read('world/lod.js'), /> 30 && Math\.hypot[^\n]+< 430\) continue/); });
test('a textura de pedra do manifesto existe', () => { const m = JSON.stringify(JSON.parse(fs.readFileSync(new URL('../public/assets/manifest.json', import.meta.url), 'utf8'))), f = m.match(/assets\/textures\/stone_grey_diff\.jpg/)[0]; assert.ok(fs.existsSync(new URL('../public/' + f, import.meta.url))); });
test('monstro na lente some e volta sem piscar', async () => { const { lensGuard } = await import('../src/fx/gait_calc.js'), m = { visible: true, userData: {} }, g = { position: { x: 0, y: 0, z: 0 }, __glbInstance: m }, at = x => { lensGuard(g, { x, y: 2, z: 0 }, 5); return m.visible; }; assert.equal(at(5), true); assert.equal(at(1.9), false); assert.equal(at(2.4), false); assert.equal(at(2.8), true); });
