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
// Mago no celular: todas as magias em páginas de 5 no arco, sem barra embaixo. A ordem é a que ele montou, ou esta
const FIRST = ['meteor', 'ice', 'wave', 'tornado', 'slash', 'quake', 'roots', 'blink', 'heal', 'shield', 'pillar', 'spikes', 'rockfall', 'horizon', 'grab'];
export const ONLINE_PAD = ['meteor', 'ice', 'slash', 'heal', 'shield', 'wave', 'tornado', 'quake', 'roots', 'blink', 'horizon']; // no online, só as que o servidor reconhece; cura e escudo já na primeira página, porque são as que salvam a vida
export function magePages(saved, open, on = false, extras = []) {
  const base = [...new Set([...(saved?.length ? saved : []), ...(saved?.length ? [] : on ? ONLINE_PAD : FIRST)])].filter(id => FIRST.includes(id) && open(id) && (!on || ONLINE_PAD.includes(id))), all = [...base, ...(on ? [] : extras.map(id => 'ex:' + id))], out = [];
  for (let i = 0; i < all.length; i += 5) out.push(all.slice(i, i + 5)); return out.length ? out : [[]];
}
export const BUFFER_MS = 650; // apertou um pouco antes de a recarga acabar? a técnica sai sozinha quando ficar pronta
