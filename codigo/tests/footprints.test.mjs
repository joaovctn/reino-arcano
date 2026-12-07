// Pegadas e respingos no chão (item 25): marcas temporárias em neve/lama/água rasa.
// O estado é puro (fx/printstate.js); o desenho é InstancedMesh (fx/footprints.js).
// Roda no Node: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_PRINTS, MAX_RIPPLES, PRINT_LIFE, RIPPLE_LIFE, addRipple, addStep, createPrints, footOffset, printFade, prunePrints, rippleT } from '../src/fx/printstate.js';

test('pegada: só neve e lama marcam; grama, pedra e água não', () => {
  const st = createPrints();
  assert.equal(addStep(st, 0, 0, 0, 'grass', 1000), null);
  assert.equal(addStep(st, 0, 0, 0, 'stone', 1000), null);
  assert.equal(addStep(st, 0, 0, 0, 'water', 1000), null);
  assert.ok(addStep(st, 0, 0, 0, 'snow', 1000));
  assert.ok(addStep(st, 0, 0, 0, 'mud', 1000));
  assert.equal(st.prints.length, 2);
});

test('pegada: pés alternam (esquerdo/direito) e ficam ao lado da direção', () => {
  const st = createPrints();
  const a = addStep(st, 0, 0, 0, 'snow', 1000, 1); // andando para +Z (angle 0), pé direito
  const b = addStep(st, 0, 0, 0, 'snow', 2000, -1); // próximo passo: pé esquerdo
  assert.ok(Math.abs(a.x - b.x) > 0.3, 'os pés deviam ficar em lados opostos');
  assert.ok(Math.abs(a.x) > 0.1 && Math.abs(b.x) > 0.1, 'o pé devia sair do centro');
  assert.ok(Math.abs(a.z) < 0.01 && Math.abs(b.z) < 0.01, 'o pé não devia sair para frente/trás');
  const o = footOffset(Math.PI / 2, 1); // andando para +X: o pé sai para o lado em Z
  assert.ok(Math.abs(o.x) < 0.01 && Math.abs(o.z - 0.18) < 0.01, 'deslocamento errado: ' + JSON.stringify(o));
});

test('pegada: o lado é de quem anda — o passo do inimigo não troca o pé do mago (M25)', () => {
  const st = createPrints();
  const mago1 = addStep(st, 0, 0, 0, 'snow', 1000, 1);
  addStep(st, 10, 10, 0, 'snow', 1100, 1); // inimigo: pé direito dele
  const mago2 = addStep(st, 0, 0, 0, 'snow', 2000, -1); // mago: pé esquerdo, como deve ser
  assert.ok(mago1.x * mago2.x < 0, 'os dois passos do mago deviam cair em lados opostos');
});

test('pegada: some com o tempo (neve dura mais que lama) e o teto é respeitado', () => {
  const st = createPrints();
  addStep(st, 0, 0, 0, 'snow', 1000); addStep(st, 0, 0, 0, 'mud', 1000);
  assert.ok(PRINT_LIFE.snow > PRINT_LIFE.mud, 'neve devia guardar a pegada por mais tempo');
  assert.equal(printFade(st.prints[0], 1000), 1, 'pegada nova devia estar inteira');
  assert.ok(printFade(st.prints[0], 1000 + PRINT_LIFE.snow * 500) > 0.4 && printFade(st.prints[0], 1000 + PRINT_LIFE.snow * 500) < 0.6, 'meia-vida errada');
  prunePrints(st, 1000 + PRINT_LIFE.mud * 1000 + 1); // lama sumiu, neve ficou
  assert.equal(st.prints.length, 1); assert.equal(st.prints[0].kind, 'snow');
  for (let i = 0; i < MAX_PRINTS + 10; i++) addStep(st, i, 0, 0, 'snow', 2000);
  assert.equal(st.prints.length, MAX_PRINTS, 'o teto de pegadas estourou');
});

test('respingo: anel na água rasa, cresce e some em pouco mais de 1 s', () => {
  const st = createPrints();
  const r = addRipple(st, 5, 5, 1000);
  assert.equal(rippleT(r, 1000), 0);
  assert.ok(rippleT(r, 1000 + RIPPLE_LIFE * 500) > 0.4 && rippleT(r, 1000 + RIPPLE_LIFE * 500) < 0.6);
  prunePrints(st, 1000 + RIPPLE_LIFE * 1000 + 1);
  assert.equal(st.ripples.length, 0, 'o anel devia ter sumido');
  for (let i = 0; i < MAX_RIPPLES + 5; i++) addRipple(st, i, 0, 2000);
  assert.equal(st.ripples.length, MAX_RIPPLES, 'o teto de anéis estourou');
});

test('fiação: jogador e inimigos deixam marcas, e o laço desenha tudo', () => {
  const player = readFileSync(new URL('../src/player.js', import.meta.url), 'utf8');
  assert.ok(player.includes("addStep(prints, player.x, player.z, player.yaw + Math.PI, s, performance.now(), footSide)"), 'jogador sem pegada');
  assert.ok(player.includes('addRipple(prints, player.x, player.z, performance.now())'), 'jogador sem respingo na água');
  const enemies = readFileSync(new URL('../src/enemies/enemies.js', import.meta.url), 'utf8');
  assert.ok(enemies.includes("addStep(prints, e.pos.x, e.pos.z, e.g.rotation.y, s, now, e.side)"), 'inimigo sem pegada');
  assert.ok(enemies.includes('addRipple(prints, e.pos.x, e.pos.z, now)'), 'inimigo sem respingo na água');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(main.includes('updateFootprints(dt, now)'), 'laço principal sem desenhar as marcas');
  const fp = readFileSync(new URL('../src/fx/footprints.js', import.meta.url), 'utf8');
  assert.ok(fp.includes('InstancedMesh'), 'pegadas deviam usar InstancedMesh (como as poças)');
  assert.ok(fp.includes('RingGeometry'), 'respingo devia ser um anel');
  assert.ok(fp.includes('CircleGeometry'), 'pegada devia ser uma elipse no chão');
});
