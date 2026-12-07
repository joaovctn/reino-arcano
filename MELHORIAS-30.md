# Reino Arcano — 30 novas melhorias (auditoria completa)

Auditoria feita em 2026-12-07 sobre o código atual de `codigo/src` (~17 mil linhas, 130+ arquivos),
já com as 17 correções do `REVIEW.md` aplicadas e as 5 melhorias recentes (qualidade automática
de gráficos, tutorial de gestos ampliado, magias simplificadas no modo sem câmera, terceira pessoa
no modo sem câmera e inimigos mais desafiadores). **Nada disso se repete nesta lista.**

Validação nesta auditoria: `npm run check` ✅ (imports ok) · `npm test` ✅ 32/32 ·
`npm run build` ✅ (dist/index.html de 717 KB). O teste de fumaça do Playwright não roda neste
ambiente (limitação já conhecida; roda no CI e na máquina do João).

Ordenado por impacto para o jogador. Esforço: **P** = pequeno, **M** = médio, **G** = grande.

---

## 1. Reconexão e reentrada no cooperativo
- **Categoria:** Correção · **Esforço:** G
- **Por quê:** se a conexão do hóspede cai no meio da partida, ela simplesmente acaba: em
  `net/rtc.js` o `onclose` do canal só marca a conexão como fechada e em `net/coop.js` não existe
  caminho de reentrada na sala em andamento. Cair por 5 segundos de Wi-Fi não devia custar a
  partida inteira — o host pode guardar o estado e ressincronizar quem voltar dentro de ~60 s.

## 2. Remapeamento de teclas e botões do controle
- **Categoria:** Nova funcionalidade / UX · **Esforço:** M
- **Por quê:** todas as ligações são fixas no código: as magias nos números 1–9 em `player.js`
  (mapa `Digit1`–`Digit9`) e os botões do controle fixos em `ui/access.js`. Quem joga no teclado
  com outra disposição, no controle ou com mobilidade reduzida não consegue adaptar nada hoje.

## 3. Detecção de conflito entre o save da nuvem e o local
- **Categoria:** Correção · **Esforço:** M
- **Por quê:** em `meta/account.js`, o `cloudSave()` faz um PUT direto com o progresso local,
  sem comparar datas nem versões. Jogar no PC e depois no celular (ou vice-versa) sobrescreve o
  progresso mais novo em silêncio. Guardar um carimbo de atualização e, em caso de conflito,
  perguntar qual progresso vale é o que protege anos de evolução do jogador.

## 4. Cooperativo para 3 e 4 jogadores
- **Categoria:** Nova funcionalidade · **Esforço:** G
- **Por quê:** o coop hoje é estruturalmente para dois: `net/coop.js` guarda uma única conexão
  (`coop.conn`) e um único avatar remoto. Batalha em trio/quarteto é o pedido mais natural de
  quem já joga em dupla — e o modo batalha com ondas servidoras já tem a base pronta.

## 5. Tradução para o inglês completa, com teste de completude
- **Categoria:** Correção · **Esforço:** M
- **Por quê:** o inglês funciona por dicionário (`ui/i18n.js` + `ui/i18n_en2.js`, ~300 verbetes) e
  tudo que não está no dicionário aparece em português no meio da partida em inglês. Completar os
  verbetes que faltam e criar um teste que liste textos da interface sem tradução impede a
  regressão a cada texto novo — é pré-requisito para o público de fora.

## 6. Comunicação rápida no cooperativo: ping no mundo e emotes
- **Categoria:** Nova funcionalidade · **Esforço:** M
- **Por quê:** no coop não há nenhum canal de comunicação: nem chat, nem marcação de posição,
  nem emotes (`net/coop.js` só troca posição, dano e estado). Um toque para marcar "aqui!" no
  mundo e meia dúzia de emotes rápidos resolvem a coordenação sem precisar de chamada externa.

## 7. Mutadores de batalha escolhíveis
- **Categoria:** Conteúdo de jogo · **Esforço:** M
- **Por quê:** antes da batalha, o jogador poderia ligar 1–3 mutadores (ex.: inimigos velozes,
  mana dobrada, noite eterna, chão de gelo) em troca de bônus de cristais. O `enemies/director.js`
  já ajusta o ritmo por baixo dos panos; mutadores visíveis e escolhidos dão rejogabilidade
  quase de graça sobre as ondas que já existem.

## 8. Arena de treino de combate
- **Categoria:** Nova funcionalidade · **Esforço:** M
- **Por quê:** o treino que existe (`ui/trainer.js`) é só de gestos. Não há onde testar uma
  magia nova, uma variante do Grimório ou uma magia forjada contra um alvo com vida conhecida,
  com mana infinita e medidor de dano por segundo. É onde o jogador aprende o combate de verdade
  sem perder partida.

## 9. Descida infinita da masmorra
- **Categoria:** Conteúdo de jogo · **Esforço:** M
- **Por quê:** a masmorra (`world/dungeon.js`, `world/dungeon2.js`) é uma visita por vez: entra,
  resolve o andar, sai pelo portal. Um modo de descida sem fim — andar após andar, cada um mais
  difícil e com recompensa maior, registrando a maior profundidade — transforma o gerador
  procedural que já existe em conteúdo infinito para o fim de jogo.

## 10. Pausa automática ao trocar de aba ou de aplicativo
- **Categoria:** Correção / UX · **Esforço:** P
- **Por quê:** não há nenhum tratamento de `visibilitychange` no código. A perda de contexto
  WebGL já pausa e avisa (tratada em `main.js`), mas trocar de aba/app depende do navegador
  congelar o `requestAnimationFrame` — e os canais de rede do coop continuam vivos nesse meio
  tempo. Pausar explicitamente ao esconder a página é comportamento esperado de qualquer jogo.

## 11. Placar semanal e "sua posição" no ranking
- **Categoria:** Nova funcionalidade · **Esforço:** M
- **Por quê:** o placar (`meta/leaderboard.js`) mostra o topo geral por modo. Sem um placar da
  semana, quem começa agora nunca aparece; e sem destacar a própria posição, o jogador não sabe
  quanto falta para o próximo rival. Precisa de apoio na API (filtro por período e posição do
  jogador), mas o cliente já tem a sessão e o envio prontos.

## 12. Legendas de som expandidas
- **Categoria:** Acessibilidade · **Esforço:** P
- **Por quê:** o sistema de legendas (`ui/access.js`) cobre só 4 sons (rugido, trovão, explosão
  e desabamento). Os avisos sonoros mais importantes da partida — chefe chegando, objetivo
  concluído, vida baixa, nêmesis por perto — continuam só no ouvido. Ampliar a tabela de
  legendas é barato e muda o jogo para quem joga sem som ou com perda auditiva.

## 13. Símbolos por elemento, além da cor
- **Categoria:** Acessibilidade · **Esforço:** P
- **Por quê:** fraqueza e resistência dos inimigos são comunicadas por cor (elemento do dano,
  barra de vida azulada quando congelado etc.). Os filtros para daltonismo corrigem a tela, mas
  um símbolo próprio por elemento (em `magic/elements.js`, no bestiário e nos números de dano)
  comunica a mesma informação sem depender de cor nenhuma.

## 14. Escala da interface e dos botões de toque ajustável
- **Categoria:** Acessibilidade / UX · **Esforço:** M
- **Por quê:** a única ajuda visual hoje é o modo "textos maiores" (liga/desliga). No celular,
  os botões de toque (`ui/touch.js`) têm tamanho e posição fixos — mão grande, mão pequena e
  telas diferentes sofrem igual. Um controle de escala da interface e dos botões (com
  reposicionamento simples) resolve conforto e acessibilidade de uma vez.

## 15. Respeitar o `prefers-reduced-motion` do sistema
- **Categoria:** Acessibilidade · **Esforço:** P
- **Por quê:** o modo calmo (menos flashes e tremor) existe em `ui/access.js`, mas só liga se a
  pessoa achar a opção. Quem já configurou "reduzir movimento" no celular/sistema espera que os
  aplicativos respeitem: ligar o modo calmo automaticamente na primeira abertura, nesse caso,
  é o padrão correto.

## 16. Limite de FPS opcional (modo economia de bateria)
- **Categoria:** Performance · **Esforço:** P
- **Por quê:** o laço principal (`main.js`) roda sempre no máximo do aparelho. Num notebook ou
  celular, travar em 30 FPS por opção corta consumo de bateria e calor em sessões longas de
  modo livre — hoje a única alternativa é baixar a qualidade gráfica, que muda a cara do jogo.

## 17. Hospedar PeerJS, SignalR e Rapier junto do jogo
- **Categoria:** Performance / confiabilidade · **Esforço:** P
- **Por quê:** o MediaPipe já foi trazido para dentro do projeto, mas `public/sw.js` ainda busca
  PeerJS (unpkg), SignalR (unpkg) e Rapier (jsDelivr) de CDNs de terceiros na primeira vez. Se
  um CDN falha ou muda, coop e física quebram sem o jogo ter mudado nada — e o modo offline
  fica furado justamente nessas peças.

## 18. Suíte de testes dos sistemas puros (além dos gestos)
- **Categoria:** Correção / qualidade · **Esforço:** M
- **Por quê:** os 32 testes atuais cobrem gestos, runas e o laço de quadros — e nada de regras
  de jogo. Sistemas puros e testáveis como a Forja (`magic/forge.js`), as reações entre
  elementos (`magic/elements.js`), o save (`core/store.js`), as sementes de diário/missões
  (`meta/daily.js`, `meta/quests.js`) e o sorteio de equipamento (`meta/gear.js`) merecem a
  mesma rede de segurança antes de qualquer port para Unity.

## 19. Cache das texturas procedurais entre sessões
- **Categoria:** Performance · **Esforço:** M
- **Por quê:** todas as texturas são geradas por código a cada abertura (`core/textures.js`),
  sem nenhum cache. Guardar o resultado (Cache API/IndexedDB, com a versão do jogo como chave)
  encurta a segunda abertura em diante — principalmente no celular, onde a geração disputa CPU
  com a geração do terreno.

## 20. Bússola no topo da tela com marcadores de objetivo
- **Categoria:** UX · **Esforço:** P
- **Por quê:** orientação hoje é minimapa + mapa grande (`ui/bigmap.js`). Uma faixa de bússola
  com a direção do objetivo, do chefe e do amigo no coop — no estilo dos RPGs de mundo aberto —
  deixa o jogador orientado sem abrir tela nenhuma, e combina com o indicador de direção de
  dano que já existe no HUD.

## 21. Relatório completo da partida na tela de resultados
- **Categoria:** Polimento / UX · **Esforço:** P
- **Por quê:** `meta/matchstats.js` já coleta lançamentos por magia, dano, combo máximo e
  dano sofrido, mas a tela de fim de partida mostra só um resumo (e a magia favorita, via
  `topSpell`). Mostrar dano por magia, tempo por onda e maior sequência de acertos dá ao
  jogador o espelho que falta para melhorar — os dados já estão lá, é só apresentar.

## 22. Modo foto completo: câmera livre e HUD oculto
- **Categoria:** Polimento · **Esforço:** M
- **Por quê:** `ui/photo.js` hoje tira a foto do quadro como está, com marca d'água. Um modo
  foto de verdade — pausar a ação, esconder a interface, mover a câmera ao redor do mago —
  transforma os melhores momentos (que o jogo já detecta em `ui/highlights.js`) em imagens que
  o jogador realmente compartilha.

## 23. Sons de passos por superfície e poeira ao correr/aterrissar
- **Categoria:** Polimento / juice · **Esforço:** M
- **Por quê:** não existe nenhum som de passos no jogo (o áudio é todo procedural em
  `core/audio.js`, então passos em grama, pedra, neve e madeira são geráveis sem arquivos). Som
  de passo + poeira do terreno ao correr e ao pousar do pulo dão "peso" ao personagem — é o
  tipo de retorno que se sente o tempo todo, em todo modo.

## 24. Sombras das nuvens sobre o terreno
- **Categoria:** Gráficos / visuais · **Esforço:** M
- **Por quê:** as nuvens existem no céu (`world/life.js`), mas o chão não sabe disso. Projetar
  manchas suaves e lentas de sombra de nuvem sobre o terreno (um ruído que se move no shader do
  chão, em `world/mapdata.js`/`core/engine.js`) é um dos truques mais baratos para um mundo
  aberto parecer vivo e grande.

## 25. Pegadas e respingos no chão
- **Categoria:** Gráficos / polimento · **Esforço:** M
- **Por quê:** o jogo já sabe onde é neve, lama e água rasa (o clima visível de
  `fx/weathervis.js` põe poças e neve nos telhados). Marcas temporárias de pegadas nesses
  terrenos — e respingo ao atravessar água rasa — vendem a presença física do mago e dos
  inimigos no mundo, com decalques simples e vida curta.

## 26. Tema de alto contraste para a interface
- **Categoria:** Acessibilidade · **Esforço:** P
- **Por quê:** barras, números de dano e textos do HUD (`ui/hud.js`, `style.css`) foram
  desenhados para o visual padrão; em cenas muito claras (neve, meio-dia) a leitura sofre. Um
  tema de alto contraste opcional (fundos mais escuros, contornos mais fortes) é CSS e resolve
  sem tocar na lógica.

## 27. Inverter eixo Y e sensibilidade separada por método de mira
- **Categoria:** Acessibilidade / UX · **Esforço:** P
- **Por quê:** as configurações têm sensibilidade geral e do mouse, mas não há inversão do eixo
  Y em nenhum método (mouse, toque, controle ou gesto). Quem joga com Y invertido em outros
  jogos estranha na hora; e a mira por gesto tem velocidade própria, que merece sensibilidade
  separada das demais.

## 28. Nova região: Costa Vulcânica
- **Categoria:** Conteúdo de jogo · **Esforço:** G
- **Por quê:** o mapa tem três regiões com chefe próprio (`world/regions.js`: Picos Gelados,
  Pântano Sombrio, Floresta Antiga). Uma quarta região — costa vulcânica, com chão de basalto,
  gêiseres que viram regra de combate e um chefe de fogo — reaproveita todo o sistema de
  regiões e dá motivo para revisitar o modo livre inteiro.

## 29. Nova escola de magia: Terra
- **Categoria:** Conteúdo de jogo · **Esforço:** G
- **Por quê:** as magias atuais cobrem fogo, gelo, raio, água e utilidades; terra aparece só em
  efeitos pontuais (terremoto, raízes, golem). Uma escola de Terra com 2–3 magias próprias —
  com gestos novos, reações no sistema de elementos (`magic/elements.js`) e variantes no
  Grimório — mexe com combate, progressão e bestiário de uma vez.

## 30. Eventos sazonais por data
- **Categoria:** Conteúdo de jogo · **Esforço:** M
- **Por quê:** o jogo já tem eventos surpresa (`world/events.js`), Lua de Sangue
  (`world/bloodmoon.js`) e desafios com a data como semente (`meta/daily.js`, `meta/quests.js`).
  Amarrar semanas temáticas ao calendário real (vila decorada, evento garantido, recompensa
  cosmética da estação) dá ao jogador um motivo para voltar toda estação — sem publicar nada,
  só conteúdo dentro do jogo.
