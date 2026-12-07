// Pulo duplo + planar com o manto (src/core/jump.js).
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DJUMP_VY, GLIDE_FALL, JUMP_VY, glideVy, jumpPress } from '../src/core/jump.js';

test('jumpPress: no chão é o pulo normal; no ar é o duplo; o terceiro não sai', () => {
  assert.deepEqual(jumpPress({ jumps: 0, jump: 0 }), { vy: JUMP_VY, jumps: 1 });
  assert.equal(JUMP_VY, 7.5); // o pulo simples não mudou
  assert.deepEqual(jumpPress({ jumps: 1, jump: 3 }), { vy: DJUMP_VY, jumps: 2 });
  assert.equal(DJUMP_VY, 7);
  assert.equal(jumpPress({ jumps: 2, jump: 3 }), null);
  assert.deepEqual(jumpPress({ jumps: 2, jump: 0 }), { vy: JUMP_VY, jumps: 1 }); // no chão, o contador recomeça
});

test('jumpPress: depois de pousar, o duplo volta a valer', () => {
  let st = jumpPress({ jumps: 0, jump: 0 }); // 1º pulo
  st = jumpPress({ jumps: st.jumps, jump: 2 }); // 2º pulo no ar
  assert.equal(st.jumps, 2);
  assert.deepEqual(jumpPress({ jumps: 0, jump: 0 }), { vy: JUMP_VY, jumps: 1 });
});

test('glideVy: segurando e caindo, a queda trava em -1,6; senão não muda', () => {
  assert.equal(glideVy(-8, true, 1), GLIDE_FALL);
  assert.equal(glideVy(-8, true, 2), GLIDE_FALL);
  assert.equal(GLIDE_FALL, -1.6);
  assert.equal(glideVy(-8, false, 1), -8); // soltou: cai normal
  assert.equal(glideVy(-8, true, 0), -8); // sem ter pulado: não plana
  assert.equal(glideVy(5, true, 1), 5); // subindo: não segura
  assert.equal(glideVy(-1, true, 1), -1); // caindo devagar: já está abaixo do teto
});
