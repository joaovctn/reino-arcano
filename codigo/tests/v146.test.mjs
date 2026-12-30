// v146: ar de cada região, fogueira de acampamento e Abismo em revezamento
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const R = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), reg = R('src/world/regions.js'), camp = R('src/online/camp.js'), ui = R('src/online/ui.js');
test('toda região tem a sua cor de ar, e masmorra não é tingida', () => {
  const ids = [...reg.matchAll(/\{ id: '(\w+)', name: '/g)].map(m => m[1]), mood = reg.match(/export const MOOD = \{([^}]+)\}/)[1]; assert.ok(ids.length >= 5); for (const id of ids) assert.ok(new RegExp(`\\b${id}: \\[`).test(mood), id);
  assert.match(reg, /if \(!fog \|\| S\.dungeon \|\| online\.run\) return 0/); assert.match(R('src/main.js'), /updateDayNight\(dt\); regionMood\(\);/);
});
test('a fogueira é leve: dois desenhos e brasas só de perto', () => { assert.match(camp, /g\.add\(new THREE\.Mesh\(logs, wood\), fl\)/); assert.match(camp, /if \(d < 45 && Math\.random\(\) < dt \* 14\)/); });
test('quem caiu vê o botão de renascer na fogueira só quando há uma ao alcance', () => { assert.match(ui, /const c = campBack\(\); return c \? \[mkBtn\(`🔥 Renascer na fogueira/); assert.match(camp, /let best = null, bd = 250/); assert.match(R('api/src/ReinoArcano.Api/World/Zone.Camp.cs'), /CampBack = 250/); });
test('o revezamento do Abismo aparece no painel quando um amigo deixou bastão', () => { const d = R('src/online/deeds.js'); assert.match(d, /if \(abyss\?\.baton\)/); assert.match(d, /act\('crypt', 'enter', 'abismo:r'\)/); assert.match(R('src/online/world.js'), /onAbyss\(a, b, c, by, ev\[5\]\)/); });
