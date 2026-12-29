// Magia carregada: lógica pura — sem imports, para testar no Node.
// Segurar o botão carrega em níveis; soltar lança. Os tempos e as forças são os MESMOS do servidor (Zone.Comfort.cs):
// se mudar aqui, mude lá, senão a tela promete uma força que o golpe não tem.
export const HOLD_S = [0, .45, 1.1, 2.4]; // segundos de cada nível
export const HOLD_K = [1, 1.4, 1.9, 2.6]; // força de cada nível
// só carrega a magia que fica mais forte carregada. As outras (teleporte, cura, supremas…) saem no toque.
export const CHARGEABLE = ['meteor', 'wave', 'quake', 'tornado', 'roots'];
export const maxLevel = id => id === 'meteor' ? 3 : 2; // o 3º nível do Meteoro é o Asteroide das Estrelas
export const chargeLevel = (ms, id) => { let lv = 0; for (let i = 1; i <= maxLevel(id); i++) if (ms >= HOLD_S[i] * 1000) lv = i; return lv; };
export const chargeK = (ms, id) => HOLD_K[chargeLevel(ms, id)];
export const chargeFrac = (ms, id) => Math.min(1, ms / 1000 / HOLD_S[maxLevel(id)]); // 0..1 até a carga máxima
// Máquina de estados da carga (uma por vez): begin → level() → release/cancel.
export function createCharge() {
  const st = { id: null, t0: 0 };
  return {
    get state() { return st; },
    get active() { return !!st.id; },
    begin(id, now) { st.id = id; st.t0 = now; },
    level(now) { return st.id ? chargeLevel(now - st.t0, st.id) : 0; },
    release(now) { const id = st.id, lv = st.id ? chargeLevel(now - st.t0, st.id) : 0; st.id = null; return { id, lv, k: HOLD_K[lv] }; },
    cancel() { st.id = null; }
  };
}
