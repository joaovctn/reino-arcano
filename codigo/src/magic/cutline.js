// Corte (rework inspirado no vídeo de referência, com identidade própria):
// lógica pura da lâmina, da linha, do impacto e do fatiamento — sem imports,
// para testar no Node. O desenho fica em ui/hud.js e o corte em magic/spells.js.
// Paleta nossa: violeta/dourado (não o dourado-branco do vídeo); nome "Corte".
export const BLADE_LEN = 90;

// Quando a lâmina arcana aparece, e onde:
// - sem o Corte armado, sem estar jogando ou pausado: guardada (null).
// - arrastando: na ponta do traço, seguindo a direção do arraste.
// - com câmera: só ao apontar (☝️) ou pinçar — "aponte para sacar o corte".
// - sem câmera: no cursor (o "apontar" é o próprio cursor/mão arcana).
export function bladeState({ armed, playing, paused, hand, cursor, drag }) {
  if (!armed || !playing || paused) return null;
  if (drag) return { x: drag.tipX, y: drag.tipY, ang: drag.ang, stage: 'drag' };
  if (hand) {
    if (hand.gesture === 'point' || hand.gesture === 'pinch')
      return { x: hand.tipX, y: hand.tipY, ang: hand.ang ?? -0.7, stage: 'point' };
    return null; // com câmera e sem apontar, a lâmina fica guardada
  }
  return { x: cursor.x, y: cursor.y, ang: -0.7, stage: 'point' };
}
// A linha engrossa com o tamanho do arraste: 1× parado, até 1,9× num traço longo.
export function strokeWidthK(lenPx, screenMin) {
  if (!(screenMin > 0)) return 1;
  return 1 + Math.min(0.9, Math.max(0, lenPx) / (screenMin * 0.7));
}
// Intensidade do clarão do impacto: cresce com os cortes e o tamanho do traço.
export function impactFlash(cuts, lenFrac) {
  return Math.min(1, .35 + Math.max(0, cuts) * .15 + Math.max(0, lenFrac) * .4);
}
// Quando o objeto cortado não vira duas metades, ele reage: árvore cai, o resto estilhaça.
export function fallbackCut(kind) { return kind === 'tree' ? 'topple' : 'shatter'; }
// Destroços que voam de cada coisa cortada (reaproveita fx/rubble.js).
export function debrisForCut(height) { return height > 6 ? 10 : 6; }
