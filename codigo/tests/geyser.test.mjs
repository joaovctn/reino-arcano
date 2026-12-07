// Gêiseres da Costa Vulcânica (item 28, correção do I12): a erupção roda de verdade
// aqui, com efeitos falsos — o bug era o ponto sem altura (y indefinido): o anel do
// aviso nascia com y NaN e o som quebrava em p.distanceTo antes do dano.
// Roda no Node: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GEYSER_OFF, eruptGeyser, geyserFx, geyserTick, geyserVents, pickVent } from '../src/world/geyser.js';

const heightAt = (x, z) => 100 + x * .01 + z * .02; // chão falso, mas determinístico
const R = { x: -620, z: 620 };
const sleep = ms => new Promise(r => setTimeout(r, ms));
function fakeFx(over = {}) {
  const calls = [];
  return { calls, fx: {
    playing: () => true,
    ring: p => calls.push(['ring', { ...p }]),
    steam: p => calls.push(['steam', { ...p }]),
    burst: p => calls.push(['burst', { ...p }]),
    boom: p => calls.push(['boom', { ...p }]),
    hurt: p => calls.push(['hurt', { ...p }]),
    hitPlayer: p => calls.push(['hitPlayer', { ...p }]),
    ...over
  } };
}

test('as 5 bocas têm altura do chão', () => {
  assert.deepEqual(GEYSER_OFF, [[0, 0], [42, -32], [-46, 22], [26, 48], [-22, -52]]);
  const vents = geyserVents(R, heightAt);
  assert.equal(vents.length, 5);
  for (const v of vents) {
    assert.ok(Number.isFinite(v.y), `boca sem y: ${JSON.stringify(v)}`);
    assert.equal(v.y, heightAt(v.x, v.z));
  }
  assert.deepEqual({ x: vents[0].x, z: vents[0].z }, { x: -620, z: 620 });
});

test('pickVent prefere as bocas perto do jogador; longe, sorteia qualquer uma', () => {
  const vents = geyserVents(R, heightAt);
  for (let i = 0; i < 20; i++) {
    const v = pickVent(vents, -620, 620); // em cima da boca central
    assert.ok(Math.hypot(-620 - v.x, 620 - v.z) < 60, 'escolheu uma boca longe com uma perto');
  }
  const far = new Set();
  for (let i = 0; i < 50; i++) far.add(pickVent(vents, 0, 0)); // longe de todas: qualquer uma vale
  assert.ok(far.size > 1, 'longe do vulcão, sempre a mesma boca');
});

test('a erupção avisa na hora (com y finito) e depois solta vapor e dano', async () => {
  const { calls, fx } = fakeFx();
  const p3 = eruptGeyser({ x: -620, z: 620 }, heightAt, fx, 10);
  assert.equal(p3.y, heightAt(-620, 620));
  assert.deepEqual(calls.map(c => c[0]), ['ring']); // só o aviso, na hora
  assert.ok(Number.isFinite(calls[0][1].y) && calls[0][1].y === heightAt(-620, 620), 'o aviso nasceu sem altura');
  await sleep(50);
  assert.deepEqual(calls.map(c => c[0]), ['ring', 'steam', 'burst', 'boom', 'hurt', 'hitPlayer']);
  for (const [, p] of calls) assert.ok(Number.isFinite(p.y), `efeito sem altura: ${JSON.stringify(p)}`);
});

test('a erupção aceita boca sem y (recalcula a altura) e não quebra', async () => {
  const { calls, fx } = fakeFx();
  eruptGeyser({ x: -578, z: 588 }, heightAt, fx, 10); // boca crua, só {x, z} — o formato antigo
  await sleep(50);
  assert.equal(calls.length, 6);
  assert.equal(calls[0][1].y, heightAt(-578, 588));
});

test('se o jogo não está rolando, a segunda fase não acontece', async () => {
  const { calls, fx } = fakeFx({ playing: () => false });
  eruptGeyser({ x: -620, z: 620 }, heightAt, fx, 10);
  await sleep(50);
  assert.deepEqual(calls.map(c => c[0]), ['ring']); // aviso sim, vapor/dano não
});

// ---------- I14: os efeitos de verdade rodam aqui (antes: só leitura de código em regions.js) ----------
// dependências falsas para a fábrica de efeitos: o V imita o Vector3 (tem distanceTo),
// o resto só grava o que recebeu. rand/rv determinísticos para o brilho não variar.
const realFx = (player = { x: 0, z: 0, vy: 0 }, S = { playing: true }) => {
  const calls = { shockRing: [], smoke: [], glowAdd: [], boom: [], hurtArea: [], damagePlayer: [] };
  const deps = {
    V: (x, y, z) => ({ x, y, z, distanceTo: () => 0 }),
    shockRing: (p, c, s, a, b, d) => calls.shockRing.push([p, c, s, a, b, d]),
    smoke: (p, ...rest) => calls.smoke.push([p, ...rest]),
    glow: { add: (...a) => calls.glowAdd.push(a) },
    sound: { boom: p => calls.boom.push(p) },
    hurtArea: (p, ...rest) => calls.hurtArea.push([p, ...rest]),
    damagePlayer: (n, o) => calls.damagePlayer.push([n, o]),
    player, S,
    rand: (a, b) => a,
    rv: () => 0
  };
  return { calls, fx: geyserFx(deps) };
};

test('geyserFx: cada efeito recebe o ponto como Vector3 (com y) (I12)', () => {
  const { calls, fx } = realFx();
  const p = { x: -620, y: 12, z: 620 };
  fx.ring(p); fx.steam(p); fx.burst(p); fx.boom(p); fx.hurt(p);
  assert.equal(calls.shockRing.length, 1);
  assert.deepEqual([calls.shockRing[0][0].x, calls.shockRing[0][0].y, calls.shockRing[0][0].z], [-620, 12, 620]);
  assert.equal(calls.smoke.length, 1);
  assert.deepEqual([calls.smoke[0][0].x, calls.smoke[0][0].y, calls.smoke[0][0].z], [-620, 12, 620]);
  assert.equal(calls.glowAdd.length, 24);
  assert.ok(calls.glowAdd.every(a => a[1] === 12), 'o brilho sai da altura da boca (y), não do chão');
  assert.equal(calls.boom.length, 1);
  assert.equal(typeof calls.boom[0].distanceTo, 'function'); // o som precisa dele — ponto cru quebrava
  assert.equal(calls.hurtArea.length, 1);
  assert.equal(calls.hurtArea[0][1], 4.5);
  assert.equal(calls.hurtArea[0][2], 20);
});

test('geyserFx.hitPlayer: perto leva dano e arremesso; longe, nada', () => {
  const player = { x: 0, z: 0, vy: 0 };
  const { calls, fx } = realFx(player);
  fx.hitPlayer({ x: 2, y: 0, z: 2 });
  assert.equal(calls.damagePlayer.length, 1);
  assert.equal(calls.damagePlayer[0][0], 12);
  assert.equal(player.vy, 9);
  fx.hitPlayer({ x: 100, y: 0, z: 100 });
  assert.equal(calls.damagePlayer.length, 1);
  player.vy = 12; // já voando alto, o arremesso não puxa para baixo
  fx.hitPlayer({ x: 0, y: 0, z: 0 });
  assert.equal(player.vy, 12);
});

test('geyserFx.playing reflete o jogo', () => {
  const { fx } = realFx({ x: 0, z: 0, vy: 0 }, { playing: false });
  assert.equal(fx.playing(), false);
});

test('erupção completa pelos efeitos de verdade: aviso, vapor, dano', async () => {
  const player = { x: -620, z: 620, vy: 0 };
  const { calls, fx } = realFx(player);
  eruptGeyser({ x: -620, y: 12, z: 620 }, () => 12, fx, 10);
  assert.equal(calls.shockRing.length, 1); // o aviso sai na hora
  assert.equal(calls.damagePlayer.length, 0); // o dano só depois
  await sleep(50);
  assert.equal(calls.smoke.length, 1);
  assert.equal(calls.glowAdd.length, 24);
  assert.equal(calls.boom.length, 1);
  assert.equal(calls.hurtArea.length, 1);
  assert.equal(calls.damagePlayer.length, 1); // o jogador estava em cima da boca
  assert.equal(player.vy, 9);
});

test('geyserTick: conta, erupção a cada 5–9 s, parado quando inativo', () => {
  let g = geyserTick(3, 1, true);
  assert.deepEqual(g, { t: 2, erupt: false });
  g = geyserTick(0.5, 1, true);
  assert.equal(g.erupt, true);
  assert.ok(g.t >= 5 && g.t <= 9, 'a próxima erupção é em 5–9 s, t=' + g.t);
  g = geyserTick(3, 1, false);
  assert.deepEqual(g, { t: 3, erupt: false }); // fora da região, o relógio não anda
  g = geyserTick(0, 1, false);
  assert.deepEqual(g, { t: 0, erupt: false }); // mesmo zerado, sem jogo não erupciona
});
