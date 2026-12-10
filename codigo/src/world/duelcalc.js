// Duelo contra o computador: regras e decisões puras (sem three.js nem DOM) — testáveis no Node.
// Inspirado no duelo do Small Magic: melhor de 3, poucas magias, leitura do adversário.

// Dificuldades: vida do rival, chance de reagir ao seu ataque (esquiva/escudo), erro de mira em metros,
// tempo entre decisões, força dos golpes e prêmio da primeira vitória do dia.
export const DUEL_DIFFS = {
  aprendiz: { icon: '🧑‍🎓', name: 'Aprendiz', hp: 24, dodge: .2, ward: .12, aim: 2.2, think: .55, dmgMul: .7, reward: 10 },
  mestre: { icon: '🧙', name: 'Mestre', hp: 34, dodge: .4, ward: .25, aim: 1.2, think: .38, dmgMul: 1, reward: 20 },
  arquimago: { icon: '🌟', name: 'Arquimago', hp: 46, dodge: .55, ward: .4, aim: .6, think: .26, dmgMul: 1.25, reward: 35 },
};
// magias do rival: recarga (s), dano, tempo de "aviso" antes de sair (o jogador vê o cajado brilhar e pode
// se mexer), velocidade do projétil e raio da explosão/área
export const FOE = {
  bolt: { cd: 2.2, dmg: 7, tele: .45 },
  fire: { cd: 3.4, dmg: 14, tele: .7, speed: 24, r: 3.5 },
  frost: { cd: 5, dmg: 6, tele: 1, r: 4.5, root: .7 },
};
export const WIN_ROUNDS = 2; // melhor de 3
export const ARENA = { x: 210, z: 150, r: 30 };

export function newMatch(diff) { return { diff, me: 0, foe: 0, round: 1, phase: 'count', t: 3.2, over: false }; }
// fim de rodada: soma o ponto, decide se acabou e prepara a próxima
export function endRound(m, iWon) {
  if (m.over || m.phase !== 'fight') return m;
  if (iWon) m.me++; else m.foe++;
  m.over = m.me >= WIN_ROUNDS || m.foe >= WIN_ROUNDS;
  m.phase = m.over ? 'end' : 'between'; m.t = m.over ? 0 : 2.6;
  if (!m.over) m.round++;
  return m;
}
export const iWonMatch = m => m.over && m.me > m.foe;
// qual magia usar agora (ou nenhuma): perto demais → gelo (prende e afasta), longe → fogo, senão raio
export function pickAttack(cds, dist, rnd) {
  const ok = k => cds[k] <= 0;
  if (dist < 9 && ok('frost')) return 'frost';
  if (dist > 8 && ok('fire') && rnd < .55) return 'fire';
  if (ok('bolt') && dist < 34) return 'bolt';
  if (ok('fire') && dist < 40) return 'fire';
  if (ok('frost') && dist < 22) return 'frost';
  return null;
}
// mira com antecipação: onde o jogador vai estar daqui a t segundos, mais um erro sorteado (dificuldade)
export function lead(p, v, t, err, r1, r2) { return { x: p.x + v.x * t + (r1 * 2 - 1) * err, z: p.z + v.z * t + (r2 * 2 - 1) * err }; }
// mantém a distância de luta: −1 recua, +1 avança, 0 só circula
export const keepRange = d => d < 11 ? -1 : d > 20 ? 1 : 0;
// dano de explosão com queda pela distância (cheio no centro, 30% na borda)
export const splash = (dmg, d, r) => d >= r ? 0 : dmg * (1 - .7 * d / r);
// prêmio: cheio na primeira vitória do dia naquela dificuldade, 3 💎 nas outras
export function duelReward(diffId, dayKey, rec) {
  const full = !(rec && rec.day === dayKey && rec.won?.includes(diffId));
  return full ? DUEL_DIFFS[diffId].reward : 3;
}
