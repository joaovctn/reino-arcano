// Código de sala único (cliente + Coop.cs): 6 letras sem I/O, sorteio CSPRNG sem viés de módulo (v59.7).
export const ROOM_CODE_LENGTH = 6;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // 24 caracteres (256 % 24 = 16 -> descartar >= 240)
const UNBIASED_LIMIT = 240; // maior múltiplo de 24 abaixo de 256

export function generateRoomCode(randBytesFn) {
  const fill = randBytesFn || (buf => crypto.getRandomValues(buf));
  const out = [];
  const pool = new Uint8Array(16);
  while (out.length < ROOM_CODE_LENGTH) {
    fill(pool);
    for (let i = 0; i < pool.length && out.length < ROOM_CODE_LENGTH; i++) {
      if (pool[i] < UNBIASED_LIMIT) out.push(ROOM_CODE_ALPHABET[pool[i] % ROOM_CODE_ALPHABET.length]);
    }
  }
  return out.join('');
}

export function isValidRoomCode(code) {
  if (typeof code !== 'string' || code.length !== ROOM_CODE_LENGTH) return false;
  for (let i = 0; i < code.length; i++) {
    const c = code.charCodeAt(i);
    if (c < 65 || c > 90) return false;
  }
  return true;
}
