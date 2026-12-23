# Mundo online

Um reino só, simulado no servidor. O navegador desenha; quem decide é a API.

| Arquivo | O que faz |
|---|---|
| `World/WorldData.cs` | números do jogo: técnicas, monstros, acampamentos, itens, missões |
| `World/Character.cs` | personagem que vale (nível, ouro, mochila) e a leitura segura do que foi gravado |
| `World/Zone.cs` | a simulação: C# puro, sem rede, banco ou relógio. É o que os testes exercitam |
| `World/WorldService.cs` | laço de 10 passos/s, sessões, envio das fotos e a gravação separada do laço |
| `World/WorldHub.cs` | porta SignalR `/hubs/world` (exige o JWT do login) |
| `World/WorldStoreEf.cs` | tabela `Characters` (chave: conta + classe) |

## Regras que não podem ser quebradas
1. Nada dentro de `Zone` espera banco ou rede. O laço deixa uma foto no `CharacterSaver` e segue.
2. O cliente nunca informa dano, ouro, item ou vida. Ele informa a técnica e os alvos; o servidor confere recarga, mana, distância e quantidade de acertos.
3. Uma sessão por conta: a nova só carrega depois que a antiga saiu e foi guardada (sem isso, duas abas duplicam itens).
4. Toda fila tem teto (pedidos: 4096; eventos por jogador: 400; fotos atrasadas são puladas).

## Limites conhecidos
- Um processo só: duas instâncias da API seriam dois mundos diferentes. Não aumente o número de instâncias.
- O servidor não conhece paredes nem relevo: monstros andam em linha reta.
- O alvo de cada golpe é proposto pelo cliente. Dá para mentir a mira, mas não o dano, o ritmo nem o alcance.
- No plano grátis do Render o serviço dorme sem jogadores; o primeiro a entrar espera cerca de 1 minuto.
- Medido na bancada: 40 robôs lutando = 7% de um núcleo, 6 KB/s por jogador.
