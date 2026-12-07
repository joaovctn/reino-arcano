// Comunicação rápida no cooperativo: ping no mundo ("aqui!") e emotes.
// Puro (sem rede, sem DOM, sem three) para poder testar no Node.
export const EMOTES = [
  { icon: '👋', label: 'Oi!' }, { icon: '👍', label: 'Boa!' }, { icon: '⚔️', label: 'Atacar!' },
  { icon: '🏃', label: 'Fujam!' }, { icon: '🆘', label: 'Socorro!' }, { icon: '😄', label: 'Haha!' }
];
export const PING_MS = 3000; // quanto tempo o ping fica no mundo
export const isValidEmote = i => Number.isInteger(i) && i >= 0 && i < EMOTES.length;
// ping: [x, y, z] dentro do mundo, sem NaN nem infinito (mensagem de outro jogador: não confia)
export const validPing = p => Array.isArray(p) && p.length === 3 && p.every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1000);
