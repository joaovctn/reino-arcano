// Relatório completo da partida (item 21): dano por magia, tempo por onda e maior sequência
// de acertos. Os dados vivem em meta/matchstats.js (puro, sem DOM); a fiação com o jogo é
// conferida por leitura de código, como nos outros testes da suíte. Roda no Node: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KIND_NAME, fmtDur, mCast, mDmg, mHit, mHurt, match, resetMatch, topDmg, topSpell, waveEnd, waveStart } from '../src/meta/matchstats.js';

test('resetMatch zera os campos do relatório', () => {
  resetMatch(100);
  assert.deepEqual(match.dmgByKind, {});
  assert.deepEqual(match.waveTimes, []);
  assert.equal(match.hitStreak, 0);
  assert.equal(match.maxHitStreak, 0);
  assert.equal(match.waveT0, 0);
});

test('mDmg acumula por tipo e no total; topDmg ordena e limita', () => {
  resetMatch();
  mDmg('fire', 10); mDmg('bolt', 30); mDmg('fire', 5); mDmg('', 2);
  assert.equal(match.dmg, 47);
  assert.deepEqual(match.dmgByKind, { fire: 15, bolt: 30, outro: 2 });
  assert.deepEqual(topDmg(2), [{ kind: 'bolt', dmg: 30 }, { kind: 'fire', dmg: 15 }]);
  assert.equal(topDmg(1).length, 1);
});

test('todo tipo de dano do jogo tem nome no relatório', () => {
  const kinds = new Set();
  for (const f of ['../src/magic/spells.js', '../src/magic/forge.js', '../src/magic/alts.js', '../src/enemies/variety.js', '../src/magic/combat2.js']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    for (const m of src.matchAll(/withKind\('([a-z]+)'/g)) kinds.add(m[1]);
  }
  for (const k of kinds) assert.ok(KIND_NAME[k], `falta nome para o tipo ${k}`);
});

test('tempo por onda: abrir fecha a anterior; fechar sem onda não faz nada', () => {
  resetMatch();
  waveStart(1000); waveStart(31000); // onda 1 durou 30 s
  assert.deepEqual(match.waveTimes, [30]);
  waveEnd(46000); // onda 2 durou 15 s
  assert.deepEqual(match.waveTimes, [30, 15]);
  waveEnd(50000); // sem onda aberta: nada muda
  assert.deepEqual(match.waveTimes, [30, 15]);
});

test('sequência de acertos: soma, guarda o máximo e zera ao levar dano', () => {
  resetMatch();
  mHit(); mHit(); mHit();
  assert.equal(match.hitStreak, 3); assert.equal(match.maxHitStreak, 3);
  mHurt(); // levou dano: a sequência atual zera, o máximo fica
  assert.equal(match.hitStreak, 0); assert.equal(match.maxHitStreak, 3);
  mHit(); mHit();
  assert.equal(match.hitStreak, 2); assert.equal(match.maxHitStreak, 3);
});

test('fmtDur formata segundos como m:ss', () => {
  assert.equal(fmtDur(5), '0:05');
  assert.equal(fmtDur(42), '0:42');
  assert.equal(fmtDur(65), '1:05');
  assert.equal(fmtDur(600), '10:00');
});

test('topSpell continua funcionando (não quebrou o resumo antigo)', () => {
  resetMatch();
  mCast('fireball'); mCast('fireball'); mCast('bolt');
  assert.deepEqual(topSpell(), { id: 'fireball', n: 2 });
});

test('fiação: dano real alimenta o relatório e a tela de fim mostra os dados', () => {
  const enemies = readFileSync(new URL('../src/enemies/enemies.js', import.meta.url), 'utf8');
  assert.ok(enemies.includes("import { mDmg, mHit, match } from '../meta/matchstats.js'"), 'enemies.js sem importar mDmg/mHit');
  assert.ok(enemies.includes('mDmg(hitKind.k, applied)'), 'damageEnemy não registra o dano por magia');
  assert.ok(enemies.includes('mHit()'), 'damageEnemy não soma o acerto');
  const player = readFileSync(new URL('../src/player.js', import.meta.url), 'utf8');
  assert.ok(player.includes('mHurt()'), 'damagePlayer não zera a sequência ao levar dano');
  const battle = readFileSync(new URL('../src/enemies/battle.js', import.meta.url), 'utf8');
  assert.ok(battle.includes('waveStart(performance.now())'), 'nextWave não abre o tempo da onda');
  const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
  assert.ok(hud.includes('waveEnd(performance.now())'), 'showEnd não fecha a última onda');
  assert.ok(hud.includes("rep.id = 'endreport'"), 'showEnd não cria o bloco do relatório');
  assert.ok(hud.includes('topDmg(3)'), 'relatório sem dano por magia');
  assert.ok(hud.includes('match.waveTimes'), 'relatório sem tempo por onda');
  assert.ok(hud.includes('match.maxHitStreak'), 'relatório sem sequência de acertos');
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  assert.ok(css.includes('#endreport'), 'sem estilo para o relatório');
});
