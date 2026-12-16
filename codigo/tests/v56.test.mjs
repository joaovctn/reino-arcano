import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { heroAvatarAssetForClass } from '../src/meta/classes_calc.js';
import { L2_COMBAT_PROFILES, l2ProfileForClass, stepL2AutoAttack } from '../src/meta/l2_combat_calc.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v56.0 Combate Estilo Lineage 2: avatar 3D proprio por classe + maquina de estados L2 (Guerreiro/Arqueiro/Magos)', () => {
  // 1. Cada classe tem seu proprio modelo 3D .glb (Guerreiro NAO usa imagem do mago!)
  assert.equal(heroAvatarAssetForClass('mage'), 'hero');
  assert.equal(heroAvatarAssetForClass('warrior'), 'royal_guard');
  assert.equal(heroAvatarAssetForClass('archer'), 'mob_archer');
  assert.equal(heroAvatarAssetForClass('dark_mage'), 'mob_necromancer');
  assert.notEqual(heroAvatarAssetForClass('warrior'), heroAvatarAssetForClass('mage'));

  // 2. Perfis de combate Lineage 2
  assert.equal(l2ProfileForClass('warrior').style, 'melee');
  assert.equal(l2ProfileForClass('archer').style, 'ranged_bow');
  assert.equal(l2ProfileForClass('dark_mage').style, 'caster');
  assert.ok(L2_COMBAT_PROFILES.warrior.range < 5);
  assert.ok(L2_COMBAT_PROFILES.archer.range >= 30);

  // 3. Guerreiro longe -> corre ate o alvo (approach); perto -> golpe fisico de espada (melee_swing)
  assert.equal(stepL2AutoAttack({ classId: 'warrior', distToTarget: 12, targetAlive: true, hasManualMove: false }).action, 'approach');
  assert.equal(stepL2AutoAttack({ classId: 'warrior', distToTarget: 12, targetAlive: true, hasManualMove: true }).action, 'wait_move');
  assert.equal(stepL2AutoAttack({ classId: 'warrior', distToTarget: 2.2, targetAlive: true, atkReady: true }).action, 'melee_swing');

  // 4. Arqueiro e Mago das Trevas no alcance -> iniciam barra de disparo/cast L2 (start_cast)
  assert.equal(stepL2AutoAttack({ classId: 'archer', distToTarget: 22, targetAlive: true, atkReady: true }).action, 'start_cast');
  assert.equal(stepL2AutoAttack({ classId: 'dark_mage', distToTarget: 20, targetAlive: true, atkReady: true }).action, 'start_cast');
  assert.equal(stepL2AutoAttack({ classId: 'warrior', distToTarget: 2, targetAlive: false }).action, 'stop');

  // 5. Integracao 3D: Arco de Lamina, Target Ring, Cast Bar L2, syncHeroClassAvatar e animacao 'attack'
  const csk = read('../src/magic/class_skills.js');
  assert.match(csk, /spawnSwordSlashArc/);
  assert.match(csk, /ensureTargetRing/);
  assert.match(csk, /l2castbar/);
  assert.match(csk, /syncHeroClassAvatar/);
  const pl = read('../src/player.js');
  assert.match(pl, /heroAvatarAssetForClass/);
  assert.match(pl, /player\.attackAnimT/);
  assert.match(pl, /classState\.autoMoveDir/);

  // 6. Versao v56.0+ / reino-v98+
  assert.match(read('../src/config.js'), /VERSION = 'v5\d+\.\d+'/);
  assert.match(read('../public/sw.js'), /CACHE = 'reino-v\d+'/);
});
