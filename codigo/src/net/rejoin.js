// Reentrada no cooperativo: se a conexão cai, o hóspede tenta voltar sozinho e o host
// guarda o lugar dele por ~60 s. Puro (sem rede nem DOM) para poder testar no Node.
export const REJOIN_WINDOW_MS = 60000;
// ainda dá tempo de voltar? (now e until em ms, como Date.now())
export const canRejoin = (now, until) => now < until;
// espera entre tentativas: 4 s, 8 s, depois 15 s (não martela o servidor)
export const rejoinDelayMs = attempt => Math.min(15000, 4000 * 2 ** Math.min(Math.max(0, attempt), 2));
// segundos restantes na janela, para mostrar na tela
export const rejoinLeftSec = (now, until) => Math.max(0, Math.ceil((until - now) / 1000));
