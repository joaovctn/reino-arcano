// Visibilidade da instrução de gesto (M32): a #gesture só aparece jogando, com
// câmera, fora do tutorial e com alguma linha para mostrar — sem isso ela ficava
// no meio da tela nos menus ou sem a mão na câmera. Pura, para testar no Node;
// a regra vivia inline no hud.js e o teste só conferia o texto no arquivo.
export function gestureVisible(playing, landmarker, tutorial, lines) {
  return !!(playing && landmarker && !tutorial && lines.some(Boolean));
}
