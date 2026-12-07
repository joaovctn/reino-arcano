// Pausa automática ao trocar de aba/app (item 10) — puro, sem DOM, para testar no Node.
// Trocar de aba ou de app esconde a página, mas nem sempre tira o contexto 3D — sem
// isso o jogo continuava rodando sozinho e o jogador morria sem ver. Só pausa quando
// a partida está rodando, ainda não está pausada e não é o tutorial (o passo do
// tutorial espera o jogador; pausar no meio dele travaria a sequência).
export const shouldAutoPause = ({ hidden, playing, paused, tutorial }) => hidden && playing && !paused && !tutorial;
