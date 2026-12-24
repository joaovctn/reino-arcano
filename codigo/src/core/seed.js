// Sementes determinísticas: diário, missões e sorteios com a data como semente.
// Puro, sem DOM nem rede — todo mundo que joga no mesmo dia recebe as mesmas missões
// e os mesmos modificadores. Os algoritmos são os mesmos de antes (só mudaram de lugar):
// trocar o gerador mudaria o sorteio de todo mundo, então a sequência é travada por teste.
export function dailyRng(seed) {
  let s = seed;
  return () => ((s = Math.imul(s ^ (s >>> 13), 1274126177) + 7 >>> 0) / 4294967296);
}
// sorteio sem repetição: mesma semente → mesma escolha, na mesma ordem
export function pickN(list, n, seed) {
  const a = [...list], out = [];
  let s = seed;
  while (out.length < n && a.length) { s = (s * 9301 + 49297) % 233280; out.push(a.splice(Math.floor(s / 233280 * a.length), 1)[0]); }
  return out;
}
// dia do ano (para o desafio diário e as missões diárias): 2026-12-07 → 2026340
export const dayKey = (d = new Date()) => d.getFullYear() * 1000 + Math.floor((d - new Date(d.getFullYear(), 0, 1)) / 864e5);
// semanas começando na segunda-feira (para as missões semanais)
export const weekKey = (d = new Date()) => Math.floor((d.getTime() / 864e5 + 3) / 7);
// O mundo é o MESMO para todos: enquanto fn roda, Math.random segue uma semente fixa. Sem isso, cada jogador via as casas,
// árvores e morros em outro lugar, e o servidor não teria como saber onde ficam as paredes.
export function seeded(seed, fn) {
  const real = Math.random; let s = seed >>> 0;
  Math.random = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  try { return fn(); } finally { Math.random = real; } // o resto do jogo continua sorteando de verdade
}
export const WORLD_SEED = 7319;
