// Sincronização da montaria no coop (Parte B, item 4): o outro jogador vê a
// montaria do parceiro — tipo, se está montado, posição/rotação e animação.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MOUNT_DRAGON, MOUNT_NONE, MOUNT_WOLF, applyMountCode, bankFor, mountCodeOf, validMountCode, wrapAngle } from '../src/net/mountsync.js';

test('códigos da montaria: 0 nenhuma, 1 dragão, 2 lobo', () => {
  assert.equal(MOUNT_NONE, 0);
  assert.equal(MOUNT_DRAGON, 1);
  assert.equal(MOUNT_WOLF, 2);
});

test('mountCodeOf: estado local vira código', () => {
  assert.equal(mountCodeOf({ dragon: true, wolf: false }), MOUNT_DRAGON);
  assert.equal(mountCodeOf({ dragon: false, wolf: true }), MOUNT_WOLF);
  assert.equal(mountCodeOf({ dragon: false, wolf: false }), MOUNT_NONE);
  assert.equal(mountCodeOf({}), MOUNT_NONE);
  assert.equal(mountCodeOf(null), MOUNT_NONE);
  assert.equal(mountCodeOf(undefined), MOUNT_NONE);
  assert.equal(mountCodeOf({ dragon: true, wolf: true }), MOUNT_DRAGON); // dragão tem prioridade
});

test('validMountCode: só 0, 1 e 2 valem', () => {
  for (const v of [0, 1, 2]) assert.equal(validMountCode(v), true);
  for (const v of [-1, 3, 99, 1.5, NaN, '1', 'dragon', null, undefined, {}, []]) assert.equal(validMountCode(v), false);
});

test('applyMountCode: aplica, avisa quando muda e ignora inválido', () => {
  const peer = {};
  assert.equal(applyMountCode(peer, MOUNT_DRAGON), true); // mudou
  assert.equal(peer.mount, MOUNT_DRAGON);
  assert.equal(applyMountCode(peer, MOUNT_DRAGON), false); // igual: não mudou
  assert.equal(applyMountCode(peer, MOUNT_WOLF), true);
  assert.equal(peer.mount, MOUNT_WOLF);
  assert.equal(applyMountCode(peer, MOUNT_NONE), true);
  assert.equal(peer.mount, MOUNT_NONE);
  assert.equal(applyMountCode(peer, 5), false); // inválido: não muda
  assert.equal(peer.mount, MOUNT_NONE);
  assert.equal(applyMountCode(peer, 'dragon'), false);
  assert.equal(applyMountCode(peer, undefined), false);
  assert.equal(applyMountCode(null, MOUNT_DRAGON), false);
});

// Fiação no coop.js: o pacote {p} carrega a montaria e o avatar remoto a mostra.
const coop = readFileSync(new URL('../src/net/coop.js', import.meta.url), 'utf8');
test('coop.js: o envio da posição inclui o código da montaria', () => {
  assert.ok(coop.includes('mountCodeOf({ dragon: mount.on, wolf: wolf.on })'), 'o pacote {p} devia levar a montaria');
  assert.ok(coop.includes('+(player.fly || 0).toFixed(1), mountCodeOf'), 'a montaria devia ser o 5º número do pacote');
});
test('coop.js: a posição recebida aplica a montaria no peer', () => {
  assert.ok(coop.includes('applyMountCode(sender, d.p[4] ?? MOUNT_NONE)'), 'o {p} recebido devia aplicar a montaria');
});
test('coop.js: o avatar remoto senta quando montado e mostra a montaria', () => {
  assert.ok(coop.includes('const mounted = (peer.mount || MOUNT_NONE) !== MOUNT_NONE'), 'o avatar remoto devia detectar montado');
  assert.ok(coop.includes('animateWizard(a, { speed: mounted ? 0 : sp, dt, mounted'), 'montado, a corrida do avatar remoto devia zerar');
  assert.ok(coop.includes('if (mounted) applySeatedPose(u.rig);'), 'o avatar remoto devia sentar');
  assert.ok(coop.includes('syncPeerMount(peer, r, sp, dt)'), 'o modelo da montaria devia sincronizar todo quadro');
  assert.ok(coop.includes("peer.mount === MOUNT_WOLF ? .9 : 0"), 'no lobo, o avatar devia ficar 0,9 m acima do chão');
});
test('coop.js: syncPeerMount cria dragão e lobo e anima os dois', () => {
  assert.ok(coop.includes('dragonModel(mm => mm.clone())'), 'o dragão remoto devia usar o mesmo modelo do local');
  assert.ok(coop.includes('buildWolf()'), 'o lobo remoto devia usar o mesmo modelo do local');
  assert.ok(coop.includes('mg.ud.wings?.forEach'), 'as asas do dragão remoto deviam bater');
  assert.ok(coop.includes('mg.legs.forEach'), 'as pernas do lobo remoto deviam correr');
  assert.ok(coop.includes('mg.g.position.set(a.position.x - fx * 4.2, gy + r.fly - 2.6'), 'o dragão remoto devia ficar embaixo do avatar, como no local');
});
test('coop.js: sair e voltar mantém/troca a montaria junto com o avatar', () => {
  assert.ok(coop.includes('if (peer.mountG) { peer.mountG.s?.dispose(); scene.remove(peer.mountG.g); peer.mountG = null; }'), 'sair devia remover a montaria remota');
  assert.ok(coop.includes('peer.mount = old.mount; peer.mountG = old.mountG; peer.mountShown = old.mountShown;'), 'a reentrada devia transferir a montaria com o avatar');
});
test('coop.js: o nome do amigo mostra a montaria', () => {
  assert.ok(coop.includes("peer.mount === MOUNT_DRAGON ? ' 🐉' : peer.mount === MOUNT_WOLF ? ' 🐺' : ''"), 'o nome devia mostrar 🐉/🐺');
});
const peers = readFileSync(new URL('../src/net/peers.js', import.meta.url), 'utf8');
test('peers.js: o repasse do host já leva o pacote {p} (com a montaria) sem mudança', () => {
  assert.ok(peers.includes("'p'"), 'o repasse devia incluir a posição');
});


// ---------- M31: o dragão remoto inclina nas curvas ----------
test('wrapAngle: tira a volta de +π para -π', () => {
  assert.equal(wrapAngle(0), 0);
  assert.equal(wrapAngle(Math.PI), Math.PI);
  assert.equal(wrapAngle(-Math.PI), -Math.PI);
  assert.ok(Math.abs(wrapAngle(3 * Math.PI) - Math.PI) < 1e-12);
  assert.ok(Math.abs(wrapAngle(-3 * Math.PI) + Math.PI) < 1e-12);
  assert.ok(Math.abs(wrapAngle(3.1 - -3.1) - (-0.083185307179586)) < 1e-12); // virada de 3,1 para -3,1: giro de só -0,083 rad
});

test('bankFor: reto não inclina, curva inclina para o lado certo e trava no teto', () => {
  // -0 === 0 em JS, mas o assert.equal estrito distingue: compara com === aqui.
  const isZero = v => v === 0;
  assert.ok(isZero(bankFor(1, 1, 0.016))); // reto
  assert.equal(bankFor(1, null, 0.016), 0); // primeiro quadro: sem giro anterior
  assert.equal(bankFor(1, undefined, 0.016), 0);
  assert.equal(bankFor(1, 1, 0), 0); // sem dt não há giro
  assert.equal(bankFor(1, 1, -1), 0);
  // virar para a esquerda (yaw crescendo) inclina para a esquerda (negativo, como no local)
  const left = bankFor(0.1, 0, 0.1);
  assert.ok(left < 0 && left > -0.6, 'curva suave inclina um pouco: ' + left);
  assert.ok(Math.abs(left - (-0.25)) < 1e-12, 'dyaw 1 rad/s → -0,25 rad: ' + left);
  const right = bankFor(-0.1, 0, 0.1);
  assert.ok(right > 0, 'virar para a direita inclina para a direita: ' + right);
  // curva fechada: trava em ±0,6 (mesmo teto do local)
  assert.equal(bankFor(1, 0, 0.016), -0.6);
  assert.equal(bankFor(-1, 0, 0.016), 0.6);
});

test('bankFor: a virada de +π para -π não dá tranco (wrapAngle)', () => {
  // sem o wrap, o giro seria de -6,2 rad num quadro e a inclinação saturava;
  // com o wrap, é só a curva real: o yaw continua crescendo através do π
  // (+0,083 rad em 0,1 s → dyaw +0,83 rad/s → inclinação -0,21 rad, para a esquerda)
  const b = bankFor(-3.1, 3.1, 0.1);
  assert.ok(b < 0 && b > -0.6, 'inclinação suave na virada: ' + b);
  assert.ok(Math.abs(b + 0.207963267948965) < 1e-9, 'valor exato da curva real: ' + b);
});

test('coop.js: o dragão remoto usa o bankFor com o yaw guardado', () => {
  assert.ok(coop.includes("bankFor(yawA, mg.lastYaw, dt)"), 'o syncPeerMount devia inclinar com o bankFor');
  assert.ok(coop.includes('mg.lastYaw = yawA;'), 'o yaw do quadro devia ficar guardado para o próximo');
  assert.ok(coop.includes("mg.g.rotation.set(0, yawA, bankFor(yawA, mg.lastYaw, dt), 'YXZ')"), 'a rotação devia levar a inclinação no Z');
});
