// v27 lote B: reputação, mercador do dia (sorteio com semente), classes e placar por classe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rankFor, seeded } from '../src/meta/repcalc.js';
import { rollItem } from '../src/meta/gearcalc.js';
const src = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

test('patamares de reputação', () => {
  assert.equal(rankFor(0), 0); assert.equal(rankFor(99), 0); assert.equal(rankFor(100), 1);
  assert.equal(rankFor(300), 2); assert.equal(rankFor(1499), 3); assert.equal(rankFor(99999), 4);
});
test('mesma semente = mesmas ofertas; outro dia = outras', () => {
  const offers = d => { const r = seeded(d); return [0, 1, 2].map(() => { const it = rollItem(null, r, 1); return it.slot + it.rar + it.v; }); };
  assert.deepEqual(offers(20261209), offers(20261209));
  assert.notDeepEqual(offers(20261209), offers(20261210));
});
test('o gerador com semente fica entre 0 e 1', () => {
  const r = seeded(42); for (let i = 0; i < 1000; i++) { const v = r(); assert.ok(v >= 0 && v < 1); }
});
test('classe entra no dano (enemies.js) e no custo (spells.js)', () => {
  assert.ok(src('enemies/enemies.js').includes('combatMul(e)') && src('enemies/enemies.js').includes('dmg *= classMul(hitKind.k)'));
  assert.ok(src('magic/spells.js').includes('masteryCost(id) * classCost(id)'));
});
test('placar: envia a classe e filtra também no cliente (API antiga ignora &cls=)', () => {
  const l = src('meta/leaderboard.js');
  assert.ok(l.includes('class: e.cls || null'));
  assert.ok(l.includes('const byCls = (list, cls) =>'));
});
test('cooperativo: visual do amigo só aceita cores #RRGGBB', () => {
  assert.ok(src('net/coop.js').includes("hex = v => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)"));
});
