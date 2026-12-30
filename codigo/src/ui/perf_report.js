// Relatório de desempenho: mede 20 s de jogo de verdade no aparelho do jogador e monta um texto para ele colar na conversa.
// @imports-begin
import { online } from '../online/state.js';
import { perf, sysErr, sysTime } from '../main.js';
import { drawn, getRatio, renderer } from '../core/engine.js';
import { banner } from './hud.js';
import { tr } from './i18n.js';
import { S } from '../state.js';
import { LEVELS, MOBILE, VERSION, level, qAuto } from '../config.js';
import { settings } from '../core/settings.js';
import { geo } from '../core/geo.js';
import { tinyStats } from '../core/tinycull.js';
// @imports-end
// Existe porque o ambiente de testes não tem placa de vídeo: sem isto, ninguém sabe onde o jogo trava no aparelho real.
import { GPU as GPU_INFO } from '../config.js';
const SECS = 20; let rec = null;
const pct = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
export function startPerfReport() {
  if (rec) return; rec = { t0: performance.now(), last: 0, frames: [], draws: [], sh: [0, 0, 0, 0], n0: 0, d0: drawn.n, snaps: online.on ? (online.rec = []) : null, tiers: new Set([perf.tier]), ratios: new Set([+getRatio().toFixed(2)]), probe: 0 };
  banner(tr('📊 Medindo por 20 segundos: ande e lute normalmente'), 4);
}
// chamado uma vez por quadro, com o relógio de verdade
export function perfFrame(now) {
  if (!rec) return; const r = rec, i = renderer.info;
  if (r.last && !S.paused) { const ms = now - r.last; r.frames.push(ms); if (drawn.n !== r.seen) { const k = drawn.shade ? 0 : 2; r.sh[k] += ms; r.sh[k + 1]++; } } r.seen = drawn.n; r.last = now; // o tempo deste intervalo é do quadro desenhado por último: com ou sem sombra r.tiers.add(perf.tier); r.ratios.add(+getRatio().toFixed(2));
  // 3 amostras do que a placa desenha: o contador é zerado a cada passe, então por um quadro ele acumula
  if (r.probe && drawn.n - r.n0 >= 4) { const k = drawn.n - r.n0; r.draws.push([Math.round(i.render.calls / k), Math.round(i.render.triangles / k)]); i.autoReset = true; r.probe = 0; } // média de 4 quadros desenhados (pega os com e sem sombra)
  else if (!r.probe && r.draws.length < 3 && now - r.t0 > (r.draws.length + 1) * 5000) { i.autoReset = false; i.reset(); r.n0 = drawn.n; r.probe = 1; }
  if (now - r.t0 >= SECS * 1000) { i.autoReset = true; rec = null; online.rec = null; showReport(tr('📊 Relatório de desempenho'), build(r)); }
}
function build(r) {
  const f = r.frames.slice().sort((a, b) => a - b), n = f.length || 1, avg = f.reduce((a, b) => a + b, 0) / n, over = ms => r.frames.filter(x => x > ms).length, d = r.draws.sort((a, b) => b[1] - a[1])[0] || [0, 0];
  const sysTop = Object.entries(sysTime).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '), g = r.snaps?.slice().sort((a, b) => a - b), mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) + ' MB' : '?';
  const L = [
    `Reino Arcano ${VERSION} · relatório de desempenho`,
    `Placa: ${GPU_INFO || '?'}`,
    `Aparelho: ${navigator.userAgent.replace(/Mozilla\/5\.0 |AppleWebKit\/[\d.]+ \(KHTML, like Gecko\) /g, '')}`,
    `Núcleos: ${navigator.hardwareConcurrency || '?'} · memória do aparelho: ${navigator.deviceMemory || '?'} GB · toque: ${MOBILE ? 'sim' : 'não'}`,
    `Tela: ${innerWidth}x${innerHeight} · densidade ${devicePixelRatio} · desenhando em ${renderer.domElement.width}x${renderer.domElement.height}`,
    `Gráficos: ${LEVELS[level]}${qAuto ? ' (automático)' : ' (escolhido)'} · resolução ${[...r.ratios].join(' → ')} · corte de efeitos (0 = nenhum, 3 = máximo): ${[...r.tiers].join(' → ')} · corte de detalhe ao longe (0 a 3): ${geo.cut}`,
    `Onde: ${online.on ? 'mundo online' : 'modo ' + S.mode} · borrão ${settings.motionBlur !== false ? 'ligado' : 'desligado'} · pós-efeitos ${settings.postfx || 'padrão'}`,
    `Quadros por segundo: média ${(1000 / avg).toFixed(0)} · 1% piores ${(1000 / pct(f, .99)).toFixed(0)} · pior quadro ${Math.round(f[n - 1] || 0)} ms`,
    `Quadros desenhados: ${drawn.n - r.d0} de ${r.frames.length} · com sombra refeita: ${r.sh[1]} (média ${(r.sh[0] / (r.sh[1] || 1)).toFixed(0)} ms) · sem: ${r.sh[3]} (média ${(r.sh[2] / (r.sh[3] || 1)).toFixed(0)} ms)`,
    `Travadas em ${SECS} s: ${over(50)} acima de 50 ms · ${over(100)} acima de 100 ms · ${over(250)} acima de 250 ms`,
    `Desenho: ${d[0]} chamadas · ${Math.round(d[1] / 1000)} mil triângulos por quadro · peças miúdas ao longe fora do desenho: ${tinyStats.off} de ${tinyStats.all}`,
    `Cálculo por sistema (ms): ${sysTop}`,
    `Memória do jogo: ${mem} · texturas ${renderer.info.memory.textures} · geometrias ${renderer.info.memory.geometries}`,
    g?.length ? `Servidor: ${g.length} pacotes · intervalo típico ${Math.round(pct(g, .5))} ms · 5% piores ${Math.round(pct(g, .95))} ms · maior silêncio ${Math.round(g[g.length - 1])} ms` : online.on ? 'Servidor: nenhum pacote em 20 s' : 'Servidor: fora do mundo online',
    `Erros: ${Object.entries(sysErr).map(([k, v]) => `${k}×${v.total} (${v.last})`).join(', ') || 'nenhum'}`
  ];
  return L.join('\n');
}
export function showReport(title, txt) {
  document.getElementById('perfrep')?.remove(); const w = document.createElement('div'); w.id = 'perfrep'; w.className = 'overlay';
  const h = document.createElement('h2'), p = document.createElement('p'), ta = document.createElement('textarea'), row = document.createElement('div'), copy = document.createElement('button'), close = document.createElement('button');
  h.textContent = title; p.className = 'small'; p.textContent = tr('Toque em Copiar e cole este texto na conversa.'); ta.readOnly = true; ta.value = txt; ta.rows = 14;
  copy.textContent = tr('📋 Copiar'); close.textContent = tr('Fechar'); close.className = 'alt'; row.className = 'row'; row.append(copy, close);
  copy.onclick = () => { ta.select(); (navigator.clipboard?.writeText(txt) || Promise.reject()).then(() => { copy.textContent = tr('✅ Copiado'); }).catch(() => { try { document.execCommand('copy'); copy.textContent = tr('✅ Copiado'); } catch { /* o texto fica selecionado para copiar à mão */ } }); };
  close.onclick = () => w.remove(); w.append(h, p, ta, row); document.body.append(w); if (document.pointerLockElement) document.exitPointerLock();
}
