// Duelo contra o computador: regras puras (world/duelcalc.js) e fiação (world/duel.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DUEL_DIFFS, FOE, newMatch, endRound, iWonMatch, pickAttack, lead, keepRange, splash, duelReward } from '../src/world/duelcalc.js';
const src = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

test('melhor de 3: quem faz 2 rodadas vence; rodada só conta durante a luta', () => {
  const m = newMatch('mestre');
  endRound(m, true); assert.equal(m.me, 0, 'na contagem não conta');
  m.phase = 'fight'; endRound(m, true); assert.deepEqual([m.me, m.foe, m.round, m.phase], [1, 0, 2, 'between']);
  m.phase = 'fight'; endRound(m, false); assert.equal(m.over, false);
  m.phase = 'fight'; endRound(m, true); assert.ok(m.over && iWonMatch(m));
  m.phase = 'fight'; endRound(m, false); assert.equal(m.foe, 1, 'depois do fim nada muda');
});
test('rival escolhe a magia pela distância e pela recarga', () => {
  const all = { bolt: 0, fire: 0, frost: 0 };
  assert.equal(pickAttack(all, 6, .9), 'frost');
  assert.equal(pickAttack(all, 15, .1), 'fire');
  assert.equal(pickAttack(all, 15, .9), 'bolt');
  assert.equal(pickAttack({ bolt: 1, fire: 1, frost: 1 }, 15, .5), null);
});
test('mira com antecipação e erro limitado', () => {
  assert.deepEqual(lead({ x: 0, z: 0 }, { x: 2, z: -1 }, 1, 0, .5, .5), { x: 2, z: -1 });
  const p = lead({ x: 0, z: 0 }, { x: 0, z: 0 }, 1, 1.5, 1, 0); assert.ok(Math.abs(p.x) <= 1.5 && Math.abs(p.z) <= 1.5);
});
test('distância de luta e explosão com queda', () => {
  assert.equal(keepRange(5), -1); assert.equal(keepRange(15), 0); assert.equal(keepRange(30), 1);
  assert.equal(splash(10, 0, 4), 10); assert.equal(splash(10, 4, 4), 0); assert.ok(splash(10, 2, 4) < 10);
});
test('dificuldade sobe a vida e a reação; prêmio cheio só na 1ª vitória do dia', () => {
  const [a, m, x] = ['aprendiz', 'mestre', 'arquimago'].map(k => DUEL_DIFFS[k]);
  assert.ok(a.hp < m.hp && m.hp < x.hp && a.dodge < x.dodge && a.aim > x.aim);
  assert.equal(duelReward('mestre', 20261210, null), 20);
  assert.equal(duelReward('mestre', 20261210, { day: 20261210, won: ['mestre'] }), 3);
  assert.equal(duelReward('mestre', 20261211, { day: 20261210, won: ['mestre'] }), 20);
  assert.ok(FOE.bolt.tele > 0 && FOE.fire.tele > 0 && FOE.frost.tele > 0, 'toda magia do rival tem aviso');
});
test('fiação: modo duel aceita dano, queda vira rodada perdida, escudo bloqueia, menu liga', () => {
  const p = src('player.js');
  assert.ok(p.includes("S.mode === 'duel') || !S.playing) return;"));
  assert.ok(p.includes("else if (S.mode === 'duel') { stats.hp = 1; player.invuln = 3; duelPlayerDown(); }"));
  assert.ok(src('enemies/enemies.js').includes('if (e.duelWard > 0)'));
  const m = src('main.js');
  assert.ok(m.includes("sys('duelo', () => updateDuel(dt, now));") && m.includes('stopDuel();'));
  assert.equal((m.match(/'arena', 'duelai'\]/g) || []).length, 3, 'botão liga/desliga junto com os outros modos');
});

// Grama na GPU: UniformsUtils.merge clona texturas; o material precisa apontar para as texturas reais,
// senão o refreshGrassGPU() não chega à GPU (grama flutuando sobre crateras, grama no chão queimado).
test('grama GPU usa as texturas reais de altura e marcas (não cópias)', () => {
  const g = src('world/grassgpu.js');
  assert.ok(g.includes('mat.uniforms.hTex.value = gpuGrass.hTex; mat.uniforms.fTex.value = gpuGrass.fTex;'));
});
