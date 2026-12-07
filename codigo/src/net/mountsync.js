// Sincronização da montaria no coop (Parte B, item 4): o pacote de posição {p}
// ganhou um 5º número com a montaria — 0 nenhuma, 1 dragão, 2 lobo. Puro, sem
// dependências: roda no Node. A montaria é um estado discreto (não interpola
// como x/z): vale sempre o último código recebido. O repasse do host já cobre
// o 'p' (e com ele a montaria) sem mudança — ver net/peers.js RELAY_KEYS.
export const MOUNT_NONE = 0, MOUNT_DRAGON = 1, MOUNT_WOLF = 2;
export const validMountCode = v => v === MOUNT_NONE || v === MOUNT_DRAGON || v === MOUNT_WOLF;
export const mountCodeOf = s => (s?.dragon ? MOUNT_DRAGON : s?.wolf ? MOUNT_WOLF : MOUNT_NONE);
// ---------- inclinação do dragão remoto nas curvas (M31) ----------
// O dragão local inclina com a variação do yaw (world/mount.js: clamp(-dyaw * .25, -.6, .6)).
// O remoto voava reto porque o pacote {p} não leva o pitch nem o giro — mas o giro dá
// para medir aqui mesmo: é a variação do yaw da própria montaria entre um quadro e outro.
// O yaw vem de atan2, então volta de +π para -π na curva: o wrapAngle tira essa volta
// (sem ele, a virada daria um tranco de inclinação máxima por um quadro).
export const wrapAngle = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
// lastYaw: o yaw do quadro anterior (null no primeiro quadro = sem inclinação ainda).
// dt: segundos desde o quadro anterior. Devolve o ângulo Z da rotação (radianos).
export const bankFor = (yaw, lastYaw, dt) => {
  if (lastYaw == null || !(dt > 0)) return 0;
  const dyaw = wrapAngle(yaw - lastYaw) / Math.max(dt, .001);
  return Math.max(-.6, Math.min(.6, -dyaw * .25));
};
// Aplica o código no peer; devolve true só quando mudou (para trocar o modelo).
// Código inválido não muda nada; ausente (cliente antigo, sem o 5º número) vira
// MOUNT_NONE — o peer fica sem montaria, como antes.
export function applyMountCode(peer, code) {
  if (!peer || !validMountCode(code)) return false;
  if (peer.mount === code) return false;
  peer.mount = code; return true;
}
