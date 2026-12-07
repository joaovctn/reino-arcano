# Revisão em tempo real — Reino Arcano (leva das 30 melhorias + extras)

Revisor em tempo real. Ponto de partida validado: commit remoto `76099645` (main).
Este arquivo é atualizado a cada commit novo do programador. Eu NÃO modifico código —
só registro achados aqui para ele corrigir.

Última atualização: 2026-12-07 ~18:40 -03 — commits revisados até `495e525` (itens 1–29, mira em terceira pessoa, seis correções da revisão, correção do I11 e correções do M21–M26 e do I12).
Validação intermediária: `npm run check` ok, `npm test` 343 passam / 1 falha — o teste de teclas (item 2) está vermelho por causa do item 29 (ver I13).
Em andamento: último item da lista de 30 (item 30, eventos sazonais por data).
Observação: neste commit o programador versionou `MELHORIAS-30.md` e `REVIEW-TEMPO-REAL.md` no repo (antes eram arquivos soltos no clone).

Observação: o item 5 (tradução completa) foi entregue no commit `bce7ee1` e verificado
abaixo — o teste de completude passa (161/161).

## Resumo

- Bloqueantes abertos: 0 (1 encontrado e corrigido)
- Importantes abertos: 1 (I13)
- Menores abertos: 4 (M3, M9, M12, M18)

## Achados abertos

### I13 — IMPORTANTE — d795c43 — item 29 deixou a suíte vermelha: o teste de teclas espera 9 magias, agora são 10
O `DEFAULT_KEYS` ganhou o Pilar no `Digit0`, mas o teste `DEFAULT_KEYS cobre as 9
magias de tecla (1–9)` (`tests/keybinds.test.mjs:8`) ainda espera exatamente as 9
antigas — `npm test`: 343 passam / 1 falha. Correção: atualizar o teste para as
10 magias (1–9 + 0) e conferir o `pillar: 'Digit0'`. (O teste de Terra do item 29
já confere o `Digit0` — só o teste de teclas ficou para trás.)

### M18 — 767a461 — publicar sem copiar `libs/` para a raiz anula o item 17 em produção
O código está certo (local primeiro, CDN como fallback; o build copia `public/libs/`
para `dist/libs/`). Mas o site publicado serve a raiz do repo, e na raiz hoje NÃO há
`libs/` — só `mediapipe/` (que o publish anterior copiou). Se o próximo publish copiar
só o `index.html` (e o `sw.js`), o `./libs/...` dá 404 e tudo volta a depender do CDN
— o jogo continua funcionando, mas offline o coop e a física quebram do mesmo jeito
de antes. Correção: incluir `libs/` no passo de publish (como foi feito com o
`mediapipe/` no commit `ff1d9f5`).




### M12 — residual de M8 — `lastRemote` pode ficar obsoleto
`remoteTarget.hit()` usa `lastRemote ?? nearestPeer()`. Se `hit()` for chamado sem
leitura prévia de `x`/`z` no mesmo tick (ex.: outro inimigo leu o alvo antes), o dano
pode ir para o peer errado. Baixo risco, pois a IA normalmente lê `x`/`z` antes de
atacar — só vale um olhar se o fluxo de dano mudar.

### M3 — d7d95ff — meta/saveconflict.js — decisão confia no relógio do aparelho
`decideSync` compara `Date.now()` de aparelhos diferentes; relógio adiantado/atrasado
pode escolher o lado errado como "mais recente". Aceitável para um save de jogo, mas
vale considerar carimbo do servidor ou contador monotônico de revisão.

### M9 — geral — testes de fiação por `includes` de string são frágeis
Os testes novos misturam testes reais das funções puras (bons) com checagem de trecho
de código por string (quebra com refatoração sem quebrar comportamento). Não é defeito,
mas vale migrar a fiação crítica para testes de comportamento quando der.

### M13 — d2f8c86 — `rayAt` ainda aloca por quadro — ENCERRADO (resíduo aceitável)
O M10 foi bem corrigido (temporários de módulo, sem aliasing perigoso: `toScreen` devolve
só números). **Corrigido em parte em `78b93df` e verificado:** o `Vector2` do NDC agora
é reutilizado (módulo). O clone do raio fica — e com razão: devolver `ray.ray` direto
quebraria o `slash()` (magic/spells.js), que segura dois raios ao mesmo tempo (A e B)
e usa os dois depois; o segundo `rayAt` sobrescreveria o primeiro e o plano do corte
viraria zero. Restam ~2 alocações pequenas por quadro (`ray.clone()` + o vetor do
`groundHit`), aceitável — não vale refatorar o slash para zerar isso.

### M10 — a4ed910 — aim.js `updateAim` — algumas alocações por quadro de volta
**Corrigido em `d2f8c86` e verificado** (ver M13 para o resíduo do `rayAt`).

## Corrigidos e verificados (commit 8df5e7b — "Correção de revisão em tempo real")

O programador leu este arquivo e corrigiu no commit `8df5e7b`. Verifiquei cada correção
no diff; todas estão corretas. `npm test`: 139/139 passando após as correções.

- **B1 (bloqueante)**: `addRelayPeer(peers, d.from)` em `net/coop.js` — o repasse de
  3º/4º jogador chamava a função sem o Map e o `try/catch` do `onData` descartava a
  mensagem; hóspedes nunca viam os outros hóspedes.
- **I1**: janela de reentrada só começa no primeiro `close` (`if (!coop.rejoining)`),
  e o `close` da conexão antiga nem chega ao handler (`if (!peers.has(peer.key)) return`
  após o `peers.clear()` do `dropConn`). Backoff 4/8/15 s e janela de 60 s agora valem.
- **I2**: `tryRejoin` reagenda quando ocupado; o timeout de 15 s do join também libera
  `rejoinBusy` e reagenda.
- **I3**: captura de tecla morre se `setov` fechar (keydown e `pollPad` checam).
- **I4**: lista `RESERVED` com WASD, setas, Espaço, Shift, E, F, T, Q, Z, H, J, C, V,
  B, N, G, R, Tab, Enter — com aviso "tecla reservada". (Resta M11: `KeyY`.)
- **I5**: botão do controle troca como as teclas (`settings.pad[other] = padButton(id)`).
- **I6**: host ignora `d.from` (`coop.host ? peer : ...`); repasse só com `peer?.id`.
- **I7**: throttle de 1 ping/s no envio, teto de 5 pings, 1 ping/s por remetente.
- **M1/M2/M4/M5/M6/M8**: segundos restantes na tela; "data desconhecida"; nuvem aceita
  JSON já parseado; próprio emote aparece (cabeça em 3ª pessoa, banner em 1ª);
  `coopbar` com cache; `lastRemote` no dano remoto.
- **Item 7 (mutadores) verificado**: o fluxo coop que faltava no `c6c7ce4` (`chooseCoopMode`
  com lista, `coop.mutators`, validação com `validMutators` no hóspede) entrou no `8df5e7b`.
  `mods.manaRegen *= 2` não acumula entre partidas (`resetMods()` no `prepare()` zera
  antes de `applyMutators`); `stats.maxHp = 60` do vidro também é resetado no `prepare()`.
  Bônus de cristais conferido: `earn(score, floor(score/120 * 0,25 * n))` = +25% por mutador.

## Correções do commit 6b953b4 (verificadas)

- **I8**: `clearMutators()` nos três fins de batalha (limite de ondas em `enemies/battle.js`,
  fim de missão em `meta/missions.js`, amanhecer da sobrevivência em `main.js`) e o bloco
  do frio em `updateDirector` agora exige `battle.on` — defesa em dobro.
- **M11**: `KeyY` entrou no `RESERVED` (`ui/keybinds.js`).

## Correções do commit f6fbcf5 (verificadas)

- **I10**: a regra fixa `#bars{bottom:80px...}` foi removida — conferi no arquivo: só
  restam três regras `#bars{` (base escalada na linha 12, ≤560 px com `118px × toque`,
  561–900 px com `112px × toque`). As contas fecham em todas as faixas (≤560 px em
  1,5×: barras a 177 px, magias a 138 px; >900 px em 1,5×: barras a 114 px, 1 linha
  a 78 px). O teste novo lê a regra efetiva (última `#bars` fora de `@media`) e
  proíbe a volta da regra fixa — o M9 não se repete aqui.
- **M20**: lembrete no código (`textures.js`): ao mudar o desenho de uma textura,
  subir a VERSION junto. É um lembrete, não uma trava automática — aceito como
  correção de um item menor.

## Correções do commit ae36a7f (verificadas)

- **M16**: `topWeekly` calcula o `mine` na lista semanal inteira (até 50) antes do
  `slice(0, 10)` — nos dois caminhos (online e local). Teste novo: #11 na semana
  aparece com `{ rank: 11, score: 50 }` e a lista exibida continua com 10. Resíduo:
  abaixo do top 50 semanal a mensagem continua "Você ainda não pontuou esta semana"
  (o doc promete "fora do top 50", mas o código não tem essa mensagem) — raro, fica
  como observação, não reabro o item.
- **M17**: media query 561–900 px com `#bars{bottom:calc(112px * var(--touchscale,1))}`.
  Conferi as contas: em 1,5×, 2 linhas chegam a 150 px e as barras ficam a 168 px;
  acima de 900 px não há quebra em 1,5× (precisa de 894 px). A faixa 561–900 px está
  resolvida — mas ver I10: a faixa ≤560 px e a regra base continuam com problema.
- **M19**: os dois valores em inglês atualizados ("could not load PeerJS (neither
  locally nor from unpkg/jsdelivr)", "could not load the SignalR client").

## Correção do commit 78b93df (verificada)

- **M13**: o `Vector2` do NDC do `rayAt` agora é reutilizado (módulo). O clone do raio
  fica — e com razão: devolver `ray.ray` direto quebraria o `slash()` (magic/spells.js),
  que segura dois raios ao mesmo tempo (A e B). Restam ~2 alocações pequenas por quadro,
  aceitável — item encerrado.

## Correções do commit 37a5a7a (verificadas)

- **I9**: o temporizador de 2 s agora é armado na morte (`else arenaRespawnT = 2`) e só
  então conta; se o nascimento falhar, tenta de novo em 2 s (`arenaRespawnT =
  arenaDummy ? 0 : 2`). Trace conferido: com o alvo vivo o `else` roda; na morte o
  primeiro quadro arma 2 s; os seguintes decrementam até renascer.
- **M14**: `onGameOver` agora chama `stopArena()` — morrer na arena para a arena.
- **M15**: `arena.dummyHp = 0` com o alvo morto — a barra mostra 0, não o HP antigo.

## Correção do commit 81c6631 (verificada)

- **I11**: os 10 textos entraram no EN2 (`ui/i18n_en2.js:433-434`) — os 6 flagrados
  pelo teste (`Água`, `Vento`, `Força`, `Lâmina`, `Dano por magia`, `Maior sequência
  de acertos`) mais os 4 que o teste não pegava (`Tempo por onda`, `Outros` →
  `Other`, `Onda ${n} · ${t}`, `🎯 ${n} acertos seguidos`). `npm test`: 298/298
  passando — a suíte voltou ao verde. A segunda parte da mensagem ("nome e número
  em nós separados no `hud.js`") veio no commit seguinte, `22f00d3` (verificado: a
  linha antiga juntava nome e número num só nó de texto, a nova embrulha o nome
  num `<span>` próprio — é isso que deixa o tradutor ao vivo traduzir `🔥 Fogo`).

## Correções do commit a3dd9d7 (verificadas)

- **M21**: botão `📸 Modo foto` na tela de pausa (`index.html`, `#photopause`);
  o handler despausa e entra no modo foto (`hud.js`: `if (S.paused) togglePause();
  enterPhotoMode()`). O `togglePause` ao despausar pede o pointer lock de novo,
  mas o `enterPhotoMode` pausa na sequência e o `updatePlayer` solta o lock —
  sem efeito colateral.
- **M22**: `Modo foto` → `Photo mode` e a frase inteira da `#photobar` no EN2
  (conferi: a chave é idêntica ao texto do `index.html:48`, incluindo o travessão
  e os `·`); a `PT_WORDS` ganhou `modo|girar|rodinha` e a rede mais larga pegou
  4 textos antigos sem tradução, também incluídos — conferi que os 4 existem no
  código (`hand/tracking.js`, `meta/book.js`, `meta/gear.js`, `net/coop.js`).
- **M23**: o `walking` agora exclui `player.ride > 0` (`player.js`) — montado não
  há passo, poeira de corrida nem pegada (a pegada do item 25 usa o mesmo
  gatilho). Resíduo: o pouso do pulo (`wasAir`) ainda dispara poeira + impacto
  montado — aceitável, pois o pulo montado existe e o pouso é do mago; não reabro.

## Correções do commit 778531b (verificadas)

- **M24**: `cloudTime.value = (now / 1000) % 628.32` (`world/terrain.js`) com o
  comentário do período (`2π/0,01 s`). Teste novo: o padrão em t e em t+628,32
  difere menos de 0,01 nos três pontos amostrados (o 628,32 arredonda o 200π
  real — o desvio de fase é ~0,0001 rad, desprezível).
- **M25**: o lado do pé agora é de quem anda — `footSide` no jogador
  (`player.js`) e `e.side` no inimigo (`enemies.js`), passados como argumento
  ao `addStep`; o `createPrints` perdeu o `side` global. Teste novo: o passo
  do inimigo no meio não troca o pé do mago.

## Correção do commit 09e01c2 (verificada)

- **M26**: a frase inteira do rótulo entrou no EN2 (`🖤 Alto contraste (fundos
  escuros, contornos fortes)` → `🖤 High contrast (dark backgrounds, strong
  outlines)`), com teste que confere a frase completa — e a forma curta continua
  lá. `npm test`: 327/327 passando.

## Correção do commit 495e525 (verificada)

- **I12**: a erupção saiu para o módulo puro `world/geyser.js` — as bocas agora
  carregam o `y` do chão (`geyserVents(R, heightAt)`), o `eruptGeyser` recalcula
  a altura mesmo se a boca vier crua (`{x, z}`), e os efeitos em `regions.js`
  (`GEYSER_FX`) embrulham tudo em `V(...)` (`Vector3`, com o `distanceTo` que
  o `vol` precisa). O teste novo (`tests/geyser.test.mjs`, 5 testes) roda a
  erupção de verdade com efeitos falsos: aviso na hora com `y` finito, vapor e
  dano depois do atraso, e nada se o jogo não está rolando. É teste de
  comportamento, não de string — o tipo de teste que teria pegado o I12 na
  origem. O `regions.test.mjs` foi ajustado para a mudança (o `eruptGeyser` e o
  `GEYSER_OFF` saíram do `regions.js`).

## Commits revisados (sem achados novos)

- **a4ed910** (mira em terceira pessoa): retícula, anel e preview usam o mesmo critério do
  lançamento; ordem do laço correta (`sys('mira')` depois de `sys('magias')`, então a
  retícula do feitiço tem prioridade); a troca de `Pular` por `Saltar` no controle foi
  o conserto certo do warning (o `Pular` do botão de pular o tutorial continua traduzido
  como `Skip`). Testes bons, incluindo o fluxo mirar → lançar → acertar.
- **a2ef190** (item 9, descida infinita): sem achados. `build()` remove o grupo antigo
  antes de reconstruir (sem vazamento de mesh ao descer); `earn` devolve os cristais
  (o banner mostra o valor certo); a recompensa do andar normal continua a mesma
  (`4 + 3×andar`); o portal só abre depois do chefe e o aviso aparece uma vez.
  Observação (escolha de design, não bug): o infinito começa no andar mais fundo já
  desbloqueado (`meta.dungeon`), não no andar 1.
- **59b7328** (item 8, arena): ver I9, M14 e M15 acima (corrigidos em `37a5a7a`).
- **bce7ee1** (item 5, tradução completa): sem achados. O teste de completude replica
  fielmente o `translate()` do jogo (mesma busca no dicionário, mesmo prefixo de emoji,
  mesmo laço de RULES — conferido em `ui/i18n.js:131`) e agora passa; ~100 verbetes
  novos no EN2 + 4 regras. O conserto do "Médio" do diagnóstico está certo: o dedo
  agora é "Dedo médio" → "Middle finger", e o "Médio" solto só resta no perfil de
  gráficos (`config.js` LEVELS), que traduz certo como "Medium".
- **7869c8d** (item 10, pausa automática): sem achados. A decisão (`hidden && playing &&
  !paused && !tutorial`) cobre todos os ramos nos testes; `togglePause()` (hud.js:271)
  só é chamado com `!paused`, então o toggle sempre pausa; `S.paused` existe no estado.
  O listener não faz nada ao voltar (`hidden` falso → guarda falsa). Observação: no
  coop a pausa é local, igual ao Esc — o outro jogador continua jogando.
- **2a18a75** (item 11, placar semanal): ver M16 (corrigido em `ae36a7f`). O resto está certo:
  `weekStart` acerta a segunda 00:00 em qualquer dia (testes cobrem seg/quarta/domingo);
  entradas sem data caem fora; `MOBILE` com guarda de `matchMedia`/`navigator` não muda
  nada no navegador e deixa os testes importarem no Node; a limitação do filtro no
  cliente e a colisão de nomes estão documentadas em `api/RANKING-SEMANAL.md`.
- **e4da772** (item 12, legendas de som): sem achados. `relDir` é a fórmula antiga
  extraída sem mudança (testes conferem as 4 direções e as diagonais); `sound.perk` e
  `sound.heal` existem em `core/audio.js`, então o `wrapCaptions` nunca embrulha
  `undefined`; a trava de borda da vida baixa tem histerese 30/35.
- **7bffd3b** (item 13, símbolos por elemento): sem achados. `withKind` restaura o
  `hitKind.k` (try/finally), então fora de magia o símbolo é vazio — sem símbolo
  defasado no dano; o teste garante que todo tipo de dano usado tem símbolo.
- **e4f7fd8** (item 14, escala da interface): ver I10 (corrigido em `f6fbcf5`). O resto
  está certo: clamps com padrão 1 e limites 0,8–1,3 / 0,8–1,5; variáveis CSS
  aplicadas em `applyAccess`; o raio do joystick cresce junto (`60 *
  clampTouchScale`); o `fpsCap: 0` que entrou no `settings` é só o padrão desligado
  do item 16.
- **ecda676** (item 15, prefers-reduced-motion): sem achados. Só aplica na primeira
  abertura (`calm === undefined`) e só se o sistema pedir; quem já escolheu não é
  mexido; o aviso aponta para o interruptor que existe em Configurações.
- **2eef4e4** (item 16, limite de FPS): sem achados. `frameDue` com tolerância de 1 ms;
  o primeiro quadro sempre vence (`last <= 0`); desligado (`cap` 0) não muda nada;
  saves antigos sem `fpsCap` continuam sem limite.
- **767a461** (item 17, bibliotecas locais): 2 achados menores (M18, M19, acima). O resto
  está certo: versões conferidas nos arquivos (peerjs 1.5.5, signalr 8.0.7); o `.wasm`
  do Rapier está ao lado do `.js` e é um binário wasm válido; os três carregadores
  tentam o local antes do CDN; o SW pré-carrega os locais e subiu o cache (v47/libs-2).
- **529d62b** (item 18, suíte de testes): sem achados — refatoração fiel. Conferi cada
  extração contra o código antigo: `dailyRng` idêntico ao inline; `reactionOf` preserva
  a ordem (fogo+frio antes de fogo+molhado) e só vapor/eletrocutado contam `reactions`;
  `SHAPE_DMG` (7/6/4.5/6/8), custo 30, recarga 4000 e teto 3 iguais; `rollItem` consome
  o aleatório na mesma ordem; `pickN` só ganha a guarda de lista esgotada; `dayKey`/
  `weekKey` idênticos. Ninguém importava `ELEMENTS`/`RINGS`/`CLOAKS` do lugar antigo
  (só a Forja e o `gear.js` usam os novos módulos). 40 testes novos, 258/258 passando.
- **5d4c0e3 → 581d9c4** (item 19, cache de texturas; reescrito só no teste do
  `cacheStore`, que agora compara conteúdo do Blob em vez da referência — certo, a
  Cache API devolve um Blob novo): 1 achado menor (M20, acima). O resto está certo:
  top-level await liberado pelo build (`target: es2022`); `texPrime` ignora blob
  inválido por textura; o `openTexStore` apaga só caches `reino-tex-*` antigos (não
  toca o `reino-v47`/`reino-libs-2` do SW); PNG guarda o alfa das texturas
  transparentes; o `toBlob` é assíncrono e não trava o quadro; as 26 texturas têm nome
  (o teste confere a lista).
- **73a15bc** (item 20, bússola): sem achados. Conferi a matemática: `headingDeg`/
  `bearingDeg`/`relAngle` concordam entre si (ex.: yaw π/2 + alvo a −Z dá rel +90° nos
  dois caminhos); a janela ±75° mapeia centro 50% e bordas 0/100%; `lang.cur`, `peers`
  (Map com `avatar`) e `mission.marker` ({x, z}) existem como o código usa; o throttle
  de 250 ms usa o `now` do `updateHud`; a faixa fica dentro do `#hudwrap` (some no
  menu) e os marcadores são constantes (sem injeção de HTML).
- **83d0b4d** (item 21, relatório da partida): 1 achado importante (I11, acima). O resto
  está certo: `match.dmg` agora só é somado dentro de `mDmg` (um só lugar, sem dupla
  contagem); o dano aplicado é calculado antes de subtrair a vida (mesmo valor de
  antes); `waveStart`/`waveEnd` têm guarda (segunda chamada não faz nada; sem onda
  aberta não registra); a sequência só zera com dano real (o retorno do bloqueio vem
  antes do `mHurt`). Observação: a sequência conta 1 por inimigo atingido (um ataque
  em área em 10 inimigos soma 10) — é a definição escrita no comentário do código.
- **388296c** (item 22, modo foto): 2 achados menores (M21, M22, acima). O resto
  está certo: a órbita usa o ângulo certo (a câmera entra atrás do mago, `angle =
  player.yaw`, +Z atrás com yaw 0); o arraste funciona porque o `updatePlayer`
  solta o pointer lock quando o jogo pausa (`player.js:187`) — o `clientX` não fica
  congelado; a roda aproxima/afasta no sentido padrão (baixo = afasta); `S.paused`
  congela o mundo (`dt = 0` em `main.js:468`) mas o quadro continua a renderizar,
  então a foto sai do quadro atual; o `exitPhotoMode` no `showEnd` fecha o modo no
  fim da partida; o zoom respeita os limites (3–14 m) e a altura (0,6–8 m). O
  `#fx` fica fora do `#hudwrap` (a foto o desenha), mas o `updateHud` limpa o
  canvas todo quadro, então não vaza número de dano na foto limpa.
- **23e00cc** (item 23, passos por superfície): 1 achado menor (M23, acima). O resto
  está certo: a ordem de prioridade da superfície (água > madeira > neve > pedra >
  lama > grama) bate com os testes; o `stepTick` guarda o resto da passada
  (`acc -= stride`, não zera) e não conta parado ou no ar; o pouso é detectado antes
  de integrar o pulo (`wasAir` + `jump === 0`); o `dust`/`sparks` recebem os
  argumentos na ordem certa das assinaturas (`dust(p, n, spread, size)`,
  `sparks(p, n, cor, vel, vida)`); o som é 100% procedural (o teste proíbe
  `.mp3`/`.wav`); o passo só custa alguma coisa quando o passo acontece (o
  `surfaceAt` não roda por quadro). 5 testes novos, 298/298 passando.
- **beab5e6** (item 24, sombras das nuvens): 1 achado menor (M24, acima). O resto
  está certo: conferi a fórmula caractere a caractere — JS e GLSL são iguais
  (`sin(x*0.021 + t*0.05) * sin(z*0.017 - t*0.03) + sin((x+z)*0.011 + t*0.02)`,
  `smooth(0.4, 1.1, n)` = `smoothstep`); as contas do commit fecham (mancha ~300 m,
  ~2,4 m/s, teto de 0,35); o uniform é o objeto compartilhado `cloudTime`, então
  não há recompilação de shader; o `if (now != null)` protege a chamada sem
  argumento do `updateTerrain()` na inicialização (`main.js:534`); a sombra entra
  depois da mistura da rocha e antes dos tintes de região (os picos brancos ficam
  um pouco menos escuros — detalhe visual, não bug). Observação: o teste de
  paridade JS/GLSL só confere que os números existem nos dois lados, não os
  operadores — uma troca de sinal passaria (caso do M9).
- **9a3f735** (item 25, pegadas e respingos): 1 achado menor (M25, acima). O resto
  está certo: o `footOffset` usa a direita certa (`(-cos A, sin A)` para frente
  `(sin A, cos A)`, conferido nos dois testes); o mago passa `yaw + Math.PI` porque
  a frente dele é `(-sin yaw, -cos yaw)`, e o inimigo passa o `rotation.y` direto;
  o relógio é o mesmo nos dois lados (`performance.now()` do jogador e o `now` do
  quadro); os tetos (48 pegadas, 24 anéis) descartam as mais antigas; o anel
  cresce e some sem salto (o fator `(1-t)*10` vale 1 em t=0,9); o `InstancedMesh`
  segue o padrão das poças (`frustumCulled = false`, `count` ajustado); a pegada
  some encolhendo porque não há alfa por instância. Observação de ajuste visual:
  a elipse tem 0,72 m de comprimento — cerca de 2,5× um pé real; se quiser
  realismo, vale encolher o `scale` (hoje `.17 × .36`). 5 testes novos, 308/308
  passando.
- **3f0159d** (item 26, alto contraste): 1 achado menor (M26, acima). O resto
  está certo: só CSS sob `body.hicontrast` (o teste proíbe regra fora do bloco,
  então o visual normal não vaza); o interruptor liga a classe no `applyAccess`
  e o `syncSettings` restaura o valor salvo; cobre HUD, barras, magias, botões,
  overlays, legenda, bússola, barra do chefe, mapa, perks, `#photobar` e fim de
  partida. 4 testes novos, 312/312 passando na época.
- **7ba3282** (item 27, inverter Y + sensibilidade por gesto): sem achados. A
  matemática fecha: `gestureAimPoint` mede a partir do centro (o centro não se
  mexe), a sensibilidade escala o desvio e o `inv` espelha só o Y, tudo travado
  na tela; `clampGestureSens` volta 0/ausente para 1 e o teto é 3; saves antigos
  sem `gestureSens`/`invertY` caem no normal. Conferi todos os usos crus de
  `pts[8]`/`pts[9]` que restaram: são desenho do traço/runa, anel do punho,
  brilho da AR, velocidade do gesto, distância das duas mãos e direção do
  `point` — nenhum é mira, então nenhum devia passar pelo `handAim`. Os 4
  métodos de mira passam pelo `yInv`/`handAim` (mouse, toque, controle,
  gesto — incluindo retícula, magias e voz). Os rótulos novos têm entrada
  completa no EN2, e a `PT_WORDS` ganhou `mira|eixo` (que pegou 1 texto antigo,
  `🎯 Mira ligada`). 7 testes novos, 321/321 passando.
- **7897fe4** (item 28, Costa Vulcânica): 1 achado importante (I12, acima). O
  resto está certo: o ponto único `VOLCANO` em `mapdata.js` é usado pela região
  e pelos passos (o shader usa os números literais, como já faziam as outras 3
  regiões); o tipo `efire` existe (`enemies.js:159`, com modelo próprio); o
  chefe `boss` é tingido de brasa igual ao de gelo; o selo foi para `/4` nos
  três lugares (contagem, banner e selo completo) e o livro e o EN2 foram
  atualizados juntos; o temporizador do gêiser só anda dentro da região e com
  o jogo rolando (`S.playing`, `dt` 0 no pause não decrementa); a escolha da
  boca prefere as próximas do jogador (60 m) e o índice sorteado fecha nos
  dois ramos; os cones usam `heightAt` (posição certa — só a erupção ficou sem
  o `y`). 6 testes novos, 327/327 passando — mas todos os do gêiser são por
  string, e foi isso que deixou o I12 passar.
- **d795c43** (item 29, escola de Terra): 1 achado importante (I13, acima). O
  resto está certo: os gestos novos não colidem com os antigos (`rock` exige o
  médio em pé, o que exclui `horns`/`bolt`/`three`; `spikes` exige indicador e
  médio dobrados, o que exclui `shaka` de 1 dedo); o `motionOf('up')` é o
  simétrico do `down`; o MAGMA não conta dano dobrado (o `react` aplica o dano
  da reação uma vez só no ramo, como o VAPOR); a lama atrasa para 45% (`× .45`)
  e o `mudT` nasce zerado no inimigo; os desbloqueios seguem a ordem de nível
  (Pilar 6, Espinhos 8, Meteoro 9, Chuva 10); o `tryCast` só trava na recarga
  e o `castPillar`/`castRockfall` pagam o custo — com a variante ativa só o
  custo da variante é pago (mesmo desenho das outras variantes); a barra de
  magias é flex com quebra de linha, então o 10º slot cabe; o `throwDebris`
  da chuva recebe o `from` certo (ponto logo abaixo do impacto, para os
  pedaços voarem para fora); nomes, descrições, reações e variantes têm
  tradução. Observação: o teste antigo "gelo, terra e arcano não têm reação"
  virou 3 testes de terra e perdeu as asserções de gelo/arcano nulos — cobertura
  menor, sem mudança de comportamento. 8 testes novos de Terra + reações e
  gestos cobertos de verdade; 343 passam / 1 falha (o I13).
