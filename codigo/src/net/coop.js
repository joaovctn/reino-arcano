// Cooperativo básico com WebRTC (conexão direta entre os dois navegadores).
// @imports-begin
import * as THREE from 'three';
import { $, V, distXZ } from '../core/util.js';
import { savedName } from '../meta/leaderboard.js';
import { banner, popNumber } from '../ui/hud.js';
import { freezeEnemy, healFromAlly, launchMeteorAt, rockfallAt, rootBurst, steamBurst, strike } from '../magic/spells.js';
import { igniteArea } from '../world/extras.js';
import { sound } from '../core/audio.js';
import { COOP_COMBOS, COOP_COMBO_COOLDOWN_MS, COOP_COMBO_IDS, matchCoopCombo, pruneCasts } from './coopcombo.js';
import { groundY } from '../world/buildings.js';
import { shockRing } from '../fx/spellfx.js';
import { damageEnemy, dragonModel, enemies, hurtArea, killEnemy, spawnEnemy } from '../enemies/enemies.js';
import { S, mods, player, stats } from '../state.js';
import { scene } from '../core/engine.js';
import { glow } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { damagePlayer } from '../player.js';
import { battle } from '../enemies/battle.js';
import { animateRig, humanoid, lathe, skinRig } from '../enemies/rig.js';
import { M } from '../core/materials.js';
import { API_URL } from '../config.js';
import { rtcHost, rtcJoin } from './rtc.js';
import { REJOIN_WINDOW_MS, canRejoin, rejoinDelayMs, rejoinLeftSec } from './rejoin.js';
import { MAX_GUESTS, addPeer, capFor, connectedPeers, peerById, peerNames, relayMessage, resolveSender } from './peers.js';
import { EMOTES, PING_MS, isValidEmote, validPing } from './quickchat.js';
import { validMutators } from '../enemies/mutators.js';
import { aimPoint } from '../aim.js';
import { settings } from '../core/settings.js';
import { MOUNT_DRAGON, MOUNT_NONE, MOUNT_WOLF, applyMountCode, bankFor, mountCodeOf } from './mountsync.js';
import { buildWolf, mount, wolf } from '../world/mount.js';
import { applySeatedPose } from '../enemies/pose.js';
import { createRemoteTarget } from './remotetarget.js';
import { coopHooks } from '../magic/coophooks.js';
// @imports-end
// O PeerJS cuida da "apresentação" (sinalização) pelo servidor público dele; depois disso os
// dados vão direto de um aparelho para o outro, sem servidor no meio.
// O que é compartilhado: posição do amigo (ele aparece no seu mundo) e as magias dele, que
// acontecem também no seu mundo e acertam os seus inimigos. Os inimigos ainda não são
// sincronizados: cada um enfrenta os seus. Por isso o cooperativo é no modo livre.
export const coop = { on: false, peer: null, conn: null, code: '', sendT: 0, name: 'Amigo', host: false, mode: 'free', score: [0, 0], lastCode: '', closedByUser: false, rejoining: false, rejoinBusy: false, rejoinUntil: 0, me: '', mutators: [] };
// vários jogadores (item 4): um peer por conexão — o host tem um por hóspede, o hóspede só
// tem o host (id 'host'). coop.conn continua sendo "uma" conexão (a mais recente), para o
// que só precisa saber se há conexão e por onde ela vai (netDelay, timeout do joinRoom).
export const peers = new Map(); // key → { id, name, conn, avatar, buf, goneTimer, awaitingUntil }
export const coopNames = () => peerNames(peers).join(', ');
const PREFIX = 'reino-arcano-';
let replaying = false, rejoinTimer = null, rejoinAttempt = 0;
const status = t => { $('coopstatus').textContent = t; };
// ===== conexão =====
// Como o cooperativo funciona: os dois jogos se conectam DIRETO (WebRTC). Para isso:
//  1) SINALIZAÇÃO — um servidor (aqui o gratuito do PeerJS) só apresenta um ao outro pelo código da sala.
//     O erro "network" é ele: o aparelho não conseguiu falar com esse servidor.
//  2) STUN — descobre o seu endereço público ("de fora do roteador").
//  3) TURN — se a conexão direta não atravessa os roteadores (comum entre países / 4G / Wi-Fi de empresa),
//     um servidor repassa os dados. Sem TURN, nessas redes a conexão simplesmente não abre.
const ICE = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  { urls: 'turn:eu-0.turn.peerjs.com:3478', username: 'peerjs', credential: 'peerjsp' },
  { urls: 'turn:us-0.turn.peerjs.com:3478', username: 'peerjs', credential: 'peerjsp' }
];
// TURN extra opcional (Open Relay da Metered, 20 GB/mês grátis): quem tiver uma chave coloca nas opções do cooperativo
async function iceServers() {
  const key = (localStorage.getItem('reino-turnkey') || '').trim();
  if (!key) return ICE;
  try { const r = await fetch(`https://openrelayproject.metered.ca/api/v1/turn/credentials?apiKey=${encodeURIComponent(key)}`); if (r.ok) return [...ICE, ...await r.json()]; } catch { /* sem a chave extra, segue com os padrões */ }
  return ICE;
}
export async function loadPeer() {
  if (window.Peer) return;
  // primeiro junto do jogo (public/libs/), depois os CDNs: se um CDN estiver bloqueado na rede
  // da pessoa (ou fora do ar), o coop não quebra — e offline o arquivo local já está no cache
  for (const src of ['./libs/peerjs.min.js', 'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js']) {
    try { await new Promise((ok, err) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = err; document.head.appendChild(s); }); if (window.Peer) return; } catch { /* tenta o próximo */ }
  }
  throw new Error('não consegui carregar o PeerJS (nem local, nem unpkg/jsdelivr)');
}
const MSG = {
  network: 'não alcancei o servidor de sinalização. Tentando de novo…',
  'server-error': 'o servidor de sinalização não respondeu.',
  'socket-error': 'a conexão com o servidor caiu.', 'socket-closed': 'a conexão com o servidor caiu.',
  'browser-incompatible': 'este navegador não suporta conexão direta (WebRTC).',
  'unavailable-id': 'esse código de sala já está em uso. Crie outra sala.',
  webrtc: 'a conexão direta falhou (roteador/firewall). Veja o diagnóstico.'
};
// cria o Peer e, se o servidor de sinalização cair, tenta de novo até 4 vezes (1 s, 2 s, 4 s, 8 s)
export async function makePeer(id, onOpen, onFatal) {
  const p = id ? new window.Peer(id, { config: { iceServers: await iceServers() } }) : new window.Peer({ config: { iceServers: await iceServers() } });
  let tries = 0;
  p.on('open', () => { tries = 0; onOpen(p); });
  p.on('disconnected', () => { if (!p.destroyed && tries < 4) setTimeout(() => { if (!p.destroyed) p.reconnect(); }, 1000 * 2 ** tries++); });
  p.on('error', e => {
    if (e.type === 'network' && tries < 4) { status('Erro: ' + MSG.network + ` (${tries + 1}/4)`); return; } // o 'disconnected' cuida da nova tentativa
    onFatal(e);
  });
  return p;
}
export async function hostRoom() {
  closeCoop();
  // código de 6 letras (24^6 ≈ 191 milhões): com 4 eram só ~330 mil e o prefixo do PeerJS é
  // público — varrer códigos até achar uma sala aberta era viável
  coop.code = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join('');
  // 1ª opção: a sua API como sinalização (mais estável). Se não der, cai para o PeerJS.
  if (API_URL) {
    status('Criando sala no servidor do jogo... (se ele estava dormindo, leva até 1 min)');
    try {
      coop.hub = await rtcHost(coop.code, await iceServers(), c => { coop.host = true; setup(c); });
      $('coopcode').textContent = coop.code; status('Sala criada! Passe o código para o seu amigo.'); return;
    } catch { status('Servidor do jogo indisponível, tentando o PeerJS...'); }
  }
  try { await loadPeer(); } catch (e) { status('Erro: ' + e.message); return; }
  status('Criando sala...');
  coop.peer = await makePeer(PREFIX + coop.code,
    () => { $('coopcode').textContent = coop.code; status('Sala criada! Passe o código para o seu amigo.'); },
    e => status('Erro: ' + (MSG[e.type] || e.type || e.message) + (e.type === 'network' ? ' Rode o diagnóstico abaixo.' : '')));
  coop.peer.on('connection', c => { coop.host = true; setup(c); });
}
export async function joinRoom(code, opts = {}) {
  code = (code || '').trim().toUpperCase(); if (code.length !== 6) { status('O código tem 6 letras'); return; }
  if (opts.rejoin) dropConn(); else closeCoop(); // reentrada: não limpa os temporizadores nem marca "saiu de propósito"
  coop.code = coop.lastCode = code;
  if (API_URL) {
    status(opts.rejoin ? 'Tentando voltar à sala…' : 'Conectando pelo servidor do jogo... (se ele estava dormindo, leva até 1 min)');
    try {
      const c = await rtcJoin(code, await iceServers());
      if (c) {
        coop.host = false; setup(c); coop.hub = c.hub;
        status('Sala encontrada! Conectando...');
        return;
      }
      // não achou a sala no servidor do jogo: pode ser uma sala criada pelo PeerJS (versão antiga) → tenta lá
    } catch { /* servidor indisponível → PeerJS */ }
    if (opts.rejoin) { coop.rejoinBusy = false; scheduleRejoin(); return; } // sala fora do ar: espera a próxima tentativa
  }
  try { await loadPeer(); } catch (e) { status('Erro: ' + e.message); if (opts.rejoin) { coop.rejoinBusy = false; scheduleRejoin(); } return; }
  status('Conectando...');
  coop.peer = await makePeer(null, p => {
    coop.host = false; const c = p.connect(PREFIX + code, { reliable: true }); setup(c);
    // se em 15 s a conexão direta não abriu, quase sempre é roteador/firewall sem TURN que funcione
    setTimeout(() => { if (coop.conn === c && !c.open) { status('A sala existe, mas a conexão direta não abriu em 15 s. Rode o diagnóstico abaixo (provável bloqueio de rede).'); coop.rejoinBusy = false; scheduleRejoin(); } }, 15000);
  }, e => { coop.rejoinBusy = false; if (opts.rejoin) scheduleRejoin(); status(e.type === 'peer-unavailable' ? 'Sala não encontrada (confira o código e se a sala ainda está aberta)' : 'Erro: ' + (MSG[e.type] || e.type || e.message) + (e.type === 'network' ? ' Rode o diagnóstico abaixo.' : '')); });
}

// ===== diagnóstico =====
// Testa cada etapa separada, no aparelho de quem está com problema, e mostra um resumo para mandar.
export async function diagnose() {
  const out = [], line = (ok, t) => { out.push(`${ok ? '✅' : '❌'} ${t}`); $('coopdiag').textContent = out.join('\n'); };
  $('coopdiag').hidden = false; $('coopdiag').textContent = 'Testando…';
  line(!!window.RTCPeerConnection, 'Navegador com WebRTC');
  if (API_URL) { try { const t0 = performance.now(), r = await fetch(API_URL + '/health', { cache: 'no-store' }); line(r.ok, `Servidor do jogo (${Math.round(performance.now() - t0)} ms)`); } catch { line(false, 'Servidor do jogo: sem resposta (pode estar acordando, tente de novo em 1 min)'); } }
  try { const t0 = performance.now(), r = await fetch('https://0.peerjs.com/peerjs/id?ts=' + Date.now(), { cache: 'no-store' }); line(r.ok, `Servidor de sinalização (${Math.round(performance.now() - t0)} ms)`); }
  catch { line(false, 'Servidor de sinalização: bloqueado ou fora do ar → troque de rede (ex.: 4G) ou tente mais tarde'); }
  // junta os "candidatos" de conexão: srflx = STUN funcionou, relay = TURN funcionou
  const gather = servers => new Promise(res => {
    const pc = new RTCPeerConnection({ iceServers: servers }), types = new Set();
    pc.createDataChannel('t'); pc.onicecandidate = e => { if (e.candidate) types.add(e.candidate.type || (/ typ (\w+)/.exec(e.candidate.candidate) || [])[1]); else { pc.close(); res(types); } };
    pc.createOffer().then(o => pc.setLocalDescription(o)); setTimeout(() => { try { pc.close(); } catch { /* ok */ } res(types); }, 8000);
  });
  const all = await iceServers();
  const stun = await gather(all.filter(s => String(s.urls).includes('stun:')));
  line(stun.has('srflx'), 'STUN (endereço público descoberto)');
  const turn = await gather(all.filter(s => String(s.urls).includes('turn')));
  line(turn.has('relay'), turn.has('relay') ? 'TURN (repasse disponível se a conexão direta falhar)' : 'TURN indisponível → entre países/4G a conexão pode não abrir. Coloque uma chave do Open Relay abaixo.');
  out.push('', `Navegador: ${navigator.userAgent.slice(0, 120)}`); $('coopdiag').textContent = out.join('\n');
}
function setup(c) {
  coop.conn = c; coop.closedByUser = false;
  const peer = addPeer(peers, c);
  c.on('open', () => {
    coop.on = true; coop.rejoinBusy = false;
    if (coop.host && connectedPeers(peers).length > capFor(coop.mode)) { // sala cheia (4 no total; duelo só 2)
      peer.refused = true; sendTo(peer, { roomFull: 1 }); setTimeout(() => { try { c.close(); } catch { /* ok */ } }, 300); return;
    }
    status((coop.host ? 'Conectado! Escolha o modo abaixo.' : 'Conectado! Espere quem criou a sala escolher o modo.') + (c.via === 'servidor' ? ' (pelo servidor do jogo)' : ''));
    send({ hello: savedName() || 'Mago', id: myId() });
    if (coop.rejoining) { stopRejoin(); send({ rejoin: 1, id: myId() }); } // voltou: para as tentativas e avisa o host para ressincronizar
  });
  c.on('data', d => onData(d, peer));
  c.on('close', () => onPeerClose(peer));
}
const myId = () => (coop.me ||= Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join(''));
// A conexão caiu sem ninguém pedir para sair: não é fim de partida. O host guarda o lugar
// de cada jogador (avatar e estado ficam) por 60 s; o hóspede tenta voltar sozinho.
function onPeerClose(peer) {
  if (peer.refused) { peers.delete(peer.key); return; }
  if (!peers.has(peer.key)) return; // conexão antiga já tratada (a reentrada trocou o peer)
  peer.conn = null;
  if (coop.closedByUser) { clearTimeout(peer.goneTimer); peers.delete(peer.key); removeAvatar(peer); if (!connectedPeers(peers).length) { coop.on = false; status('Desconectado'); } return; }
  if (coop.host) {
    peer.awaitingUntil = Date.now() + REJOIN_WINDOW_MS;
    banner(`👥 ${peer.name} desconectou — esperando voltar (60 s)`, 4); status(`${peer.name} desconectou — esperando voltar (60 s)`);
    clearTimeout(peer.goneTimer);
    peer.goneTimer = setTimeout(() => { peer.awaitingUntil = 0; peers.delete(peer.key); removeAvatar(peer); if (peer.id) send({ left: peer.id }); banner(`👥 ${peer.name} saiu`, 2); if (!connectedPeers(peers).length) { coop.on = false; status('Desconectado'); } }, REJOIN_WINDOW_MS);
    return;
  }
  // hóspede: caiu a conexão com o host — tenta voltar sozinho até a janela fechar.
  // A janela e a tentativa SÓ começam aqui: o close da conexão antiga (dropConn na
  // reentrada) não pode zerá-las, senão o backoff 4/8/15 s nunca escala e os 60 s nunca expiram.
  peers.delete(peer.key); removeAvatar(peer); coop.on = false;
  if (!coop.rejoining) { coop.rejoinUntil = Date.now() + REJOIN_WINDOW_MS; coop.rejoining = true; rejoinAttempt = 0; status('Conexão caiu — tentando voltar à sala…'); banner('📶 Conexão caiu — tentando voltar…', 3); }
  scheduleRejoin();
}
function stopRejoin() { clearTimeout(rejoinTimer); rejoinTimer = null; coop.rejoining = false; coop.rejoinBusy = false; coop.rejoinUntil = 0; }
function scheduleRejoin() {
  if (!coop.rejoining) return;
  clearTimeout(rejoinTimer);
  rejoinTimer = setTimeout(tryRejoin, rejoinDelayMs(rejoinAttempt));
}
function tryRejoin() {
  if (!coop.rejoining) return;
  if (coop.rejoinBusy) { scheduleRejoin(); return; } // tentativa em voo: reagenda em vez de morrer
  if (!canRejoin(Date.now(), coop.rejoinUntil)) { stopRejoin(); status('Não consegui voltar — a sala pode ter fechado'); banner('📶 Não consegui voltar à sala', 3); return; }
  rejoinAttempt++; coop.rejoinBusy = true;
  status(`Tentando voltar à sala… (${rejoinLeftSec(Date.now(), coop.rejoinUntil)}s)`);
  joinRoom(coop.lastCode || coop.code, { rejoin: true });
}
function dropConn() { for (const p of [...peers.values()]) { try { p.conn?.close(); } catch { /* ok */ } } peers.clear(); try { coop.peer?.destroy(); coop.hub?.stop(); } catch { /* ok */ } coop.conn = coop.peer = coop.hub = null; }
export function closeCoop() { coop.closedByUser = true; stopRejoin(); for (const p of peers.values()) { clearTimeout(p.goneTimer); removeAvatar(p); } dropConn(); coop.on = false; }
const sendTo = (p, o) => { if (p.conn?.open) try { p.conn.send(o); } catch { /* ok */ } };
const send = o => { for (const p of peers.values()) sendTo(p, o); };
export const coopSend = send;
// toda magia "compartilhável" passa por aqui; ao repetir a magia do amigo, não reenvia (evita eco infinito)
export function shareCast(kind, p) { if (coop.on && !replaying) { send({ c: kind, t: [p.x, p.y, p.z] }); noteCoopCast({ kind, from: 'me', at: performance.now(), p }); } }
// ---------- combo cooperativo: dois jogadores lançando juntos (2 s, 15 m) ----------
// Anota cada lançamento (local ou remoto); só o local dispara o combo (o outro lado
// dispara o dele com as mesmas regras). O combo sai uma vez por cliente por disparo.
const recentCasts = [];
let lastComboAt = 0;
function noteCoopCast(c) {
  if (!coop.on) return;
  recentCasts.push(c); pruneCasts(recentCasts, performance.now());
  if (c.from !== 'me') return;
  const now = performance.now();
  if (now - lastComboAt < COOP_COMBO_COOLDOWN_MS) return;
  const combo = matchCoopCombo(recentCasts, now);
  if (combo) { lastComboAt = now; fireCoopCombo(combo.id, combo.p, combo.name); }
}
coopHooks.onCast = (kind, p) => noteCoopCast({ kind, from: 'me', at: performance.now(), p }); // gelo: o canal não passa por shareCast
function fireCoopCombo(id, p, name) {
  const g = V(p.x, groundY(p.x, p.z), p.z);
  if (coop.on && !replaying) send({ cc: id, t: [p.x, 0, p.z] }); // o outro lado dispara o mesmo combo
  banner(`🤝 Combo cooperativo: ${name}!`, 3);
  popNumber(V(p.x, 6, p.z), name, '#fde047');
  if (id === 'fire+fire') { launchMeteorAt(V(p.x + 2, p.y, p.z)); launchMeteorAt(V(p.x - 2, p.y, p.z)); hurtArea(g, 18, 16 * mods.dmg, 14, true); }
  else if (id === 'fire+ice') { steamBurst(g); hurtArea(g, 16, 12 * mods.dmg, 10, true); for (const e of enemies) if (e.alive && distXZ(e.pos, g) < 16) freezeEnemy(e); }
  else if (id === 'bolt+ice') { strike(V(p.x, p.y, p.z)); strike(V(p.x + 4, p.y, p.z + 4)); strike(V(p.x - 4, p.y, p.z - 4)); for (const e of enemies) if (e.alive && distXZ(e.pos, g) < 18) freezeEnemy(e); }
  else if (id === 'earth+fire') { rockfallAt(g, 10, 12); igniteArea(g, 12, 8); hurtArea(g, 14, 10 * mods.dmg, 10, true); }
  else if (id === 'bolt+fire') { strike(V(p.x, p.y, p.z)); hurtArea(g, 14, 14 * mods.dmg, 12, true); }
  else { hurtArea(g, 16, 10 * mods.dmg, 12, true); shockRing(g, [2.4, 1.8, .6], 2, 16, .6, .3); }
  sound.boom(); sound.roar();
}
// ===== comunicação rápida (item 6) =====
// Ping: marca um ponto no mundo ("aqui!") — anel dourado no chão + nome na tela por 3 s.
// Emote: um ícone rápido acima da cabeça de quem mandou, também por 3 s.
const pings = [];
let pingGeo = null, pingMat = null, lastPingAt = 0;
function showPing(pos, name) {
  if (pings.length >= 5) { const old = pings.shift(); scene.remove(old.m); old.m.material.dispose(); } // teto: 5 pings no ar
  if (!pingGeo) { pingGeo = new THREE.TorusGeometry(1.4, .14, 8, 40); pingMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3, .4), transparent: true }); }
  const m = new THREE.Mesh(pingGeo, pingMat.clone());
  m.rotation.x = -Math.PI / 2; m.position.set(pos.x, pos.y + .4, pos.z); scene.add(m);
  pings.push({ m, pos: pos.clone(), name, until: performance.now() + PING_MS });
}
export function sendPing() {
  if (!coop.on) return;
  const now = performance.now();
  if (now - lastPingAt < 1000) return; // 1 ping por segundo — sem isso um spam de ping criava mesh infinita
  lastPingAt = now;
  const t = aimPoint({ x: innerWidth / 2, y: innerHeight / 2 });
  showPing(t, savedName() || 'Você');
  send({ ping: [+t.x.toFixed(1), +t.y.toFixed(1), +t.z.toFixed(1)] });
}
let myEmote = null; // o próprio emote, para ver acima da cabeça (em terceira pessoa) ou no banner
export function sendEmote(i) {
  if (!coop.on || !isValidEmote(i)) return;
  send({ emote: i }); myEmote = { icon: EMOTES[i].icon, until: performance.now() + PING_MS };
  if (!thirdPersonHere()) banner(`${EMOTES[i].icon} ${EMOTES[i].label}`, 1.5); // em primeira pessoa não dá para ver a própria cabeça
}
const thirdPersonHere = () => S.noCamera && !S.landmarker && settings.thirdPerson !== false;
function updatePings(now) {
  for (let i = pings.length - 1; i >= 0; i--) {
    const p = pings[i], left = (p.until - now) / PING_MS;
    if (left <= 0) { scene.remove(p.m); p.m.material.dispose(); pings.splice(i, 1); continue; }
    const s = 1 + (1 - left) * .6; p.m.scale.set(s, s, 1); p.m.material.opacity = Math.min(1, left * 2);
  }
}
// ===== validação das mensagens do outro jogador =====
// Tudo que chega pelo WebRTC é tratado como NÃO confiável: um cliente modificado (ou com bug)
// podia mandar {hurt: 99999} e matar o outro na hora, {lost: 1} repetido para inflar o placar
// do duelo, ou um snapshot malformado que lançava exceção dentro de applySnapshot. Agora cada
// campo é conferido (formato e faixa) antes de usar, e o handler roda em try/catch — o setup()
// liga este onData nos dois transportes (PeerJS e hub próprio).
const num = (v, min, max) => typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : null;
const CASTS = ['meteor', 'strike', 'roots', 'wave', 'nova'], COOP_MODES = ['free', 'battle', 'duel'];
let lastLostAt = 0;
export function onData(d, peer) {
  if (!d || typeof d !== 'object') return;
  try { handleData(d, peer); } catch { /* mensagem malformada do outro lado: ignora */ }
}
function handleData(d, peer) {
  // quem mandou: o próprio peer da conexão, ou o hóspede marcado no repasse do host (I14: net/peers.js resolveSender)
  const sender = resolveSender(peers, d, peer, coop.host);
  // o nome/identidade chega no hello — antes do repasse, senão o repasse sairia sem "from"
  if ((typeof d.hello === 'string' || typeof d.hello === 'number') && sender) {
    sender.name = String(d.hello).slice(0, 16); if (typeof d.id === 'string') sender.id = d.id.slice(0, 8);
    if (sender === peer) coop.name = sender.name; banner(`👥 ${sender.name} entrou no seu mundo!`, 3);
  }
  // repasse do host: o que um hóspede mandou chega aos outros (I14: net/peers.js relayMessage)
  relayMessage(peers, d, peer, coop.host, sendTo);
  // sala cheia: o host recusou a entrada
  if (d.roomFull && !coop.host) { banner('👥 Sala cheia (máx. 4 jogadores)', 3); status('Sala cheia (máx. 4 jogadores)'); closeCoop(); return; }
  // alguém saiu de vez: o host avisa e o avatar dele some em todo mundo
  if (typeof d.left === 'string') { const p = peerById(peers, d.left); if (p) { removeAvatar(p); peers.delete(p.key); } return; }
  // reentrada: o hóspede voltou e o host manda o estado atual (modo + ondas, se for batalha).
  // Se o peer antigo ainda estava na janela de 60 s, o avatar e o nome passam para a conexão nova.
  if (d.rejoin && coop.host && typeof d.id === 'string') {
    const old = peerById(peers, d.id);
    if (old && old !== peer) { clearTimeout(old.goneTimer); old.awaitingUntil = 0; peer.avatar = old.avatar; peer.buf = old.buf; peer.name = old.name; peer.id = old.id; peer.mount = old.mount; peer.mountG = old.mountG; peer.mountShown = old.mountShown; peers.delete(old.key); }
    else if (peer) peer.id = d.id;
    coop.on = true; send({ resync: coop.mode }); if (isHostBattle()) send(snapshot()); banner(`👥 ${peer?.name || 'Amigo'} voltou!`, 3); status('Conectado!'); return;
  }
  if (typeof d.resync === 'string' && COOP_MODES.includes(d.resync) && !coop.host) { coop.mode = d.resync; banner('👥 De volta à sala!', 3); status('Conectado!'); return; }
  if (COOP_MODES.includes(d.start) && !coop.host) { coop.mode = d.start; coop.mutators = validMutators(d.mut); $('coopov').hidden = true; startCoop?.(d.start); }
  if (d.e && !coop.host) applySnapshot(d);
  if (Array.isArray(d.hit) && coop.host) { const dmg = num(d.hit[1], 0, 1000), knock = num(d.hit[2] ?? 0, -60, 60), e = enemies.find(o => o.netId === d.hit[0] && o.alive); if (e && dmg !== null && knock !== null) damageEnemy(e, dmg, sender?.avatar?.position || e.pos, knock, true); }
  const hurt = num(d.hurt, 0, 100); if (hurt) damagePlayer(hurt); // dano vindo do amigo: número, com teto por mensagem
  if (d.lost) { const n = performance.now(); if (n - lastLostAt > 2000) { lastLostAt = n; duelRound(true); } } // derrota aceita no máximo 1× a cada 2 s (o teleporte da rodada leva 2,5 s)
  if (typeof d.gear === 'string' && /^#[0-9a-fA-F]{6}$/.test(d.gear) && sender?.avatar) sender.avatar.userData.robe.color.set(d.gear); // cor da capa do amigo: só hex #RRGGBB
  // v27: visual do mago do amigo (criação do mago). Só aceita cores #RRGGBB — nunca outro texto vindo da rede.
  if (d.look && typeof d.look === 'object' && sender?.avatar) { const u = sender.avatar.userData, hex = v => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
    if (hex(d.look.skin)) u.skin?.color.set(d.look.skin); if (hex(d.look.hat)) u.hat?.color.set(d.look.hat); if (hex(d.look.robe)) u.robe?.color.set(d.look.robe);
    if (hex(d.look.orb) && u.orb) { const c = new THREE.Color(d.look.orb); u.orb.material.color.setRGB(c.r * 4, c.g * 4, c.b * 4); } }
  // comunicação rápida (item 6): ping no mundo e emotes — validados, como o resto.
  // Ping de cada remetente vale no máximo 1× por segundo (anti-spam).
  if (validPing(d.ping) && sender) { const now = performance.now(); if (now - (sender.lastPingAt || 0) >= 1000) { sender.lastPingAt = now; showPing(V(d.ping[0], d.ping[1], d.ping[2]), sender.name); } }
  if (isValidEmote(d.emote) && sender) sender.emote = { icon: EMOTES[d.emote].icon, until: performance.now() + PING_MS };
  if (Array.isArray(d.p) && sender) { const x = num(d.p[0], -1000, 1000), z = num(d.p[1], -1000, 1000), yaw = num(d.p[2], -100, 100), fly = num(d.p[3] ?? 0, 0, 500); if (x !== null && z !== null && yaw !== null && fly !== null) { const s = { x, z, yaw, fly, t: performance.now() }; push(sender.buf, s); if (!sender.avatar) buildAvatar(sender); applyMountCode(sender, d.p[4] ?? MOUNT_NONE); } } // o 5º número é a montaria (0/1/2); cliente antigo não manda e fica sem
  if (CASTS.includes(d.c) && Array.isArray(d.t)) {
    const tx = num(d.t[0], -1000, 1000), ty = num(d.t[1], -100, 1000), tz = num(d.t[2], -1000, 1000);
    if (tx === null || ty === null || tz === null) return;
    const t = V(tx, ty, tz); noteCoopCast({ kind: d.c, from: sender?.name || 'amigo', at: performance.now(), p: t }); // o lançamento do amigo conta para o combo
    replaying = true;
    if (coop.mode === 'duel') duelHit(d.c, t);
    try {
      if (d.c === 'meteor') launchMeteorAt(t);
      else if (d.c === 'strike') strike(t);
      else if (d.c === 'roots') rootBurst(t, 10, 4);
      else if (d.c === 'wave' || d.c === 'nova') { const g = V(t.x, groundY(t.x, t.z), t.z); shockRing(g, d.c === 'nova' ? [4, 2.4, 6.5] : [3, 5.5, 7], 3, d.c === 'nova' ? 40 : 70, .9, .35); hurtArea(g, d.c === 'nova' ? 18 : 25, 6 * mods.dmg, 18, true, true); }
    } finally { replaying = false; }
  }
  if (typeof d.cc === 'string' && COOP_COMBO_IDS.includes(d.cc) && Array.isArray(d.t)) { // combo do amigo: dispara o mesmo efeito aqui (sem reenviar)
    const cx = num(d.t[0], -1000, 1000), cz = num(d.t[2], -1000, 1000);
    if (cx !== null && cz !== null) { const now = performance.now(); if (now - lastComboAt > COOP_COMBO_COOLDOWN_MS) { lastComboAt = now; replaying = true; try { fireCoopCombo(d.cc, { x: cx, y: 0, z: cz }, (COOP_COMBOS[d.cc] || {}).name || '💥 Magia Combinada'); } finally { replaying = false; } } }
  }
  if (d.heal === 1 && Array.isArray(d.t)) { // cura em área do amigo: só entra se ele estiver perto
    const hx = num(d.t[0], -1000, 1000), hz = num(d.t[2], -1000, 1000);
    if (hx !== null && hz !== null) healFromAlly(V(hx, 0, hz));
  }
}
function buildAvatar(peer) {
  const g = buildWizard();
  scene.add(g); peer.avatar = g;
}
export function buildWizard() {
  // o mago: mesmo esqueleto articulado dos inimigos, com túnica, chapéu de aba, barba e cajado.
  // Usado para o amigo no coop e para o PRÓPRIO jogador na câmera em terceira pessoa (player.js).
  // Visual refeito (polimento): rosto com olhos/nariz/sobrancelha/bigode, chapéu de aba curvada
  // com faixa e estrela, manto de ombros, gola, cinto, emblema, punhos dourados, barra na bainha
  // e cajado com anéis — para parecer um mago de verdade, não um cone com barba.
  const g = new THREE.Group();
  const robe = new THREE.MeshStandardMaterial({ color: '#5b2a86', roughness: .8 }); // violeta arcano (a capa equipada recolore)
  const robeDark = new THREE.MeshStandardMaterial({ color: '#3d1e63', roughness: .85 });
  const hat = new THREE.MeshStandardMaterial({ color: '#5b2a86', roughness: .8 }); // v27: material próprio para a criação do mago poder trocar a cor
  const trim = new THREE.MeshStandardMaterial({ color: '#e0a93b', metalness: 1, roughness: .3 });
  const skin = new THREE.MeshStandardMaterial({ color: '#d6a27a', roughness: .6 });
  const beard = new THREE.MeshStandardMaterial({ color: '#e5e2da', roughness: .9 });
  const dark = new THREE.MeshStandardMaterial({ color: '#1a1210', roughness: .4 });
  const part = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const rig = humanoid({ mats: { torso: robe, arm: robe, leg: robe, boot: M.hide, head: skin, hand: skin }, robe, bulk: 1.05 }, { g, part });
  // --- rosto (antes era só uma bola com barba) ---
  const head = rig.head;
  for (const s of [-1, 1]) { // olhos, sobrancelha e bigode
    part(new THREE.SphereGeometry(.022, 10, 8), dark, s * .058, .035, .14, head);
    const brow = part(new THREE.BoxGeometry(.055, .012, .012), dark, s * .06, .075, .145, head); brow.rotation.z = -s * .22;
    const mo = part(new THREE.SphereGeometry(.032, 10, 8), beard, s * .038, -.048, .165, head); mo.scale.set(1.7, .55, .6); mo.rotation.z = -s * .35;
  }
  const nose = part(new THREE.ConeGeometry(.02, .06, 8), skin, 0, -.005, .155, head); nose.rotation.x = Math.PI / 2 + .35; // nariz
  part(lathe('wizbeard', [[.12, .03], [.135, -.06], [.115, -.16], [.08, -.26], [.035, -.33], [0, -.35]], 16), beard, 0, -.05, .06, head); // barba cheia
  part(new THREE.SphereGeometry(.02, 10, 8), trim, 0, -.4, .075, head); // conta dourada na ponta da barba
  // --- chapéu: aba que curva para cima na borda, faixa dourada e estrela na ponta ---
  part(lathe('wizhat', [[0, .68], [.05, .56], [.09, .4], [.13, .22], [.17, .1], [.26, .05], [.36, .03], [.42, .05], [.43, .08]], 28), hat, 0, .08, 0, head).rotation.z = .08;
  part(new THREE.CylinderGeometry(.15, .175, .07, 20), trim, 0, .14, 0, head);
  const star = part(new THREE.BoxGeometry(.07, .018, .018), trim, 0, .79, 0, head); star.rotation.z = .08; star.rotation.y = Math.PI / 4;
  const star2 = part(new THREE.BoxGeometry(.07, .018, .018), trim, 0, .79, 0, head); star2.rotation.z = .08; star2.rotation.y = -Math.PI / 4;
  // --- túnica: manto de ombros, gola, cinto, emblema, punhos e barra na bainha ---
  part(lathe('wizmantle', [[.06, .32], [.28, .2], [.4, .02], [.43, -.08]], 20), robeDark, 0, .5, 0, rig.torso);
  const collar = part(new THREE.TorusGeometry(.15, .025, 8, 24), trim, 0, .6, 0, rig.torso); collar.rotation.x = Math.PI / 2;
  const belt = part(new THREE.TorusGeometry(.235, .028, 8, 24), trim, 0, .08, 0, rig.torso); belt.rotation.x = Math.PI / 2;
  part(new THREE.CircleGeometry(.07, 24), trim, 0, .38, .205, rig.torso); // emblema dourado no peito
  const em1 = part(new THREE.BoxGeometry(.05, .014, .008), trim, 0, .38, .212, rig.torso); em1.rotation.z = Math.PI / 4;
  const em2 = part(new THREE.BoxGeometry(.05, .014, .008), trim, 0, .38, .212, rig.torso); em2.rotation.z = -Math.PI / 4;
  for (const h of rig.hands) { const cuff = part(new THREE.TorusGeometry(.075, .018, 8, 20), trim, 0, 0, 0, h); cuff.rotation.x = Math.PI / 2; } // punho dourado
  const hem = part(new THREE.TorusGeometry(.45, .022, 8, 28), trim, 0, .09, 0); hem.rotation.x = Math.PI / 2; // barra dourada na bainha
  // --- cajado: anéis dourados e orbe com anel ---
  part(new THREE.CylinderGeometry(.025, .03, 1.9, 8), M.wood, 0, .25, .1, rig.hands[1]);
  for (const y of [.5, 1.0]) part(new THREE.CylinderGeometry(.038, .04, .05, 10), trim, 0, y, .1, rig.hands[1]);
  const orb = part(new THREE.SphereGeometry(.12, 18, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2, .6) }), 0, 1.25, .1, rig.hands[1]);
  const orbRing = part(new THREE.TorusGeometry(.15, .014, 8, 28), trim, 0, 1.25, .1, rig.hands[1]); orbRing.rotation.set(1.1, 0, .3);
  rig.arms[1].rotation.x = -.35;
  skinRig(g, rig, [orb]);
  g.userData = { rig, orb, robe, hat, skin, ph: 0, lastX: null, lastZ: null };
  return g;
}
// ===== interpolação com atraso (v24.6) =====
// Pela rede as posições chegam "aos trancos": às vezes 3 juntas, às vezes nenhuma por 300 ms
// (principalmente pela ponte do servidor). Antes o boneco corria atrás da ÚLTIMA posição, então cada
// tranco virava um pulo. Agora guardamos as últimas posições com a hora em que chegaram e mostramos
// o boneco um pouquinho NO PASSADO (ex.: 200 ms atrás), sempre ENTRE duas posições conhecidas.
// É o mesmo truque dos jogos online: troca um atraso pequeno e fixo por movimento liso.
const push = (buf, s) => { buf.push(s); if (buf.length > 24) buf.shift(); };
export const netDelay = () => [...peers.values()].some(p => p.conn?.via === 'servidor') ? 260 : 120;
function sampleAt(buf, t) {
  if (!buf?.length) return null;
  if (t <= buf[0].t) return buf[0];
  for (let i = buf.length - 1; i > 0; i--) {
    const a = buf[i - 1], b = buf[i];
    if (t >= a.t) { if (t >= b.t) return b; const k = (t - a.t) / Math.max(1, b.t - a.t), o = {}; for (const key in b) o[key] = typeof b[key] === 'number' && typeof a[key] === 'number' ? a[key] + (b[key] - a[key]) * k : b[key]; if (Math.abs(b.yaw - a.yaw) > Math.PI) o.yaw = b.yaw; return o; }
  }
  return buf[buf.length - 1];
}
function removeAvatar(peer) { if (!peer) return; if (peer.avatar) { scene.remove(peer.avatar); peer.avatar = null; } if (peer.mountG) { scene.remove(peer.mountG.g); peer.mountG = null; } peer.mount = MOUNT_NONE; peer.mountShown = MOUNT_NONE; peer.buf = []; }
// Montaria do amigo (Parte B, item 4): o modelo da montaria (dragão/lobo) fica
// embaixo do avatar dele e acompanha posição, rotação e animação — mesma conta
// da montaria local (world/mount.js), com os dados que chegam no pacote {p}.
function syncPeerMount(peer, r, sp, dt) {
  const a = peer.avatar; if (!a) return;
  const code = peer.mount || MOUNT_NONE;
  if (code !== (peer.mountShown ?? MOUNT_NONE)) {
    if (peer.mountG) { scene.remove(peer.mountG.g); peer.mountG = null; }
    if (code === MOUNT_DRAGON) { const m = dragonModel(mm => mm.clone()); m.g.scale.setScalar(.85); scene.add(m.g); peer.mountG = { type: code, g: m.g, ud: m.g.userData, flap: 0 }; }
    else if (code === MOUNT_WOLF) { const w = buildWolf(); scene.add(w.g); peer.mountG = { type: code, g: w.g, legs: w.legs, ph: 0 }; }
    peer.mountShown = code;
  }
  const mg = peer.mountG; if (!mg) return;
  const yaw = a.rotation.y - Math.PI, fx = -Math.sin(yaw), fz = -Math.cos(yaw); // frente do avatar
  const gy = groundY(a.position.x, a.position.z);
  if (mg.type === MOUNT_DRAGON) {
    mg.flap += dt * 5;
    mg.g.position.set(a.position.x - fx * 4.2, gy + r.fly - 2.6, a.position.z - fz * 4.2);
    // M31: inclina nas curvas como o dragão local — o giro é a variação do yaw da
    // própria montaria (o pacote não leva o pitch, então o tombo fica de fora).
    const yawA = Math.atan2(fx, fz);
    mg.g.rotation.set(0, yawA, bankFor(yawA, mg.lastYaw, dt), 'YXZ');
    mg.lastYaw = yawA;
    mg.ud.wings?.forEach((w, i) => { w.rotation.z = Math.sin(mg.flap) * .7 * (i ? 1 : -1); });
    mg.ud.tail?.forEach((s, i) => { s.position.x = Math.sin(performance.now() / 300 - i * .5) * .15 * i; });
  } else if (mg.type === MOUNT_WOLF) {
    mg.ph += dt * (2 + sp * .35);
    mg.g.position.set(a.position.x - fx * .2, gy, a.position.z - fz * .2);
    mg.g.rotation.y = Math.atan2(fx, fz);
    mg.legs.forEach((l, i) => { l.rotation.x = sp > 1 ? Math.sin(mg.ph + (i % 2 ? Math.PI : 0) + (i > 1 ? .8 : 0)) * .7 : 0; });
  }
}
const tmpOrb = V(); // reutilizável: a posição do orbe do avatar era um V() novo por quadro
let coopbarHidden = null;
export function updateCoop(dt) {
  const h = !coop.on; if (coopbarHidden !== h) { coopbarHidden = h; $('coopbar').hidden = h; } // barra de ping/emotes só existe em partida coop (escrever só quando muda)
  if (!coop.on) return;
  if ((coop.sendT -= dt) <= 0) { coop.sendT = .1; send({ p: [+player.x.toFixed(2), +player.z.toFixed(2), +player.yaw.toFixed(3), +(player.fly || 0).toFixed(1), mountCodeOf({ dragon: mount.on, wolf: wolf.on })] }); } // 10x por segundo; o 5º número é a montaria (0 nenhuma, 1 dragão, 2 lobo)
  for (const peer of peers.values()) {
    const a = peer.avatar, r = sampleAt(peer.buf, performance.now() - netDelay()); if (!r || !a) continue;
    const k = 1 - Math.pow(.00001, dt); // já vem suave do buffer: só um alisamento final leve
    a.position.x += (r.x - a.position.x) * k; a.position.z += (r.z - a.position.z) * k;
    a.position.y = groundY(a.position.x, a.position.z) + r.fly + (peer.mount === MOUNT_WOLF ? .9 : 0); // lobo: o mago fica 0,9 m acima do chão, como no local
    a.rotation.y = r.yaw + Math.PI;
    { // anda com as pernas de verdade: a velocidade sai de quanto o boneco se moveu neste quadro
      // (a posição anterior fica em dois números — antes eram dois clone() por quadro, 60/s)
      const u = a.userData, lx = u.lastX ?? a.position.x, lz = u.lastZ ?? a.position.z, sp = Math.hypot(a.position.x - lx, a.position.z - lz) / Math.max(dt, 1e-3);
      u.lastX = a.position.x; u.lastZ = a.position.z;
      const mounted = (peer.mount || MOUNT_NONE) !== MOUNT_NONE; // Parte B, item 4: montado não anda — senta, como o jogador local
      const mv = mounted ? 0 : Math.min(1, sp / 6); u.ph += dt * 7 * Math.min(1.5, mv * 1.5);
      const sw = Math.sin(u.ph) * .7 * mv; u.rig.legs[0].rotation.x = sw; u.rig.legs[1].rotation.x = -sw; u.rig.arms[0].rotation.x = -sw * .7;
      animateRig({ rig: u.rig, swing: 0, phase: 0 }, sw, mv, dt);
      if (mounted) applySeatedPose(u.rig);
      syncPeerMount(peer, r, sp, dt);
      if (u.orb) u.orb.scale.setScalar(1 + .12 * Math.sin(performance.now() / 280)); // orbe do cajado pulsa
      const o = u.orb.getWorldPosition(tmpOrb);
      if (Math.random() < .3) glow.add(o.x, o.y, o.z, rv(.3), rand(0, 1), rv(.3), .5, .3, .05, [4, 2, .6], [1, .3, 0], 1, 0, 0);
    }
  }
  updatePings(performance.now());
}
// nome de cada amigo em cima da cabeça (desenhado na camada 2D)
export function drawCoopName(g2d, toScreen) {
  for (const peer of peers.values()) {
    if (!peer.avatar) continue;
    const s = toScreen(peer.avatar.position.clone().add(V(0, 2.9, 0)));
    if (!s.front) continue;
    g2d.font = 'bold 13px system-ui'; g2d.textAlign = 'center';
    if (peer.emote && performance.now() < peer.emote.until) { g2d.font = '22px system-ui'; g2d.fillText(peer.emote.icon, s.x, s.y - 22); g2d.font = 'bold 13px system-ui'; }
    const mi = peer.mount === MOUNT_DRAGON ? ' 🐉' : peer.mount === MOUNT_WOLF ? ' 🐺' : ''; // Parte B, item 4: a montaria do amigo aparece no nome
    g2d.fillStyle = '#000a'; g2d.fillText(`👥 ${peer.name}${mi}`, s.x + 1, s.y + 1); g2d.fillStyle = '#fde68a'; g2d.fillText(`👥 ${peer.name}${mi}`, s.x, s.y);
  }
  const now = performance.now();
  if (myEmote && now < myEmote.until && thirdPersonHere()) { // o próprio emote, acima da própria cabeça
    const s = toScreen(V(player.x, groundY(player.x, player.z) + 2.9, player.z));
    if (s.front) { g2d.font = '22px system-ui'; g2d.textAlign = 'center'; g2d.fillText(myEmote.icon, s.x, s.y - 22); }
  }
  for (const p of pings) {
    if (now > p.until) continue;
    const s = toScreen(p.pos.clone().add(V(0, 2.4, 0)));
    if (!s.front) continue;
    g2d.font = 'bold 14px system-ui'; g2d.textAlign = 'center';
    g2d.fillStyle = '#000a'; g2d.fillText(`📍 ${p.name}`, s.x + 1, s.y + 1); g2d.fillStyle = '#ffd34d'; g2d.fillText(`📍 ${p.name}`, s.x, s.y);
  }
}

// ======================= modos: livre, batalha em dupla e duelo =======================
let startCoop = null;
export function setCoopStarter(fn) { startCoop = fn; }
export function chooseCoopMode(mode, mutators = []) { // só quem criou a sala escolhe
  if (!coop.on) { status('Conecte primeiro'); return; }
  if (mode === 'duel' && connectedPeers(peers).length > 1) { banner('🤺 Duelo é para 2 jogadores', 2.5); return; } // com 3–4 na sala, duelo não cabe
  coop.mode = mode; coop.score = [0, 0]; coop.mutators = validMutators(mutators); send({ start: mode, mut: coop.mutators }); $('coopov').hidden = true; startCoop?.(mode);
}
// Batalha em dupla: quem criou a sala é o "servidor". Os inimigos só existem de verdade lá;
// o amigo recebe a posição e a vida deles 10x por segundo e mostra "marionetes".
// Quando o amigo acerta uma marionete, ele avisa o servidor, que aplica o dano.
let netSeq = 0;
export function netIdFor(e) { if (!e.netId) e.netId = ++netSeq; return e.netId; }
export const isGuestBattle = () => coop.on && !coop.host && coop.mode === 'battle';
export const isHostBattle = () => coop.on && coop.host && coop.mode === 'battle';
function snapshot() {
  return { e: enemies.filter(e => e.alive).map(e => [netIdFor(e), e.type, +e.pos.x.toFixed(1), +e.pos.y.toFixed(1), +e.pos.z.toFixed(1), +(e.g.rotation.y).toFixed(2), +(e.hp / e.maxHp).toFixed(2), e.frozen > 0 ? 1 : 0]), w: battle.wave, s: S.score };
}
function applySnapshot(d) {
  if (!Array.isArray(d.e)) return;
  const seen = new Set();
  for (const row of d.e.slice(0, 300)) { // teto de linhas: snapshot gigante não trava o quadro
    if (!Array.isArray(row) || row.length < 8) continue;
    const [id, type, x, y, z, ry, hp, fr] = row;
    if (!Number.isFinite(id) || typeof type !== 'string' || ![x, y, z, ry, hp].every(Number.isFinite)) continue; // linha malformada: pula só ela
    try {
      seen.add(id);
      let e = enemies.find(o => o.netId === id && o.alive);
      if (!e) { e = spawnEnemy(type, { x, z }); if (!e) continue; e.netId = id; e.puppet = true; e.pos.set(x, y, z); }
      e.net = { x, y, z, ry }; push(e.netBuf ||= [], { x, y, z, ry, t: performance.now() }); e.hp = Math.min(1, Math.max(0, hp)) * e.maxHp; e.frozen = fr ? .2 : 0;
    } catch { /* tipo desconhecido etc.: ignora a linha */ }
  }
  for (const e of enemies) if (e.puppet && e.alive && !seen.has(e.netId)) killEnemy(e, e.pos, 4); // morreu no servidor
  if (Number.isFinite(d.w)) battle.wave = d.w;
  if (Number.isFinite(d.s)) S.score = d.s;
}
export function puppetTick(e, dt) { // marionete anda suave até a posição que chegou pela rede
  const n = sampleAt(e.netBuf, performance.now() - netDelay()) || e.net; if (!n) return; const k = 1 - Math.pow(.00001, dt);
  e.pos.x += (n.x - e.pos.x) * k; e.pos.y += (n.y - e.pos.y) * k; e.pos.z += (n.z - e.pos.z) * k; e.g.rotation.y = n.ry;
}
export function puppetHit(e, dmg, knock) { send({ hit: [e.netId, +dmg.toFixed(2), knock] }); e.flash = 1; }
// alvo extra para a IA do servidor: o amigo MAIS PERTO (o dano chega lá pela rede).
// Com 3–4 jogadores, cada inimigo mira no jogador mais próximo — local ou remoto.
// I14: a seleção vive em net/remotetarget.js (testável no Node); aqui só a fiação.
export const remoteTarget = createRemoteTarget({ peers, player, isHostBattle, sendTo });
// Duelo: cada um calcula o dano que RECEBE das magias do outro (quem apanha decide = menos trapaça e menos atraso)
const ARENA = [{ x: 210, z: 170, yaw: 0 }, { x: 210, z: 130, yaw: Math.PI }];
export function duelPlace() { const a = ARENA[coop.host ? 0 : 1]; Object.assign(player, { x: a.x, z: a.z, yaw: a.yaw }); stats.hp = stats.maxHp; stats.mp = 100; }
function duelHit(kind, t) {
  const d = () => Math.hypot(player.x - t.x, player.z - t.z);
  if (kind === 'meteor') setTimeout(() => { if (d() < 12) damagePlayer(28 * (1 - d() / 14)); }, 1450); // espera o meteoro cair
  else if (kind === 'strike') { if (d() < 6) damagePlayer(10); }
  else if (kind === 'roots') { if (d() < 10) { player.rooted = 2; banner('🌿 Você foi preso!', 1.2); } }
  else if (kind === 'wave' || kind === 'nova') { const r = kind === 'nova' ? 18 : 25; if (d() < r) { damagePlayer(10); const dx = player.x - t.x, dz = player.z - t.z, l = Math.hypot(dx, dz) || 1; player.pushX = dx / l * 25; player.pushZ = dz / l * 25; } }
}
export function duelRound(iWon) {
  coop.score[iWon ? 0 : 1]++;
  banner(iWon ? `🏆 Você venceu a rodada! (${coop.score[0]} × ${coop.score[1]})` : `💀 ${coop.name} venceu a rodada (${coop.score[0]} × ${coop.score[1]})`, 3);
  if (!iWon) send({ lost: 1 });
  setTimeout(duelPlace, 2500);
}
export function updateCoopNet(dt) {
  if (isHostBattle() && (coop.snapT = (coop.snapT || 0) - dt) <= 0) { coop.snapT = .1; send(snapshot()); }
}
