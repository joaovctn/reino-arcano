// Dano remoto no cooperativo (I14): o alvo remoto roda de verdade aqui, com peers
// falsos — antes, só checagem de string no coop.js (M8, M12).
// Roda no Node: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRemoteTarget } from '../src/net/remotetarget.js';

const peer = (x, z, id) => ({ id, avatar: { position: { x, z } } });
const setup = (list, player = { x: 0, z: 0 }) => {
  const peers = new Map(list.map((p, i) => [i + 1, p]));
  const sent = [];
  const t = createRemoteTarget({ peers, player, isHostBattle: () => true, sendTo: (p, d) => sent.push([p.id, d]) });
  return { peers, sent, t };
};

test('x/z leem o peer mais perto do jogador', () => {
  const { t } = setup([peer(10, 0, 'A'), peer(3, 4, 'B')]); // B está a 5, A a 10
  assert.equal(t.x, 3);
  assert.equal(t.z, 4);
  assert.equal(t.y, 0);
  assert.equal(t.radius, .6);
});

test('sem peer, x/z são 0 e hit não envia nada', () => {
  const { sent, t } = setup([]);
  assert.equal(t.x, 0);
  assert.equal(t.z, 0);
  t.hit(10);
  assert.deepEqual(sent, []);
});

test('hit manda o dano para o peer lido em x/z (M8)', () => {
  const { sent, t } = setup([peer(10, 0, 'A'), peer(3, 4, 'B')]);
  void t.x; // a IA lê a posição antes de atacar
  t.hit(25);
  assert.deepEqual(sent, [['B', { hurt: 25 }]]);
});

test('hit sem leitura prévia vai para o mais perto', () => {
  const { sent, t } = setup([peer(10, 0, 'A'), peer(3, 4, 'B')]);
  t.hit(25);
  assert.deepEqual(sent, [['B', { hurt: 25 }]]);
});

test('peer sem avatar não é alvo', () => {
  const ghost = { id: 'C' }; // sem avatar
  const { t } = setup([ghost, peer(10, 0, 'A')]);
  assert.equal(t.x, 10);
});

test('hit ignora o peer lido se ele saiu (M12)', () => {
  const { peers, sent, t } = setup([peer(10, 0, 'A'), peer(3, 4, 'B')]);
  void t.x; // lê B
  peers.delete(2); // B saiu no meio
  t.hit(25);
  assert.deepEqual(sent, [['A', { hurt: 25 }]]); // recalcula: A é o mais perto que restou
});

test('hit ignora o peer lido se ele perdeu o avatar (M12)', () => {
  const b = peer(3, 4, 'B');
  const { sent, t } = setup([peer(10, 0, 'A'), b]);
  void t.x; // lê B
  b.avatar = null; // avatar removido (saída)
  t.hit(25);
  assert.deepEqual(sent, [['A', { hurt: 25 }]]);
});

test('a última leitura manda: se o jogador andou, o alvo muda junto', () => {
  const player = { x: 0, z: 0 };
  const { sent, t } = setup([peer(10, 0, 'A'), peer(3, 4, 'B')], player);
  void t.x; // lê B
  player.x = 9; // o jogador andou para perto de A
  void t.x; // nova leitura: agora é A
  t.hit(25);
  assert.deepEqual(sent, [['A', { hurt: 25 }]]);
});

test('alive só vale em batalha do host com peer por perto', () => {
  const { t } = setup([peer(3, 4, 'B')]);
  assert.equal(t.alive, true);
  const noHost = createRemoteTarget({ peers: new Map([[1, peer(3, 4, 'B')]]), player: { x: 0, z: 0 }, isHostBattle: () => false, sendTo: () => {} });
  assert.equal(noHost.alive, false);
  const empty = createRemoteTarget({ peers: new Map(), player: { x: 0, z: 0 }, isHostBattle: () => true, sendTo: () => {} });
  assert.equal(empty.alive, false);
});

// fiação: coop.js usa a fábrica; o resto do alvo vive no módulo puro.
test('coop.js: remoteTarget vem da fábrica', () => {
  const coop = readFileSync(new URL('../src/net/coop.js', import.meta.url), 'utf8');
  assert.ok(coop.includes('createRemoteTarget({ peers, player, isHostBattle, sendTo })'), 'o alvo remoto devia vir da fábrica');
  assert.ok(!coop.includes('const nearestPeer ='), 'o nearestPeer inline não devia restar');
  assert.ok(!coop.includes('let lastRemote = null'), 'o lastRemote inline não devia restar');
});
