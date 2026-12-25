# Mundo online

Um reino só, simulado no servidor. O navegador desenha; quem decide é a API.

| Arquivo | O que faz |
|---|---|
| `World/WorldData.cs` | números do jogo: técnicas, monstros, acampamentos, itens, missões |
| `World/Character.cs` | personagem que vale (nível, ouro, mochila) e a leitura segura do que foi gravado |
| `World/Zone.cs` | a simulação: C# puro, sem rede, banco ou relógio. É o que os testes exercitam |
| `World/Zone.Growth.cs` | técnicas que evoluem, efeitos e combos, forja, montaria, contratos |
| `World/Zone.Events.cs` | fases dos chefes, Cripta (cópia só do grupo) e invasão |
| `World/Zone.Social.cs` | grupo, troca, mercado, correio, clã e ranking |
| `World/Zone.Story.cs` | escolhas da história, votos da cidade, amigos e recados |
| `World/Zone.Arena.cs` | duelos e times até 3, pontuação do mês |
| `World/Zone.Furnace.cs` | Fornalha Profunda, a masmorra de combinação |
| `World/Zone.Craft.cs` | coleta, oficina e chefe mundial |
| `World/Walls.cs` + `Walls.g.cs` | onde não dá para andar, e a busca de caminho dos monstros |
| `World/WorldService.cs` | laço de 10 passos/s, sessões, envio das fotos e a gravação separada do laço |
| `World/WorldHub.cs` | porta SignalR `/hubs/world` (exige o JWT do login) |
| `World/WorldStoreEf.cs` | tabela `Characters` (chave: conta + classe) |

## Regras que não podem ser quebradas
1. Nada dentro de `Zone` espera banco ou rede. O laço deixa uma foto no `CharacterSaver` e segue.
2. O cliente nunca informa dano, ouro, item ou vida. Ele informa a técnica e os alvos; o servidor confere recarga, mana, distância e quantidade de acertos.
3. Uma sessão por conta: a nova só carrega depois que a antiga saiu e foi guardada (sem isso, duas abas duplicam itens).
4. Toda fila tem teto (pedidos: 4096; eventos por jogador: 400; fotos atrasadas são puladas).
5. Troca, compra e venda mudam os dois lados no mesmo passo da simulação e são gravadas **na mesma transação**. Nunca grave só um dos dois.
6. Mercado, clãs, ranking e correio ficam num documento da conta 0 (`_reino`). O mundo só abre depois de lê-lo; se ele não carregar, ninguém entra (melhor que abrir vazio e gravar por cima).
7. Quem está em outra cópia (`Inst`) não vê, não acerta e não troca com quem está fora.
8. O mundo do jogo nasce de uma semente fixa (`WORLD_SEED`). Tudo que põe construção no mapa roda dentro de `seeded(...)`; sorteio fora dele faz cada jogador ver um lugar diferente.
9. Mudou uma construção de lugar? Rode `node tools/smoke.mjs --walls` e publique o `Walls.g.cs` novo. O smoke normal acusa quando os dois não batem.
10. Na arena cada jogador tem um "corpo" (`Mob.Body`). Todo dano nele passa por `Duel`, que nivela por porcentagem de vida. Nunca aplique dano direto em `Player.Hp` fora de `Duel` e `Wound`.
11. As escolhas da história são um voto por conta, guardado em `Docs.City`. Efeito de escolha sempre passa por `City(chave)`; nunca grave o efeito no personagem.
12. `BalanceTests` simula as classes na arena. Se cair, ajuste `Data.ArenaK`, não o dano fora da arena.

13. **Técnica abre por nível, e quem confere é o servidor** (`Data.OpenLv`, `Data.Open`). Herói antigo que já tinha usado a técnica (`Uses`) continua com ela.
14. **Forma mestre** (`Data.Masters`): vem sozinha no nível 4 da técnica, para quem escolheu um caminho. Toda técnica, menos os golpes básicos, tem dois caminhos e uma forma mestre.
15. **Defesa e reforço treinam quando usados em luta** (8 s depois de bater ou apanhar). Antes só acerto contava, e Muralha e Olho de Águia nunca saíam do nível 1.
16. **Provocação** (`Mob.TauntBy`) muda o alvo do monstro por 6 s, mas fica fora de `Threat`: provocar sem lutar não dá recompensa.

## Comandos do cliente (`Act`)
`dodge`, `mount 1|0`, `path técnica a|b`, `forge item`, `bounty`, `party invite|accept|leave|kick`, `trade ask|accept|offer|ok|cancel`, `market list|sell|buy|cancel`, `clan create|invite|accept|leave|info`, `crypt enter cripta|fornalha`, `crypt leave`, `arena queue|ask|accept|leave`, `choose escolha a|b`, `friend ask|accept|remove|list`, `gather ponto`, `craft receita`, `who`, `rank`. O teste `online.test.mjs` confere que todo comando usado nos painéis existe no servidor.

## Agenda
A invasão de Valdória começa aos minutos 0 e 30 de cada hora, se houver alguém no reino. São 3 ondas; o portão tem 100 pontos. O chefe mundial vem aos minutos 15 e 45 e fica até 15 minutos.

## Táticas, mecânicas e resumo (v66)
As regras estão em `docs/COMBATE.md`. O navegador só desenha: posição do salto, acerto do tiro, cura, escudo e anel são decididos em `Zone.Tactics.cs`. A velocidade do herói é medida pelo servidor a partir das posições, nunca informada pelo cliente. Eventos novos: `leap`, `shot`, `mcast`, `mheal`, `mcut`, `break`, `mech`, `ring`, `fight`. Teto de 160 tiros no ar.

## Aparar, combos, caçada, encantamento e marcação (v67)
Regras em `docs/COMBATE.md`. Pedidos novos (`Act`): `parry`, `ping tipo x z monstro`, `enchant item posição`, `recycle item`. Eventos: `parry`, `riposte`, `chain`, `final`, `ping`, `hunt`, `enchant`. A marcação vai só para o grupo, no máximo uma a cada 0,8 s. O encantamento acompanha o item na troca, no mercado e no correio.

## Limites conhecidos
- Um processo só: duas instâncias da API seriam dois mundos diferentes. Não aumente o número de instâncias.
- Monstros contornam construções, morros e o lago (grade de 1,5 m), mas não árvores nem ladeiras. Golpe de jogador também para na parede, menos o que cai do céu (`Data.FromAbove`).
- O alvo de cada golpe é proposto pelo cliente. Dá para mentir a mira, mas não o dano, o ritmo nem o alcance.
- No plano grátis do Render o serviço dorme sem jogadores; o primeiro a entrar espera cerca de 1 minuto.
- Medido na bancada: 40 robôs lutando = 16% de um núcleo, 7 KB/s por jogador (v65 na mesma máquina e no mesmo dia: 17% ou mais).

## v68 · Picos Gelados (níveis 16 a 20)

Dados em `World/WorldData.Frost.cs`, regras em `World/Zone.Frost.cs`.

- **Posto da Geada** (−521, −407), dentro do castelo em ruínas: segunda área segura (raio 16). `Act travel picos|cidade` só funciona de um lugar seguro, no nível 14 ou mais, fora de luta. Quem cai nos Picos renasce no posto.
- **Acampamentos**: necromantes (16), trolls (18), gárgulas (19) e **Glacius** (20), que usa a mecânica do abrigo. As espécies e peças novas entram nas tabelas de sempre; por isso são **propriedades** (`=>`) e não campos: a ordem de criação entre arquivos de uma classe parcial não é garantida.
- **Capítulo 4** entra no fim de `Data.Quests`: quem já tinha terminado a história recebe a missão nova sozinho.
- **Lendários** (`Data.Legends`): lidos do equipamento em `LegendFor`; o eco é um golpe a mais na janela, com a fração `Echo`. Na arena não valem.
- **Missão de classe** (`Data.Trials`, `Character.Trial/TrialN`), **segredos** (`Character.Secrets`, conferidos a cada meio segundo pela posição do servidor), **títulos** (`Data.Titles`: cada um é uma pergunta sobre o personagem, conferida ao usar e ao mostrar) e **gestos** (`Act gest n`, um a cada 1,5 s, só para quem está perto).

## v69 · Procurar grupo, facções, baú e saúde

Dados em `World/WorldData.Life.cs`, regras em `World/Zone.Life.cs`, painel em `World/Health.cs`.

- **Procurar grupo** (`Act find join|enter|leave|list`): quem procura já aceitou, então dois que querem a mesma coisa viram grupo na hora. Prefere quem traz classe que falta; diferença máxima de 6 níveis; só o líder procura; grupos inteiros se juntam se couberem em 4. O pedido some se a pessoa sai, entra em masmorra, enche o grupo ou passa de 30 minutos.
- **Facções** (`Act fac pledge|task|buy|info`): respeito vem de caçar os inimigos de cada uma (em dobro na facção jurada; monstro 7 níveis abaixo não conta). A bênção vale só na jurada e **não vale na arena**. A semana vira na segunda (UTC); a facção com mais pontos dá +10% de experiência em combate na semana seguinte.
- **Baú da conta** (`Act bank open|put|take|gold|grow`): mora na tabela `Characters`, linha `_bau`, e vai para o banco **na mesma transação** do herói, então nada some nem se copia. Só há uma sessão por conta. JSON quebrado estoura de propósito: abrir vazio apagaria o que estava guardado.
- **Saúde** (`GET /api/admin/health`, só com `role=admin`): um resumo por minuto das últimas 3 horas, só na memória. Dos erros guarda o lugar e o tipo, nunca a mensagem, que pode trazer endereço do banco. A rota pública `/health` continua sem números.

## v71
- **X1:** `WorldData.Duel.cs`; estudo em `docs/BALANCO-X1.md`.
- **Conjuntos, montarias, conquistas, bênçãos:** dados em `WorldData.Deeds.cs`. Bônus de conjunto passa por `Character.SetB` e, em luta, por `Zone.SetV`, que zera na arena.
- **Acontecimentos do mapa:** `Zone.Rift.cs`. Um por vez, 7 min depois do último, nunca junto de invasão ou do Titã. Só paga quem participou.
- **Abismo:** `Zone.Abyss.cs`. Usa a cripta (`Run.Kind = "abismo"`). Placar em `WorldDocs.Abyss`, vira na segunda-feira (UTC). Monstros de lá rendem 35%: o prêmio está nos andares.
- **Começo guiado:** `src/online/guide.js`, só no navegador (`reino-guia` no aparelho).
