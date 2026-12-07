# Placar semanal e "sua posição" — o que falta na API

O cliente (item 11, `src/meta/leaderboard.js`) já implementa o placar da semana e a
posição do jogador **do lado do cliente**. O que falta para fazer isso direito no servidor:

## Estado atual da API

- `GET /api/scores?mode=&take=` — só devolve o top geral por modo, sem filtro de período.
  Não aceita `period` nem devolve a posição de um jogador específico.
- `POST /api/scores` — devolve `{ rank }`, mas é o rank **geral** (todos os tempos), não o
  da semana, e só vale para a partida que acabou de ser enviada.

## Gambiarra do cliente (em produção hoje)

- `topWeekly()` busca `take=50` gerais e filtra no cliente por `date >= segunda-feira 00:00`
  (horário local do aparelho). A posição só é conhecida se o jogador estiver entre os 50
  primeiros gerais; fora disso o placar mostra "fora do top 50" (e, no placar geral,
  "fora do top 10").
- A semana do cliente é local; a do servidor seria UTC — na virada de domingo para segunda
  os dois podem discordar por algumas horas.

## Endpoints propostos

### 1. `GET /api/scores?mode=battle&period=week&take=10`

- `period=week`: só entradas com `CreatedAt >= segunda-feira 00:00 UTC` da semana corrente.
- Manter `period=all` (padrão) com o comportamento atual.
- Resposta igual à atual (`ScoreOutput`: `name, score, wave, mode, durationSeconds, date`).

### 2. `GET /api/scores/rank?mode=battle&name=Mago`

- Devolve `{ rank, total, score }` do melhor resultado daquele nome no modo — e, com
  `&period=week`, o rank da semana.
- Atenção: hoje o placar não tem conta — o nome é só um apelido digitado, então dois
  jogadores com o mesmo nome colidem. O ideal é amarrar o rank à conta (`/api/auth/*`)
  ou à ficha de sessão quando o jogador estiver logado, e manter o `name` só como
  consulta pública do top.

### 3. (opcional) `POST /api/scores` devolver também o rank da semana

- Junto com o `{ rank }` geral, devolver `{ weekRank }` — aí o fim de partida já mostra
  "você está em #N esta semana" sem outra chamada.

## Quando a API ganhar o `period=week`

Trocar, em `src/meta/leaderboard.js`, o `topWeekly()` para pedir
`/api/scores?mode=${mode}&period=week&take=10` e usar a lista como veio (sem o filtro
local e sem o `take=50`). O `mine` continua sendo calculado da mesma forma.
