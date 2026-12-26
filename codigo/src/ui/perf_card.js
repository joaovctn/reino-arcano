// Mede o aparelho nos primeiros segundos de jogo e SUGERE o gráfico certo. Só muda se a pessoa tocar em "Trocar".
// @imports-begin
import { LEVELS, MOBILE, VERSION, level, setQualityLevel } from '../config.js';
import { S } from '../state.js';
import { NEED, perfAdvice } from './perf_calc.js';
// @imports-end
const KEY = 'reino-desempenho'; let samples = [], warm = 0, t = 0, over = false;
const seen = () => { try { return localStorage.getItem(KEY) === VERSION.slice(0, 3) + level; } catch { return true; } }, mark = () => { try { localStorage.setItem(KEY, VERSION.slice(0, 3) + level); } catch { /* sem armazenamento */ } };
export function tickPerf(dt, tier) {
  if (over || !S.playing || S.paused || document.hidden || window.__noAdapt) return; if (warm < 12) { warm += dt; return; } // os primeiros segundos ainda carregam modelo e textura
  if ((t += dt) < 1) return; t = 0; if (S.fps > 0) samples.push(S.fps); if (samples.length < NEED) return;
  over = true; if (seen()) return; const a = perfAdvice(samples, level, tier === 0, MOBILE); mark(); if (a) showPerf(a);
}
export function showPerf(a) {
  const el = document.createElement('div'), up = a.to > level; el.id = 'perfcard';
  const p = document.createElement('p'); p.textContent = up ? `O jogo está folgado no seu aparelho: ${a.mid} quadros por segundo. Quer um gráfico mais bonito?` : `O jogo está pesado no seu aparelho: ${a.mid} quadros por segundo. Quer deixar mais leve?`;
  const yes = document.createElement('button'), no = document.createElement('button'); yes.textContent = `Trocar para ${LEVELS[a.to]}`; no.textContent = 'Deixar como está'; no.className = 'alt';
  yes.onclick = () => { setQualityLevel(a.to); location.reload(); }; no.onclick = () => el.remove(); el.append(p, yes, no); document.body.append(el);
}
