// Sombras das nuvens sobre o terreno (item 24): manchas suaves e lentas que deslizam no chão.
// A fórmula vive aqui em JS (para os testes) e o mesmo código em GLSL vai para o shader do
// chão (terrain.js). As duas precisam ser iguais — o teste confere os números.
// Duas ondas senoidais que se cruzam: formam manchas grandes (~300 m) que andam a ~2,4 m/s.
import { smooth } from '../core/math.js';

// quanto de sombra (0 a 0,35) num ponto do chão, num instante t (segundos)
export function cloudShadowAt(x, z, t) {
  const n = Math.sin(x * 0.021 + t * 0.05) * Math.sin(z * 0.017 - t * 0.03) + Math.sin((x + z) * 0.011 + t * 0.02);
  return smooth(0.4, 1.1, n) * 0.35;
}
// o tempo do shader: o uniform aponta para este objeto, e updateTerrain avança o valor
export const cloudTime = { value: 0 };
// o trecho GLSL injetado no shader do chão — mesma fórmula do cloudShadowAt
export const CLOUD_GLSL = `
float cloudShadow(vec2 p, float t) {
  float n = sin(p.x * 0.021 + t * 0.05) * sin(p.y * 0.017 - t * 0.03) + sin((p.x + p.y) * 0.011 + t * 0.02);
  return smoothstep(0.4, 1.1, n) * 0.35;
}`;
