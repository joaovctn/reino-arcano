// Gestos: lê a forma da mão (quais dedos estão esticados) e o movimento dela
// @imports-begin
import { settings } from '../core/settings.js';
import { arMap } from '../world/ar.js';
import { customAlias, feedRecorder } from '../ui/mygestures.js';
// @imports-end
// (empurrar para a câmera, bater para baixo, varrer para o lado).
import { S } from '../state.js';
import { d2, lerp } from '../core/util.js';
import { readLandmarks } from '../hand/tracking.js';
import { classify, measure, motionOf } from './classify.js';
import { calib } from './calib.js';

// Conjuntos de pontos reutilizáveis (dois, alternados a cada leitura): cada leitura da mão
// criava ~5 arrays × 21 objetos novos a 25–30×/s, pressionando o coletor de lixo no celular.
// Com a troca A/B, os pontos do quadro anterior continuam válidos enquanto o novo é montado
// (a suavização lê prev.pts) e ninguém guarda referência por mais de um quadro.
const handBufs = [0, 1].map(() => ({ raw: [], next: [], pts: [], depth: [] }));
const hand2Bufs = [0, 1].map(() => ({ raw: [], pts: [] }));
let handFlip = 0, hand2Flip = 0;
const ptsOf = (buf, n) => { for (let i = buf.length; i < n; i++) buf.push({ x: 0, y: 0 }); buf.length = n; return buf; };

export function updateHandInput(now) {
  const f = readLandmarks(now);
  if (!f) return;
  updateSecondHand(f, now);
  if (!f.lm) { if (S.hand && now - S.hand.seen > 250) S.hand = null; return; } // tolera falhas curtas
  const lm = f.lm, B = handBufs[handFlip ^= 1], raw = ptsOf(B.raw, lm.length), next = ptsOf(B.next, lm.length);
  for (let i = 0; i < lm.length; i++) {
    raw[i].x = lm[i].x * f.w; raw[i].y = lm[i].y * f.h;
    if (S.ar) { const p = arMap(lm[i], f.w, f.h); next[i].x = p.x; next[i].y = p.y; }
    else { next[i].x = innerWidth * (.5 + (.5 - lm[i].x) * 1.5); next[i].y = innerHeight * (.5 + (lm[i].y - .5) * 1.5); }
  }
  // espelha (efeito espelho) e amplia 1,5x: não precisa levar a mão até a borda da câmera
  // na RA os pontos caem em cima da mão real do vídeo; no jogo normal, ampliamos 1,5x
  const c = next[9];
  if (!S.ar) for (let i = 0; i < next.length; i++) { if (i === 9) continue; const p = next[i]; p.x = c.x + (p.x - c.x) * .7; p.y = c.y + (p.y - c.y) * .7; } // encolhe em volta da palma
  const prev = S.hand;
  let pts = next;
  if (prev) { pts = ptsOf(B.pts, next.length); for (let i = 0; i < next.length; i++) { pts[i].x = next[i].x * .6 + prev.pts[i].x * .4; pts[i].y = next[i].y * .6 + prev.pts[i].y * .4; } }
  const depth = B.depth; depth.length = lm.length; for (let i = 0; i < lm.length; i++) depth[i] = lm[i].z || 0;
  // o gesto só muda depois de aparecer em 2 leituras seguidas: evita disparos por tremida
  feedRecorder(raw); // gravando um gesto pessoal (ui/mygestures.js)
  const g0 = customAlias(raw) || classify(raw, !!S.stroke, calib, prev?.gesture), base = prev || { gesture: 'none', cand: g0, candN: 0 }; // gesto pessoal tem prioridade
  const candN = g0 === base.cand ? base.candN + 1 : 1;
  const gesture = candN >= 2 || (g0 === 'pinch' && S.stroke) ? g0 : base.gesture;
  // movimento: velocidade da palma na tela e quanto a mão "cresce" (indo para a câmera)
  const size = d2(raw[0], raw[9]) / f.h;
  let vel = { x: 0, y: 0 }, growth = 0, motion = null;
  if (prev) {
    const dt = Math.max(.016, (now - prev.seen) / 1000);
    vel = { x: lerp(prev.vel.x, (pts[9].x - prev.pts[9].x) / dt, .5), y: lerp(prev.vel.y, (pts[9].y - prev.pts[9].y) / dt, .5) };
    // leitura com size 0 (marcos 0 e 9 coincidem) fazia o growth virar Infinity/NaN e contaminar
    // as leituras seguintes: denominador com piso e, sem tamanho válido, mantém o growth anterior
    growth = size > 0 && prev.size > 0 ? lerp(prev.growth, (size - prev.size) / Math.max(prev.size, .01) / dt, .5) : prev.growth;
    if (gesture === 'open' && prev.gesture === 'open') motion = motionOf(vel.x / innerHeight, vel.y / innerHeight, growth, sensCalib());
  }
  S.hand = { pts, raw, depth, gesture, cand: g0, candN, seen: now, vel, size, growth, motion, gap: measure(raw).gap };
}
// sensibilidade > 1 baixa os limites: movimentos menores já disparam a magia
function sensCalib() { const k = settings.sens || 1; return { ...calib, push: calib.push / k, down: calib.down / k, side: calib.side / k }; }

// Segunda mão: só o necessário para as magias de duas mãos (posição, gesto e se está avançando).
function toScreen(lm, buf) { const pts = ptsOf(buf, lm.length); for (let i = 0; i < lm.length; i++) { pts[i].x = innerWidth * (.5 + (.5 - lm[i].x) * 1.5); pts[i].y = innerHeight * (.5 + (lm[i].y - .5) * 1.5); } return pts; }
function updateSecondHand(f, now) {
  if (!f.lm2) { if (S.hand2 && now - S.hand2.seen > 250) S.hand2 = null; return; }
  const B = hand2Bufs[hand2Flip ^= 1], raw = ptsOf(B.raw, f.lm2.length);
  for (let i = 0; i < f.lm2.length; i++) { raw[i].x = f.lm2[i].x * f.w; raw[i].y = f.lm2[i].y * f.h; }
  let pts;
  if (S.ar) { pts = ptsOf(B.pts, f.lm2.length); for (let i = 0; i < f.lm2.length; i++) { const p = arMap(f.lm2[i], f.w, f.h); pts[i].x = p.x; pts[i].y = p.y; } }
  else pts = toScreen(f.lm2, B.pts);
  const prev = S.hand2;
  const g0 = classify(raw, false, calib, prev?.gesture), cand = prev?.cand === g0 ? prev.candN + 1 : 1;
  const gesture = cand >= 2 ? g0 : prev?.gesture || 'none', size = d2(raw[0], raw[9]) / f.h;
  let growth = 0;
  if (prev) { const dt = Math.max(.016, (now - prev.seen) / 1000); growth = size > 0 && prev.size > 0 ? lerp(prev.growth, (size - prev.size) / Math.max(prev.size, .01) / dt, .5) : prev.growth; } // mesma guarda do size 0 da mão principal
  S.hand2 = { pts, gesture, cand: g0, candN: cand, seen: now, size, growth, push: gesture === 'open' && growth > sensCalib().push };
}
