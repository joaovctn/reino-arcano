// v175 — Fôlego (descanso): a conta do trecho "descansado" da barra de XP. Puro, testado no Node. O servidor manda só `me.rest`
// (pontos de XP de bônus que restam, Zone.Rest.cs); aqui não se decide nada, só se desenha.
// Espelho de Data.RestCapK / RestMin / RestFull (tests/v175 lê o .cs e compara).
export const REST_CAP_K = 3, REST_MIN = 1800, REST_FULL = 86400;
// De onde até onde (frações 0..1 da barra) o fôlego alcança: com R pontos de bônus o herói anda 2R (o XP do abate + o dobro) antes de acabar.
export function restSpan(xp, need, rest) {
  if (!(rest > 0) || !(need > 0)) return null; const from = Math.max(0, Math.min(1, (xp || 0) / need)), to = Math.min(1, from + 2 * rest / need);
  return to > from ? { from, to } : { from: Math.max(0, from - .02), to: from }; /* barra cheia (nível máximo não passa por aqui; arredondamento): um fio visível */
}
export const restLabel = 'descansado';
export const restLine = 'Você descansou: XP em dobro por um tempo.';
