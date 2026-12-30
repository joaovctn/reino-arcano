// Teste de peso: mede, NO APARELHO DO JOGADOR, quanto cada parte do desenho custa. Liga e desliga uma coisa por vez, com o herói parado,
// @imports-begin
import { gpuGrass } from '../world/grassgpu.js';
import { bench, bloom, composer, drawn, getRatio, grade, scene, setRatio } from '../core/engine.js';
import { LEVELS, Q, VERSION, level } from '../config.js';
import { banner } from './hud.js';
import { tr } from './i18n.js';
import { perf, sysTime } from '../main.js';
import { showReport } from './perf_report.js';
import { online } from '../online/state.js';
import { S } from '../state.js';
import { geo } from '../core/geo.js';
import { motionBlur, rays } from '../core/postfx.js';
// @imports-end
// e compara os quadros por segundo. Sem isto o ajuste era feito no escuro: o ambiente de testes não tem placa de vídeo.
const HOLD = 3200, SKIP = 1300; let run = null;
const kinds = () => {
  const K = { grama: [], folhas: [], troncos: [], bonecos: [], pecas: [], chao: [], resto: [] }, cut = o => [].concat(o.material).some(m => m?.alphaTest > 0 || m?.transparent), grass = new Set(gpuGrass.rings.map(r => r.mesh));
  scene.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; (grass.has(o) ? K.grama : o.isInstancedMesh ? (cut(o) ? K.folhas : K.troncos) : o.isSkinnedMesh ? K.bonecos : o.userData.floor ? K.chao : o.isMesh && o.frustumCulled ? K.pecas : K.resto).push(o); });
  return K;
};
const hide = list => { const was = list.map(o => o.visible); for (const o of list) o.visible = false; return () => list.forEach((o, i) => { o.visible = was[i]; }); };
export function startBench() {
  if (run) return; const K = kinds(), base = Math.min(devicePixelRatio, Q.ratio), r0 = getRatio(), noAdapt = window.__noAdapt, hud = document.getElementById('hudwrap'), all = Object.values(K).flat();
  const res = v => () => { setRatio(v); return () => {}; }, flag = k => () => { bench[k] = true; return () => { bench[k] = false; }; };
  const NAME = new Map([[bloom, 'brilho'], [grade, 'cor final'], [motionBlur, 'borrão'], [rays, 'raios de sol']]), passes = (composer?.passes || []).map((p, i) => [p, i]).filter(([p, i]) => i > 0 && p.enabled).map(([p, i]) => [`sem o passe ${i} (${NAME.get(p) || 'efeito'})`, () => { p.enabled = false; return () => { p.enabled = true; }; }]);
  const steps = [
    ['como está agora', () => () => {}],
    ['resolução 0,6', res(.6)], ['resolução 1,0', res(1)], [`resolução ${Math.min(devicePixelRatio, 1.5).toFixed(2)}`, res(Math.min(devicePixelRatio, 1.5))],
    ['BASE (resolução 1,0)', res(1)],
    ...passes, ['sem refazer a sombra', flag('noShade')], // "sem pós-efeitos" saiu: desenhava direto na tela cheia, em resolução maior, e a medida não valia
    [`sem grama (${K.grama.length})`, () => hide(K.grama)], [`sem folhas e mato, com recorte (${K.folhas.length})`, () => hide(K.folhas)], [`sem troncos e pedras, sem recorte (${K.troncos.length})`, () => hide(K.troncos)], [`sem bonecos (${K.bonecos.length})`, () => hide(K.bonecos)],
    [`sem peças soltas (${K.pecas.length})`, () => hide(K.pecas)], [`sem chão (${K.chao.length})`, () => hide(K.chao)], [`sem céu, água e efeitos (${K.resto.length})`, () => hide(K.resto)],
    ['sem botões e textos na tela', () => { hud.style.visibility = 'hidden'; return () => { hud.style.visibility = ''; }; }],
    ['sem desenhar nada do mundo', () => hide(all)]
  ];
  window.__noAdapt = 1; run = { i: -1, t: 0, undo: null, out: [], steps, n: 0, ms: 0, draw: 0, done() { setRatio(r0); window.__noAdapt = noAdapt; } };
  banner(tr('🧪 Teste de peso: fique parado, sem tocar na tela, por cerca de 1 minuto'), 6);
}
// uma vez por quadro, com o relógio de verdade
export function benchFrame(now) {
  const b = run; if (!b) return;
  const ms = b.last ? now - b.last : 0; if (b.i >= 0 && !b.calm && now - b.t > SKIP && (ms < 250 && b.prev < 250 || now - b.t > 6000)) { b.calm = true; b.t = now - SKIP; } // montar programas novos pode levar segundos num celular: só começa a contar depois de dois quadros normais
  if (b.i >= 0 && b.calm && ms) { b.n++; b.ms += ms; b.draw += drawn.ms; } b.prev = ms || 999; b.last = now; // o começo de cada etapa não conta: a troca em si engasga
  if (b.i >= 0 && (b.calm ? now - b.t < HOLD : now - b.t < 25000)) return;
  if (b.i >= 0) { b.out.push([b.steps[b.i][0], b.n ? 1000 / (b.ms / b.n) : 0, b.n ? b.draw / b.n : 0]); b.undo?.(); }
  if (++b.i >= b.steps.length) { run = null; b.done(); showReport(tr('🧪 Teste de peso'), build(b.out)); return; }
  b.undo = b.steps[b.i][1](); b.t = now; b.n = b.ms = b.draw = 0; b.calm = false; b.prev = 999;
}
function build(out) {
  const base = out.find(o => o[0].startsWith('BASE'))?.[1] || out[0][1], pad = (s, n) => (s + ' '.repeat(n)).slice(0, n), ms = f => f ? 1000 / f : 0;
  const L = [`Reino Arcano ${VERSION} · teste de peso · ${LEVELS[level]} · ${online.on ? 'mundo online' : 'modo ' + S.mode} · corte de detalhe ${geo.cut} · efeitos ${perf.tier}`,
    'Cada linha desliga UMA coisa. O ganho é quanto tempo por quadro sobra sem ela (comparado com a BASE).', pad('etapa', 44) + 'quadros/s   ms/quadro   ganho ms   mandar desenhar ms'];
  out.forEach(([name, fps, draw], i) => L.push(pad(name, 44) + pad(fps.toFixed(0), 12) + pad(ms(fps).toFixed(1), 12) + pad(i > 4 ? (ms(base) - ms(fps)).toFixed(1) : '-', 11) + draw.toFixed(1)));
  return L.join('\n');
}
