# Code Review — Reino Arcano (cliente JavaScript)

Escopo: `codigo/src/` (~14.100 linhas, 124 arquivos JS). A pasta `codigo/api` (backend C#) ficou fora,
exceto onde o cliente fala com ela (`src/net`, `src/meta/leaderboard.js`, `src/meta/account.js`).
Data do review: 2026-12-07. Nenhuma conversão para Unity foi feita — só o panorama no fim.

**Resumo: 0 achados críticos, 7 importantes, 10 menores.**
Não encontrei nenhum bug confirmado que derrube o jogo em uso normal — o laço principal isola cada
sistema com try/catch (`sys()` em `main.js`), o que contém bem as falhas. Os riscos reais estão no
cooperativo (confiança cega no outro jogador), em duas travadas de desempenho previsíveis e em
alguns estados globais frágeis.

---

## 🔴 Críticos

Nenhum confirmado. Os candidatos a "crítico" que verifiquei e descartei:

- `spawnEnemy` pode retornar `undefined`, mas os usos sem checagem são poucos e o pior caso é um
  chefe que não nasce (ver achado menor nº 8).
- Erros em sistemas individuais não congelam mais o jogo: `main.js` (`sys`, ~linha 356) isola cada
  sistema, desliga por 10 s quem erra 5 vezes e continua desenhando.

---

## 🟠 Importantes

### 1. Cooperativo aceita qualquer mensagem do outro lado, sem validar
- **Onde:** `src/net/coop.js:153` (`onData`), especialmente `:157` (`if (d.hurt) damagePlayer(d.hurt)`)
  e `:158` (`if (d.lost) duelRound(true)`).
- **Problema:** tudo que chega pelo WebRTC é executado como verdade: `{hurt: 99999}` mata o jogador
  na hora (em batalha/duelo), `{lost: 1}` repetido infla o placar do duelo e teleporta o jogador a
  cada 2,5 s, e um snapshot (`d.e`) malformado lança exceção dentro de `applySnapshot` ao
  desestruturar as entradas. No caminho PeerJS o handler é `c.on('data', onData)` direto, sem
  try/catch em volta. Não precisa ser "hacker": basta um cliente modificado ou com bug.
- **Correção:** validar formato e faixa de cada campo antes de usar (ex.: `hurt` número entre 0 e
  100, no máximo 1 `lost` por rodada, snapshot com arrays de tamanho fixo), e embrulhar `onData`
  em try/catch nos dois transportes.

### 2. O QR code da "varinha" manda o código da sala para um serviço externo
- **Onde:** `src/net/wand.js:28` — a imagem do QR é gerada por
  `https://api.qrserver.com/v1/create-qr-code/?...&data=<URL completa com ?wand=CÓDIGO>`.
- **Problema:** o código da sala (que é a única "senha" da varinha) sai do aparelho do jogador e
  vai para um terceiro toda vez que a janela abre. Quem tiver o código conecta o celular e controla
  o jogo dele: `onWand` (`src/net/wand.js:44`) injeta `KeyboardEvent` sintéticos e chama
  `castRune(m.a)` com a string que vier da rede.
- **Correção:** gerar o QR localmente (uma lib pequena de QR em JS, sem rede) e tratar mensagem da
  varinha com a mesma validação do achado nº 1 (lista fechada de códigos de tecla e de ações).

### 3. Código de sala de 4 letras em prefixo público e previsível
- **Onde:** `src/net/coop.js:80` (código com 4 letras de um alfabeto de 24 → ~330 mil combinações)
  e o prefixo fixo `reino-arcano-` usado no PeerJS (`src/net/coop.js`, `PREFIX`); a varinha usa o
  mesmo esquema (`reino-arcano-wand-`, `src/net/wand.js`).
- **Problema:** com prefixo conhecido e espaço pequeno, varrer códigos até achar uma sala aberta é
  viável. Combinado com o achado nº 1, um estranho pode entrar e estragar a partida.
- **Correção:** código mais longo (6+ caracteres) ou código de uso único por sala; no hub próprio
  (SignalR), limitar tentativas de `Join` por minuto.

### 4. Terreno: reconstrução do bloco "lo" não tem limite por quadro
- **Onde:** `src/world/terrain.js:161` — `if (c.loDirty) rebuild(c, 'lo');` roda para **todos** os
  blocos sujos no mesmo quadro, enquanto o bloco detalhado (`hi`) é limitado a 1 por quadro
  (`built < 1`, logo acima).
- **Problema:** `carve()` (meteoro, terremoto, corte) marca `loDirty` em todos os blocos tocados de
  uma vez. Uma cratera grande = várias reconstruções de geometria síncronas no mesmo frame =
  travada visível justamente no momento do impacto.
- **Correção:** aplicar ao `lo` a mesma fila do `hi` (no máximo 1–2 reconstruções por quadro,
  priorizando o bloco do jogador).

### 5. Separação de inimigos é O(n²) a cada quadro
- **Onde:** `src/enemies/enemies.js:644`, dentro de `updateEnemies` (`:589`): para cada inimigo,
  um laço sobre **todos** os inimigos para não se amontoarem.
- **Problema:** com o teto normal (7–14) é barato, mas invocações (portal a cada 8 s, necromante,
  chefe chamando wisps, gosma se dividindo) empurram a contagem para cima e o custo cresce com o
  quadrado. É o tipo de custo que aparece só nas ondas finais, quando o jogo já está pesado.
- **Correção:** grade espacial simples (a mesma ideia do `near()` de `world/things.js`) ou rodar a
  separação em quadros alternados para inimigos distantes — a IA de decisão (`think`) já roda a
  ~8×/s, a separação pode seguir o mesmo ritmo.

### 6. Alocações de objetos nos caminhos que rodam todo quadro
- **Onde:**
  - `src/enemies/enemies.js:471` — `updateShots`: `V(...)` novo por projétil teleguiado por quadro;
    `:479` faz `s.mesh.position.clone()` por flecha por quadro só para o `lookAt`.
  - `src/net/coop.js:216-217` — `updateCoop`: dois `a.position.clone()` por quadro (60/s) só para
    medir a velocidade do avatar.
  - `src/enemies/enemies.js:380` + `src/ui/hud.js:277` — `popNumber` recebe `e.pos.clone()` e clona
    de novo por dentro: 2 vetores por número de dano, e número de dano é o evento mais frequente
    do combate.
  - `src/magic/gestures.js:19-41` — cada leitura da mão cria ~5 arrays × 21 pontos de objetos
    novos (`lm.map` três vezes + `depth`), a 25–30 leituras/s.
- **Problema:** nada disso é um vazamento, mas é pressão constante no coletor de lixo — no celular,
  vira micro-travada periódica. O próprio código evita alocação em outros lugares (`prune` sem
  criar lista, partículas em `Float32Array`), então aqui é inconsistência, não desconhecimento.
- **Correção:** vetores temporários reutilizáveis por módulo (padrão que o código já usa, ex.:
  `tmpN` em `terrain.js`) e guardar `lastX/lastZ` em números em vez de clonar a posição.

### 7. `hitKind` é um global mutável que define o elemento do dano "por contexto"
- **Onde:** declarado em `src/enemies/enemies.js:302`; `damageEnemy` (`:348`) lê `hitKind.k` para
  decidir imunidade/fraqueza/clima. A maioria das magias usa `withKind()` (`src/magic/spells.js:73`,
  com try/finally — correto), mas `strike()` (`src/magic/spells.js:144`) atribui e limpa na mão:
  `hitKind.k = 'bolt'; hurtArea(...); chainLightning(...); hitKind.k = ''`.
- **Problema:** qualquer dano causado "no meio" de outro herda o elemento errado. Exemplos no
  código: o `hurtArea` recursivo dos estilhaços (`mods.shatter`, dentro de `killEnemy`) durante um
  `strike` sai como dano de raio; e o dano de queimadura por segundo (`src/magic/spells.js:739`,
  `damageEnemy` sem `withKind`) usa o `hitKind.k` que estiver valendo no quadro — normalmente `''`,
  mas se um dia o tick de queimadura entrar num bloco `withKind`, o fogo vira outro elemento.
- **Correção:** passar o elemento como parâmetro de `damageEnemy`/`hurtArea` (assinatura já tem
  5 parâmetros; um objeto de opções resolveria) ou, no mínimo, trocar o trecho de `strike()` por
  `withKind('bolt', ...)`.

---

## 🟡 Menores

### 8. `spawnEnemy` pode devolver `undefined` e nem todo chamador checa
- **Onde:** `src/enemies/enemies.js:324` (desiste após 25 tentativas de posição); usos sem checagem:
  `src/enemies/battle.js:55` e `src/meta/missions.js:110` atribuem o resultado a `battle.boss`.
  Outros pontos checam direito (`battle.js:82`, `missions.js:329`, `titan.js:92`).
- **Correção:** checar `if (battle.boss)` após nascer, ou fazer `spawnEnemy` tentar uma última vez
  numa posição garantida (longe de água/construção) antes de desistir.

### 9. `mods` inicial não tem os campos das evoluções
- **Onde:** `src/state.js:14` declara `mods` sem `craterBurn`, `waveChill`, `boltDmg`, `shatter`,
  `tornadoBolt`, `rootLeech`, `rootSize`, `shieldCost` — esses só passam a existir quando
  `resetMods()` (`src/state.js:16`) roda, no `prepare()` de `main.js`.
- **Problema:** hoje `prepare()` sempre roda antes de jogar, então é só uma armadilha: qualquer
  caminho novo que lance magia antes disso faz `3 * mods.dmg * mods.boltDmg`
  (`src/magic/spells.js:144`) virar `NaN` — e `NaN` em vida de inimigo = inimigo imortal silencioso.
- **Correção:** declarar o objeto inicial já com todos os campos (gerar `mods` a partir da mesma
  lista que `resetMods` usa).

### 10. Partículas reenviam o buffer inteiro para a GPU todo quadro
- **Onde:** `src/fx/particles.js:64` — `position`, `pcolor` e `size` marcados `needsUpdate = true`
  sempre, mesmo com poucas partículas vivas. O `setDrawRange` limita o desenho, não o envio.
- **Correção:** usar `attribute.addUpdateRange()` (three r159+) para enviar só até o maior índice
  vivo, ou aceitar o custo e anotar — no perfil Alto são 2.600 partículas × 8 floats.

### 11. Divisão por `prev.size` sem guarda nos gestos
- **Onde:** `src/magic/gestures.js:38` (e `:54` na segunda mão):
  `(size - prev.size) / prev.size / dt`.
- **Problema:** se os marcos 0 e 9 coincidirem numa leitura (`size = 0`), o `growth` vira
  `Infinity`/`NaN` e contamina o `lerp` das leituras seguintes — sintoma: gesto de "empurrar"
  disparando sozinho ou parando de responder até a mão sumir e voltar.
- **Correção:** `Math.max(prev.size, 0.01)` no denominador e descartar leitura com `size <= 0`.

### 12. Pulo pode ser "armado" durante a pausa
- **Onde:** `src/player.js:160` — `if (keys.Space && player.jump === 0 && S.playing) player.vy = 7.5;`
  não checa `S.paused` (os lançamentos de magia no `keydown` checam). Como `updatePlayer` roda com
  `dt = 0` na pausa, o `vy` fica guardado e o pulo sai no primeiro quadro ao despausar.
- **Correção:** acrescentar `!S.paused` à condição.

### 13. Gancho de depuração completo exposto em produção
- **Onde:** `src/main.js:468` — `window.__reino` expõe `stats`, `meta`, `killEnemy`, `spawnEnemy`,
  `castMeteor` etc. no console de qualquer visitante da página publicada.
- **Problema:** trapaça local trivial (o placar online tem validação por replay no servidor, então
  o estrago é no progresso local/nuvem do próprio trapaceiro — por isso é menor, não importante).
- **Correção:** montar `window.__reino` só com uma flag de URL (`?debug=1`) ou em build de teste.

### 14. JWT da conta guardado no `localStorage`
- **Onde:** `src/meta/account.js:6-9` (comentário do próprio código reconhece o desenho).
- **Problema:** qualquer XSS futuro lê o token e assume a conta. Hoje a superfície está bem
  cuidada — nomes vindos de outros jogadores passam por `esc()` (`src/ui/hud.js:558`, usado no
  placar `:212` e nos avisos do placar ao vivo) — então o risco é latente, não ativo.
- **Correção:** manter a disciplina do `esc()` em todo `innerHTML` com dado externo; se um dia a
  API emitir cookie `HttpOnly`, preferir ele.

### 15. MediaPipe vem de CDN, sem verificação de integridade
- **Onde:** `src/hand/tracking.js:27-28` (jsDelivr + Google Storage) e o `import()` dinâmico do
  bundle em `:114`.
- **Problema:** se o CDN for comprometido, o código dele roda com acesso total à página (inclusive
  ao token do achado nº 14). É o desenho padrão do MediaPipe na web, mas vale registrar.
- **Correção:** hospedar o bundle WASM e o modelo `.task` junto do jogo (o service worker já faz
  cache deles) — elimina o terceiro e ainda acelera a primeira abertura.

### 16. Orbes de vida/mana não são limpos ao fim da partida
- **Onde:** `clearEnemies()` (`src/enemies/enemies.js`, fim do arquivo) esvazia inimigos, cadáveres
  e projéteis, mas não `orbs`. Os orbes restantes ficam parados na cena no menu (a atualização deles
  mora dentro de `updateEnemies`, que não roda fora de partida) e reaparecem na partida seguinte
  até a vida útil de 30 s vencer.
- **Correção:** no `clearEnemies`, remover os meshes/beams dos orbes e esvaziar o array, reusando o
  trecho de remoção que já existe no fim do laço dos orbes.

### 17. Estado global cresce por "campos soltos" fora de `state.js`
- **Onde:** `S` é declarado em `src/state.js:5` com poucos campos, mas o resto nasce espalhado:
  `S.fps` em `main.js` (função `adapt`), `S.ar` lido em `terrain.js`/`things.js` e escrito em
  `world/ar.js`, `S.dungeon`, `S.survival`, `S.ink`, `S.tutorial` etc. em vários módulos.
- **Problema:** ninguém consegue responder "quais são os campos do estado?" lendo um arquivo só —
  e campo esquecido no reset entre partidas é a classe de bug que esse projeto já sofreu
  (comentário em `missions.js:88`: "um chefe de missão anterior não pode vazar para esta").
- **Correção:** declarar todos os campos em `state.js` com valor inicial (mesmo que `null`), nem
  que seja só como documentação viva.

---

## ✅ O que está bem feito (para não "corrigir" à toa)

- **Isolamento de falhas por sistema** (`sys()` em `main.js`): um sistema quebrado não congela o
  jogo, e há diagnóstico (`sysErr`, `sysTime`) e vigia de memória de GPU (`watchMemory`).
- **Partículas em pool** com `Float32Array` e reuso por troca (`fx/particles.js`) — sem alocação
  por partícula.
- **Liberação de GPU com contagem de referências** para inimigos (`disposeEnemy`/
  `trackGeometries` em `enemies.js`), distinguindo geometria compartilhada de exclusiva.
- **Placar online com validação no servidor**: o cliente envia o replay de eventos
  (`meta/leaderboard.js:23`) e a ficha de sessão é de uso único — o desenho certo para placar.
- **XSS tratado onde importa**: nomes de outros jogadores escapados com `esc()` antes do
  `innerHTML`.
- **MediaPipe fora da thread principal** (worker com fallback medido por latência) e **geração de
  terreno em workers** com plano B na thread principal (`world/terrain.js:44`).
- **Qualidade adaptativa** (resolução → sombras → bloom) com histerese para não oscilar
  (`main.js`, função `adapt`).

---

## 🎮 Panorama: portabilidade para Unity/C#

### Porta fácil (lógica pura, quase 1:1)
- **Regras e dados**: tipos de inimigos (`enemies.js` `TYPES`), magias e custos, missões, talentos,
  evoluções e balanceamento são tabelas e funções puras — viram `ScriptableObject`s e classes C#
  sem atrito.
- **IA dos inimigos**: o desenho "pensar ~8×/s, mover todo quadro" (`think`/`updateEnemies`)
  traduz direto para `MonoBehaviour` com timer; as máquinas de estado são simples.
- **Altura do terreno**: `heightFn`/`terrainColor` (`world/mapdata.js`) são funções puras de
  (x, z) — portam para gerar malha ou `Terrain` no editor.
- **Sistemas de meta-jogo**: missões, diário, talentos, cosméticos e placar são lógica + dados,
  sem dependência do navegador (exceto `localStorage` → `PlayerPrefs`/arquivo).

### Porta com trabalho (equivalente existe, mas reescreve)
- **Renderização**: os truques de shader via `onBeforeCompile` (neblina dourada/altura em
  `core/engine.js`, neve no terreno, rim light nos inimigos) precisam virar shaders HLSL/Shader
  Graph no URP; bloom/FXAA têm equivalentes no post-processing do URP.
- **Destruição por corte**: usa `clippingPlanes` por material + malha "congelada" — no Unity dá
  para fazer com clipping por shader (`clip()` com plano em world space), mas a física dos pedaços
  (hoje um motor carregado em runtime, `fx/physics.js`) passa a ser PhysX/Rigidbody, com
  comportamento diferente para ajustar.
- **HUD/UI**: tudo é DOM/CSS/canvas 2D — reescrever em UI Toolkit/uGUI é provavelmente o maior
  bloco de trabalho "mecânico" da portagem.
- **Áudio procedural** (osciladores WebAudio em `core/audio.js`/`core/music.js`): virar samples
  gerados ou síntese via `OnAudioFilterRead`.

### Porta difícil (sem equivalente direto)
- **Rastreamento de mão (MediaPipe)**: é o ponto crítico. Não há suporte oficial do MediaPipe
  para Unity com a mesma API; as opções são o plugin comunitário MediaPipe Unity (pesado, preso a
  versões específicas do Unity) ou trocar a tecnologia (Ultraleap, XR Hands em headsets, ou uma
  DLL nativa do MediaPipe). Os gestos em si (`magic/classify.js`, calibração) são lógica pura e
  portam — o que não porta é a fonte dos 21 pontos da mão.
- **Cooperativo WebRTC caseiro**: o desenho (sinalização SignalR própria + PeerJS + relay pelo
  hub) precisa ser refeito com o pacote Unity WebRTC; a boa notícia é que o hub SignalR da API
  atual pode ser reaproveitado quase sem mudança (cliente SignalR em C# é oficial).
- **Workers e PWA**: geração de terreno em Web Workers vira Job System/Burst (melhor no Unity);
  service worker/atualização automática do GitHub Pages não têm equivalente — distribuição passa
  a ser build instalável ou WebGL (e WebGL reintroduz várias limitações acima).
