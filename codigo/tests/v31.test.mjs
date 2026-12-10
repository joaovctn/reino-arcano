import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GEAR_SETS, activeSetBonuses, canFuse, fuseThreeItems, ARENA_TRIALS, trialMedal, PLAZA_EMOTES, sanitizeEmote, DESERT_OBELISKS, ACT2_STEPS, act2ObjectiveText } from '../src/meta/content31calc.js';
import { rollItem, describe } from '../src/meta/gearcalc.js';
import { parsePlaza } from '../src/net/plazacalc.js';

test('v31.0 #1 5ª Classe Geomante registrada em wizard.js', () => {
  const wiz = fs.readFileSync(new URL('../src/meta/wizard.js', import.meta.url), 'utf8');
  assert.match(wiz, /earth:\s*\{[^}]*Geomante/);
  assert.match(wiz, /meta\.cls === 'earth'/);
});

test('v31.0 #2 Bônus de Conjunto (2 e 3 peças) + Fusão de 3 itens', () => {
  const eq2 = { staff: { set: 'pyro' }, ring: { set: 'pyro' }, cloak: { set: 'cryo' } };
  const b2 = activeSetBonuses(eq2);
  assert.equal(b2.length, 1);
  assert.equal(b2[0].set.id, 'pyro');
  assert.equal(b2[0].count, 2);

  const eq3 = { staff: { set: 'terra' }, ring: { set: 'terra' }, cloak: { set: 'terra' } };
  const b3 = activeSetBonuses(eq3);
  assert.equal(b3[0].count, 3);
  assert.equal(b3[0].set.hp3, 75);

  const inv = [
    { id: '1', slot: 'staff', rar: 0, v: 1 },
    { id: '2', slot: 'ring', rar: 0, v: 1 },
    { id: '3', slot: 'cloak', rar: 0, v: 1 },
    { id: '4', slot: 'staff', rar: 1, v: 2 }
  ];
  assert.equal(canFuse(inv, 0), true);
  assert.equal(canFuse(inv, 1), false);
  const res = fuseThreeItems(inv, 0, (s, r) => rollItem(s, () => 0.5, r));
  assert.equal(res.inv.length, 2);
  assert.equal(res.item.rar, 1);
  assert.ok(GEAR_SETS[res.item.set]);
  assert.match(describe(res.item), /·/);
});

test('v31.0 #3 Desafios Cronometrados da Arena e medalhas', () => {
  assert.equal(ARENA_TRIALS.length, 3);
  const tr = ARENA_TRIALS[0];
  assert.equal(trialMedal(tr, 2).tier, 0);
  assert.equal(trialMedal(tr, tr.bronze).tier, 1);
  assert.equal(trialMedal(tr, tr.silver).tier, 2);
  assert.equal(trialMedal(tr, tr.gold).tier, 3);
});

test('v31.0 #4 Praça com Classe, Nível e Emotes sanitizados', () => {
  assert.equal(Object.keys(PLAZA_EMOTES).length, 4);
  assert.equal(sanitizeEmote('wave'), 'wave');
  assert.equal(sanitizeEmote('hack<script>'), '');
  const p = parsePlaza(JSON.stringify({ n: 'Joao', x: 10, z: 20, r: 1, c: 'earth', lv: 15, e: 'fire' }));
  assert.equal(p.cls, 'earth');
  assert.equal(p.lv, 15);
  assert.equal(p.emote, 'fire');
});

test('v31.0 #5 Ato 2 da História no Deserto (3 capítulos + 3 obeliscos)', () => {
  assert.equal(DESERT_OBELISKS.length, 3);
  assert.equal(ACT2_STEPS.length, 3);
  const txt = act2ObjectiveText({ active: true, step: 1, prog: 2 });
  assert.match(txt, /Ato 2 \(2\/3\)/);
  assert.match(txt, /2\/3/);
});

test('v31.1 física das árvores: folhas com alphaTest não recebem tampa marrom e queda segue inclinação do terreno', () => {
  const dest = fs.readFileSync(new URL('../src/fx/destruction.js', import.meta.url), 'utf8');
  assert.match(dest, /if \(!isCard\) o\.add\(new THREE\.Mesh\(o\.geometry, cap\)\)/);
  assert.match(dest, /THREE\.DoubleSide : THREE\.FrontSide/);
  assert.match(dest, /targetAngle/);
});
