import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HERO_CLASSES, WARRIOR_STANCES, heroClassById, nextWarriorStance, starterWeaponForClass } from '../src/meta/classes_calc.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v55.0 Classes autenticas: fada desativada, arco inicial, 3 posturas do Guerreiro, icones 100% unicos e sem login de teste', () => {
  // 1. Fadinha desativada
  const fam = read('../src/magic/familiar.js');
  assert.match(fam, /FAMILIAR_DISABLED = true/);

  // 2. Arqueiro com arco fraco inicial; Guerreiro com 1 espada fraca inicial e 3 posturas
  assert.equal(heroClassById('archer').weaponStyle, 'bow');
  assert.equal(heroClassById('warrior').weaponStyle, 'sword_1h');
  const swStart = starterWeaponForClass('warrior');
  const bowStart = starterWeaponForClass('archer');
  assert.equal(swStart.tier, 0);
  assert.equal(swStart.plus, 0);
  assert.equal(bowStart.tier, 0);
  assert.equal(bowStart.plus, 0);
  assert.equal(bowStart.weaponStyle, 'bow');
  assert.equal(WARRIOR_STANCES.length, 3);
  assert.equal(nextWarriorStance('sword_1h').id, 'dual_sword');
  assert.equal(nextWarriorStance('dual_sword').id, 'sword_shield');
  assert.equal(nextWarriorStance('sword_shield').id, 'sword_1h');

  // 3. Todos os icones de skills (20 base + compraveis) sao unicos entre classes (zero repeticao!)
  const seen = new Map();
  for (const cls of HERO_CLASSES) {
    for (const sk of [...cls.skills, ...(cls.buyableSkills || [])]) {
      assert.ok(!seen.has(sk.icon), `Icone duplicado ${sk.icon} em ${cls.id}/${sk.id} (ja usado em ${seen.get(sk.icon)})`);
      seen.set(sk.icon, `${cls.id}/${sk.id}`);
    }
    assert.ok(cls.basicAttack?.icon, `${cls.id} deve ter icone de ataque basico`);
  }
  assert.equal(heroClassById('warrior').basicAttack.icon, '🗡️');
  assert.equal(heroClassById('archer').basicAttack.icon, '🏹');

  // 4. Barra do Mago oculta para classes nao-Mago + slots vazios compraveis + ataque basico
  const csk = read('../src/magic/class_skills.js');
  assert.match(csk, /syncMageSpellBarVisibility/);
  assert.match(csk, /data-cbasic/);
  assert.match(csk, /data-cstance/);
  assert.match(csk, /data-cslot-empty/);
  assert.match(csk, /openClassShopModal/);

  // 5. Modelos 3D de arco, 1 espada e 2 espadas em paperdoll3d.js e assets3d.js
  const pd = read('../src/world/paperdoll3d.js');
  assert.match(pd, /wStyle === 'bow'/);
  assert.match(pd, /dual_sword/);
  const a3d = read('../src/core/assets3d.js');
  assert.match(a3d, /new ArmRig\(/); // v59.8: arco, espada, escudo e cajado passaram para fx/armrig.js
  assert.match(a3d, /dual_sword/);

  // 6. Login sem botoes de acesso rapido de teste (lbadm / lbp1)
  const lobby = read('../src/ui/mmo_lobby.js');
  assert.doesNotMatch(lobby, /Acesso rápido de teste/);
  assert.doesNotMatch(lobby, /id="lbadm"/);
  assert.doesNotMatch(lobby, /id="lbp1"/);

  // 7. Versao v55.0+ / reino-v97+
  assert.match(read('../src/config.js'), /VERSION = 'v5\d+\.\d+'/);
  assert.match(read('../public/sw.js'), /CACHE = 'reino-v\d+'/);
});
