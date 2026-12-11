import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ATTR_INFO, ATTR_POINTS_PER_LEVEL, CLASS_EVOLUTIONS, DEFAULT_ATTRS,
  MMO_POTIONS, MMO_QUESTS, SPELLBOOKS, advanceQuestKill, availableEvolutions,
  calcPotionEffect, canBuySpellbook, canLearnSpellbook, classEvolutionBonuses,
  computeAttrBonuses, questStatus, randomSpellbookForLevel
} from '../src/meta/rpg_progression.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('v44 Fase 3: Atributos manuais (INT/SAB/VIT/AGI) escalam dano, mana, vida, defesa, crítico e velocidade', () => {
  assert.equal(ATTR_INFO.length, 4);
  assert.equal(ATTR_POINTS_PER_LEVEL, 3);
  const base = computeAttrBonuses(DEFAULT_ATTRS);
  assert.equal(base.dmgMul, 1);
  assert.equal(base.hpFlat, 0);
  const built = computeAttrBonuses({ int: 25, sab: 15, vit: 20, agi: 15 });
  assert.ok(built.dmgMul > 1.45);
  assert.ok(built.manaRegenMul > 1.25);
  assert.ok(built.costMul < 0.9);
  assert.equal(built.hpFlat, 150);
  assert.ok(built.armorMul < 0.9);
  assert.ok(built.speedMul > 1.05);
  assert.ok(built.critBonus > 0.05);
});

test('v44 Fase 3: Livros de Magia comprados com Ouro ou dropados desbloqueiam magias por nível', () => {
  assert.ok(SPELLBOOKS.length >= 13);
  const wave = SPELLBOOKS.find(b => b.spellId === 'wave');
  const meteor = SPELLBOOKS.find(b => b.spellId === 'meteor');
  assert.equal(canBuySpellbook(wave, { gold: 50, level: 2 }), false);
  assert.equal(canBuySpellbook(wave, { gold: 200, level: 1 }), false);
  assert.equal(canBuySpellbook(wave, { gold: 200, level: 2 }), true);
  assert.equal(canBuySpellbook(wave, { gold: 200, level: 2, ownedSpells: ['wave'] }), false);
  assert.equal(canLearnSpellbook(meteor, { level: 5 }), false);
  assert.equal(canLearnSpellbook(meteor, { level: 9 }), true);
  assert.equal(canLearnSpellbook(meteor, { level: 1, isAdmin: true }), true);
  assert.ok(randomSpellbookForLevel(5, () => 0.5).reqLv <= 7);
});

test('v44 Fase 3: Evolução de Classe Nv 15 (4 classes) e Classe Mestre Nv 30', () => {
  assert.equal(CLASS_EVOLUTIONS.length, 9);
  assert.equal(availableEvolutions('apprentice', 10).length, 0);
  assert.equal(availableEvolutions('apprentice', 15).length, 4);
  assert.equal(availableEvolutions('archmage', 25).length, 0);
  const t2 = availableEvolutions('archmage', 30);
  assert.equal(t2.length, 1);
  assert.equal(t2[0].id, 'elem_sovereign');
  assert.ok(classEvolutionBonuses('elem_sovereign').dmgMul > 1.4);
  assert.ok(classEvolutionBonuses('runic_grandknight').hpFlat >= 200);
});

test('v44 Fase 3: Poções HP/MP, Pergaminho de Retorno e Cadeia de 12 Missões MMORPG', () => {
  assert.equal(MMO_POTIONS.length, 6);
  const hpFx = calcPotionEffect('hp_m', { hp: 30, maxHp: 150, mp: 40 });
  assert.equal(hpFx.hp, 125);
  const tpFx = calcPotionEffect('town_portal', { hp: 50, maxHp: 100, mp: 10 });
  assert.equal(tpFx.kind, 'portal');
  assert.equal(tpFx.x, 0);

  assert.equal(MMO_QUESTS.length, 12);
  const state = { active: {}, done: [] };
  const q1 = MMO_QUESTS[0];
  assert.equal(questStatus(q1, state, 1), 'available');
  state.active[q1.id] = 0;
  assert.equal(questStatus(q1, state, 1), 'active');
  for (let i = 0; i < q1.count; i++) advanceQuestKill(state, 'wolf', false);
  assert.equal(questStatus(q1, state, 1), 'ready');
});

test('v44 Fase 3: 4 NPCs 3D em Valdória, Barra de Poções e Atributos ligados no jogo', () => {
  const npcs = read('../src/world/town_npcs.js');
  assert.match(npcs, /mage_master/);
  assert.match(npcs, /blacksmith/);
  assert.match(npcs, /alchemist/);
  assert.match(npcs, /quest_captain/);
  const pl = read('../src/player.js');
  assert.match(pl, /interactNearestTownNpc/);
  const mn = read('../src/main.js');
  assert.match(mn, /applyRpgProgression/);
  const html = read('../src/index.html');
  assert.match(html, /id="attrpanel"/);
});
