// Limite de FPS opcional (item 16): decide se o quadro deve ser desenhado.
// Puro, sem DOM — o laço em main.js pula o quadro quando não vence o intervalo.
export const frameDue = (now, last, cap) => !cap || last <= 0 || now - last >= 1000 / cap - 1;
