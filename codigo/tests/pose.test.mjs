// Pose sentada na montaria (Parte B, item 3): montado, o mago senta sobre o
// dragão/lobo em vez de continuar com a animação de corrida.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SEATED_POSE, applySeatedPose } from '../src/enemies/pose.js';

const fakeRig = () => ({
  legs: [{ rotation: { x: 0 } }, { rotation: { x: 0 } }],
  knees: [{ rotation: { x: 0 } }, { rotation: { x: 0 } }],
  arms: [{ rotation: { x: 0 } }, { rotation: { x: 0 } }],
  elbows: [{ rotation: { x: 0 } }, { rotation: { x: 0 } }],
  torso: { rotation: { x: 0 } }
});

test('applySeatedPose: pernas dobradas de sentado, braços nas rédeas', () => {
  const rig = fakeRig();
  assert.equal(applySeatedPose(rig), true);
  // coxas para frente (negativo = para +Z local, a frente do mago)
  assert.equal(rig.legs[0].rotation.x, SEATED_POSE.thigh);
  assert.equal(rig.legs[1].rotation.x, SEATED_POSE.thigh);
  assert.ok(rig.legs[0].rotation.x < -1, 'a coxa devia estar quase na horizontal');
  // joelho compensa: canela volta a apontar para baixo (coxa + joelho ≈ 0)
  assert.ok(Math.abs(rig.legs[0].rotation.x + rig.knees[0].rotation.x) < 0.01, 'canela devia apontar para baixo');
  assert.ok(rig.knees[0].rotation.x > 1, 'o joelho devia estar bem dobrado');
  // braços para frente, tronco levemente inclinado
  assert.ok(rig.arms[0].rotation.x < -0.5 && rig.arms[1].rotation.x < -0.5, 'os braços deviam ir para frente');
  assert.ok(rig.torso.rotation.x > 0, 'o tronco devia inclinar para frente');
});

test('applySeatedPose: difere da corrida (pernas não balançam)', () => {
  const rig = fakeRig();
  // pose de corrida: pernas opostas, balançando
  rig.legs[0].rotation.x = 0.7; rig.legs[1].rotation.x = -0.7;
  applySeatedPose(rig);
  assert.equal(rig.legs[0].rotation.x, rig.legs[1].rotation.x); // sentado: as duas iguais
  assert.notEqual(rig.legs[0].rotation.x, 0.7);
});

test('applySeatedPose: rig incompleto não quebra', () => {
  assert.equal(applySeatedPose(null), false);
  assert.equal(applySeatedPose({}), false);
  assert.equal(applySeatedPose({ legs: [{ rotation: { x: 0 } }] }), false);
});

test('applySeatedPose: reaplicar não acumula (pose absoluta, não soma)', () => {
  const rig = fakeRig();
  applySeatedPose(rig);
  const once = JSON.stringify(rig);
  applySeatedPose(rig);
  assert.equal(JSON.stringify(rig), once);
});

// Fiação: o avatar em terceira pessoa usa a pose quando montado.
const player = readFileSync(new URL('../src/player.js', import.meta.url), 'utf8');
test('player.js: montado, a velocidade da corrida zera e a pose sentada aplica', () => {
  assert.ok(player.includes('const mounted = mount.on || wolf.on'), 'devia detectar dragão e lobo');
  assert.ok(player.includes('const sp = mounted ? 0 : Math.hypot(player.vx, player.vz)'), 'montado, a velocidade da animação devia zerar');
  assert.ok(player.includes('if (mounted) applySeatedPose(u.rig);'), 'a pose sentada devia aplicar depois do animateRig');
});
