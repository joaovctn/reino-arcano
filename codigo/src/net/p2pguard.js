// Regras do que aceitar do outro jogador no cooperativo. Puro (sem rede, sem cena): testável no Node.
//
// QUEM PODE MANDAR O QUÊ
//   { hit }  hóspede → dono da sala: "acertei o monstro N". Só o dono aplica (é ele quem simula os monstros).
//   { hurt } dono da sala → hóspede: "um monstro seu acertou você" (net/remotetarget.js). O hóspede não simula
//            monstros, então esta mensagem é a ÚNICA forma de ele levar dano deles. Ela só vale vinda do dono,
//            numa batalha. No duelo ninguém manda hurt: cada um calcula o próprio dano (duelHit).
//   A v59.7 aceitava hurt só no duelo — o contrário do que o jogo usa — e o hóspede ficava imortal.
export const HURT_MAX = 100;          // teto por golpe (o maior golpe comum de chefe fica abaixo disso)
export const HURT_BUDGET_PER_S = 220; // teto somado por segundo: vários monstros podem bater juntos, mas não 40 mil
export const HIT_MAX = 1000;          // teto por acerto
export const HIT_BUDGET_PER_S = 6000; // teto somado por segundo de um hóspede
export const HIT_RANGE = 220;         // m: meteoro e raio alcançam bem mais que 50 m; além disso é impossível mirar
export const MSG_PER_S = 240;         // cada acerto é uma mensagem: um meteoro em 20 monstros são 20 de uma vez

const finite = v => typeof v === 'number' && Number.isFinite(v);
const win = (st, key, now) => {
  const w = st[key] ??= { t: now, sum: 0 };
  if (now - w.t >= 1000) { w.t = now; w.sum = 0; }
  return w;
};
// Janela de 1 s por remetente. Devolve false quando passou do limite (a mensagem é descartada).
export function allowMessage(st, now) { return ++win(st, 'msg', now).sum <= MSG_PER_S; }

// Dano que o hóspede deve levar (0 = ignorar).
export function acceptHurt({ st, now, value, isHost, fromHost, mode }) {
  if (!finite(value) || value <= 0 || isHost || !fromHost || mode !== 'battle') return 0;
  const w = win(st, 'hurt', now), dmg = Math.min(value, HURT_MAX, HURT_BUDGET_PER_S - w.sum);
  if (dmg <= 0) return 0;
  w.sum += dmg; return dmg;
}
// Dano que o dono aplica no monstro (0 = ignorar). dist = distância do hóspede ao monstro (null = desconhecida).
export function acceptHit({ st, now, value, isHost, dist }) {
  if (!finite(value) || value <= 0 || !isHost) return 0;
  if (dist !== null && !(dist <= HIT_RANGE)) return 0;
  const w = win(st, 'hit', now), dmg = Math.min(value, HIT_MAX, HIT_BUDGET_PER_S - w.sum);
  if (dmg <= 0) return 0;
  w.sum += dmg; return dmg;
}
