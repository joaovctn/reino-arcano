// Contas puras da reputação e do mercador (sem three.js nem DOM): dá para testar no Node.
export const RANKS = [[0, 'Neutro'], [100, 'Amigável'], [300, 'Honrado'], [700, 'Reverenciado'], [1500, 'Exaltado']];
export function rankFor(v) { let i = 0; while (i < RANKS.length - 1 && v >= RANKS[i + 1][0]) i++; return i; }
// mulberry32: gerador pequeno e conhecido; com a mesma semente, sempre a mesma sequência de números
export function seeded(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
