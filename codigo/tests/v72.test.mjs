import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CONE, pickConeTarget } from '../src/magic/targeting.js';
import { GATES, gateOf, nearGate } from '../src/online/gates_calc.js';
import { mageSkill } from '../src/online/state.js';
const foe = (x, z, o = {}) => ({ alive: true, pos: { x, z }, ...o }), me = { x: 0, z: 0 }, ahead = { x: 0, z: -1 };
test('ajuda de mira: pega quem está no centro da tela, e nunca o rival do duelo', () => {
  const a = foe(1, -20), b = foe(6, -18); assert.equal(pickConeTarget(me, ahead, [b, a]), a);
  assert.equal(pickConeTarget(me, ahead, [foe(0, -10, { rival: 7 })]), null); assert.equal(pickConeTarget(me, ahead, [foe(0, -10, { cloak: true }), foe(0, -10, { alive: false })]), null);
  assert.equal(pickConeTarget(me, ahead, [foe(0, 12)]), null, 'atrás não vale'); assert.equal(pickConeTarget(me, ahead, [foe(0, -CONE.range - 1)]), null, 'longe demais'); assert.equal(pickConeTarget(me, ahead, [foe(12, -12)]), null, 'fora do cone');
});
test('ajuda de mira: o alvo de agora tem folga e a mira não fica pulando', () => { const a = foe(1.2, -20), b = foe(.9, -20); assert.equal(pickConeTarget(me, ahead, [a, b], a), a); assert.equal(pickConeTarget(me, ahead, [a, b]), b); });
test('portais: na praça, separados, e o convite só aparece perto', () => {
  for (const g of GATES) { assert.ok(Math.hypot(g.x, g.z) < 60, g.id); assert.equal(nearGate({ x: g.x + 1, z: g.z + 2 }).gate, g); for (const o of GATES) if (o !== g) assert.ok(Math.hypot(o.x - g.x, o.z - g.z) > 6); }
  assert.equal(nearGate({ x: 0, z: 0 }), null); assert.equal(gateOf('fornalha').id, 'fornalha');
});
test('cura e escudo do Mago existem no servidor com a mesma recarga da tela', () => {
  assert.equal(mageSkill('heal'), 'heal'); assert.equal(mageSkill('shield'), 'shield'); const srv = fs.readFileSync(new URL('../api/src/ReinoArcano.Api/World/WorldData.cs', import.meta.url), 'utf8'), cli = fs.readFileSync(new URL('../src/magic/spells.js', import.meta.url), 'utf8');
  for (const id of ['heal', 'shield']) assert.equal(+cli.match(new RegExp(id + ': (\\d+)', 'g')).map(m => m.split(': ')[1]).find(v => v > 5000) / 1000, +srv.match(new RegExp(`new\\("${id}", "mage", 0, (\\d+)`))[1], id);
});
