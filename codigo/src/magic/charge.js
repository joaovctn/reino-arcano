// Magia carregada: lógica pura — sem imports, para testar no Node.
// Segurar o botão/tecla carrega a magia (brilho e som sobem); soltar lança uma
// versão mais forte (mais dano e área maior). Soltar rápido (< 300 ms) sai a
// versão normal. A fiação fica em magic/spells.js (begin/releaseCharge) e o
// disparo em player.js (teclado) e ui/hud.js (barra/toque).
export const CHARGE_MIN_MS = 300; // abaixo disso, é um toque rápido: versão normal
export const CHARGE_MAX_MS = 900; // a partir daqui, carga máxima
export const CHARGE_MAX_K = 2; // carga máxima = ×2 de dano (e área maior)

// Multiplicador de dano pela duração segurada: 1 até 300 ms, rampa até 2 aos 900 ms.
export function chargeK(heldMs) {
  if (heldMs < CHARGE_MIN_MS) return 1;
  return 1 + Math.min(1, (heldMs - CHARGE_MIN_MS) / (CHARGE_MAX_MS - CHARGE_MIN_MS)) * (CHARGE_MAX_K - 1);
}
export const chargeFull = heldMs => heldMs >= CHARGE_MAX_MS;
// Bônus da versão carregada: dano extra + raio maior (o dano base já saiu normal).
export function chargeBonus(k, baseDmg, baseRadius) {
  return { dmg: baseDmg * (k - 1), radius: baseRadius * k };
}
// Máquina de estados da carga (uma por vez): begin → k() → release/cancel.
export function createCharge() {
  const st = { id: null, t0: 0 };
  return {
    get state() { return st; },
    get active() { return !!st.id; },
    begin(id, now) { st.id = id; st.t0 = now; },
    k(now) { return st.id ? chargeK(now - st.t0) : 1; },
    release(now) { const id = st.id, k = st.id ? chargeK(now - st.t0) : 1; st.id = null; return { id, k }; },
    cancel() { st.id = null; }
  };
}
