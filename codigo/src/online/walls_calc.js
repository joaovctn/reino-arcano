// O mapa de paredes que o servidor usa: uma grade de 1 bit por quadrado de 1,5 m. Puro, para testar sem navegador.
// @exported
// `node tools/smoke.mjs --walls` abre o jogo, chama bakeWalls e grava World/Walls.g.cs. O smoke normal confere se o arquivo ainda bate com o mundo.
export const WALL_CELL = 1.5, WALL_N = 700, WALL_PAD = .7; // cobre de -525 a 525; PAD = meio corpo do monstro
export function bakeWalls(solids, wet = null) {
  const bits = new Uint8Array(WALL_N * WALL_N / 8), half = WALL_N * WALL_CELL / 2, idx = v => Math.floor((v + half) / WALL_CELL);
  const set = (i, j) => { if (i >= 0 && j >= 0 && i < WALL_N && j < WALL_N) { const k = j * WALL_N + i; bits[k >> 3] |= 1 << (k & 7); } };
  for (const t of solids) {
    if (!t.solid || t.dead || t.kind === 'tree' || !t.box && t.radius < 1.2) continue; // tronco e vaso não prendem ninguém
    const box = t.col || t.box, reach = (box ? Math.hypot(box.hw, box.hd) : t.radius) + WALL_PAD, c = Math.cos(t.rot || 0), s = Math.sin(t.rot || 0);
    for (let j = idx(t.pos.z - reach); j <= idx(t.pos.z + reach); j++) for (let i = idx(t.pos.x - reach); i <= idx(t.pos.x + reach); i++) {
      const dx = (i + .5) * WALL_CELL - half - t.pos.x, dz = (j + .5) * WALL_CELL - half - t.pos.z;
      if (box ? Math.abs(dx * c - dz * s) < box.hw + WALL_PAD && Math.abs(dx * s + dz * c) < box.hd + WALL_PAD : Math.hypot(dx, dz) < t.radius + WALL_PAD) set(i, j);
    }
  }
  if (wet) for (let j = 0; j < WALL_N; j++) for (let i = 0; i < WALL_N; i++) if (wet((i + .5) * WALL_CELL - half, (j + .5) * WALL_CELL - half)) set(i, j);
  return bits;
}
