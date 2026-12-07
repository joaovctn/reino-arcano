// Chefe de mundo: barra grande no HUD, nome certo e presença visual.
// Antes, o chefe de mundo só tinha a barrinha de objetivo (mission.bar);
// a barra grande do topo (bossbar) só lia battle.boss, que nunca era
// preenchido no modo livre — o jogador não via a vida do Colosso de
// longe nem distinguia o Ancião do Colosso normal.
// Roda no Node puro, sem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const events = src('world/events.js');
const hud = src('ui/hud.js');

test('chefe de mundo vai para battle.boss (a barra grande do HUD) com o nome dele', () => {
  assert.ok(events.includes('b.bossLabel = spec.name; battle.boss = b;'), 'o spawn devia registrar o chefe em battle.boss com o nome da spec');
  assert.ok(hud.includes("boss.bossLabel || BOSS_NAMES[boss.type] || 'Chefe'"), 'o HUD devia preferir o nome do chefe de mundo (Colosso do Mundo / Ancião)');
});

test('chefe de mundo some da barra grande quando o evento acaba', () => {
  assert.ok(events.includes('if (ev.boss && battle.boss === ev.boss) battle.boss = null;'), 'o end() devia limpar battle.boss');
});

test('surgimento do chefe: coluna de luz dourada + anel + clarão', () => {
  const spawn = events.slice(events.indexOf("if (id === 'worldboss')"), events.indexOf("function end("));
  assert.ok(spawn.includes('beam(bp, [6, 5, 2], 130, 7, 1.4)'), 'devia ter coluna de luz dourada no surgimento');
  assert.ok(spawn.includes('shockRing(bp, [6, 5, 2], 2, 34, 1.2, .4)'), 'devia ter anel dourado no surgimento');
  assert.ok(spawn.includes("flashLight(bp.clone().add(V(0, 12, 0)), '#ffe9a8', 3000, 1.2)"), 'devia ter clarão no surgimento');
});

test('presença do chefe: halo dourado flutuando, pulso aos pés e brasas', () => {
  const spawn = events.slice(events.indexOf("if (id === 'worldboss')"), events.indexOf("function end("));
  assert.ok(spawn.includes('new THREE.TorusGeometry(1, .09, 8, 48)'), 'devia criar o halo (anel dourado)');
  assert.ok(spawn.includes('ev.bossHalo = halo; ev.bossRingT = 0;'), 'o halo devia ficar guardado no evento');
  const branch = events.slice(events.indexOf("} else if (ev.cur === 'worldboss')"), events.indexOf('export const startEvent'));
  assert.ok(branch.includes('ev.bossHalo.position.set(b.pos.x, b.pos.y + b.height + 2'), 'o halo devia seguir o chefe, flutuando sobre a cabeça');
  assert.ok(branch.includes('ev.bossRingT = 2.5; shockRing(V(b.pos.x, b.pos.y, b.pos.z), [2.4, 1.8, .6], 1, b.radius * 2.5, 1, .3)'), 'devia ter pulso dourado aos pés a cada 2,5 s');
  assert.ok(branch.includes('glow.add(b.pos.x + rv(b.radius)'), 'devia ter brasas douradas subindo do corpo');
  assert.ok(events.includes('if (ev.bossHalo) { scene.remove(ev.bossHalo);'), 'o halo devia ser removido (e descartado) no fim do evento');
});
