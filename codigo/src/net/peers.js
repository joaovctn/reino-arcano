// Jogadores do cooperativo: registro, limite de 4 e repasse de mensagens.
// Puro (sem rede, sem DOM, sem three) para poder testar no Node.
// Um peer por conexão: o host tem um por hóspede; o hóspede só tem o host (id 'host').
// O host repassa posição, magia, ping e emote de um hóspede para os outros, marcando
// quem mandou (from); o resto ele consome (hit, rejoin) ou emite (snapshot, start).
export const MAX_GUESTS = 3; // host + 3 hóspedes = 4 jogadores no total
export const capFor = mode => mode === 'duel' ? 1 : MAX_GUESTS;
export const RELAY_KEYS = ['p', 'c', 'hello', 'gear', 'ping', 'emote'];
export const shouldRelay = (d, isHost) => isHost && !!d && typeof d === 'object' && !d.from && RELAY_KEYS.some(k => k in d);
let seq = 0;
export function addPeer(reg, conn) {
  const p = { key: ++seq, id: null, name: 'Amigo', conn, avatar: null, buf: [], goneTimer: null, awaitingUntil: 0 };
  reg.set(p.key, p); return p;
}
export const peerById = (reg, id) => [...reg.values()].find(p => p.id === id);
export const connectedPeers = reg => [...reg.values()].filter(p => p.conn?.open);
// peer que só chega via repasse do host (sem conexão direta com ele)
export function addRelayPeer(reg, id) { const p = { key: ++seq, id, name: 'Amigo', conn: null, avatar: null, buf: [], goneTimer: null, awaitingUntil: 0 }; reg.set(p.key, p); return p; }
export const peerNames = reg => [...reg.values()].filter(p => p.id && (p.conn?.open || p.avatar)).map(p => p.name);
// quem recebe o repasse de um hóspede: todos os outros conectados
export const relayTargets = (reg, senderKey) => connectedPeers(reg).filter(p => p.key !== senderKey);
// quem mandou: o próprio peer da conexão, ou o hóspede marcado no repasse do host.
// O host NUNCA confia no `from` que vem de um hóspede (um cliente modificado podia
// mandar from:<id-da-vítima> e mover o avatar dela): mensagem direta é sempre do peer
// da conexão. O `from` só vale nas mensagens que o próprio host repassou (I6).
// Um repasse de alguém que ainda não conhecemos cria o peer (sem conexão direta: ele
// chega via host, e o avatar dele nasce na primeira posição que chegar) (B1).
export function resolveSender(reg, d, peer, isHost) {
  if (isHost) return peer;
  if (d.from) return peerById(reg, d.from) || addRelayPeer(reg, d.from);
  return peer;
}
// repasse do host: o que um hóspede mandou chega aos outros (posição, magia, ping, emote).
// Só repassa quando o id do remetente já é conhecido — senão saía from:null e o outro
// lado atribuía a posição ao peer errado (M7). Devolve quem recebeu, para testar.
export function relayMessage(reg, d, peer, isHost, sendTo) {
  if (!shouldRelay(d, isHost) || !peer?.id) return [];
  const out = [];
  for (const other of relayTargets(reg, peer.key)) { sendTo(other, { ...d, from: peer.id }); out.push(other); }
  return out;
}
