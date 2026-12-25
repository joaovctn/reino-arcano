// Temporada da arena: ligas e dias que faltam. Puro, testado no Node. O servidor vira o mês em UTC.
export const LEAGUES = [[0, '🪨', 'Pedra'], [960, '🥉', 'Bronze'], [1060, '🥈', 'Prata'], [1160, '🥇', 'Ouro'], [1280, '💠', 'Aço Negro'], [1420, '👑', 'Lenda']];
export function leagueOf(elo) { let i = 0; while (i < LEAGUES.length - 1 && elo >= LEAGUES[i + 1][0]) i++; const n = LEAGUES[i + 1]; return { icon: LEAGUES[i][1], name: LEAGUES[i][2], next: n ? n[0] : 0, up: n ? n[2] : '' }; }
export const seasonLeft = now => Math.max(1, Math.ceil((Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1) - now.getTime()) / 864e5));
