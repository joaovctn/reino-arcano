// Nova escola de magia: Terra (item 29) — Pilar de Pedra, Chuva de Pedras e
// Espinhos de Pedra, com gestos novos, reações no sistema de elementos e
// variantes no Grimório. Terra antes só aparecia em efeitos pontuais
// (terremoto, raízes, golem).
// Os lançamentos importam three.js, então a fiação é conferida por leitura de
// código; o que é puro (gestos, reações) é testado de verdade nos próprios
// testes (classify, reactions).
// Roda no Node: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const spells = src('magic/spells.js'), alts = src('magic/alts.js'), settings = src('core/settings.js');
const grimoire = src('meta/grimoire.js'), trainer = src('ui/trainer.js');
const en = src('ui/i18n.js'), en2 = src('ui/i18n_en2.js');

test('a escola de Terra tem 3 magias próprias, com custo, recarga e gesto', () => {
  for (const [id, name, cost, cd] of [
    ['pillar', 'Pilar de Pedra', 30, 4000],
    ['rockfall', 'Chuva de Pedras', 35, 6000],
    ['spikes', 'Espinhos de Pedra', 25, 3500]
  ]) {
    const m = spells.match(new RegExp(`\\{ id: '${id}', icon: '([^']+)', name: '${name}', how: '([^']+)', cost: ${cost}, cd: ${cd}, key: '([^']+)' \\}`));
    assert.ok(m, `magia ${id} sem entrada completa na tabela SPELLS`);
    assert.ok(m[2].length > 20, `magia ${id} sem descrição do gesto`);
  }
});

test('as 3 magias de Terra lançam com o elemento terra e chamam a reação', () => {
  for (const fn of ['castPillar', 'castRockfall', 'castSpikes']) assert.ok(spells.includes(`export function ${fn}`), `falta ${fn}`);
  assert.ok(spells.includes("withKind('earth',"), 'nenhuma magia de Terra usa withKind(earth)');
  assert.ok(spells.includes("react(e, 'earth', p)"), 'nenhuma magia de Terra chama a reação de terra');
  assert.ok(spells.includes('spike(p.x, p.z, 3.4, .15, 5); // o pilar fica em pé por 5 s'), 'o pilar não ergue a pedra');
  assert.ok(spells.includes('rockfallAt(p, 14, 14);') || spells.includes('rockfallAt(p);'), 'a chuva não cai em vários pontos');
});

test('os gestos novos disparam as magias de Terra (e só elas)', () => {
  assert.ok(spells.includes("else if (hand?.motion === 'up') tryCast('pillar'"), 'varrer para cima não lança o Pilar');
  assert.ok(spells.includes("if (g === 'rock' && S.lastGesture !== 'rock')"), 'o gesto rocha não lança a Chuva de Pedras');
  assert.ok(spells.includes("if (g === 'spikes' && S.lastGesture !== 'spikes') tryCast('spikes', castSpikes);"), 'o gesto espinhos não lança os Espinhos');
  assert.ok(spells.includes("else if (id === 'pillar') castPillar(assist(aimPoint(c)));"), 'o Pilar não entra pela barra de magias');
  assert.ok(spells.includes("else if (id === 'rockfall') castRockfall(assist(aimPoint(c)));"), 'a Chuva não entra pela barra de magias');
  assert.ok(spells.includes("else if (id === 'spikes') castSpikes();"), 'os Espinhos não entram pela barra de magias');
  assert.ok(trainer.includes("['rock', '🪨', 'Rocha (indicador, médio e mindinho)']"), 'o Treino de gestos não ensina a rocha');
  assert.ok(trainer.includes("['spikes', '⛰️', 'Espinhos (anelar e mindinho)']"), 'o Treino de gestos não ensina os espinhos');
});

test('Pilar de Pedra tem tecla (0); Chuva e Espinhos são só por gesto/barra', () => {
  assert.ok(settings.includes("pillar: 'Digit0'"), 'o Pilar não está no Digit0');
  assert.ok(!settings.includes("rockfall: '"), 'a Chuva ganhou tecla — Q e E já têm função');
  assert.ok(!settings.includes("spikes: '"), 'os Espinhos ganharam tecla — Q e E já têm função');
  assert.ok(spells.includes("key: 'Só por gesto'"), 'falta o aviso "Só por gesto" na tabela');
});

test('as magias de Terra desbloqueiam por nível no Grimório', () => {
  for (const [id, level] of [['pillar', 6], ['spikes', 8], ['rockfall', 10]]) {
    assert.ok(grimoire.includes(`${id}: { level: ${level},`), `desbloqueio de ${id} sem nível ${level}`);
  }
});

test('a Terra tem 2 variantes no Grimório, no mesmo gesto das originais', () => {
  assert.ok(alts.includes("pillars: { slot: 'pillar', icon: '🗿', name: 'Três Pilares', style: 'Terra'"), 'falta a variante Três Pilares');
  assert.ok(alts.includes("avalanche: { slot: 'rockfall', icon: '🏔️', name: 'Avalanche', style: 'Terra'"), 'falta a variante Avalanche');
  assert.ok(alts.includes('export function castPillars(target)'), 'falta o lançamento dos Três Pilares');
  assert.ok(alts.includes('export function castAvalanche(target)'), 'falta o lançamento da Avalanche');
  assert.ok(spells.includes("if (altOf('pillar') === 'pillars') return castPillars(target);"), 'o Pilar não desvia para a variante');
  assert.ok(spells.includes("if (altOf('rockfall') === 'avalanche') return castAvalanche(target);"), 'a Chuva não desvia para a variante');
});

test('as reações de terra existem e a lama atrasa o inimigo', () => {
  const reactions = src('magic/reactions.js'), elements = src('magic/elements.js'), enemies = src('enemies/enemies.js');
  assert.ok(reactions.includes("if (e.burnT > 0) return { kind: 'magma', dmg: 6, steam: 4 };"), 'falta a reação MAGMA');
  assert.ok(reactions.includes("if (e.wet > 0) return { kind: 'mud', mud: 4 };"), 'falta a reação LAMA');
  assert.ok(elements.includes("} else if (r.kind === 'mud') { // terra em molhado: lama atrasa o inimigo por 4 s"), 'a lama não é aplicada');
  assert.ok(elements.includes("} else if (r.kind === 'magma') { // terra em queimando: a pedra pega fogo por dentro"), 'o magma não é aplicado');
  assert.ok(enemies.includes('mudT: 0,'), 'falta o campo mudT no inimigo');
  assert.ok(enemies.includes('* (e.mudT > 0 ? .45 : 1)'), 'a lama não atrasa a velocidade do inimigo');
});

test('nomes, gestos e reações de Terra têm tradução para o inglês', () => {
  for (const [pt, entxt] of [
    ['Pilar de Pedra', 'Stone Pillar'], ['Chuva de Pedras', 'Rockfall'], ['Espinhos de Pedra', 'Stone Spikes'],
    ['LAMA!', 'MUD!'], ['MAGMA!', 'MAGMA!']
  ]) assert.ok(en.includes(`'${pt}': '${entxt}'`), `falta a tradução de ${pt}`);
  for (const [pt, entxt] of [
    ['Três Pilares', 'Three Pillars'], ['Avalanche', 'Avalanche'], ['Só por gesto', 'Gesture only']
  ]) assert.ok(en2.includes(`'${pt}': '${entxt}'`), `falta a tradução de ${pt}`);
});
