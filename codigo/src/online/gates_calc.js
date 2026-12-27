// Os portais das masmorras na praça: onde ficam, a cor e o texto. Puro, testado no Node.
// Ficam numa linha só, num canto livre de casas e fora das rotas dos moradores (medido com o mapa de paredes do servidor).
const C = [-17.6, -40.3], T = [.916, -.4008], at = k => ({ x: +(C[0] + T[0] * k).toFixed(1), z: +(C[1] + T[1] * k).toFixed(1) });
export const GATE_YAW = Math.atan2(17.6, 40.3); // de frente para o centro da praça
export const GATES = [
  { id: 'cripta', icon: '🕯️', name: 'Cripta dos Esquecidos', lv: 'cryptLv', color: [.55, 1.5, 1.1], ...at(-10.5) },
  { id: 'fornalha', icon: '🌋', name: 'Fornalha Profunda', lv: 'furnaceLv', color: [3, .75, .18], ...at(-3.5) },
  { id: 'catedral', icon: '🔔', name: 'Catedral Submersa', lv: 'cathedralLv', color: [.25, 1, 2.4], ...at(3.5) },
  { id: 'raiz', icon: '🐍', name: 'Raiz Afogada', lv: 'rootLv', color: [.7, 2.2, .5], ...at(-17.5) },
  { id: 'carcaca', icon: '🫀', name: 'Carcaça de Ysgarth', lv: 'carcassLv', color: [2.8, .35, .3], ...at(17.5) },
  { id: 'abismo', icon: '🕳️', name: 'Abismo', lv: 'abyssLv', color: [1.5, .5, 2.6], ...at(10.5) },
];
export const gateOf = id => GATES.find(g => g.id === (id === 'trono' ? 'raiz' : id)) || GATES[0];
export function nearGate(p, r = 4.6) { let best = null, bd = r; for (const g of GATES) { const d = Math.hypot(p.x - g.x, p.z - g.z); if (d < bd) { bd = d; best = g; } } return best ? { d: bd, gate: best } : null; }
