// Corte de geometria ao vivo. Quando o que pesa é a QUANTIDADE de coisas desenhadas (e não o tamanho da imagem), baixar a resolução
// só deixa o jogo borrado sem ganhar um quadro. Aqui ficam os fatores que encolhem as distâncias de detalhe: casas e árvores trocam
// para a versão leve mais perto, e a grama e o terreno detalhado cobrem um raio menor. Nada some; só simplifica mais cedo.
export const GEO_K = [1, .78, .6, .46], geo = { cut: 0, k: 1, lock: 0 };
try { const s = +localStorage.getItem('reino-geo'); if (s > 0 && s <= 3) { geo.cut = s; geo.k = GEO_K[s]; } } catch { /* sem armazenamento */ }
export function setGeoCut(n) { n = Math.max(0, Math.min(3, n)); if (n === geo.cut) return false; geo.cut = n; geo.k = GEO_K[n]; try { localStorage.setItem('reino-geo', n); } catch { /* ignora */ } return true; }
// Quem manda no quadro? `draw` é o tempo que o jogo passa mandando desenhar (ms). Se isso toma quase metade do quadro, o gargalo é geometria.
export const geoBound = (drawMs, fps) => drawMs > 450 / Math.max(1, fps);
