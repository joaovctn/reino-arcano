// Cooperativo para 3 e 4 jogadores (item 4): registro de peers, limite e repasse.
// Roda no Node puro, sem rede nem navegador: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_GUESTS, RELAY_KEYS, addPeer, addRelayPeer, capFor, connectedPeers, peerById, peerNames, relayMessage, relayTargets, resolveSender, shouldRelay } from '../src/net/peers.js';

const reg = () => new Map();
const fakeConn = (open = true, via) => ({ open, via, send() {} });

test('limite: 4 jogadores no total (host + 3); duelo só 2', () => {
  assert.equal(MAX_GUESTS, 3);
  assert.equal(capFor('battle'), 3);
  assert.equal(capFor('free'), 3);
  assert.equal(capFor('duel'), 1);
});

test('shouldRelay: host repassa posição, magia, hello e gear — e nada do resto', () => {
  for (const k of ['p', 'c', 'hello', 'gear', 'ping', 'emote']) assert.equal(shouldRelay({ [k]: 1 }, true), true, k);
  for (const k of ['hit', 'hurt', 'lost', 'rejoin', 'resync', 'start', 'e', 'roomFull', 'left']) assert.equal(shouldRelay({ [k]: 1 }, true), false, k);
  assert.equal(shouldRelay({ p: 1 }, false), false); // hóspede não repassa
  assert.equal(shouldRelay({ p: 1, from: 'AB' }, true), false); // já repassado: não volta
  assert.equal(shouldRelay(null, true), false);
  assert.equal(RELAY_KEYS.length, 6);
});

test('registro: adiciona, acha por id, conta só os conectados', () => {
  const r = reg();
  const a = addPeer(r, fakeConn(true)); a.id = 'AAAA'; a.name = 'Ana';
  const b = addPeer(r, fakeConn(false)); b.id = 'BBBB'; b.name = 'Bia';
  const c = addPeer(r, fakeConn(true)); c.id = 'CCCC'; c.name = 'Cid';
  assert.equal(peerById(r, 'AAAA'), a);
  assert.equal(peerById(r, 'ZZZZ'), undefined);
  assert.deepEqual(connectedPeers(r).map(p => p.id).sort(), ['AAAA', 'CCCC']);
  assert.deepEqual(peerNames(r).sort(), ['Ana', 'Cid']);
});

test('relayTargets: todos os conectados menos quem mandou', () => {
  const r = reg();
  const a = addPeer(r, fakeConn(true)); const b = addPeer(r, fakeConn(true)); addPeer(r, fakeConn(false));
  assert.deepEqual(relayTargets(r, a.key).map(p => p.key), [b.key]);
  assert.deepEqual(relayTargets(r, 999).map(p => p.key), [a.key, b.key]);
});

test('addRelayPeer: peer sem conexão direta (chega via host) não conta como conectado', () => {
  const r = reg();
  const p = addRelayPeer(r, 'RELAY1');
  assert.equal(p.id, 'RELAY1');
  assert.equal(p.conn, null);
  assert.equal(connectedPeers(r).length, 0);
  assert.deepEqual(peerNames(r), []); // sem avatar ainda: sem nome na lista
  p.avatar = {};
  assert.deepEqual(peerNames(r), ['Amigo']);
});

// ---------- I14: remetente e repasse rodam de verdade (antes: só checagem de string) ----------
test('resolveSender: host ignora o from; hóspede resolve ou cria o peer (B1, I6)', () => {
  const r = reg();
  const a = addPeer(r, fakeConn(true)); a.id = 'AAAA';
  const b = addPeer(r, fakeConn(true)); b.id = 'BBBB';
  // host: mensagem direta é sempre do peer da conexão, mesmo com from de outro
  assert.equal(resolveSender(r, { from: 'BBBB', p: [0, 0, 0] }, a, true), a);
  // hóspede: from de peer conhecido resolve para ele
  assert.equal(resolveSender(r, { from: 'BBBB', p: [0, 0, 0] }, a, false), b);
  // hóspede: from desconhecido cria o peer via repasse (sem conexão direta)
  const c = resolveSender(r, { from: 'CCCC', p: [0, 0, 0] }, a, false);
  assert.equal(c.id, 'CCCC');
  assert.equal(c.conn, null);
  assert.equal(connectedPeers(r).length, 2); // o criado via repasse não conta como conectado
  // sem from: o próprio peer
  assert.equal(resolveSender(r, { p: [0, 0, 0] }, a, false), a);
});

test('relayMessage: host repassa com from; sem id não repassa; hóspede não repassa (M7)', () => {
  const r = reg();
  const a = addPeer(r, fakeConn(true)); a.id = 'AAAA';
  const b = addPeer(r, fakeConn(true)); b.id = 'BBBB';
  const c = addPeer(r, fakeConn(true)); c.id = 'CCCC';
  const sent = [];
  const sendTo = (p, d) => sent.push([p.id, d]);
  // host repassa a posição de A para B e C, marcada com from
  assert.deepEqual(relayMessage(r, { p: [1, 2, 0] }, a, true, sendTo).map(p => p.id), ['BBBB', 'CCCC']);
  assert.equal(sent.length, 2);
  assert.equal(sent[0][1].from, 'AAAA');
  assert.deepEqual(sent[0][1].p, [1, 2, 0]);
  // sem id do remetente: nada sai (senão o outro lado atribuía ao peer errado)
  sent.length = 0;
  const anon = addPeer(r, fakeConn(true)); // id null
  assert.deepEqual(relayMessage(r, { p: [1, 2, 0] }, anon, true, sendTo), []);
  assert.equal(sent.length, 0);
  // hóspede não repassa
  assert.deepEqual(relayMessage(r, { p: [1, 2, 0] }, a, false, sendTo), []);
  assert.equal(sent.length, 0);
  // já repassado (tem from): não volta
  assert.deepEqual(relayMessage(r, { p: [1, 2, 0], from: 'AAAA' }, a, true, sendTo), []);
  // chave que não repassa (hit): nada sai
  assert.deepEqual(relayMessage(r, { hit: [1, 5, 0] }, a, true, sendTo), []);
});

// Fiação no coop.js: um peer por conexão, avatar por peer, repasse e teto.
const coop = readFileSync(new URL('../src/net/coop.js', import.meta.url), 'utf8');
for (const [nome, trecho] of [
  ['registro de peers', 'export const peers = new Map()'],
  ['host recusa quando passa do teto', 'capFor(coop.mode)'],
  ['avatar por peer', 'buildAvatar(sender)'],
  ['nome por peer', 'drawCoopName'],
  ['duelo barrado com 3–4 na sala', "mode === 'duel' && connectedPeers(peers).length > 1"],
  ['sala cheia avisa o hóspede', 'd.roomFull'],
  ['saída avisa todo mundo', "send({ left: peer.id })"],
  ['reentrada casa com o peer antigo', 'peerById(peers, d.id)']
]) test(`coop.js: ${nome}`, () => assert.ok(coop.includes(trecho), 'falta: ' + trecho));

// Correções da revisão em tempo real (B1, I1, I2, I6, I7, M5, M6, M7, M8, M1).
test('coop.js: o handleData usa o resolveSender e o relayMessage', () => {
  assert.ok(coop.includes('resolveSender(peers, d, peer, coop.host)'), 'o remetente devia vir do resolveSender');
  assert.ok(coop.includes('relayMessage(peers, d, peer, coop.host, sendTo)'), 'o repasse devia vir do relayMessage');
});
test('I1: janela de reentrada só começa no primeiro close', () => assert.ok(coop.includes('if (!coop.rejoining) { coop.rejoinUntil'), 'close repetido não pode zerar a janela'));
test('I2: tentativa em voo reagenda em vez de morrer', () => assert.ok(coop.includes('if (coop.rejoinBusy) { scheduleRejoin(); return; }'), 'tryRejoin devia reagendar quando ocupado'));
test('M1: rejoinLeftSec aparece na tela de reentrada', () => assert.ok(coop.includes('rejoinLeftSec(Date.now(), coop.rejoinUntil)'), 'segundos restantes deviam ser mostrados'));
test('I7: ping com throttle, teto e limite por remetente', () => {
  assert.ok(coop.includes('now - lastPingAt < 1000'), 'sendPing devia ter throttle');
  assert.ok(coop.includes('pings.length >= 5'), 'pings deviam ter teto');
  assert.ok(coop.includes('sender.lastPingAt'), 'ping recebido devia ter limite por remetente');
});
test('M5: o próprio emote aparece (acima da cabeça ou no banner)', () => assert.ok(coop.includes('myEmote = { icon: EMOTES[i].icon'), 'sendEmote devia guardar o próprio emote'));
test('M6: coopbar só escreve no DOM quando muda', () => assert.ok(coop.includes('coopbarHidden'), 'updateCoop devia cachear o estado da barra'));
