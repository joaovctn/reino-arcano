// Modo foto (item 22): matemática pura da câmera orbital. Sem three.js e sem DOM,
// então roda no Node e nos testes. A fiação com o jogo vive em ui/photo.js.
import { clamp } from '../core/math.js';

// limites da órbita: nem colada no mago, nem longe demais; nem no chão, nem no céu
export const PHOTO_LIMITS = { minDist: 3, maxDist: 14, minH: .6, maxH: 8 };
export const createPhotoState = () => ({ on: false, angle: 0, dist: 7, height: 2.2 });
// arrastar: gira ao redor do mago (dx) e sobe/desce a câmera (dy)
export function orbitBy(st, dx, dy) {
  st.angle -= dx * .005;
  st.height = clamp(st.height + dy * .02, PHOTO_LIMITS.minH, PHOTO_LIMITS.maxH);
  return st;
}
// rodinha: aproxima/afasta (passo de 1 m por "clique" da rodinha)
export function zoomBy(st, dir) { st.dist = clamp(st.dist + dir, PHOTO_LIMITS.minDist, PHOTO_LIMITS.maxDist); return st; }
// posição da câmera e ponto para onde ela olha (o mago, 1,5 m acima dos pés)
export function orbitPose(st, px, py, pz) {
  return {
    pos: { x: px + Math.sin(st.angle) * st.dist, y: py + st.height, z: pz + Math.cos(st.angle) * st.dist },
    look: { x: px, y: py + 1.5, z: pz }
  };
}
