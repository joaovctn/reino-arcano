// Pulo duplo + planar com o manto: lógica pura — sem imports, para testar no Node.
// O pulo em si fica em player.js (doJump, updatePlayer).
export const JUMP_VY = 7.5; // primeiro pulo (igual ao de antes)
export const DJUMP_VY = 7; // segundo pulo, no ar
export const GLIDE_FALL = -1.6; // planando, a queda é devagar

// Apertar o pulo: no chão pula (1º); no ar, se ainda não usou o 2º, pula de novo.
// Devolve { vy, jumps } ou null (sem pulo: já usou os dois).
export function jumpPress({ jumps, jump }) {
  if (jump <= 0) return { vy: JUMP_VY, jumps: 1 };
  if (jumps < 2) return { vy: DJUMP_VY, jumps: 2 };
  return null;
}
// Planar: segurando o pulo, no ar e caindo, a queda trava em GLIDE_FALL.
// Sem segurar, sem ter pulado ou subindo, a velocidade não muda.
export function glideVy(vy, held, jumps) {
  if (held && jumps >= 1 && vy < GLIDE_FALL) return GLIDE_FALL;
  return vy;
}
