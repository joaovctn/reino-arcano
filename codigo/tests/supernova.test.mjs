// Supernova: recarga de 2 min, dano ×6 (o maior do jogo) e área de 45 m.
// O combo buraco negro + meteoro continua existindo; em recarga, o meteoro
// explode normal (sem supernova) e o jogo avisa — as magias separadas mantêm
// os cooldowns normais delas.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SUPERNOVA_CD_MS, SUPERNOVA_DMG, SUPERNOVA_MULT, SUPERNOVA_RADIUS,
  supernovaLabel, supernovaLeftMs, supernovaReady, supernovaTrigger
} from '../src/magic/supernova.js';

// Visual da explosão (src/magic/spells.js, explodeCore): tem que parecer o ataque
// mais poderoso do jogo — cúpula de luz, clarão duplo, anel branco enorme.
const spells = readFileSync(new URL('../src/magic/spells.js', import.meta.url), 'utf8');
const nova = spells.slice(spells.indexOf('if (nova) {'), spells.indexOf('for (let i = 0; i < 10; i++) { const a = i / 10'));

test('visual da supernova: cúpula de luz + segundo clarão + anel branco enorme', () => {
  assert.ok(nova.includes('domeMat.clone()'), 'devia ter a cúpula de luz (domeMat)');
  assert.ok(nova.includes('max: 150'), 'a cúpula devia expandir até 150 m');
  assert.ok(nova.includes("flashLight(p.clone().add(V(0, 40, 0)), '#fff7d6', 6000, 1.8)"), 'devia ter o segundo clarão, mais alto e mais forte');
  assert.ok(nova.includes('shockRing(p, [6, 6, 5], 4, 160, 1.4, .5)'), 'devia ter o anel branco de 160 m');
  assert.ok(nova.includes('for (let i = 0; i < 150; i++) glow.add'), 'devia ter 150 faíscas douradas (antes: 90)');
  assert.ok(nova.includes('for (let i = 0; i < 32; i++)'), 'devia ter 32 espinhos de pedra (antes: 24)');
});

test('visual da supernova: brasas e fogo mais densos, cratera com brasa duradoura', () => {
  assert.ok(spells.includes('embers(p, nova ? 200 : 60, 8)'), 'brasas da supernova: 200 (antes: 140)');
  assert.ok(spells.includes('fire(p, nova ? 220 : 80, 5, 16, 3.5, 1.3)'), 'fogo da supernova: 220 (antes: 160)');
  assert.ok(spells.includes('mods.craterBurn ? 60 : 24'), 'brasa da cratera mais duradoura (antes: 40/16)');
  assert.ok(spells.includes('max: nova ? 140 : 45'), 'onda de choque no chão maior na supernova (antes: 110)');
});

test('constantes: 2 min de recarga, ×6 de dano, raio 45 m, dano base 84', () => {
  assert.equal(SUPERNOVA_CD_MS, 120000);
  assert.equal(SUPERNOVA_MULT, 6);
  assert.equal(SUPERNOVA_RADIUS, 45);
  assert.equal(SUPERNOVA_DMG, 84); // 14 do meteoro × 6
  assert.ok(SUPERNOVA_DMG > 14 * 2, 'maior que o ×2 antigo');
});

test('supernovaReady: pronta no começo, em recarga por 2 min depois de disparar', () => {
  assert.equal(supernovaReady(-Infinity, 0), true);
  assert.equal(supernovaReady(1000, 1000), false);
  assert.equal(supernovaReady(1000, 1000 + 119999), false);
  assert.equal(supernovaReady(1000, 1000 + 120000), true);
  assert.equal(supernovaReady(1000, 1000 + 300000), true);
});

test('supernovaLeftMs: conta regressiva exata, nunca negativa', () => {
  assert.equal(supernovaLeftMs(-Infinity, 0), 0);
  assert.equal(supernovaLeftMs(1000, 1000), 120000);
  assert.equal(supernovaLeftMs(1000, 61000), 60000);
  assert.equal(supernovaLeftMs(1000, 121000), 0);
  assert.equal(supernovaLeftMs(1000, 999999), 0);
});

test('supernovaLabel: pronta ou "em M:SS" com zero à esquerda', () => {
  assert.equal(supernovaLabel(-Infinity, 0), '☀️ Supernova pronta!');
  assert.equal(supernovaLabel(1000, 1000), '☀️ Supernova pronta em 2:00');
  assert.equal(supernovaLabel(1000, 61000), '☀️ Supernova pronta em 1:00');
  assert.equal(supernovaLabel(1000, 112000), '☀️ Supernova pronta em 0:09');
  assert.equal(supernovaLabel(1000, 121000), '☀️ Supernova pronta!');
});

test('supernovaTrigger: dispara com ×6 quando pronta; em recarga não dispara e não multiplica', () => {
  assert.deepEqual(supernovaTrigger(-Infinity, 0), { fire: true, mult: 6 });
  assert.deepEqual(supernovaTrigger(5000, 6000), { fire: false, mult: 1 });
  assert.deepEqual(supernovaTrigger(5000, 125000), { fire: true, mult: 6 });
  // dois disparos seguidos: o segundo cai na recarga do primeiro
  const first = supernovaTrigger(-Infinity, 10000);
  assert.equal(first.fire, true);
  assert.deepEqual(supernovaTrigger(10000, 11000), { fire: false, mult: 1 });
  assert.deepEqual(supernovaTrigger(10000, 130000), { fire: true, mult: 6 });
});

test('dano no cenário: árvores da supernova ficam caídas como destroços (25 s)', () => {
  const destruction = readFileSync(new URL('../src/fx/destruction.js', import.meta.url), 'utf8');
  assert.ok(destruction.includes('export function topple(t, from, life = 9)'), 'topple devia aceitar a duração da queda');
  assert.ok(destruction.includes('landed: false, life, t'), 'a duração devia ir para o faller');
  assert.ok(spells.includes("topple(t, p, nova ? 25 : 9)"), 'só a supernova devia deixar as árvores caídas por 25 s (meteoro normal: 9 s)');
});
