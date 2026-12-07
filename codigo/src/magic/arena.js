// Arena de treino de combate (puro, testável no Node): alvo de vida conhecida,
// mana infinita e medidor de DPS. A orquestração (alvo, mana, barra) vive em main.js.
export const ARENA_HP = 1000; // vida do alvo — conhecida, sempre a mesma
export const ARENA_WINDOW = 5; // o DPS é o dano dos últimos 5 s dividido por 5
export function createArena() { return { on: false, total: 0, hits: [], startAt: 0, best: 0, dummyHp: 0 }; }
export const arena = createArena();
export function arenaStart(a, now) { a.on = true; a.total = 0; a.hits = []; a.startAt = now; a.best = 0; a.dummyHp = ARENA_HP; }
export function arenaStop(a) { a.on = false; a.dummyHp = 0; }
// registra um golpe (dmg já é o dano aplicado, depois de reduções); expurga amostras velhas
export function arenaHit(a, dmg, now) {
  if (!a.on) return;
  while (a.hits.length && a.hits[0].t < now - ARENA_WINDOW * 1000) a.hits.shift();
  if (dmg > 0) { a.total += dmg; a.hits.push({ t: now, d: dmg }); a.best = Math.max(a.best, arenaDps(a, now)); }
}
export function arenaDps(a, now) {
  while (a.hits.length && a.hits[0].t < now - ARENA_WINDOW * 1000) a.hits.shift();
  return a.hits.reduce((s, h) => s + h.d, 0) / ARENA_WINDOW;
}
export const arenaElapsed = (a, now) => a.on ? Math.max(0, (now - a.startAt) / 1000) : 0;
