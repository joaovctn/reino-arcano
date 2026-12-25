// Decisão pura das zonas de toque no celular (sem câmera): testável no Node.
// - Modo Corte armado → riscar em qualquer lugar da tela faz o Corte Dimensional.
// - Lado esquerdo → joystick virtual (anda em 360°, frente/trás + lados, sem girar a câmera).
// - Lado direito → girar a câmera livremente (ou gestos antigos se o jogador ligar settings.touch).
export function touchZoneAction({ clientX, width, slashArmed = false, legacyGesture = false, swap = false }) {
  if (slashArmed) return 'slash';
  if (swap ? clientX >= width / 2 : clientX < width / 2) return 'move';
  return legacyGesture ? 'legacy' : 'look';
}
