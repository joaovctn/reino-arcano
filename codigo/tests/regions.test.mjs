// Nova região: Costa Vulcânica (item 28) — quarta região, com chão de basalto, gêiseres
// como regra de combate e um chefe de fogo, reaproveitando o sistema de regiões.
// O sistema de regiões importa three.js, então a estrutura é conferida por leitura de
// código; o que é puro (VOLCANO, superfície de basalto) é testado de verdade.
// Roda no Node: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VOLCANO } from '../src/world/mapdata.js';
import { GEYSER_OFF } from '../src/world/geyser.js';
import { surfaceAt } from '../src/core/footsteps.js';

const regions = readFileSync(new URL('../src/world/regions.js', import.meta.url), 'utf8');
const entry = id => { const m = regions.match(new RegExp(`\\{ id: '${id}', name: '([^']+)', icon: '([^']+)', x: ([^,]+), z: ([^,]+), r: ([^,]+), weather: '([^']+)', types: \\[([^\\]]+)\\], boss: '([^']+)', bossName: '([^']+)', reward: (\\d+) \\}`)); assert.ok(m, `região ${id} sem entrada no formato esperado`); return { name: m[1], icon: m[2], x: m[3], z: m[4], r: m[5], weather: m[6], types: m[7], boss: m[8], bossName: m[9], reward: +m[10] }; };

test('a Costa Vulcânica existe e usa o ponto único do mapa', () => {
  assert.deepEqual(VOLCANO, { x: -620, z: 620, r: 280 });
  const v = entry('volcano');
  assert.equal(v.name, 'Costa Vulcânica'); assert.equal(v.icon, '🌋');
  assert.equal(v.x, 'VOLCANO.x'); assert.equal(v.z, 'VOLCANO.z'); assert.equal(v.r, 'VOLCANO.r');
  assert.equal(v.weather, 'cloudy'); assert.equal(v.boss, 'boss');
  assert.equal(v.bossName, 'Colosso de Magma'); assert.equal(v.reward, 50);
});

test('as 4 regiões têm ids únicos, climas válidos e chefes próprios', () => {
  const weather = readFileSync(new URL('../src/core/weather.js', import.meta.url), 'utf8');
  const kindsSrc = weather.slice(weather.indexOf('const KINDS = {'));
  const kinds = [...kindsSrc.matchAll(/(\w+): \{/g)].map(m => m[1]); // só as chaves de nível superior têm '{' depois dos ':'
  const ids = [], bosses = [];
  for (const id of ['snow', 'swamp', 'forest', 'volcano']) {
    const r = entry(id);
    ids.push(id); bosses.push(r.bossName);
    assert.ok(kinds.includes(r.weather), `clima inválido na região ${id}: ${r.weather}`);
    assert.ok(r.types.length >= 3, `região ${id} com poucos tipos de inimigo`);
  }
  assert.equal(new Set(ids).size, 4, 'ids de região duplicados');
  assert.equal(new Set(bosses).size, 4, 'chefes duplicados');
});

test('a Costa Vulcânica tem inimigos de fogo e o chefe é tingido de brasa', () => {
  const v = entry('volcano');
  assert.ok(v.types.includes("'efire'"), 'faltam elementais de fogo na região');
  assert.ok(regions.includes("if (a.R.id === 'volcano') for (const m of e.mats) m.color?.lerp(new THREE.Color('#ff6b35'), .6);"), 'chefe sem tingimento de fogo');
});

test('o chão da Costa Vulcânica é basalto (pedra), não neve', () => {
  assert.equal(surfaceAt(VOLCANO.x, VOLCANO.z, 0, 150, 0), 'stone'); // alto, mas quente: a regra da altitude não pode vencer
  assert.equal(surfaceAt(VOLCANO.x + 100, VOLCANO.z - 50, 0, 140, .8), 'stone'); // nem com neve acumulada
  const terrain = readFileSync(new URL('../src/world/terrain.js', import.meta.url), 'utf8');
  assert.ok(terrain.includes('float kVolc = 1.0 - smoothstep(180.0, 280.0, distance(vWP.xz, vec2(-620.0, 620.0)));'), 'shader sem a mancha de basalto');
  assert.ok(terrain.includes("diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.32, .3, .36) + vec3(.05, .02, .01), kVolc * .85);"), 'shader sem escurecer para basalto');
});

test('gêiseres: 5 bocas, erupção com aviso, dano e arremesso (I14)', () => {
  // as bocas e os efeitos rodam de verdade em tests/geyser.test.mjs; aqui só a fiação em regions.js
  assert.deepEqual(GEYSER_OFF, [[0, 0], [42, -32], [-46, 22], [26, 48], [-22, -52]]);
  assert.ok(regions.includes("import { eruptGeyser, geyserFx, geyserTick, geyserVents, pickVent } from './geyser.js';"), 'regions.js não usa o módulo do gêiser');
  assert.ok(regions.includes('geyserFx({ V, shockRing, smoke, glow, sound, hurtArea, damagePlayer, player, S, rand, rv })'), 'os efeitos de verdade deviam vir da fábrica');
  assert.ok(regions.includes('geyserTick(geyserT, dt, S.playing)'), 'o temporizador devia ser o geyserTick');
  assert.ok(regions.includes('eruptGeyser(pickVent(geyserVents(cur, heightAt), player.x, player.z), heightAt, GEYSER_FX)'), 'a erupção devia usar a boca mais perto');
  assert.ok(regions.includes("if (R.id === 'volcano') for (const v of geyserVents(R, heightAt))"), 'falta o cone de basalto nas bocas');
});

test('o selo do Titã agora tem 4 fragmentos (um por região)', () => {
  assert.ok(regions.includes("['snow', 'swamp', 'forest', 'volcano'].filter(id => meta.regions[id]).length"), 'contagem do selo sem a 4ª região');
  assert.ok(regions.includes('Fragmento do selo ${nf}/4'), 'selo sem o /4');
  assert.ok(regions.includes('nf >= 4'), 'selo completo sem exigir os 4');
  const en2 = readFileSync(new URL('../src/ui/i18n_en2.js', import.meta.url), 'utf8');
  assert.ok(en2.includes("Fragmento do selo ${nf}/4': '🏆 ${R.bossName} defeated! +${R.reward} 💎 · 🔹 Seal fragment ${nf}/4'"), 'falta a tradução do selo com /4');
  assert.ok(en2.includes("'Costa Vulcânica': 'Volcanic Coast'"), 'falta a tradução do nome da região');
  assert.ok(en2.includes("'Colosso de Magma': 'Magma Colossus'"), 'falta a tradução do chefe');
});
