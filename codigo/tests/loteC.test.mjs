// v27 lote C: praça online (conferência do que chega da rede), chefe da semana e fiação dos módulos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parsePlaza } from '../src/net/plazacalc.js';
import { raidSpec, raidWeekKey, RAIDS } from '../src/world/worldboss.js';
const src = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

test('praça: aceita um pacote normal', () => {
  const d = parsePlaza(JSON.stringify({ n: 'João', x: 10, z: -5, r: 1.2, l: { robe: '#166534' } }));
  assert.deepEqual(d, { name: 'João', x: 10, z: -5, r: 1.2, look: { robe: '#166534' } });
});
test('praça: recusa lixo, números fora do mapa e cores que não são #RRGGBB', () => {
  assert.equal(parsePlaza('não é json'), null);
  assert.equal(parsePlaza(JSON.stringify({ x: 1e9, z: 0 })), null);
  assert.equal(parsePlaza(JSON.stringify({ x: 'a', z: 0 })), null);
  const d = parsePlaza(JSON.stringify({ n: '<img src=x onerror=alert(1)>', x: 0, z: 0, l: { hat: 'red;background:url(x)' } }));
  assert.ok(!/[<>=()]/.test(d.name)); assert.deepEqual(d.look, {});
});
test('chefe da semana: semana muda a cada 7 dias e o chefe gira', () => {
  assert.equal(raidWeekKey(new Date(2026, 0, 5)), 0);
  assert.equal(raidWeekKey(new Date(2026, 0, 11)), 0);
  assert.equal(raidWeekKey(new Date(2026, 0, 12)), 1);
  assert.notEqual(raidSpec(0).name, raidSpec(1).name);
  assert.equal(raidSpec(RAIDS.length).name, raidSpec(0).name);
  assert.ok(raidSpec(3).raid && raidSpec(3).hpMul > 3);
});
test('fiação: história, profissões, aprendiz e praça rodam no laço', () => {
  const m = src('main.js');
  for (const f of ['updatePlaza(dt)', 'updateProfessions(dt)', 'updateCompanion(dt, now)', 'updateChain()']) assert.ok(m.includes(f), f);
  assert.ok(src('enemies/enemies.js').includes('repKill(e); chainKill();'));
});
test('deserto: grama some por sorteio e o chão ganha cor de areia', () => {
  assert.ok(src('world/grassgpu.js').includes('hsh(cell + 2.3) < desert'));
  assert.ok(src('world/terrain.js').includes('kDesert'));
});
