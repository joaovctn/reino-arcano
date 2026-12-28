// Mede o aparelho nos primeiros segundos de jogo e SUGERE o gráfico certo. Só muda se a pessoa tocar em "Trocar".
// @imports-begin
import { LEVELS, MOBILE, VERSION, level, setQualityLevel } from '../config.js';
import { S } from '../state.js';
import { NEED, perfAdvice, softGpu } from './perf_calc.js';
import { renderer } from '../core/engine.js';
// @imports-end
const KEY = 'reino-desempenho'; let samples = [], warm = 0, t = 0, over = false, soft = 0;
const seen = () => { try { return localStorage.getItem(KEY) === VERSION.slice(0, 3) + level; } catch { return true; } }, mark = () => { try { localStorage.setItem(KEY, VERSION.slice(0, 3) + level); } catch { /* sem armazenamento */ } };
export function tickPerf(dt, tier) {
  if (over || !S.playing || S.paused || document.hidden || window.__noAdapt) return; if (warm < 12) { warm += dt; return; } // os primeiros segundos ainda carregam modelo e textura
  if (!soft) { soft = 1; if (!MOBILE && softGpu(gpuName())) { over = true; showSoft(); return; } }
  if ((t += dt) < 1) return; t = 0; if (S.fps > 0) samples.push(S.fps); if (samples.length < NEED) return;
  over = true; if (seen()) return; const a = perfAdvice(samples, level, tier === 0, MOBILE); mark(); if (a) showPerf(a);
}
export function gpuName() { try { const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); } catch { return ''; } }
function showSoft() {
  const el = document.createElement('div'), p = document.createElement('p'), no = document.createElement('button'); el.id = 'perfcard'; p.textContent = 'O navegador está sem usar a placa de vídeo, e por isso o jogo trava. No Chrome ou no Edge, abra Configurações › Sistema, ligue a aceleração de hardware e reinicie o navegador.';
  no.textContent = 'Entendi'; no.onclick = () => el.remove(); el.append(p, no); document.body.append(el);
}
export function showPerf(a) {
  const el = document.createElement('div'), up = a.to > level; el.id = 'perfcard';
  const p = document.createElement('p'); p.textContent = up ? `O jogo está folgado no seu aparelho: ${a.mid} quadros por segundo. Quer um gráfico mais bonito?` : `O jogo está pesado no seu aparelho: ${a.mid} quadros por segundo. Quer deixar mais leve?`;
  const yes = document.createElement('button'), no = document.createElement('button'); yes.textContent = `Trocar para ${LEVELS[a.to]}`; no.textContent = 'Deixar como está'; no.className = 'alt';
  yes.onclick = () => { setQualityLevel(a.to); location.reload(); }; no.onclick = () => el.remove(); el.append(p, yes, no); document.body.append(el);
}
