import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HERO_CLASSES, calcClassSkillDamage, classSkillById, heroClassBonuses, heroClassById } from '../src/meta/classes_calc.js';
import { HERO_TITLES, unlockedHeroTitles } from '../src/meta/titles_calc.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v53.0 Onda 1: 4 Classes Jogaveis (Mago, Guerreiro, Arqueiro, Mago das Trevas) com 5 skills e recursos proprios', () => {
  assert.equal(HERO_CLASSES.length, 4);
  for (const id of ['mage', 'warrior', 'archer', 'dark_mage']) {
    const cls = heroClassById(id);
    assert.equal(cls.id, id);
    assert.equal(cls.skills.length, 5, `${id} deve ter 5 habilidades`);
    assert.ok(cls.resourceName && cls.resourceColor);
  }
  assert.equal(heroClassById('warrior').resourceName, 'Fúria');
  assert.equal(heroClassById('archer').resourceName, 'Foco');
  assert.equal(heroClassById('dark_mage').resourceName, 'Mana Negra');
  assert.ok(heroClassBonuses('warrior').hpMul > 1.25);
  assert.ok(heroClassBonuses('archer').critBonus >= 0.2);
  assert.ok(heroClassBonuses('dark_mage').lifeSteal >= 0.15);

  const hit = calcClassSkillDamage('dark_mage', 'shadow_nova', 20, 0.99);
  const crit = calcClassSkillDamage('dark_mage', 'shadow_nova', 20, 0.01);
  assert.equal(hit.isCrit, false);
  assert.equal(crit.isCrit, true);
  assert.ok(crit.dmg > hit.dmg * 1.5);
  assert.equal(classSkillById('dark_mage', 'raise_dead').id, 'raise_dead');
});

test('v53.0 Ondas 2 & 3: Titulos MMORPG, HUD limpo, sprites !/? nos NPCs, Vender Comuns, Telegraphs e Coleta', () => {
  assert.ok(HERO_TITLES.length >= 6);
  const nv1 = unlockedHeroTitles({ level: 1, heroClass: 'mage' });
  const dark30 = unlockedHeroTitles({ level: 30, heroClass: 'dark_mage' });
  assert.equal(nv1.length, 1);
  assert.ok(dark30.some(t => t.id === 'darklord'));
  assert.ok(dark30.some(t => t.id === 'dragonslayer'));

  assert.match(read('../src/world/town_npcs.js'), /makeQuestSprite/);
  assert.match(read('../src/meta/gear.js'), /data-sell-common/);
  assert.match(read('../src/enemies/boss_telegraph.js'), /spawnBossTelegraph/);
  assert.match(read('../src/world/gather_nodes.js'), /collectNearestGatherNode/);
  assert.match(read('../src/ui/class_select.js'), /openClassSelectModal/);
  assert.match(read('../src/config.js'), /VERSION = 'v5\d+\.\d+'/);
  assert.match(read('../public/sw.js'), /CACHE = 'reino-v\d+'/);
});
