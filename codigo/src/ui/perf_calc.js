// Desempenho: decide se vale sugerir outro nível de gráfico. Puro, testado no Node.
// amostras: quadros por segundo, um por segundo de jogo · nível: 0 Baixo, 1 Médio, 2 Alto · folga: nada foi cortado para caber (tier 0)
export const NEED = 25;
export function perfAdvice(samples, level, slack, mobile) {
  if (samples.length < NEED) return null;
  const s = [...samples].sort((a, b) => a - b), mid = s[Math.floor(s.length / 2)], low = s[Math.floor(s.length * .1)];
  if ((mid < 33 || low < 20) && level > 0) return { to: level - 1, mid: Math.round(mid), low: Math.round(low) };
  if (mid >= 57 && low >= 52 && slack && level < 2) return { to: level + 1, mid: Math.round(mid), low: Math.round(low) };
  return null; // está bom: não incomoda ninguém
}

// navegador desenhando sem a placa de vídeo (aceleração desligada ou driver com problema): nenhum ajuste de gráfico salva isso
export const softGpu = name => /swiftshader|llvmpipe|softpipe|basic render|software/i.test(name || '');
