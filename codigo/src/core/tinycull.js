// Peças minúsculas ao longe não são enviadas à placa. Medido no jogo: no campo, 9 em cada 10 chamadas de desenho (fora árvores e grama) eram de
// @imports-begin
import { geo } from './geo.js';
// @imports-end
// peças a mais de 60 m, quase todas menores que 3 pontos na tela (o dente de um lobo a 120 m, o prego de uma barraca na cidade vista de longe).
// Cada chamada custa tempo de processador mesmo que não pinte nada visível. Aqui, a peça cuja esfera ocupa menos que LIMIT pontos sai das
// camadas de desenho (não mexe em .visible, que é do jogo) e volta sozinha quando cresce na tela. Vale também para a sombra.
const LIMIT = [2.5, 4, 6, 8]; // em pontos desenhados, por nível de corte de detalhe (core/geo.js)
let list = [], at = 0, scanned = -1e9; const keep = new WeakMap(); export const tinyStats = { all: 0, off: 0 };
function scan(scene) {
  const next = []; scene.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.frustumCulled || !o.geometry?.attributes?.position) return; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const r = g.boundingSphere?.radius; if (r > 0 && r < 30) next.push(o); });
  list = next; at = 0; tinyStats.all = next.length;
}
/** Uma fatia por quadro. h: altura da imagem em pontos. */
export function tinyCull(scene, camera, h, now) {
  if (now - scanned > 8000) { scanned = now; scan(scene); }
  const n = list.length; if (!n) return; const k = h / (2 * Math.tan(camera.fov * Math.PI / 360)), lim = LIMIT[geo.cut] / (2 * k), l2 = lim * lim, s2 = l2 * 1.6, cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
  for (let i = Math.min(n, 700); i > 0; i--) {
    const o = list[at = (at + 1) % n], e = o.matrixWorld.elements, c = o.geometry?.boundingSphere; if (!c) continue; // a malha trocou de geometria depois da varredura (v134: isto estourava o desenho do quadro)
    const r = c.radius, q = c.center;
    const x = e[0] * q.x + e[4] * q.y + e[8] * q.z + e[12] - cx, y = e[1] * q.x + e[5] * q.y + e[9] * q.z + e[13] - cy, z = e[2] * q.x + e[6] * q.y + e[10] * q.z + e[14] - cz, d2 = x * x + y * y + z * z;
    const sc = Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]), r2 = r * r * sc, off = keep.has(o); // (raio/distância)² contra o limite², sem raiz
    if (!off && r2 < d2 * l2) { keep.set(o, o.layers.mask); o.layers.mask = 0; tinyStats.off++; } else if (off && r2 > d2 * s2) { o.layers.mask = keep.get(o); keep.delete(o); tinyStats.off--; }
  }
}
