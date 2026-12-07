// Descida infinita da masmorra (puro, testável no Node): andar após andar, mais difícil
// e com recompensa maior. As fórmulas viviam espalhadas em world/dungeon.js — agora
// vivem aqui uma vez só, e o andar normal e o infinito usam as mesmas.
export const endlessReward = floor => 4 + floor * 3; // cristais ao concluir o andar
export const endlessHpMul = floor => .5 + floor * .15; // vida do chefe do andar
export const endlessMobs = floor => 2 + Math.min(4, floor); // inimigos por sala (fora o chefe)
export const endlessPool = floor => Math.min(2, Math.floor((floor - 1) / 2)); // quais inimigos aparecem
export const endlessNext = floor => floor + 1;
