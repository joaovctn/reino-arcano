// Decisões de controles como funções puras (Q-103): o que a tecla/o clique faz dado
// o modo — testáveis no Node sem navegador. player.js/hud.js usam estas funções;
// a fiação (quem chama) é conferida pelos testes de string.
// Tab solta o cursor sem pausar o jogo (Q-101): só faz sentido com o jogo rodando
// e o ponteiro travado.
export const canReleaseCursor = ({ playing, paused, locked }) => !!playing && !paused && locked;
// Destravar pausa o jogo, EXCETO quando foi o jogador soltando o cursor de propósito (Tab).
export const shouldPauseOnUnlock = ({ playing, paused, tutorial, cursorFree }) => !!playing && !paused && !tutorial && !cursorFree;
// Clique no mundo com o cursor solto: só trava o ponteiro de novo — não lança nem desenha nada.
export const worldClickRelocks = ({ locked, cursorFree }) => !locked && cursorFree;
