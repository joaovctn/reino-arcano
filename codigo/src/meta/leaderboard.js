// Placar: envia para a API em ASP.NET Core quando API_URL estiver configurada;
// @imports-begin
import { replay } from './replay.js';
import { meta } from './talents.js';
import { canSubmitOnlineScore, mmoRuntime } from './mmo_core.js';
// @imports-end
// sempre guarda também um ranking local no aparelho (funciona sem internet).
import { API_URL } from '../config.js';
const KEY = 'reino-placar';
const local = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
export function savedName() { try { return localStorage.getItem('reino-nome') || ''; } catch { return ''; } }
// ficha de partida: pedida ao servidor no começo da batalha (o servidor mede a duração)
let token = null;
export async function startSession() {
  token = null; if (!API_URL) return;
  try { const r = await fetch(`${API_URL}/api/sessions`, { method: 'POST' }); if (r.ok) token = (await r.json()).token; } catch { /* sem internet: só placar local */ }
}
export async function submitScore(entry) {
  const e = { ...entry, cls: entry.cls ?? meta.cls ?? null, name: entry.name.trim().slice(0, 16) || 'Mago', date: new Date().toISOString() };
  try { localStorage.setItem('reino-nome', e.name); } catch { /* ignora */ }
  const list = local(); list.push(e); list.sort((a, b) => b.score - a.score);
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 20))); } catch { /* ignora */ }
  if (!API_URL || !canSubmitOnlineScore(mmoRuntime, mmoRuntime.gmUsed)) return { online: false };
  try {
    const r = await fetch(`${API_URL}/api/scores`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ class: e.cls || null, name: e.name, score: e.score, wave: e.wave, mode: e.mode, durationSeconds: e.duration, token, replay: replay.ev }) });
    token = null; // vale uma vez só
    return { online: r.ok, ...(r.ok ? await r.json() : {}) };
  } catch { return { online: false }; }
}
// v27: cls filtra por classe do mago. A API nova filtra no servidor (&cls=); a API antiga ignora o
// parâmetro, então o cliente filtra de novo aqui (byCls) — funciona com as duas versões.
const byCls = (list, cls) => cls ? list.filter(e => (e.class ?? e.cls) === cls) : list;
const qCls = cls => cls ? `&cls=${encodeURIComponent(cls)}` : '';
export async function topScores(mode = 'battle', cls = null) {
  if (API_URL) {
    try { const r = await fetch(`${API_URL}/api/scores?mode=${mode}&take=${cls ? 50 : 10}${qCls(cls)}`); if (r.ok) return { online: true, list: byCls(await r.json(), cls).slice(0, 10) }; } catch { /* cai no local */ }
  }
  return { online: false, list: byCls(local().filter(e => e.mode === mode), cls).slice(0, 10) };
}
// ---------- placar semanal e "sua posição" (item 11) ----------
// A semana começa na segunda-feira (00:00, horário local). A API ainda não tem filtro por
// período nem posição do jogador (ver api/RANKING-SEMANAL.md): o cliente busca os 50
// primeiros gerais e filtra pela data aqui — a posição só é conhecida se você estiver
// entre eles; fora do top 50, o placar mostra "fora do top 50".
export function weekStart(d = new Date()) { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; }
export const weeklyEntries = (list, now = new Date()) => { const ws = weekStart(now).getTime(); return [...list].filter(e => new Date(e.date || 0).getTime() >= ws).sort((a, b) => b.score - a.score); };
export const rankIn = (list, name) => { if (!name) return null; const i = list.findIndex(e => e.name === name); return i >= 0 ? i + 1 : null; };
const mineOf = (list, name) => { const rank = rankIn(list, name); return rank ? { rank, score: list[rank - 1].score } : null; };
export async function topWeekly(mode = 'battle', now = new Date(), cls = null) {
  const name = savedName();
  // has: o jogador pontuou esta semana, mas ficou fora do top 50 — o placar mostra
  // "fora do top 50" em vez de "você ainda não pontuou" (resíduo do M16, polimento final).
  // O top 50 online não inclui quem está fora dele, então a prova é o placar LOCAL:
  // o submitScore sempre guarda o próprio recorde neste aparelho.
  const has = weeklyEntries(byCls(local().filter(e => e.mode === mode), cls), now).some(e => e.name === name);
  if (API_URL) {
    try { const r = await fetch(`${API_URL}/api/scores?mode=${mode}&take=50&week=true${qCls(cls)}`); if (r.ok) { const week = weeklyEntries(byCls(await r.json(), cls), now); return { online: true, list: week.slice(0, 10), mine: mineOf(week, name), has }; } } catch { /* cai no local */ } // a posição é calculada na lista semanal inteira (até 50), antes do top 10: quem está em #11–#50 também vê a posição
  }
  const week = weeklyEntries(byCls(local().filter(e => e.mode === mode), cls), now);
  return { online: false, list: week.slice(0, 10), mine: mineOf(week, name), has };
}
