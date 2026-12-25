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

O conjunto completo do nível multiplica o dano por 2 no começo e por 3 a 4 do nível 20 em diante, então quem se equipa fica entre 1,5 e 4 s. O arqueiro e o necromante são os mais rápidos contra um alvo; o guerreiro e o mago, contra grupo.

Em luta simulada contra **3** monstros do nível, atacando de verdade, sem equipamento: 2 a 7 s no nível 1, 3 a 8 s no 10, 2 a 11 s no 20, 8 a 19 s no 38. Com conjunto completo do nível, quase tudo entre 1 e 6 s.

Chefes de mundo, com equipamento do nível: 12 a 75 s. Na v64, vida dividida pelo dano medido dava de 5 a 22 s, e o chefe ainda ficava travado a cada golpe.

O robô que mede recua dos monstros e não usa poção nem rolamento. Serve para comparar classes, não para prever uma pessoa jogando.
