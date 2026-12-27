// Celular preso numa versão velha: o jogo pergunta ao site qual é a atual e oferece a troca. Nunca recarrega sozinho.
// @imports-begin
import { newer } from './update_calc.js';
import { VERSION } from '../config.js';
import { tr } from './i18n.js';
import { S } from '../state.js';
// @imports-end
let state = '', latest = '', asked = 0, pill = null;
async function ask() {
  asked = Date.now(); for (let i = 0; i < 2; i++) { const c = new AbortController(), t = setTimeout(() => c.abort(), 12000); try { const r = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store', signal: c.signal }); if (!r.ok) return; latest = String((await r.json()).v || ''); state = newer(latest, VERSION) ? 'new' : ''; draw(); return; } catch { if (!i) await new Promise(ok => setTimeout(ok, 3000)); } finally { clearTimeout(t); } }
  state = 'off'; draw(); // o site não respondeu: o que está aberto é a cópia guardada no aparelho
}
function draw() {
  if (!state) { if (pill) pill.hidden = true; return; } if (!pill) { pill = document.createElement('button'); pill.id = 'newver'; pill.onclick = go; document.body.append(pill); }
  pill.className = state; const text = state === 'new' ? `⬆️ ${tr('Atualizar o jogo')} · ${latest}` : `📡 ${tr('Sem acesso ao site: esta é a cópia guardada. Toque para tentar de novo')} · ${VERSION}`; if (pill.textContent !== text) pill.textContent = text; pill.hidden = S.playing && !S.paused;
}
async function go() { if (state === 'off') { state = ''; draw(); ask(); return; } try { await (await navigator.serviceWorker?.getRegistration())?.update(); } catch { /* a página nova vem do mesmo jeito */ } location.replace(`./?v=${encodeURIComponent(latest)}`); }
export function watchUpdates() {
  if (!/^https?:$/.test(location.protocol)) return; ask(); setInterval(draw, 1000); setInterval(() => { if (Date.now() - asked > 15 * 60e3 && !document.hidden) ask(); }, 60e3); addEventListener('online', ask); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - asked > 5 * 60e3) ask(); }); // celular reabre o jogo da memória, sem baixar a página de novo
}
