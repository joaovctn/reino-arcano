// Supernova: lógica pura do combo buraco negro + meteoro.
// Sem imports (roda no Node puro, nos testes): só números e tempo.
// O combo em si vive em magic/alts.js (fireCombos) e a explosão em magic/spells.js.
export const SUPERNOVA_CD_MS = 120000; // 2 minutos só para a supernova
export const SUPERNOVA_MULT = 6; // dano ×6 — o maior do jogo (antes era ×2)
export const SUPERNOVA_RADIUS = 45; // área de destruição (meteoro normal: 18)
export const SUPERNOVA_TOPPLE_RADIUS = 60; // árvores que caem em volta
export const SUPERNOVA_CARVE_R = 26; // cratera
export const SUPERNOVA_CARVE_DEPTH = 8;
export const SUPERNOVA_MARK_R = 20; // marca de queimadura
export const SUPERNOVA_DMG = 14 * SUPERNOVA_MULT; // dano base da explosão (× mods.dmg)

// A supernova pode disparar? (lastAt = performance.now() da última, -Infinity = nunca)
export const supernovaReady = (lastAt, now) => now - lastAt >= SUPERNOVA_CD_MS;
// Quanto falta (ms), 0 quando pronta.
export const supernovaLeftMs = (lastAt, now) => Math.max(0, SUPERNOVA_CD_MS - (now - lastAt));
// Texto do HUD: "Supernova pronta!" ou "Supernova pronta em 1:23".
export function supernovaLabel(lastAt, now) {
  const left = supernovaLeftMs(lastAt, now);
  if (left <= 0) return '☀️ Supernova pronta!';
  const s = Math.ceil(left / 1000);
  return `☀️ Supernova pronta em ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
// Decide o que acontece quando um meteoro explode dentro de um buraco negro.
// Devolve { fire, mult }: fire=false (em recarga) = explosão normal, sem supernova.
export function supernovaTrigger(lastAt, now) {
  if (supernovaReady(lastAt, now)) return { fire: true, mult: SUPERNOVA_MULT };
  return { fire: false, mult: 1 };
}
