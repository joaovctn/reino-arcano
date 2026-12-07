// Inversão do eixo Y e sensibilidade da mira por gesto (item 27): matemática pura.
// Sem three.js e sem DOM, então roda no Node e nos testes.
import { clamp } from './math.js';

// 1 normal, -1 invertido: multiplica o delta do pitch (mouse, toque e controle)
export const yInv = invertY => invertY ? -1 : 1;
// sensibilidade da mira por gesto: 0,3–3× (padrão 1); valor fora da faixa volta ao limite
export const clampGestureSens = v => clamp(+v || 1, .3, 3);
// ponto mirado pela mão: medido a partir do centro da tela, então a sensibilidade afasta
// (ou aproxima) a mira do centro; com o Y invertido, levantar a mão mira para baixo.
// O ponto final fica dentro da tela.
export function gestureAimPoint(px, py, w, h, sens, invertY) {
  const gs = clampGestureSens(sens), inv = yInv(invertY);
  return {
    x: clamp(w / 2 + (px - w / 2) * gs, 0, w),
    y: clamp(h / 2 + (py - h / 2) * gs * inv, 0, h)
  };
}
