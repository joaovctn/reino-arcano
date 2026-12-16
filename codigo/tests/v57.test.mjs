import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v57.0 Onda 1: Cluster ergonomico no polegar direito, hitstop, GLB hit-flash/flinch, soft-lock e SFX por arma', () => {
  const csk = read('../src/magic/class_skills.js');
  assert.match(csk, /id = 'l2cluster'/);
  assert.match(csk, /id="l2atkbtn"/);
  assert.match(csk, /S\.hitStop/);
  assert.match(csk, /triggerFovPunch/);
  assert.match(csk, /sound\.swordHit/);
  assert.match(csk, /sound\.bowRelease/);
  assert.match(csk, /sound\.darkCast/);
  assert.match(csk, /distXZ\(player, tgt\.e\.pos\)/);
  assert.match(csk, /distXZ\(player, t\.pos\)/);

  const css = read('../src/style.css');
  assert.match(css, /#l2cluster\{/);
  assert.match(css, /#l2cluster \.l2-atk/);
  assert.match(css, /#l2cluster \.l2-sk-4/);

  const audio = read('../src/core/audio.js');
  assert.match(audio, /swordHit:/);
  assert.match(audio, /bowRelease:/);
  assert.match(audio, /darkCast:/);

  const a3d = read('../src/core/assets3d.js');
  assert.match(a3d, /next\.timeScale = actionName === 'attack' \? 1\.75/);

  const en = read('../src/enemies/enemies.js');
  assert.match(en, /__glbFlashReady/);
  assert.match(en, /e\.g\.__glbInstance\.rotation\.x/);

  const pl = read('../src/player.js');
  assert.match(pl, /Soft-Lock de câmera/);

  assert.match(read('../src/config.js'), /VERSION = 'v5\d+\.\d+'/);
  assert.match(read('../public/sw.js'), /CACHE = 'reino-v\d+'/);
});
