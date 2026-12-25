# Combate do modo solo (v65)

Este arquivo explica as contas do combate e o porquê de cada uma. Mudou uma força, uma recarga ou a vida de um monstro? Meça de novo antes de publicar.

## A conta do dano, na ordem
1. **Força do golpe.** Guerreiro, arqueiro e necromante: `HIT (7,5) × força da técnica` (`classSkillMul`, em `meta/classes_calc.js`). Mago: `SPELL_DMG` (`magic/spells.js`).
2. **`mods.dmg`**: atributos, talentos, equipamento, evolução de classe e o bônus da classe. Uma vez só.
3. **Árvore e maestria** (`meta/skill_tree.js`): caminho, forma mestre, passivas, maestria de 0 a 5.
4. **Reforços ativos**: Grito de Guerra, Juramento, Colheita.
5. Dentro de `damageEnemy` (`enemies/enemies.js`): clima, sequência de acertos, efeitos no inimigo (`takenMul`), **nível do herói (`levelPower`)** e um único sorteio de crítico.

`levelPower` fica em `damageEnemy`, e não em cada magia, por dois motivos: vale para as quatro classes, e no cooperativo quem soma o nível é só o dono da sala. O amigo de nível menor continua útil.

## Efeitos (`enemies/status_calc.js`)
| Efeito | Duração | O que faz |
|---|---|---|
| Veneno | 5 s | meio golpe por segundo |
| Sangramento | 4 s | um quarto de golpe por segundo |
| Maldição | 6 s | leva +15% de dano, causa −15% |
| Fraqueza | 6 s | causa −30% |
| Exposição | 5 s | leva +20% |

Aplicar de novo renova o tempo, não soma. Dano contínuo não dá crítico nem gasta combo.

**Chefe** aceita no máximo 0,9 s de atordoamento (1,2 s de gelo) e depois resiste por 6 s. **Monstro do mundo aberto** cambaleia com um golpe e fica 1,6 s firme (`POISE`); atordoamento de técnica não passa por essa regra.

## Árvore de técnicas
- Técnicas abrem nos níveis 1, 2, 4, 6 e 9. Quem já jogava antes da v65 continua com todas (`grand`).
- 1 ponto por nível, **cada classe com a sua conta**: `nível − 1 − gastos`. Trocar de classe não tira nada.
- Caminho a/b: 1 ponto. Forma mestre: 2 pontos, 8 níveis depois da técnica (mínimo 10). Passivas: 4 por classe, 3 graus.
- Os nomes e as letras a/b são os mesmos do online (`WorldData.cs`); `tests/v65.test.mjs` confere.

## Equilíbrio medido
Tempo para vencer **um** monstro do mesmo nível, sem equipamento, com recarga e mana de verdade (na v65, com os pontos da árvore gastos). O primeiro número é a classe mais rápida; o segundo, a mais lenta:

| Nível | v64 | v65 |
|---|---|---|
| 1 | 0,2 a 0,5 s | 1,3 a 2,8 s |
| 10 | 0,6 a 0,8 s | 2,5 a 3,2 s |
| 20 | 1,3 a 2,5 s | 4 a 7 s |
| 30 | 1,5 a 5,7 s | 5 a 13 s |
| 44 | 2,8 a 10,5 s | 6 a 15 s |

Até a v65 o conjunto completo multiplicava o dano por 2 a 4 (um mítico passava de 8). Na v66 ele rende menos a cada peça; veja "Conjuntos" abaixo. O arqueiro e o necromante são os mais rápidos contra um alvo; o guerreiro e o mago, contra grupo.

Em luta simulada contra **3** monstros do nível, atacando de verdade, sem equipamento: 2 a 7 s no nível 1, 3 a 8 s no 10, 2 a 11 s no 20, 8 a 19 s no 38. Com conjunto completo do nível, quase tudo entre 1 e 6 s.

Chefes de mundo, com equipamento do nível: 12 a 75 s. Na v64, vida dividida pelo dano medido dava de 5 a 22 s, e o chefe ainda ficava travado a cada golpe.

O robô que mede recua dos monstros e não usa poção nem rolamento. Serve para comparar classes, não para prever uma pessoa jogando.

## Táticas dos monstros (v66)
Tabelas em `src/enemies/tactics_calc.js` (solo) e `api/.../World/Tactics.cs` (online). `tests/v66.test.mjs` falha se os números divergirem.

- **Salto e investida** (`LEAPS`): o círculo laranja aparece 0,45 a 0,75 s antes, no ponto para onde o herói está indo, já contando a curva que ele faz. Mudar de direção ou rolar escapa. Um salto por vez no mesmo alvo a cada 1,1 s.
- **Cerco**: com o alvo correndo, um monstro segue atrás e os outros vão para a frente dele, até 45% mais rápidos quando estão longe.
- **Curandeiro**: canta 1,4 s e devolve 12% da vida do mais ferido. Atordoar ou empurrar corta a cura; no online, também causar 15% da vida dele durante o canto.
- **Escudeiro**: de frente passa 30% do dano (70% em golpe de área); pelas costas, 125%. Depois de aparar 40% da vida dele o escudo quebra e ele fica 2,4 s atordoado.
- **Atirador**: fica de 11 a 28 m e mira na frente de quem corre em linha reta.

Golpes sofridos em 30 s contra 4 monstros, no solo, por quem só corre e nunca desvia:

| Movimento | v65 | v66 |
|---|---|---|
| Em círculo, 9 m/s | 0 | 9 a 15 |
| Em círculo, 14 m/s (celular) | 0 | 9 a 12 |
| Vai e volta em linha reta | 7 a 18 | 18 a 24 |
| Parado | 57 a 92 | 60 a 94 |

No online, em círculo a 9 m/s: 7 a 23. Caçando ativamente, o ritmo de abates não mudou.

## Mecânica dos chefes (v66)
A primeira vem 9 s depois do começo da luta; as seguintes, a cada 19 s (14 s na fúria).

| Chefe | Onde | O que fazer |
|---|---|---|
| Krag | solo e online | Quebrar o escudo (7% da vida) em 9 s. Quebrou: 4 s aberto. Não quebrou: grito em 24 m |
| Malakor | solo e online | Sair do círculo de 15 m em 2,7 s |
| Glacius (solo) e Guardião da Cripta (online) | | Colar no chefe: só os 6,5 m do meio são seguros |
| Khepri | solo | Andar junto com os quatro feixes, ou pular |
| Ignis | solo | Não parar de correr: seis crateras seguidas |
| Astério | online | Três anéis em sequência: entrar no que já bateu |

Vulkar segue com os selos; Vaelgor, com os pilares e as runas.

## Conjuntos (v66)
Os bônus somados passam por uma curva: dano e mana `1 + ln(1 + x)`; dano sofrido `1 / (1 + r)`, no mínimo 0,45. A vida das peças caiu pela metade. Item melhor continua rendendo mais, sempre.

| Conjunto (7 peças) | Dano v65 → v66 |
|---|---|
| Raro +3, nível 5 | ×2,6 → ×2,0 |
| Raro +3, nível 20 | ×3,1 → ×2,1 |
| Mítico +12, nível 42 | ×8,7 → ×3,2 |

## Resumo da luta (v66)
`src/meta/fight_log.js` conta no solo; no online quem conta é o servidor (`Zone.Fight.cs`) e ele manda só para o próprio jogador. Aparece ao cair, ao derrotar um chefe e no fim da arena. Nove segundos sem trocar golpes começam uma conta nova.

## Aparar (v67)
Tecla G, botão APARAR ou, no mago solo, levantar o Escudo na hora do golpe. O clarão na arma do monstro é a deixa.
- Janela: 0,38 s no solo e 0,5 s no online (inclui a viagem da mensagem). Recarga: 1,2 s e 1,3 s. Não dá para ficar aparando sem parar.
- Vale para golpe comum, salto, investida e tiro (o tiro volta). Golpe pesado e mecânica de chefe não se aparam. Na arena, não funciona.
- Acertou: nenhum dano, monstro atordoado 1,4 s (chefe só fica mais lento) e contragolpe de 60% a mais por 3 s.

## Combos em grupo (v67, só online)
Quinze pares em `Zone.Parry.cs`: um herói deixa o efeito, outro de classe diferente acerta uma técnica. Cada descoberta rende 60 de ouro e entra no livro (Reino → Combos). Três combos do mesmo grupo em 12 s soltam o golpe final da classe que fechou: dano em 10 m e 20% de cura para o grupo.

## Caçada de elite (v67)
Uma presa com nome e um ou dois poderes: veloz, vampira, espinhosa, explosiva, blindada. O mapa mostra a região (55 m) até alguém chegar a 42 m. No online é uma para o reino todo, 4 minutos depois da anterior, e paga quem causou 3% do dano. Deixa 4 a 6 de essência e um item já encantado.

## Encantar e reciclar (v67)
Reciclar transforma item em essência; encantar gasta essência e ouro. Espaços por raridade: 1, 2 ou 3. Graus I, II e III saem 60%, 30% e 10% das vezes. Cheio, dá para refazer um de cada vez. Solo: `src/meta/enchant_calc.js`. Online: `Enchants.cs`; crítico, roubo de vida e recarga de encantamento não valem na arena.

## Dificuldade do mundo online (v67)
Monstro solto do nível 4 em diante tem de 25% a 41% mais vida e bate de 40% a 85% mais forte (`Data.WildHp` e `WildDmg`). Chefes, cripta e invasão não mudaram. Robô que erra 35% dos golpes e nunca desvia, contra três do próprio nível:

| Nível | Vida perdida antes | Depois | Tempo antes | Depois |
|---|---|---|---|---|
| 4 (goblin) | 7 a 19% | 11 a 35% | 5 a 6 s | 6 a 9 s |
| 8 (esqueleto) | 8 a 14% | 18 a 44% | 4 a 9 s | 7 a 13 s |
| 15 (cavaleiro) | 10 a 18% | 30 a 54% | 7 a 12 s | 13 a 18 s |

## v68 · Lendários, missão de classe e modelos

- **Lendários que mudam a técnica** (`src/meta/legends_calc.js`): duas peças por classe, cada uma ligada a UMA técnica. O campo `echo` repete o golpe com uma fração da força; `cdMul`, `dmgMul` e `radiusMul` multiplicam; `fx` acrescenta um efeito. Solo: `tech()` (tree_state.js) já devolve a técnica com o lendário por cima. Meteoro e relâmpago passam por `mageLegend()` (spells.js).
- **Como se consegue**: a primeira peça vem da missão de classe; a segunda, de chefes e presas de nível 8 ou mais (12%).
- **Missão de classe** (`trials_calc.js` + `trials.js`): nível 10, três passos, no Capitão Varek. Quem conta é `trialGoal(objetivo)`: `parry`, `job:x`, espécie, `boss`, `skill:x`, `hunt`, `mat:erva`.
- **Modelos de árvore** (`templates_calc.js` + `templates.js`): lista de compras em ordem. Aplicar compra o que dá e guarda o modelo; cada nível compra o próximo item. Mexeu na mão, o modelo se desliga. Se falta só ponto para o próximo item já aberto, ele espera, para a forma mestre não perder a vez.
- **Segredos** (`src/world/secrets_calc.js`): doze lugares sem marcador; descobre a 5 m. A lista do servidor é igual e um teste confere.
- **Gestos** (`src/ui/gestures.js`): oito poses em `armrig.js` (`g_*`). Não mexem no combate; atacar corta o gesto.

## v69: conjunto de ataque para o polegar
- `src/ui/combat_pad_calc.js` guarda as medidas (ATK 88 px, técnicas 60 px) e a escala: a preferência "tamanho dos botões" manda até o que cabe na tela.
- `src/ui/combat_pad.js`: toque até 16 px fora da borda vale o botão mais perto; segurar o ATK continua batendo; apertar até 650 ms antes de a recarga acabar deixa a técnica na fila.
- O Mago ganhou o mesmo arco no celular: ele repassa o toque aos botões da barra dele, então carga, mana e recarga seguem uma regra só.
- `refreshClassSkillBar` só refaz os botões quando algo mudou; antes trocava o elemento embaixo do dedo 5 vezes por segundo.

## v70: o jogador escolhe o tamanho e o lugar dos botões
- Pausa → "Ajustar botões" (ou Configurações). `src/ui/hud_edit.js` é a tela; `src/ui/hud_calc.js` são as contas, testadas no Node.
- Guarda só o que foi mexido, em `settings.hud = { l, p, swap }` (deitado e em pé são ajustes separados), no aparelho. A posição é o centro em fração da tela.
- O ajuste vira uma folha de estilo (`#hudcss`), e não estilo no elemento: os botões do arco são recriados durante o jogo e perderiam o estilo próprio.
- `swap` (modelo canhoto) também troca a metade da tela que anda.

## v71.1: direção das missões principais
`src/meta/quest_path_calc.js` decide, para cada etapa, o lugar da estrela, a frase do quadro e o botão (`onlineGoal`, `soloGoal`). `tests/quest-path.test.mjs` lê as missões do código do servidor e falha se alguma etapa ficar sem direção.
