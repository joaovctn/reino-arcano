// Eventos sazonais por data (item 30): o calendário real decide a estação — hemisfério sul.
// Cada estação abre com uma semana de festa (7 dias a partir do solstício/equinócio):
// a vila fica decorada (world/seasondeco.js), o evento surpresa da estação é garantido
// (world/events.js) e quem o vence desbloqueia a cor de corte da estação (meta/cosmetics.js).
// A data é a semente, como no desafio diário (meta/daily.js) e nas missões (meta/quests.js).
// Puro para testar no Node.
export const SEASONS = {
  summer: { name: 'Verão', festival: 'Festival do Sol', icon: '☀️', event: 'starfall', cut: 'sol', cutLabel: 'Sol do verão', color: '#f59e0b', start: [12, 21] },
  autumn: { name: 'Outono', festival: 'Festa da Colheita', icon: '🍂', event: 'golden', cut: 'colheita', cutLabel: 'Colheita', color: '#b45309', start: [3, 21] },
  winter: { name: 'Inverno', festival: 'Festival da Geada', icon: '❄️', event: 'eclipse', cut: 'geada', cutLabel: 'Geada', color: '#7dd3fc', start: [6, 21] },
  spring: { name: 'Primavera', festival: 'Florescimento', icon: '🌸', event: 'caravan', cut: 'flor', cutLabel: 'Flor da primavera', color: '#f472b6', start: [9, 23] }
};
export function seasonOf(d = new Date()) {
  const md = (d.getMonth() + 1) * 100 + d.getDate();
  if (md >= 1221 || md < 321) return 'summer'; // 21/dez–20/mar
  if (md < 621) return 'autumn'; // 21/mar–20/jun
  if (md < 923) return 'winter'; // 21/jun–22/set
  return 'spring'; // 23/set–20/dez
}
const atMidnight = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
// M27 (polimento final): a diferença em milissegundos entre duas meianoites locais não é
// múltipla de 24 h onde há horário de verão (o dia da virada tem 23 h ou 25 h) e o
// Math.floor tirava 1 dia — a festa acabava um dia antes. Contar dias do calendário
// (UTC, sem horário de verão) resolve em qualquer fuso.
const dayNum = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
export function seasonState(d = new Date()) {
  const id = seasonOf(d), s = SEASONS[id];
  let start = new Date(d.getFullYear(), s.start[0] - 1, s.start[1]);
  if (start > atMidnight(d)) start = new Date(d.getFullYear() - 1, s.start[0] - 1, s.start[1]); // o verão começa em dezembro do ano anterior
  const day = Math.round((dayNum(d) - dayNum(start)) / 864e5) + 1; // 1º dia da estação = 1
  const festival = day >= 1 && day <= 7;
  return { id, ...s, festival, day, daysLeft: festival ? 8 - day : 0 };
}
