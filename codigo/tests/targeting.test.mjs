// Mira em terceira pessoa: seleção do alvo assistido e o fluxo mirar → lançar → acertar.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ASSIST_RADIUS, assistPoint, pickAssistTarget } from '../src/magic/targeting.js';

// inimigo sintético: só o que a mira olha (vivo, visível, posição)
const foe = (x, z, extra = {}) => ({ alive: true, cloak: false, pos: { x, y: 0, z }, ...extra });

test('ASSIST_RADIUS é 14 m, como o assist antigo', () => assert.equal(ASSIST_RADIUS, 14));

test('pickAssistTarget: o mais perto do ponto mirado ganha', () => {
  const list = [foe(30, 0), foe(5, 0), foe(12, 0)];
  assert.equal(pickAssistTarget({ x: 0, z: 0 }, list), list[1]);
});

test('pickAssistTarget: fora do raio não puxa', () => {
  assert.equal(pickAssistTarget({ x: 0, z: 0 }, [foe(14, 0)]), null); // na borda: fora (é <, não <=)
  assert.equal(pickAssistTarget({ x: 0, z: 0 }, [foe(13.9, 0)]).pos.x, 13.9);
  assert.equal(pickAssistTarget({ x: 0, z: 0 }, []), null);
});

test('pickAssistTarget: ignora morto e invisível', () => {
  const dead = foe(2, 0, { alive: false }), hidden = foe(3, 0, { cloak: true });
  assert.equal(pickAssistTarget({ x: 0, z: 0 }, [dead, hidden]), null);
  assert.equal(pickAssistTarget({ x: 0, z: 0 }, [dead, hidden, foe(6, 0)]).pos.x, 6);
});

test('pickAssistTarget: respeita o raio pedido', () => {
  assert.equal(pickAssistTarget({ x: 0, z: 0 }, [foe(10, 0)], 5), null);
  assert.equal(pickAssistTarget({ x: 0, z: 0 }, [foe(10, 0)], 20).pos.x, 10);
});

test('assistPoint: com alvo, o ponto final é o alvo; sem alvo, é o ponto mirado', () => {
  const t = foe(5, 0), list = [t];
  assert.deepEqual(assistPoint({ x: 0, z: 0 }, list), { x: 5, z: 0, target: t });
  assert.deepEqual(assistPoint({ x: 0, z: 0 }, []), { x: 0, z: 0, target: null });
});

// Fluxo completo (sem navegador): selecionar → mirar → lançar → o acerto é o que a mira indicava.
// A magia explode no ponto final com um raio de dano; o inimigo dentro do raio é atingido.
const hit = (cast, enemy, radius) => Math.hypot(enemy.pos.x - cast.x, enemy.pos.z - cast.z) < radius;
test('fluxo: mira puxou para o inimigo → o lançamento acerta ele', () => {
  const enemy = foe(30, 4), others = [foe(60, 0)];
  const aim = { x: 28, z: 0 }; // mirado perto do inimigo, longe dos outros
  const cast = assistPoint(aim, [enemy, ...others]);
  assert.equal(cast.target, enemy);
  assert.equal(hit(cast, enemy, 6), true); // meteoro acerta onde a mira indicava
  assert.equal(hit(cast, others[0], 6), false);
});

test('fluxo: sem alvo perto → o lançamento cai onde mirou (e erra o inimigo longe)', () => {
  const enemy = foe(50, 0);
  const cast = assistPoint({ x: 0, z: 0 }, [enemy]);
  assert.equal(cast.target, null);
  assert.equal(hit(cast, enemy, 6), false); // a retícula mostrava o chão vazio: sem surpresa
});

test('fluxo: a mira assistida não troca o alvo por um mais perto da tela e sim do ponto', () => {
  // A é o mais perto do PONTO mirado (é ele que a magia pega); B está longe do ponto.
  const a = foe(12, 0), b = foe(40, 0);
  assert.equal(pickAssistTarget({ x: 10, z: 0 }, [a, b]), a);
});

// Fiação: o assist, o HUD e o laço usam o MESMO critério — sem divergência.
const aim = readFileSync(new URL('../src/aim.js', import.meta.url), 'utf8');
for (const [nome, trecho] of [
  ['assist usa a seleção pura', 'pickAssistTarget(p, enemies, r)'],
  ['anel no alvo existe', 'export const targetRing'],
  ['linha de preview existe', 'export const aimLine'],
  ['estado da mira para o HUD', 'export const aimState'],
  ['updateAim existe', 'export function updateAim()']
]) test(`aim.js: ${nome}`, () => assert.ok(aim.includes(trecho), 'falta: ' + trecho));
test('aim.js: updateAim não passa por aimPoint (lastAim só muda no lançamento)', () => {
  const body = aim.slice(aim.indexOf('export function updateAim'));
  assert.ok(!body.includes('aimPoint('), 'updateAim não pode chamar aimPoint');
});
const hud = readFileSync(new URL('../src/ui/hud.js', import.meta.url), 'utf8');
test('hud.js: colchetes usam o estado da mira, não a distância na tela', () => {
  assert.ok(hud.includes('aimState.locked'), 'HUD devia ler aimState');
  assert.ok(hud.includes('aimState.tx'), 'HUD devia desenhar no alvo da mira');
  assert.ok(!hud.includes('140 * 140'), 'seleção antiga por distância na tela ainda existe');
});
const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
test('main.js: updateAim roda todo quadro (depois das magias)', () => {
  assert.ok(main.includes("sys('mira', () => updateAim())"), 'falta sys mira no laço');
});
