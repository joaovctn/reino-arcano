// Temporada da arena: ligas, dias que faltam, placar e balanço. Puro, testado no Node.
// v171: a temporada tem 28 dias pelo relógio (UTC) e quem manda é o servidor (WorldData.Pvp.cs). LEAGUES e SEASON são o espelho das constantes de lá
// (tests/v171.test.mjs compara); em jogo a tela usa o que vem no catálogo (online.cat.pvp) e só cai no espelho se ele faltar.
export const LEAGUES = [[0, '🪨', 'Pedra'], [960, '🥉', 'Bronze'], [1060, '🥈', 'Prata'], [1160, '🥇', 'Ouro'], [1280, '💠', 'Aço Negro'], [1420, '👑', 'Lenda']];
export const SEASON = { days: 28, epoch: 20819, min: 5, lv: 20, balMin: 20, repeat: [1, 1, 1, .5, .5] };
export function leagueOf(elo, table = LEAGUES) { let i = 0; while (i < table.length - 1 && elo >= table[i + 1][0]) i++; const n = table[i + 1]; return { icon: table[i][1], name: table[i][2], next: n ? n[0] : 0, up: n ? n[2] : '', id: table[i][3] || '' }; }
const dayOf = now => Math.floor(now.getTime() / 864e5), mod = (a, n) => ((a % n) + n) % n;
/** Dias que faltam para a temporada virar: de 28 até 1. */
export const seasonLeft = (now, s = SEASON) => s.days - mod(dayOf(now) - s.epoch, s.days);
export const seasonNo = (now, s = SEASON) => Math.floor((dayOf(now) - s.epoch) / s.days) + 1;
/** Quanto vale a próxima luta contra a mesma conta hoje, em texto: as primeiras valem cheio, as seguintes metade, depois nada. */
export function repeatNote(s = SEASON) { const r = s.repeat || [], full = r.filter(v => v >= 1).length; return { total: r.length, full, half: r.length - full }; }
/** v172: quanto uma luta contra ESTE adversário vale hoje, dito ANTES (o servidor manda: 1 cheio · entre 0 e 1 metade · 0 já lutaram demais · -1 amistosa · -2/ausente = não informado). */
export function worthNote(k) { if (k === undefined || k === null || k <= -2) return null; return k >= 1 ? { id: 'full', text: 'vale pontos cheios' } : k > 0 ? { id: 'half', text: 'vale metade' } : k === 0 ? { id: 'none', text: 'hoje não vale pontos (já lutaram demais)' } : { id: 'none', text: 'amistosa: não vale pontos' }; }
/** Taxa de vitória para a tela: o servidor manda -1 quando a amostra é pequena. */
export const pctText = v => v == null || v < 0 ? null : Math.round(v) + '%';
export const CLS_LABEL = { warrior: 'Guerreiro', archer: 'Arqueiro', mage: 'Mago', dark_mage: 'Mago das Trevas' };
/** O que o painel "Balanço da temporada" mostra, a partir do que o servidor mandou (Zone.BalBoard). Nada aqui inventa número: sem amostra, "pct" é null. */
export function balView(cls, pairs, arms, info) {
  const min = info?.[0] ?? SEASON.balMin, total = (pairs || []).reduce((t, p) => t + (p[2] || 0), 0);
  return {
    min, total, season: info?.[1] || 0, left: info?.[2] || 0,
    cls: (cls || []).map(([id, n, pct]) => ({ id, n, pct: pctText(pct), need: Math.max(0, min - n) })),
    pairs: (pairs || []).map(([a, b, n, pct, secs, da, db, ca, cb]) => ({ a, b, n, mirror: a === b, pct: pctText(pct), rest: pct >= 0 ? 100 - Math.round(pct) + '%' : null, secs: secs >= 0 ? secs : null, dmg: da >= 0 ? [da, db] : null, cc: ca >= 0 ? [ca, cb] : null, need: Math.max(0, min - n) })),
    arms: (arms || []).map(([id, c, n, pct]) => ({ id, cls: c, n, pct: pctText(pct), need: Math.max(0, min - n) })),
  };
}
/** O placar: as linhas do topo e, se eu estiver fora delas, a minha linha à parte. */
export function boardView(rows, mine, season) {
  const top = (rows || []).map(([name, cls, elo, w, l, div, me], i) => ({ pos: i + 1, name, cls, elo, w, l, div, me: !!me })), [pos, elo, w, l, div, n] = mine || [0, 1000, 0, 0, 'bronze', 0];
  return { top, me: { pos, elo, w, l, div, played: w + l, listed: top.some(r => r.me) }, total: n || top.length, season: season?.[0] || 0, left: season?.[1] || 0 };
}
