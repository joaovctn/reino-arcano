// Pegadas e respingos (item 25): estado puro das marcas temporárias no chão.
// Sem three.js e sem DOM, então roda no Node e nos testes. O desenho vive em
// fx/footprints.js (InstancedMesh, como as poças de fx/weathervis.js).
export const PRINT_LIFE = { snow: 25, mud: 15 }; // segundos até a marca sumir
export const RIPPLE_LIFE = 1.2; // anel na água rasa: cresce e some em 1,2 s
export const MAX_PRINTS = 48, MAX_RIPPLES = 24;
export const createPrints = () => ({ prints: [], ripples: [] });
// deslocamento do pé: alterna esquerdo/direito, perpendicular à direção que se anda
// (angle é o rotation.y: frente = (sin, cos), direita = (-cos, sin))
export function footOffset(angle, side) { return { x: -Math.cos(angle) * .18 * side, z: Math.sin(angle) * .18 * side }; }
// só neve e lama guardam pegada; os outros chãos devolvem null (nada para marcar)
export function addStep(st, x, z, angle, surface, now, side = 1) {
  if (surface !== 'snow' && surface !== 'mud') return null;
  const o = footOffset(angle, side); // o lado (1/-1) é de quem anda: cada andarilho alterna o seu próprio pé
  const p = { x: x + o.x, z: z + o.z, angle, kind: surface, t: now };
  st.prints.push(p); if (st.prints.length > MAX_PRINTS) st.prints.shift();
  return p;
}
// água rasa: anel que se expande, não pegada
export function addRipple(st, x, z, now) {
  const r = { x, z, t: now };
  st.ripples.push(r); if (st.ripples.length > MAX_RIPPLES) st.ripples.shift();
  return r;
}
export function prunePrints(st, now) {
  st.prints = st.prints.filter(p => now - p.t < PRINT_LIFE[p.kind] * 1000);
  st.ripples = st.ripples.filter(r => now - r.t < RIPPLE_LIFE * 1000);
}
// 1 quando a marca nasce, 0 quando some; 0..1 para o anel (0 nasce, 1 some)
export const printFade = (p, now) => 1 - (now - p.t) / (PRINT_LIFE[p.kind] * 1000);
export const rippleT = (r, now) => (now - r.t) / (RIPPLE_LIFE * 1000);
