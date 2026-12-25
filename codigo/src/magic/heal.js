// Cura em área: lógica pura — sem imports, para testar no Node.
// Nova magia: cura você e os parceiros próximos (raio generoso), com efeito visual
// verde/dourado. Cooldown moderado (20 s). No solo, cura só você. A fiação fica em
// magic/spells.js (castHeal) e net/coop.js (recebe a cura do amigo).
export const HEAL_AMOUNT = 40; // vida recuperada (× carga, se segurar)
export const HEAL_RADIUS = 25; // raio generoso: parceiros por perto entram
export const HEAL_CD_MS = 20000; // 20 s de recarga
export function inHealRange(dx, dz) { return dx * dx + dz * dz <= HEAL_RADIUS * HEAL_RADIUS; }
// cresce com a vida: 40 no começo, e nunca menos que 28% da vida máxima (com 900 de vida, 40 não curava nada)
export const healFor = (maxHp, base = HEAL_AMOUNT, frac = .28) => Math.round(Math.max(base, maxHp * frac));
export function healAfter(hp, maxHp, amount) { return Math.min(maxHp, hp + amount); }
