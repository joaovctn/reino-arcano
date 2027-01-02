# X1 entre classes: o estudo (v71)

**O que se queria:** duelo decidido por quem joga melhor, com cada classe vencendo do jeito dela.

## O que estava errado
1. **Efeito que não existia.** Lentidão e fraqueza só valiam em monstro. O Arqueiro (Salto Evasivo), o Mago (Nevasca, Onda) e o Necromante (Lança) pagavam energia por nada.
2. **Um número só por classe** (`ArenaK`), medido no nível 10, sem caminhos, formas mestres nem técnicas exclusivas.
3. **Golpe básico decidia tudo.** 60% a 80% do dano vinha do básico e da técnica de preencher. Meteoro dava 3%; Nova Sombria, 4%.
4. **Kit desigual.** Um herói de nível 5 duelava sem metade das técnicas.
5. **Energia do Mago.** As outras classes ganham energia no golpe básico; ele gastava.

## O que cada classe deve ser
| Classe | Vence quando | Perde quando |
|---|---|---|
| Guerreiro | gruda, atordoa e aguenta com a Muralha | é mantido longe |
| Arqueiro | escolhe a distância e nunca para | é alcançado sem o Salto pronto |
| Necromante | prende, amaldiçoa e se cura na troca longa | leva uma explosão de dano no começo |
| Mago | acerta as técnicas grandes | erra, ou alguém gruda nele |

## O que mudou (só na arena)
- Todas as técnicas abertas para os dois lados; nível de técnica não soma dano no duelo.
- Lentidão vale em jogador: até 1,5 s, com 3 s livres depois. Fraqueza tira 15% e maldição 7% do dano de quem ataca.
- `DuelSkill`: um ajuste por técnica. Básico perto de 25% do dano; técnica grande vale a pena.
- `DuelK`: um fator por classe em três fases (sem caminhos, com caminhos, com formas mestres).
- `DuelVs`: confronto direto. Só dois pares precisaram, e o maior é de 12%.
- Nenhum golpe passa de 28% da vida. Conjuntos e encantamentos não contam.
- O raio do Mago devolve energia, e a Onda deixa lento quem gruda.

## Resultado
400 lutas por confronto, robôs com a mesma pontaria. Número = vitórias da primeira classe.

| Confronto | Nível 5 | Nível 10 | Nível 20 |
|---|---|---|---|
| Arqueiro × Guerreiro | 42% | 53% | 52% |
| Arqueiro × Necromante | 54% | 46% | 50% |
| Arqueiro × Mago | 53% | 50% | 44% |
| Necromante × Guerreiro | 47% | 52% | 55% |
| Necromante × Mago | 61% | 53% | 45% |
| Mago × Guerreiro | 56% | 49% | 43% |

**Limite conhecido:** o Mago depende da pontaria. Com os dois lados errando mais, a média dele cai para perto de 37%; com os dois acertando mais, sobe para 57% a 67%. São robôs, não gente: os números reais da arena é que dão a palavra final.

## Como refazer
`BalanceTests.Report(nível, lutas)` devolve a tabela. Os testes falham se uma classe sair de 40% a 60% de média ou um confronto passar de 30% a 70%.

## v72: cura e escudo do Mago

O Mago ganhou duas técnicas no online: cura (28% da vida, 14 s de recarga, metade disso na arena, como toda cura) e escudo (corta 45% do dano na arena por 3,5 s, 11 s de recarga).
Para o conjunto não passar das outras classes, o fator dele no duelo caiu de 1,64 para 1,58 no nível 10 e de 1,65 para 1,46 no nível 20.
Medido com robôs, 120 duelos por par, pontaria média: Mago 49%, 48% e 49% de vitórias nos níveis 5, 10 e 20; as outras classes ficaram entre 46% e 54%.
Com pontaria ruim o Mago cai para 30% a 38%, e com pontaria ótima sobe para 57% a 59%: continua sendo a classe que mais depende de acertar.

## v171: poder nivelado, caminhos e tipo de arma

Dentro de toda partida (arena, desafio, Vale) o herói luta com os atributos de `Data.Leveled`: nível efetivo 20 para todos, sem peça, encantamento, joia, conjunto, talento, renascimento nem bônus numérico de maestria. Da conta do duelo só o último degrau de `DuelK` (nível 20) continua valendo; os outros dois ficam como histórico.
Quem ainda não escolheu caminho numa técnica luta com o caminho "a", e todo caminho já vale na forma mestre. Sem isso o Guerreiro sem caminhos vencia 7% das lutas.

A simulação passou a medir a MONTAGEM, não o nível (`BalanceTests.Builds`): `cru` (nada escolhido), `a` e `b` (tudo num caminho só), `caminhos` (sorteados), `variacoes` (mais as variações de maestria, sorteadas) e `fortes` (as variações que mais rendem num 1 contra 1, pela medida da ferramenta `vars`). Os tipos de arma agora são sorteados entre os que o robô sabe jogar (`BalanceTests.Arms`).

O que a medida mostrou e o que mudou (160 lutas por par, pontaria média; média de vitórias de Guerreiro / Arqueiro / Mago das Trevas / Mago):

| montagem | antes | depois |
|---|---|---|
| tudo no caminho "a" | 31 / 58 / 52 / 59 | 51 / 52 / 50 / 47 |
| tudo no caminho "b" | 74 / 45 / 48 / 33 | 46 / 54 / 49 / 51 |
| caminhos sorteados | 48 / 51 / 49 / 51 | 52 / 52 / 47 / 49 |
| com variações sorteadas | 52 / 52 / 48 / 47 | 48 / 54 / 51 / 46 |
| com as variações fortes | — | 48 / 47 / 54 / 51 |

A média de "a" e "b" dava 50% e escondia que o Guerreiro só com "b" (cura, recarga, atordoamento) vencia três em quatro. Ajuste: `DuelPath` (só no X1), um fator para as técnicas no caminho "a" e outro para as no "b": Guerreiro 1,17 / 0,85 · Mago 0,92 / 1,09 · Arqueiro 0,93 / 1,08 · Mago das Trevas 1 / 1.

Por tipo de arma (a classe inteira com um tipo fixo): Espada 42%, Duas Espadas 63%, Espada e Escudo 58%, Machado 58%, Martelo 60%, Cetro de caveira 37%. No X1 só o `Dmg` do tipo entrava na conta, e os tipos abrem por nível. Ajuste: `DuelArm` (só no X1): Espada 1,05 · Duas Espadas 0,88 · Escudo 0,92 · Machado 0,95 · Lança 0,97 · Montante 0,96 · Martelo 0,93 · Katana 0,94 · Arco longo 0,96 · Besta 0,97 · Cetro de caveira 1,07. Depois: todos entre 48% e 53%.
Ficaram em 1, sem medida: facas, lâmina arcana, foice, athame e os tipos do Mago (o robô não sabe jogar golpe básico curto em classe de longe, e o do Mago não usa golpe básico). O painel "Balanço da temporada" conta vitórias por tipo de arma com gente de verdade: é de lá que sai o ajuste desses.

Veterano contra iniciante, mesma classe (400 lutas): montagem forte contra nada escolhido vence 47% a 56%.

Ferramentas (no xUnit de bolso): `bal N` (tabela por montagem), `paths N a|b` (um caminho por vez), `vars N` (uma variação por vez), `arms N` (um tipo de arma por vez), `vet N` (montagem contra montagem), `fitp` e `fita` (ajustam `DuelPath` e `DuelArm`).
`BalanceTests.Report(montagem, lutas)` devolve a tabela. Os testes falham se uma classe sair de 40% a 60% de média ou um confronto passar de 30% a 70%, em qualquer montagem, e se a classe com um tipo de arma fixo sair de 40% a 60%.
