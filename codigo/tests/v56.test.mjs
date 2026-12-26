import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { heroAvatarAssetForClass } from '../src/meta/classes_calc.js';
import { L2_COMBAT_PROFILES, l2ProfileForClass } from '../src/meta/l2_combat_calc.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v56.0 Combate Estilo Lineage 2: avatar 3D proprio por classe + maquina de estados L2 (Guerreiro/Arqueiro/Magos)', () => {
  // 1. Cada classe tem seu proprio modelo 3D .glb (Guerreiro NAO usa imagem do mago!)
  assert.equal(heroAvatarAssetForClass('mage'), 'hero');
  assert.equal(heroAvatarAssetForClass('warrior'), 'royal_guard');
  assert.equal(heroAvatarAssetForClass('archer'), 'mob_archer');
  assert.equal(heroAvatarAssetForClass('dark_mage'), 'hero_dark_mage');
  assert.notEqual(heroAvatarAssetForClass('warrior'), heroAvatarAssetForClass('mage'));

  // 2. Perfis de combate Lineage 2
  assert.equal(l2ProfileForClass('warrior').style, 'melee');
  assert.equal(l2ProfileForClass('archer').style, 'ranged_bow');
  assert.equal(l2ProfileForClass('dark_mage').style, 'caster');
  assert.ok(L2_COMBAT_PROFILES.warrior.range < 5);
  assert.ok(L2_COMBAT_PROFILES.archer.range >= 30);

  // 5. Integracao 3D: Arco de Lamina, Target Ring, Cast Bar L2, syncHeroClassAvatar e animacao 'attack'
  const csk = read('../src/magic/class_skills.js');
  assert.match(csk, /crescent\(/);
  assert.match(csk, /ensureTargetRing/);
  assert.match(csk, /l2castbar/);
  assert.match(csk, /syncHeroClassAvatar/);
  const pl = read('../src/player.js');
  assert.match(pl, /heroAvatarAssetForClass/);
  assert.match(pl, /player\.attackAnimT/);

  // 6. Versao v56.0+ / reino-v98+
  assert.match(read('../src/config.js'), /VERSION = 'v\d+\.\d+'/);
  assert.match(read('../public/sw.js'), /CACHE = 'reino-v\d+'/);
});
