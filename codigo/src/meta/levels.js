// Progressão por nível (Parte B, item 1): fórmulas puras, sem dependências —
// testáveis no Node e reutilizáveis por progresso, talentos, inimigos e HUD.
//
// A ideia: cada nível dá 1 ponto de magia (grimório/evoluções, como antes) E
// 1 ponto de status. Os status (Talentos) custam 1 ponto de status por nível,
// mas o teto de cada status sobe com o nível do jogador: 1 nível de status a
// cada 5 níveis de jogador, até o máximo de 5. Para deixar TODOS os 9 status
// no máximo são 45 pontos = 45 subidas de nível, ou seja, muitas horas de jogo.
// Os inimigos também ficam mais fortes com o nível: quem sobe sem investir em
// status sente o jogo pesar — morre fácil e demora a derrotar inimigos.
export const xpNeed = n => 60 + n * 45; // cada nível pede um pouco mais
export const STAT_POINTS_PER_LEVEL = 1;
export const TALENT_MAX_LEVEL = 5;
export const TALENT_CAP_EVERY = 5; // a cada 5 níveis, o teto de cada status sobe 1
export const talentCap = level => Math.min(TALENT_MAX_LEVEL, 1 + Math.floor((Math.max(1, level) - 1) / TALENT_CAP_EVERY));
export const levelForTalentLevel = n => 1 + TALENT_CAP_EVERY * (Math.max(1, n) - 1); // nível de jogador para liberar o n-ésimo nível de um status
// Inimigos escalam com o nível do jogador: +6% de vida e +3% de dano por nível.
export const enemyLevelScale = level => {
  const k = Math.max(0, (level | 0) - 1);
  return { hpMul: 1 + .06 * k, dmgMul: 1 + .03 * k };
};
// Migração do progresso antigo (roda uma vez, em meta/progress.js):
// - os níveis de status já comprados com cristais CONTINUAM comprados (ninguém perde nada);
// - cada nível de status antigo vira 1 nível de jogador: o nível passa a ser, no mínimo,
//   1 + (total de níveis de status antigos) E o nível que libera o teto do MAIOR status
//   que o jogador já tem — sem isso, quem tinha Vigor 3 não conseguiria comprar o
//   Vigor 4 até o nível 11 mesmo com o nível migrado (M28);
// - os pontos de status começam em 0 (os níveis antigos já estão comprados; os próximos
//   se ganham subindo de nível). Os cristais continuam valendo para o resto (equipamento,
//   visual, missões) — só deixam de comprar status.
// Ex.: veterano com Vigor 3 + Dano 2 (5 níveis) e nível 3 vira nível 11 (teto 3, que cobre o Vigor 3).
export function migrateLevels(lvl, levels) {
  const cur = Number.isFinite(lvl?.level) && lvl.level >= 1 ? Math.floor(lvl.level) : 1;
  const sp = Number.isFinite(lvl?.statPoints) && lvl.statPoints >= 0 ? Math.floor(lvl.statPoints) : 0;
  const vals = Object.values(levels || {}).filter(v => Number.isFinite(v) && v > 0).map(v => Math.floor(v));
  const spent = vals.reduce((a, b) => a + b, 0);
  const most = vals.length ? Math.max(...vals) : 0;
  return { level: Math.max(cur, 1 + spent, levelForTalentLevel(most)), statPoints: sp, spent };
}
