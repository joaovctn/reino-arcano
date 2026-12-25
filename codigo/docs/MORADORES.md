# Moradores com rotina

Oito moradores de Valdória têm nome, trabalho e horário. Valem no solo e no online.

- `src/world/residents_calc.js`: lugares, rotina (`day`) e falas. **A posição é uma conta sobre a hora**, sem sorteio e sem rede; no online o relógio do jogo vem da hora mundial, por isso todos veem o mesmo.
- `src/world/residents_routes.js`: caminhos prontos, gerados por `node tools/rotas.mjs` a partir das paredes que o servidor conhece. Mudou um lugar, um horário ou uma casa? Rode de novo; um teste avisa se esquecer.
- `src/world/residents.js`: modelo, passo, conversa e o cenário da taverna e das covas. O modelo só existe perto do jogador.

Para criar um morador: uma linha em `RESIDENTS`, falas para cada atividade em `L` (e a tradução em `i18n_en2.js`), e `node tools/rotas.mjs`. Os testes conferem parede, salto, dois no mesmo lugar e atividade sem fala.
