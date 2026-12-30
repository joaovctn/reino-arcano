// Teste de peso: mede, NO APARELHO DO JOGADOR, quanto cada parte do desenho custa. Liga e desliga uma coisa por vez, com o herói parado,
// @imports-begin
import { gpuGrass } from '../world/grassgpu.js';
import { bench, drawn, getRatio, scene, setRatio } from '../core/engine.js';
import { LEVELS, Q, VERSION, level } from '../config.js';
import { banner } from './hud.js';
import { tr } from './i18n.js';
import { perf, sysTime } from '../main.js';
import { showReport } from './perf_report.js';
import { online } from '../online/state.js';
import { S } from '../state.js';
import { geo } from '../core/geo.js';
// @imports-end
// e compara os quadros por segundo. Sem isto o ajuste era feito no escuro: o ambiente de testes não tem placa de vídeo.
const HOLD = 3200, SKIP = 1300; let run = null;
const kinds = () => {
  const K = { grama: [], arvores: [], bonecos: [], pecas: [], chao: [], resto: [] }, grass = new Set(gpuGrass.rings.map(r => r.mesh));
  scene.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; (grass.has(o) ? K.grama : o.isInstancedMesh ? K.arvores : o.isSkinnedMesh ? K.bonecos : o.userData.floor ? K.chao : o.isMesh && o.frustumCulled ? K.pecas : K.resto).push(o); });
  return K;
};
const hide = list => { const was = list.map(o => o.visible); for (const o of list) o.visible = false; return () => list.forEach((o, i) => { o.visible = was[i]; }); };
export function startBench() {
  if (run) return; const K = kinds(), base = Math.min(devicePixelRatio, Q.ratio), r0 = getRatio(), noAdapt = window.__noAdapt, hud = document.getElementById('hudwrap'), all = Object.values(K).flat();
  const res = v => () => { setRatio(v); return () => {}; }, flag = k => () => { bench[k] = true; return () => { bench[k] = false; }; };
  const steps = [
    ['como está agora', () => () => {}],
    ['resolução 0,6', res(.6)], ['resolução 1,0', res(1)], [`resolução ${Math.min(devicePixelRatio, 1.5).toFixed(2)}`, res(Math.min(devicePixelRatio, 1.5))],
    ['BASE (resolução 1,0)', res(1)],
    ['sem pós-efeitos', flag('plain')], ['sem refazer a sombra', flag('noShade')],
    [`sem grama (${K.grama.length})`, () => hide(K.grama)], [`sem árvores, mato e pedras (${K.arvores.length})`, () => hide(K.arvores)], [`sem bonecos (${K.bonecos.length})`, () => hide(K.bonecos)],
    [`sem peças soltas (${K.pecas.length})`, () => hide(K.pecas)], [`sem chão (${K.chao.length})`, () => hide(K.chao)], [`sem céu, água e efeitos (${K.resto.length})`, () => hide(K.resto)],
    ['sem botões e textos na tela', () => { hud.style.visibility = 'hidden'; return () => { hud.style.visibility = ''; }; }],
    ['sem desenhar nada do mundo', () => hide(all)]
  ];
  window.__noAdapt = 1; run = { i: -1, t: 0, undo: null, out: [], steps, n: 0, ms: 0, draw: 0, done() { setRatio(r0); window.__noAdapt = noAdapt; } };
  banner(tr('🧪 Teste de peso: fique parado, sem tocar na tela, por 45 segundos'), 6);
}
// uma vez por quadro, com o relógio de verdade
export function benchFrame(now) {
  const b = run; if (!b) return;
  if (b.i >= 0 && now - b.t > SKIP && b.last) { b.n++; b.ms += now - b.last; b.draw += drawn.ms; } b.last = now; // o começo de cada etapa não conta: a troca em si engasga
  if (b.i >= 0 && now - b.t < HOLD) return;
  if (b.i >= 0) { b.out.push([b.steps[b.i][0], b.n ? 1000 / (b.ms / b.n) : 0, b.n ? b.draw / b.n : 0]); b.undo?.(); }
  if (++b.i >= b.steps.length) { run = null; b.done(); showReport(tr('🧪 Teste de peso'), build(b.out)); return; }
  b.undo = b.steps[b.i][1](); b.t = now; b.n = b.ms = b.draw = 0;
}
function build(out) {
  const base = out.find(o => o[0].startsWith('BASE'))?.[1] || out[0][1], pad = (s, n) => (s + ' '.repeat(n)).slice(0, n), ms = f => f ? 1000 / f : 0;
  const L = [`Reino Arcano ${VERSION} · teste de peso · ${LEVELS[level]} · ${online.on ? 'mundo online' : 'modo ' + S.mode} · corte de detalhe ${geo.cut} · efeitos ${perf.tier}`,
    'Cada linha desliga UMA coisa. O ganho é quanto tempo por quadro sobra sem ela (comparado com a BASE).', pad('etapa', 40) + 'quadros/s   ms/quadro   ganho ms   mandar desenhar ms'];
  out.forEach(([name, fps, draw], i) => L.push(pad(name, 40) + pad(fps.toFixed(0), 12) + pad(ms(fps).toFixed(1), 12) + pad(i > 4 ? (ms(base) - ms(fps)).toFixed(1) : '-', 11) + draw.toFixed(1)));
  return L.join('\n');
}
