// v142: o exército do Mago das Trevas com funções (magic/army.js + Zone.Army.cs)
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const R = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), army = R('src/magic/army.js'), cs = R('src/magic/class_skills.js'), world = R('src/online/world.js');
test('o exército tem as quatro funções e os quatro nascem sempre', () => {
  for (const r of ['guard', 'reaper', 'archer', 'shaman']) assert.ok(new RegExp(`\\b${r}: \\{ name:`).test(army), r);
  assert.match(army, /ARMY = \['guard', 'reaper', 'archer', 'shaman'\]/); assert.match(cs, /roles = ARMY, life/);
});
test('as peças ficam presas nos ossos e o arqueiro mira em vez de dar golpe de espada', () => {
  assert.match(army, /bone\.add\(obj\)/); for (const b of ['RightHand', 'LeftHand', 'LeftForeArm', 'Head', 'Spine2']) assert.ok(army.includes(b + '$'), b);
  assert.match(army, /anim\.mixer\.update = d => \{ const r = up\(d\); if \(role === 'archer'\) aimPose\(sk\); kneelPose\(sk\); return r; \}/); // v158: o mesmo gancho leva a pose de joelho de todos assert.match(army, /sk\.aim = \{ t: 0, rel: \.5/);
});
test('os mortos obedecem ao alvo que o mago escolheu, e só os dele', () => { assert.match(cs, /updateArmy\(dt, player, tgt\.e\)/); assert.match(army, /sk\.owner === mine && focus\?\.alive/); });
test('o exército do outro jogador aparece sem causar dano e some quando ele sai', () => {
  assert.match(world, /ghost: true, tag: 'army'/); assert.ok(!/raise\(role, own\.x[^)]*hit:/.test(world)); assert.match(world, /dismissOf\(o\.g\.position\); dropOther\(o\)/);
});
test('as peças das funções são divididas entre todos os mortos (nada novo por morto além do corpo)', () => { assert.match(army, /const SRC = \{\}/); assert.match(army, /__glbShared = true/); });
