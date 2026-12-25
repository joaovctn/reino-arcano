// Tamanho do conjunto de ataque (botão grande + 5 técnicas em arco). Puro, testado no Node.
// PAD = lado do quadrado que ele ocupa em 100%. A escolha do jogador (Tamanho dos botões) manda, até o que cabe sem encostar em nada.
export const PAD = 213, ATK = 88, SKILL = 60;
export const SPOTS = [[0, 0, ATK], [100, 14, SKILL], [75, 75, SKILL], [14, 100, SKILL], [153, 71, SKILL], [71, 153, SKILL]]; // [direita, baixo, tamanho]
export function padScale(w, h, want = 1) {
  const roomW = w <= 560 ? w - 152 : h <= 500 ? w - 348 : w - 700, roomH = h <= 500 ? h - 168 : h - 262; // coluna da esquerda, mapa e botões do topo
  return +Math.max(.7, Math.min(want, 1.5, roomW / PAD, roomH / PAD)).toFixed(3);
}
// dedo entre dois botões: vale o mais perto, até `slack` px da borda. Devolve o índice ou -1
export function nearestButton(x, y, list, slack = 16) { let best = -1, bd = slack; list.forEach((b, i) => { const d = Math.hypot(x - b.x, y - b.y) - b.r; if (d < bd) { bd = d; best = i; } }); return best; }
// quais magias do mago vão para o arco: a ordem que ele montou na barra, ou esta
const FIRST = ['meteor', 'ice', 'wave', 'tornado', 'heal', 'quake', 'roots', 'shield', 'blink', 'pillar', 'spikes', 'rockfall'];
export const magePad = (saved, open) => (saved?.length ? saved : FIRST).filter(id => FIRST.includes(id) && open(id)).slice(0, 5);
export const BUFFER_MS = 650; // apertou um pouco antes de a recarga acabar? a técnica sai sozinha quando ficar pronta
