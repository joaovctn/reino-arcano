// Regras puras da masmorra (Parte B, item 2): limites do andar e contenção do voo.
// Sem dependências — testável no Node. A masmorra fica embaixo da terra (y = -300),
// num retângulo de 30×30 células de 4 m, com teto a 6 m do chão. É daqui que
// world/dungeon.js tira os limites (fonte única — sem número duplicado).
export const DUNGEON = { ox: 300, oz: 500, n: 30, cell: 4, h: 6, floorY: -300 };
export const insideDungeonRect = (x, z, b = DUNGEON) => x >= b.ox && x < b.ox + b.n * b.cell && z >= b.oz && z < b.oz + b.n * b.cell;
export const dungeonCellOf = (x, z, b = DUNGEON) => [Math.floor((x - b.ox) / b.cell), Math.floor((z - b.oz) / b.cell)];
export const dungeonToWorld = (i, j, b = DUNGEON) => ({ x: b.ox + (i + .5) * b.cell, z: b.oz + (j + .5) * b.cell });
// Dentro da masmorra o voo é bloqueado: o teto (6 m) não deixa o dragão subir e as
// paredes seguram o resto. O jogador só sai pelo portal de saída. (O bloqueio em si
// vive em world/mount.js — recusar montar + desmontar — e a rede de segurança abaixo
// é ligada no updatePlayer, para o jogador nunca sair do retângulo mesmo se algo falhar.)
// Empurra uma posição para dentro do retângulo da masmorra (margem r): rede de
// segurança para o dragão não atravessar as paredes mesmo se algo falhar.
export function clampInsideDungeon(p, r = .5, b = DUNGEON) {
  p.x = Math.min(b.ox + b.n * b.cell - r, Math.max(b.ox + r, p.x));
  p.z = Math.min(b.oz + b.n * b.cell - r, Math.max(b.oz + r, p.z));
  return p;
}
