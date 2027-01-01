import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KINS, KIN_OF_JOB, guardDown, isPrep, kinBadge, kinClear, kinOf, kinSet, kinsOfMob } from '../src/online/kin_calc.js';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const data = read('api/src/ReinoArcano.Api/World/WorldData.Families.cs'), zone = read('api/src/ReinoArcano.Api/World/Zone.Families.cs');
const num = name => { const m = data.match(new RegExp(`\\b${name} = ([\\d.]+)`)); assert.ok(m, name); return +m[1]; };

test('v166: os seis arquétipos do jogo são os mesmos do servidor, com o que fazem e como responder', () => {
  const srv = [...data.match(/Kins = \[(.*?)\];/)[1].matchAll(/new\("(\w+)", "([^"]+)"\)/g)].map(m => [m[1], m[2]]);
  assert.equal(srv.length, 6); assert.deepEqual(Object.keys(KINS), srv.map(s => s[0]));
  for (const [id, name] of srv) { const k = KINS[id]; assert.equal(k.name, name); assert.ok(k.icon && /^#[0-9a-f]{6}$/.test(k.color), id); assert.ok(k.does.length > 15 && k.does.length < 100, id); assert.ok(k.answer.length > 15 && k.answer.length < 100, id); }
  const jobs = Object.fromEntries([...data.match(/kinOfJob = new\(\) \{(.*?)\};/)[1].matchAll(/\["(\w+)"\] = "(\w+)"/g)].map(m => [m[1], m[2]])); assert.deepEqual(KIN_OF_JOB, jobs);
  assert.equal(kinOf('atirador'), 'escaramucador'); assert.equal(kinOf('bruto'), 'bruto'); assert.equal(kinOf('presa'), ''); assert.equal(kinOf(''), ''); assert.equal(kinOf(undefined), '');
  assert.deepEqual(kinsOfMob({ mobs: [{ id: 'orc', kin: ['bruto', 'escudeiro', 'xis'] }] }, 'orc'), ['bruto', 'escudeiro']); assert.deepEqual(kinsOfMob({ mobs: [{ id: 'orc' }] }, 'orc'), []); assert.deepEqual(kinsOfMob(null, 'orc'), []);
});
test('v166: o que o texto promete é o número do servidor', () => {
  assert.ok(KINS.bruto.answer.includes(`${num('BruteOpen')} s`)); // "aberto por 2 s"
  assert.ok(num('BruteWind') >= .8 && num('ZoneFuse') >= .8); // nenhum especial com menos de 0,8 s de aviso
  assert.ok(num('KinOffLv') <= num('KinHeroLv') && num('KinTokens') === 2 && num('KinTokensMild') === 1);
  assert.match(read('api/src/ReinoArcano.Api/World/Tactics.cs'), /HealCast = 1\.4/);
});
test('v166: todo aviso que o servidor manda tem desenho no jogo', () => {
  const kin = read('src/online/kin.js'), sent = new Set([...zone.matchAll(/Kin\(\w+, "(\w+)"/g), ...zone.matchAll(/Say\("kin", m\.Id, "(\w+)"/g), ...read('api/src/ReinoArcano.Api/World/Zone.cs').matchAll(/Kin\(\w+, "(\w+)"/g)].map(m => m[1]));
  assert.deepEqual([...sent].sort(), ['aberta', 'abalo', 'bruto', 'cansado', 'circulo', 'cortou', 'errou', 'escapou', 'furia', 'parou', 'quebrou'].sort());
  for (const w of sent) assert.ok(kin.includes(`what === '${w}'`), w);
  const w = read('src/online/world.js'); assert.match(w, /else if \(k === 'kin'\) onKin\(ev, e, id => others\.get\(id\)\?\.g\.position\);/); assert.match(w, /k === 'mcast' && e\) \{ kinSet\(e, 'cura', b, performance\.now\(\)\);/); assert.match(w, /k === 'mcut' && e\) \{ kinClear\(e\);/);
  assert.match(w, /kinGone\(e\); killMob\(e\);/); assert.match(w, /e\.kin = kinOf\(job\);/); assert.match(w, /!d\.ev\.some\(v => v\[0\] === 'kin' && v\[1\] === id && isPrep\(v\[2\]\)\)/); // o aviso de golpe comum não toca por cima do aviso do especial
  assert.match(kin, /function cut\(e\) \{ kinClear\(e\); if \(e\.kinRing\) \{ endZone\(e\.kinRing\); e\.kinRing = null; \} \}/); assert.match(read('src/fx/mechfx.js'), /export function endZone\(z\) \{ const i = zones\.indexOf\(z\); if \(i < 0\) return; zones\.splice\(i, 1\); drop\(z\); \}/);
  const hud = read('src/ui/hud.js'); assert.match(hud, /const kb = plate && e\.online \? kinBadge\(e, kinNow\) : null;/); assert.match(hud, /guardDown\(e, kinNow\) \? '🔓' : jobI\.icon/);
  const b = read('src/online/bestiary.js'); assert.match(b, /for \(const k of Object\.keys\(KINS\)\) box\.append\(kinRow\(k\)\)/); assert.match(b, /const tags = n \? kinTags\(id\) : null/);
  assert.match(read('api/src/ReinoArcano.Api/World/Zone.cs'), /mobs = Data\.Mobs\.Select\(m => new \{ m\.Id, m\.Name, m\.Lv, kin = Data\.KinsOf\(m\.Id\) \}\)/);
});
test('v166: o ícone em cima do monstro — a barra enche até o golpe e o preparo ganha do estado', () => {
  const e = {}; assert.equal(kinBadge(e, 0), null); assert.equal(kinBadge(null, 0), null);
  kinSet(e, 'bruto', 1.1, 1000); let b = kinBadge(e, 1000); assert.equal(b.icon, '💢'); assert.equal(b.frac, 0); assert.ok(Math.abs(kinBadge(e, 1550).frac - .5) < .01); assert.equal(kinBadge(e, 2100).frac, 1);
  assert.equal(kinBadge(e, 2300), null); assert.equal(e.kinPrep, null); // passou da hora: some sozinho
  kinSet(e, 'furia', 4, 3000); b = kinBadge(e, 3100); assert.equal(b.icon, '😡'); assert.equal(b.frac, -1);
  kinSet(e, 'circulo', 1.3, 3200); assert.equal(kinBadge(e, 3300).icon, '🌀'); kinClear(e); assert.equal(kinBadge(e, 3300).icon, '😡'); // cortado: volta o estado
  kinSet(e, 'abalo', 2.5, 3400); assert.equal(kinBadge(e, 3500).icon, '💫'); assert.equal(kinBadge(e, 6000), null); // abalar apaga a fúria
  kinSet(e, 'cura', 1.4, 7000); assert.equal(kinBadge(e, 7100).icon, '✚'); assert.ok(isPrep('cura') && isPrep('bruto') && isPrep('circulo') && !isPrep('furia') && !isPrep('cortou'));
  assert.equal(guardDown(e, 7000), false); kinSet(e, 'aberta', 1.6, 7000); assert.equal(guardDown(e, 8000), true); assert.equal(guardDown(e, 8700), false); assert.equal(guardDown(null, 0), false);
  kinClear(e); assert.equal(kinBadge(e, 8000), null); // guarda aberta aparece no lugar do escudo, não como ícone solto
  const x = {}; kinSet(x, 'nada', 2, 0); kinSet(x, 'bruto', 0, 0); kinSet(x, 'bruto', NaN, 0); assert.equal(kinBadge(x, 1), null); // aviso desconhecido ou sem tempo não desenha nada
});
