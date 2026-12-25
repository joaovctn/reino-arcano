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
