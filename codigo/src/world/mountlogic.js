// Montaria: lógica pura do voo do dragão — sem imports, para testar no Node.
// O voo em si fica em world/mount.js.
export const BREATH_CD_MS = 4000; // sopro de fogo: 1 vez a cada 4 s
export const BREATH_RANGE = 30; // alcance do cone de fogo
export const BREATH_COS = 0.82; // meio-ângulo do cone (~35°)

// Há entrada "para frente"? Teclado (W/seta), joystick do celular, analógico ou a mão
// apontando (gesto point). Sem ela, o dragão paira parado no lugar.
export function mountForwardInput({ keyW, keyUp, touchF, handPoint }) {
  return !!(keyW || keyUp || (touchF || 0) > 0.25 || handPoint);
}
// Velocidade-alvo do dragão: pousando desce a 4; sem entrada, 0 (paira); com entrada,
// 30 normal e 48 com boost (Shift). A velocidade em si nunca mudou.
export function mountWantSpeed({ forward, landing, boost }) {
  if (landing) return 4;
  if (!forward) return 0;
  return boost ? 48 : 30;
}
// Recarga do sopro.
export const breathReady = (lastAt, now) => now - lastAt >= BREATH_CD_MS;
export const breathLeftMs = (lastAt, now) => Math.max(0, BREATH_CD_MS - (now - lastAt));
export function breathLabel(lastAt, now) {
  const left = breathLeftMs(lastAt, now);
  return left <= 0 ? '🔥 Sopro pronto (U)' : `🔥 Sopro em ${Math.ceil(left / 1000)}s`;
}
// O sopro atinge o chão e os inimigos ABAIXO e À FRENTE do dragão:
// (mx,my,mz) = boca do dragão, (fx,fz) = direção do voo, (ex,ey,ez) = inimigo.
export function inBreathCone(mx, my, mz, fx, fz, ex, ey, ez, range = BREATH_RANGE, cosA = BREATH_COS) {
  const dx = ex - mx, dz = ez - mz, dy = ey - my;
  const d = Math.hypot(dx, dz);
  if (d > range || dy > 6 || dy < -40) return false; // longe demais, acima ou muito abaixo
  if (d < 2) return true; // em cima da boca: pega de qualquer jeito
  return (dx * fx + dz * fz) / d >= cosA;
}
