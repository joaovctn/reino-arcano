// Regras do que o cooperativo aceita do outro jogador (comportamento, não texto do código)
import { test } from 'node:test'; import assert from 'node:assert/strict';
import { acceptHit, acceptHurt, allowMessage, HIT_MAX, HURT_BUDGET_PER_S, HURT_MAX, MSG_PER_S } from '../src/net/p2pguard.js';
const base = { now: 1000, isHost: false, fromHost: true, mode: 'battle' };
test('hóspede leva dano de monstro mandado pelo dono da sala', () => assert.equal(acceptHurt({ ...base, st: {}, value: 12 }), 12));
test('hurt é recusado do hóspede para o dono, fora da batalha, negativo ou NaN', () => {
  for (const o of [{ isHost: true }, { fromHost: false }, { mode: 'duel' }, { value: -5 }, { value: NaN }, { value: '30' }]) assert.equal(acceptHurt({ ...base, st: {}, value: 12, ...o }), 0, JSON.stringify(o));
});
test('hurt tem teto por golpe e por segundo, e a janela renova', () => {
  const st = {}; assert.equal(acceptHurt({ ...base, st, value: 9999 }), HURT_MAX);
  let sum = HURT_MAX; for (let i = 0; i < 20; i++) sum += acceptHurt({ ...base, st, value: 60 });
  assert.equal(sum, HURT_BUDGET_PER_S); assert.equal(acceptHurt({ ...base, st, now: 2100, value: 60 }), 60);
});
test('hit só vale no dono, com alcance de magia longa mas não infinito', () => {
  const h = { now: 5, isHost: true, dist: 120 };
  assert.equal(acceptHit({ ...h, st: {}, value: 80 }), 80); assert.equal(acceptHit({ ...h, st: {}, value: 1e9 }), HIT_MAX);
  assert.equal(acceptHit({ ...h, st: {}, value: 80, dist: 900 }), 0); assert.equal(acceptHit({ ...h, st: {}, value: 80, isHost: false }), 0); assert.equal(acceptHit({ ...h, st: {}, value: 80, dist: NaN }), 0);
});
test('enxurrada de mensagens é cortada e volta no segundo seguinte', () => {
  const st = {}; let ok = 0; for (let i = 0; i < 1000; i++) ok += allowMessage(st, 10); assert.equal(ok, MSG_PER_S); assert.equal(allowMessage(st, 1200), true);
});
