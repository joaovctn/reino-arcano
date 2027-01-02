// Tradução para inglês (para publicar no itch.io). O jogo foi escrito em português; em vez de
// @imports-begin
import { saveSettings, settings } from '../core/settings.js';
import { $ } from '../core/util.js';
import { EN2 } from './i18n_en2.js';
// @imports-end
// trocar cada texto no código, um "observador" (MutationObserver) olha cada texto que aparece
// na tela e troca pela versão em inglês quando existe no dicionário.
// Textos com números usam modelos (expressões regulares), ex.: "Onda 3" → "Wave 3".
export const lang = { cur: 'pt' };
const EN = {
  // menu principal (v22)
  "Livro do Aprendiz": "Apprentice's Book", "Livro": "Book",
  "Lance magias com a sua mão pela câmera — ou com o mouse, o toque ou o celular.": "Cast spells with your hand through the camera — or with mouse, touch or your phone.",
  "História": "Story",
  "Batalha": "Battle",
  "Livre": "Free",
  "Sobrevivência": "Survival",
  "15 capítulos com o Mestre Aldric, até o Titã": "15 chapters with Master Aldric, up to the Titan",
  "Ondas de inimigos cada vez mais fortes": "Waves of ever stronger enemies",
  "Explore o reino de 2 km e destrua à vontade": "Explore the 2 km kingdom and destroy at will",
  "Aguente até o amanhecer": "Hold out until dawn",
  "Desafios": "Challenges",
  "Seu mago": "Your wizard",
  "Controles": "Controls",
  "Progresso": "Progress",
  "Desafio dos chefes": "Boss rush",
  "Grimório": "Grimoire",
  "Forja de magias": "Spell forge",
  "Equipamento": "Gear",
  "Guia de gestos": "Gesture guide",
  "Treino de gestos": "Gesture training",
  "Meus gestos": "My gestures",
  "Celular como varinha": "Phone as a wand",
  "Mural de missões": "Quest board",
  "Diário de criaturas": "Bestiary",
  "Conta": "Account",
  "Abertura": "Intro",
  "Configurações": "Settings",
  "Tutorial": "Tutorial",
  "WASD andar · Shift correr · Espaço pular · mouse olhar · Q esquivar · X Despertar · Esc pausar": "WASD walk · Shift run · Space jump · mouse look · Q dodge · X Awaken · Esc pause",
  "Esquerda: joystick (andar e virar) · direita: magias com o dedo · 📗 Livro do Aprendiz explica tudo": "Left: joystick (walk and turn) · right: finger spells · 📗 the Apprentice's Book explains everything",
  "Diário": "Bestiary",
  "Forja": "Forge",
  "Varinha": "Wand",
  'para manter a fluidez': 'to keep it smooth',
  'Cada inimigo derrotado dá experiência e cada nível dá 1 ponto. Use os pontos para conquistar magias novas (no modo batalha, história e masmorra) ou evoluir as que você já tem.': 'Every enemy defeated gives XP and every level gives 1 point. Spend points to unlock new spells (battle, story and dungeon) or to evolve the ones you have.',
  '📖 Magias': '📖 Spells', '⭐ Evoluções': '⭐ Evolutions', 'básica': 'basic', '✅ conquistada': '✅ unlocked', 'Nova magia conquistada!': 'New spell unlocked!',
  '🔓 Todas as magias liberadas (ignora o grimório)': '🔓 All spells unlocked (ignore the grimoire)', 'Gaste o ponto no Grimório': 'Spend the point in the Grimoire',
  'inimigos': 'enemies', 'dano causado': 'damage dealt', 'maior combo': 'best combo', 'maior estilo': 'best style', 'magia favorita': 'favorite spell', 'dano sofrido': 'damage taken',
  '🪨 Fase 2: chuva de pedras — esquive com Q!': '🪨 Phase 2: rock rain — dodge with Q!', '🌋 Fase 3: ondas de choque — pule com Espaço!': '🌋 Phase 3: shockwaves — jump with Space!',
  'NÚCLEO EXPOSTO!': 'CORE EXPOSED!', 'BOLHA QUEBRADA': 'BUBBLE BROKEN', 'use o RAIO ⚡': 'use LIGHTNING ⚡', '💔 Estilo perdido (tomou dano)': '💔 Style lost (you got hit)', '⌛ Estilo acabou': '⌛ Style ran out',
  '🖱️ Mouse no jogo · botão esquerdo desenha o traço · Tab solta o cursor · Esc pausa': '🖱️ Mouse captured · left button draws the stroke · Tab releases the cursor · Esc pauses', '🖱️ Sensibilidade do mouse': '🖱️ Mouse sensitivity',
  // menu e telas
  'Controle o mago com a sua mão pela câmera.': 'Control the wizard with your hand through the camera.', 'Abra o ✋ Guia de gestos para aprender a lançar as magias.': 'Open the ✋ Gesture guide to learn how to cast. ', 'Abra o grimório para ver os 10 gestos de magia.': 'Open the grimoire to see all the spell gestures.',
  'Dedo na metade esquerda: andar · direita: olhar · ícones: lançar magia': 'Left half: walk · right half: look · icons: cast spells', 'WASD: andar · Shift: correr · Espaço: pular · clique no jogo e mexa o mouse: olhar · Q: esquivar · Esc: pausar': 'WASD: move · Shift: run · Space: jump · click the game and move the mouse: look · Q: dodge · Esc: pause',
  'Gerando o reino...': 'Generating the kingdom...', 'Escolha uma melhoria': 'Choose an upgrade', 'Toque, clique, aperte 1, 2 ou 3 — ou levante 1, 2 ou 3 dedos por um segundo': 'Tap, click, press 1, 2 or 3 — or raise 1, 2 or 3 fingers for a second',
  'Continuar': 'Resume', 'Fechar': 'Close', 'Jogar': 'Play', 'Pausado': 'Paused', 'Pular este': 'Skip', 'Sair': 'Exit', 'Sair para o menu': 'Quit to menu', 'Salvar no placar': 'Save score', 'Seu nome de mago': 'Your wizard name', 'Voltar': 'Back', 'Voltar ao menu': 'Back to menu', 'toque para continuar': 'tap to continue',
  '⚔️ Batalha': '⚔️ Battle', '⚙️ Configurações': '⚙️ Settings', '🌳 Talentos': '🌳 Talents', '🌿 Livre': '🌿 Free play', '🎓 Recalibrar gestos': '🎓 Recalibrate gestures', '🎓 Tutorial': '🎓 Tutorial', '🎖️ Conquistas': '🎖️ Achievements', '🎖️ Conquistas e estatísticas': '🎖️ Achievements & stats',
  '🎤 Comandos de voz (fale o nome da magia)': '🎤 Voice commands (say the spell name)', '🎵 Música': '🎵 Music', '🏆 Placar': '🏆 Leaderboard', '🏆 Placar do modo batalha': '🏆 Battle leaderboard', '👘 Visual do mago': '👘 Wizard style', '📅 Desafio diário': '📅 Daily challenge', '📈 Mostrar FPS': '📈 Show FPS',
  '📊 Enviar métricas anônimas (ajuda a melhorar o jogo)': '📊 Send anonymous metrics (helps improve the game)', '📋 Copiar dados': '📋 Copy data', '✋ Guia de gestos': '✋ Gesture guide', '📖 Grimório': '📖 Grimoire', '📜 História': '📜 Story', '📜 Modo história': '📜 Story mode', '🔊 Efeitos': '🔊 Effects', '🔬 Diagnóstico dos gestos': '🔬 Gesture diagnostics',
  '🕳️ Masmorra': '🕳️ Dungeon', '🪞 Realidade aumentada': '🪞 Augmented reality', '🪞 Sair da RA': '🪞 Exit AR', '🫲 Modo canhoto (braço do lado esquerdo)': '🫲 Left-handed mode', '✋ Sensibilidade dos movimentos': '✋ Motion sensitivity', '✍️ Modo toque (jogar sem câmera, desenhando na tela)': '✍️ Touch mode (play without camera by drawing)',
  '📦 Guardião do Cofre': '📦 Vault Keeper', 'OLHO DE ÁGUIA': 'EAGLE EYE', 'AMALDIÇOADO': 'CURSED', 'ENVENENADO': 'POISONED', 'MURALHA': 'SHIELD WALL', '+15% mana/s · −5% custo': '+15% mana/s · −5% cost', 'Os mortos se erguem ao seu lado': 'The dead rise at your side',
  '🌐 Idioma: Português': '🌐 Language: Português', '🌐 Idioma: English': '🌐 Language: English', 'Mestre Aldric': 'Master Aldric', 'O Colosso': 'The Colossus', 'O Dragão': 'The Dragon',
  'Modo livre': 'Free play', 'Onda concluída!': 'Wave cleared!', 'Você caiu!': 'You fell!', 'Missão falhou': 'Mission failed', 'Calibração salva! ✨': 'Calibration saved! ✨', 'Tutorial interrompido': 'Tutorial interrupted', 'Pousando...': 'Landing...',
  'Nenhuma mão na câmera.': 'No hand on camera.', 'Carregando...': 'Loading...', 'Ainda sem recordes. Jogue o modo batalha!': 'No records yet. Play battle mode!', '🌐 Placar online': '🌐 Online leaderboard', '📱 Placar deste aparelho': '📱 This device leaderboard',
  'Som': 'Sound', 'Dia e noite': 'Day & night', 'Gráficos: Baixo': 'Graphics: Low', 'Gráficos: Médio': 'Graphics: Medium', 'Gráficos: Alto': 'Graphics: High',
  // magias, runas e combos
  'Corte dimensional': 'Dimensional slash', 'Tecla I (ou pinça): arraste com o botão esquerdo e solte para cortar. Corta construções e inimigos ao meio.': 'Key I (or pinch): drag with the left button and release to cut. Slices buildings and enemies in half.', 'Telecinese': 'Telekinesis', 'Pinça parada sobre algo por meio segundo, mova a mão e solte para arremessar.': 'Hold a pinch over something for half a second, move your hand and release to throw.',
  'Meteoro': 'Meteor', 'Feche o punho e segure até o anel encher.': 'Make a fist and hold until the ring fills.', 'Onda de choque': 'Shockwave', 'Mão aberta empurrando rápido para a câmera.': 'Open hand pushing fast toward the camera.', 'Terremoto': 'Earthquake', 'Mão aberta batendo rápido para baixo. Abre uma fenda à sua frente.': 'Open hand slamming down fast. Opens a rift ahead.', 'Pilar de Pedra': 'Stone Pillar', 'Mão aberta varrendo rápido para cima. Um pilar de pedra irrompe onde você mira e arremessa os inimigos.': 'Open hand sweeping up fast. A stone pillar erupts where you aim and hurls enemies into the air.', 'Chuva de Pedras': 'Rockfall', 'Indicador, médio e mindinho em pé, anelar dobrado. Pedras caem onde você mira.': 'Index, middle and little fingers up, ring finger down. Rocks fall where you aim.', 'Espinhos de Pedra': 'Stone Spikes', 'Anelar e mindinho em pé, indicador e médio dobrados. Espinhos brotam em linha à sua frente.': 'Ring and little fingers up, index and middle down. Spikes sprout in a line ahead of you.',
  'Tornado': 'Tornado', 'Mão aberta varrendo rápido para o lado. O tornado anda para onde você varreu.': 'Open hand sweeping sideways fast. The tornado moves where you swept.', 'Tempestade': 'Storm', 'Dois dedos (✌️) e aponte. Raios caem onde você mira.': 'Two fingers (✌️) and point. Lightning strikes where you aim.',
  'Nevasca': 'Blizzard', 'Chifrinho (🤘, indicador e mindinho). Congela quem estiver no cone.': 'Horns (🤘). Freezes everyone in the cone.', 'Escudo': 'Shield', 'Joinha (👍) segurado. Bloqueia dano e devolve flechas.': 'Hold a thumbs up (👍). Blocks damage and reflects arrows.', 'Teleporte': 'Teleport', 'Três dedos (indicador, médio e anelar). Teleporta para onde aponta.': 'Three fingers. Teleports where you point.',
  'Raízes': 'Roots', 'Hang loose (🤙, polegar e mindinho). Raízes brotam onde você mira e prendem os inimigos.': 'Hang loose (🤙). Roots burst where you aim and hold enemies.',
  'Chuva de meteoros': 'Meteor shower', 'Meteoro e, em até 2,5 s, a onda (empurrar). Caem 6 meteoros.': 'Meteor, then the shockwave within 2.5 s. Six meteors fall.', 'Tempestade glacial': 'Glacial storm', 'Nevasca e, logo depois, a tempestade: os raios congelam.': 'Blizzard, then storm: the lightning freezes.',
  'Salto explosivo': 'Explosive leap', 'Escudo e, logo depois, o teleporte: explode na saída e na chegada.': 'Shield, then teleport: explodes where you leave and land.', 'Raízes em chamas': 'Burning roots', 'Raízes e, logo depois, o meteoro: quem está preso pega fogo.': 'Roots, then meteor: trapped enemies catch fire.', 'Chuva de espinhos': 'Thorn storm', 'Raízes e, logo depois, a onda: espinhos brotam em volta de você.': 'Roots, then shockwave: thorns burst around you.',
  'Anel de cura': 'Healing ring', 'Desenhe um círculo com o indicador: cura 35 de vida.': 'Draw a circle with your index finger: heals 35.', 'Pilares de fogo': 'Fire pillars', 'Desenhe um triângulo: colunas de fogo explodem onde você mira.': 'Draw a triangle: fire columns erupt where you aim.', 'Fúria do trovão': 'Thunder fury', 'Desenhe um Z: raios caem nos 8 inimigos mais perto.': 'Draw a Z: lightning hits the 8 closest enemies.', 'Muralha de pedra': 'Stone wall', 'Desenhe um quadrado: uma muralha de espinhos sobe na sua frente.': 'Draw a square: a spiked wall rises in front of you.',
  'Explosão arcana': 'Arcane blast', 'Maremoto': 'Tidal wave', 'Runa não reconhecida': 'Rune not recognized',
  // missões
  'Defenda a vila': 'Defend the village', 'Sobreviva a 3 ondas de inimigos que atacam a vila.': 'Survive 3 waves attacking the village.', 'Escolte a carroça': 'Escort the cart', 'Leve a carroça até o castelo do leste. Ela só anda com você por perto.': 'Take the cart to the eastern castle. It only moves when you are near.',
  'O castelo sombrio': 'The dark castle', 'Destrua a torre central do castelo do norte, defendida por arqueiros e golens.': 'Destroy the keep of the northern castle, guarded by archers and golems.', 'O dragão': 'The dragon', 'Um dragão ataca o reino. Congele-o com a nevasca para derrubá-lo!': 'A dragon attacks the kingdom. Freeze it with the blizzard to bring it down!',
  'O Lich': 'The Lich', 'Um feiticeiro morto-vivo tomou o castelo. Quando ele ficar imune, quebre os cristais que giram em volta.': 'An undead sorcerer took the castle. When he turns immune, break the crystals orbiting him.', 'O Kraken': 'The Kraken', 'Algo enorme vive no lago. Corte os tentáculos para fazê-lo subir, e cuidado com o redemoinho.': 'Something huge lives in the lake. Cut its tentacles to make it surface, and beware the whirlpool.',
  // talentos
  'Vigor': 'Vigor', '+15 de vida máxima por nível': '+15 max health per level', 'Fonte arcana': 'Arcane spring', '+12% de regeneração de mana por nível': '+12% mana regen per level', 'Poder bruto': 'Raw power', '+8% de dano por nível': '+8% damage per level', 'Economia': 'Thrift', '-6% no custo das magias por nível': '-6% spell cost per level',
  'Inverno': 'Winter', 'Congela 20% mais rápido por nível': 'Freezes 20% faster per level', 'Sede': 'Thirst', 'Cada inimigo derrotado cura 2 por nível': 'Each kill heals 2 per level', 'Condutor': 'Conductor', 'Raios saltam para +1 inimigo por nível': 'Lightning chains to +1 enemy per level',
  'Familiar': 'Familiar', 'Um espírito voa ao seu lado e ataca sozinho. Mais rápido e forte a cada nível': 'A spirit flies by your side and attacks on its own. Faster and stronger each level', 'Bênção': 'Blessing', 'A batalha já começa com uma melhoria aleatória': 'Battle starts with a random upgrade',
  // conquistas
  'Primeiro sangue': 'First blood', 'Derrote 1 inimigo': 'Defeat 1 enemy', 'Caçador': 'Hunter', 'Derrote 100 inimigos': 'Defeat 100 enemies', 'Exterminador': 'Exterminator', 'Derrote 1000 inimigos': 'Defeat 1000 enemies', 'Aprendiz': 'Apprentice', 'Lance 50 magias': 'Cast 50 spells', 'Arquimago': 'Archmage', 'Lance 1000 magias': 'Cast 1000 spells',
  'Combo!': 'Combo!', 'Faça um combo de magias': 'Do a spell combo', 'Mestre dos combos': 'Combo master', 'Faça 25 combos de magias': 'Do 25 spell combos', 'Imparável': 'Unstoppable', 'Derrote 10 inimigos seguidos (combo x10)': 'Defeat 10 enemies in a row (x10 combo)', 'Sobrevivente': 'Survivor', 'Chegue à onda 5': 'Reach wave 5', 'Veterano': 'Veteran', 'Chegue à onda 10': 'Reach wave 10', 'Lenda': 'Legend', 'Chegue à onda 20': 'Reach wave 20',
  'Matador de gigantes': 'Giant slayer', 'Derrote um chefe': 'Defeat a boss', 'Caçador de dragões': 'Dragon hunter', 'Derrote o dragão': 'Defeat the dragon', 'Explorador': 'Explorer', 'Abra 5 baús': 'Open 5 chests', 'Caça-tesouros': 'Treasure hunter', 'Abra todos os 16 baús': 'Open all 16 chests', 'Peregrino': 'Pilgrim', 'Use santuários 3 vezes': 'Use shrines 3 times',
  'Herói da vila': 'Village hero', 'Complete a primeira missão': 'Complete the first mission', 'Salvador do reino': 'Savior of the kingdom', 'Complete todas as missões': 'Complete every mission', 'Incendiário': 'Arsonist', 'Queime 100 pedaços de grama': 'Burn 100 patches of grass', 'Dedicado': 'Dedicated', 'Jogue por 1 hora no total': 'Play for 1 hour in total',
  // desafio diário, eventos, santuários, defesas, visual, dificuldade, melhorias
  'Inimigos apressados': 'Hasty enemies', 'Inimigos 30% mais rápidos': 'Enemies 30% faster', 'Mago de vidro': 'Glass wizard', 'Você começa com 60 de vida': 'You start with 60 health', 'Maré de mana': 'Mana tide', 'Mana regenera o dobro': 'Mana regenerates twice as fast', 'Tempestade eterna': 'Endless storm', 'Chuva o tempo todo': 'Rain the whole time',
  'Noite sem fim': 'Endless night', 'Fica de noite a partida inteira': 'Night for the whole match', 'Inimigos blindados': 'Armored enemies', 'Inimigos com o dobro de vida, você com +50% de dano': 'Enemies have double health, you deal +50% damage', 'Pergaminhos baratos': 'Cheap scrolls', 'Magias custam metade, mas não regeneram vida entre ondas': 'Spells cost half, but no healing between waves', 'Horda': 'Horde', '50% mais inimigos por onda': '50% more enemies per wave',
  'Invasão na vila': 'Village invasion', 'Inimigos atacam a vila! Derrote todos.': 'Enemies attack the village! Defeat them all.', 'Chuva de estrelas': 'Starfall', 'Estrelas caem do céu. Pegue os fragmentos que brilham!': 'Stars fall from the sky. Grab the glowing shards!', 'Eclipse': 'Eclipse', 'O sol sumiu e os espectros saíram. Pontos em dobro!': 'The sun is gone and wraiths came out. Double points!', 'Espírito dourado': 'Golden spirit', 'Um espírito dourado foge com tesouros. Pegue-o em 40 s!': 'A golden spirit flees with treasure. Catch it in 40 s!', 'Chefe de mundo': 'World boss', 'Um colosso apareceu no reino! Derrote-o para ganhar cristais e XP.': 'A colossus appeared in the realm! Defeat it to earn crystals and XP.', '👑 Colosso Ancião': '👑 Elder Colossus', '👑 Colosso do Mundo': '👑 World Colossus',
  'Fúria': 'Fury', 'Fonte sem fim': 'Endless spring', 'Vida': 'Life', 'Muro': 'Wall', 'Torre de raio': 'Lightning tower', 'Armadilha de gelo': 'Ice trap', 'Construir defesas': 'Build defenses',
  'Manga': 'Sleeve', 'Roxo arcano': 'Arcane purple', 'Carmesim': 'Crimson', 'Esmeralda': 'Emerald', 'Meia-noite': 'Midnight', 'Dourado': 'Golden', 'Branco neve': 'Snow white', 'Runas do bracelete': 'Bracer runes', 'Arcano': 'Arcane', 'Fogo': 'Fire', 'Gelo': 'Ice', 'Natureza': 'Nature', 'Sombra': 'Shadow', 'Rastro das runas': 'Rune trail', 'Ouro': 'Gold', 'Céu': 'Sky', 'Veneno': 'Poison', 'Rosa': 'Pink', 'usando': 'equipped', 'usar': 'equip',
  'Fácil': 'Easy', 'Normal': 'Normal', 'Difícil': 'Hard',
  'Mana fluida': 'Flowing mana', '+35% de regeneração de mana': '+35% mana regen', 'Fúria arcana': 'Arcane fury', '+25% de dano em todas as magias': '+25% damage on all spells', 'Pergaminho antigo': 'Ancient scroll', 'Magias custam 15% menos mana': 'Spells cost 15% less mana', 'Corrente': 'Chain', 'Cada raio salta para mais 2 inimigos': 'Each bolt chains to 2 more enemies',
  'O meteoro cai em dobro': 'Meteors fall twice', 'Eco': 'Echo', 'A onda de choque dispara duas vezes': 'Shockwave fires twice', 'Gelo profundo': 'Deep ice', 'Congela 50% mais rápido e por mais tempo': 'Freezes 50% faster and longer', 'Olho do furacão': 'Eye of the storm', 'Tornados duram 4 s a mais': 'Tornadoes last 4 s longer',
  'Vampirismo arcano': 'Arcane vampirism', 'Cada inimigo derrotado cura 4 de vida': 'Each kill heals 4', 'Pele de pedra': 'Stone skin', '+30 de vida máxima (e cura tudo)': '+30 max health (and full heal)', 'Espelho': 'Mirror', 'Tiros devolvidos pelo escudo causam o dobro': 'Reflected shots deal double', 'Lâmina flamejante': 'Flaming blade', 'O corte deixa um rastro de fogo': 'Slashes leave a trail of fire',
  '👥 Cooperativo': '👥 Co-op', 'Criar sala': 'Create room', 'Entrar': 'Join', 'Jogar juntos': 'Play together', 'CÓDIGO': 'CODE', 'Um cria a sala e passa o código. O outro digita o código e entra. Vocês se veem no mundo e as magias de um acertam os inimigos do outro (modo livre).': 'One player creates a room and shares the code. The other types it to join. You see each other and your spells hit each other\'s enemies (free play).',
  'Gravar clipe de 10 s': 'Record a 10 s clip', 'Tirar foto': 'Take photo', 'Montar no dragão (F)': 'Ride the dragon (F)', 'Sopro de fogo (U)': 'Fire breath (U)', 'Pular (Espaço)': 'Jump (Space)', 'Pausar (Esc)': 'Pause (Esc)', 'Reino Arcano': 'Arcane Kingdom',
  'Não consegui abrir o WebGL (a placa de vídeo não liberou o desenho 3D). Feche outras abas do jogo e recarregue a página.': 'Could not open WebGL (the graphics card did not release 3D drawing). Close other game tabs and reload the page.', 'WebGL indisponível — feche outras abas do jogo e recarregue.': 'WebGL unavailable — close other game tabs and reload.',
  'VAPOR!': 'STEAM!', 'ELETROCUTADO!': 'ELECTROCUTED!', 'CONGELADO!': 'FROZEN!', 'IMUNE': 'IMMUNE', 'LAMA!': 'MUD!', 'MAGMA!': 'MAGMA!', 'Carga máxima!': 'Max charge!', '⚡ CARGA MÁXIMA!': '⚡ MAX CHARGE!', '🔥 FÚRIA ARCANA! +50% de dano por 10 s': '🔥 ARCANE FURY! +50% damage for 10 s', '👑 O Colosso sumiu na névoa...': '👑 The Colossus vanished into the mist...', 'Cura em área': 'Area heal', 'Tecla O (ou ícone na barra): cura você e os parceiros próximos.': 'Key O (or the bar icon): heals you and nearby partners.', '☄️ Meteoro Duplo': '☄️ Double Meteor', '💨 Explosão de Vapor': '💨 Steam Blast', '🌨️ Tempestade Glacial': '🌨️ Glacial Storm', '🌋 Chuva de Magma': '🌋 Magma Rain', '⚡ Explosão de Plasma': '⚡ Plasma Blast', '💥 Magia Combinada': '💥 Combined Magic'
};
// textos com números: [modelo em português, troca em inglês]
const RULES = [
  [/^([+-]\d+) de pontuação na arena \(luta repetida: vale menos\)\. Total: (\d+)\.$/, '$1 arena rating (repeated fight: worth less). Total: $2.'],
  [/^([+-]\d+) de pontuação na arena\. Total: (\d+)\.$/, '$1 arena rating. Total: $2.'],
  [/^A temporada acabou e você terminou na liga (.+)\. Título novo: (.+)\.$/, 'The season is over and you finished in the $1 league. New title: $2.'],
  [/^A temporada da arena acabou e você ficou em (\d+)º, com (\d+) pontos\. Prêmio: o título (.+)\.$/, 'The arena season is over and you finished #$1, with $2 points. Prize: the title $3.'],
  [/^Esta escolha abre no nível (\d+) de maestria\.$/, 'This choice opens at mastery level $1.'],
  [/^Trocar de variação custa (\d+) de ouro\.$/, 'Swapping the variation costs $1 gold.'],
  [/^\+(\d+)% de XP e ouro$/, '+$1% XP and gold'],
  [/^(\d+)% do XP e do ouro$/, '$1% of the XP and gold'],
  [/^níveis (\d+)–(\d+)$/, 'levels $1–$2'],
  [/^nível (\d+)$/, 'level $1'],
  [/Enigma: acerte os pilares (.*?) com o elemento de cada um/, 'Puzzle: hit the pillars $1 with the element of each one'], [/Enigma: acerte os pilares (.*?) com qualquer golpe/, 'Puzzle: hit the pillars $1 with any attack'],
  [/^(.+) foi silenciado\. Você não vê mais o que essa pessoa escreve nem recebe convite dela\.$/, '$1 was muted. You no longer see what they write or get invites from them.'],
  [/^(.+) domou uma montaria lendária: (.+)!$/, '$1 tamed a legendary mount: $2!'],
  [/^✅ Todos prontos! Falta chegar na praça: (.+)$/, '✅ Everyone is ready! Not at the square yet: $1'],
  [/^✋ Ainda não: (.+)$/, '✋ Not yet: $1'],
  [/^Abre no nível (\d+)$/, 'Opens at level $1'],
  [/^📚 Coleção (\d+)\/(\d+)$/, '📚 Collection $1/$2'],
  [/^(\d+) de (\d+) espaços · toque numa peça para ver o que ela muda$/, '$1 of $2 slots · tap a piece to see what it changes'],
  [/^Você usa no nível (\d+)$/, 'You can wear it at level $1'],
  [/^(\d+) de (\d+) peças · bônus de \+(\d+)% de vida, ataque e defesa$/, '$1 of $2 pieces · +$3% health, attack and defense'],
  [/^Faltam (\d+) para o próximo marco\. Toda peça que já passou pela sua mão conta para sempre, mesmo vendida\.$/, '$1 to the next milestone. Every piece you ever held counts forever, even if sold.'],
  [/^\+(\d+) XP · (\d+) seguidos$/, '+$1 XP · $2 in a row'],
  [/^Recomprar \((\d+)\)$/, 'Buy back ($1)'],
  [/^Você obteve (.+)$/, 'You got $1'],
  [/^(\d+) vendas · de (\d+) a (\d+) · média (\d+) 🪙$/, '$1 sales · from $2 to $3 · average $4 🪙'],
  [/^🔨 Você arrematou (.+) por (\d+)$/, '🔨 You won $1 for $2'],
  [/^🪙 Leilão vendido: (.+) por (\d+)$/, '🪙 Auction sold: $1 for $2'],
  [/^(.+) voltou para você$/, '$1 came back to you'],
  [/^✍️ Feito por (.+)$/, '✍️ Made by $1'],
  [/^O maior lance é seu: (\d+) 🪙$/, 'You hold the top bid: $1 🪙'],
  [/^Maior lance: (\d+) 🪙 de (.+)$/, 'Top bid: $1 🪙 by $2'],
  [/^Lance mínimo: (\d+) 🪙$/, 'Starting bid: $1 🪙'],
  [/^Arrematar (\d+)$/, 'Buy out $1'],
  [/^O próximo lance é de pelo menos (\d+)\.$/, 'The next bid is at least $1.'],
  [/^(\S+) · nível (\d+)$/, '$1 · level $2'],
  [/^(\d+) \/ (\d+) para o nível (\d+)$/, '$1 / $2 to level $3'],
  [/^(.+) · você tem (\d+)$/, '$1 · you have $2'],
  [/^🔒 Nível (\d+)$/, '🔒 Level $1'],
  [/^Pede (Ferreiro|Alquimista|Joalheiro) nível (\d+)\.$/, (m, j, n) => `Requires ${({ Ferreiro: 'Blacksmith', Alquimista: 'Alchemist', Joalheiro: 'Jeweler' })[j]} level ${n}.`],
  [/^(⚒️|⚗️|💍) (.+): nível (\d+)!$/, '$1 $2: level $3!'],
  [/^🏰 Sede do clã · nível (\d+)$/, '🏰 Clan hall · level $1'],
  [/^Bônus de todos: \+(\d+)% de experiência e ouro · (\d+) troféus na parede$/, 'Bonus for all: +$1% experience and gold · $2 trophies on the wall'],
  [/^Chefes derrotados pelo clã: (\d+) \/ (\d+)$/, 'Bosses beaten by the clan: $1 / $2'],
  [/^Cofre para o nível (\d+)$/, 'Vault for level $1'],
  [/^🏰 Sede de (.+)$/, '🏰 Hall of $1'],
  [/^🏰 A sede de (.+) chegou ao nível (\d+)!$/, '🏰 The hall of $1 reached level $2!'],
  [/^⚔️ Emboscada! Proteja a carroça \((\d) de 3\)$/, '⚔️ Ambush! Protect the wagon ($1 of 3)'],
  [/^🎁 Escolta: (\d+)º de (\d+) · carroça com (\d+)% de vida$/, '🎁 Escort: #$1 of $2 · wagon at $3% health'],
  [/^🛒 Caravana · (\d+)% da estrada · ❤️ (\d+)%(?: · (\d+) ladrões)?( · parada: chegue perto)?(?: · (\d+) m)?$/, (m, k, h, n, stop, d) => `🛒 Caravan · ${k}% of the road · ❤️ ${h}%${n ? ` · ${n} thieves` : ''}${stop ? ' · stopped: get close' : ''}${d ? ` · ${d} m` : ''}`],
  [/^🎽 (.+): (\d+) peça\(s\) não estão mais com você$/, '🎽 $1: $2 piece(s) are no longer with you'],
  [/^📶 (.+) perdeu a conexão\. O lugar fica guardado\.$/, '📶 $1 lost connection. Their spot is saved.'],
  [/^📶 (.+) voltou\.$/, '📶 $1 is back.'],
  [/^arena · (\d+)$/, 'arena · $1'],
  [/^Conjunto (\d+)$/, 'Loadout $1'],
  [/^(.+) é um mercenário: só luta, não conversa\.$/, '$1 is a mercenary: fights only, no talking.'],
  [/^(.+) saiu\. (.+) entrou no lugar\.$/, '$1 left. $2 took the spot.'],
  [/^🎓 (.+) e você agora são mestre e aprendiz$/, '🎓 $1 and you are now master and apprentice'],
  [/^🎓 Seu aprendiz chegou ao nível (\d+)$/, '🎓 Your apprentice reached level $1'],
  [/^🎓 Nível (\d+): um marco do aprendizado\. Prêmio para os dois!$/, '🎓 Level $1: an apprenticeship milestone. A prize for both!'],
  [/^🎓 (.+) se formou com você!$/, '🎓 $1 graduated with you!'],
  [/^🎓 Você se formou! (.+) deixou uma lâmina para você$/, '🎓 You graduated! $1 left a blade for you'],
  [/^Quem tem nível (\d+) ou mais pode adotar quem está começando \(até o nível (\d+)\)\. No mesmo grupo e perto, o aprendiz ganha 30% mais experiência, e o mestre recebe ouro e experiência a cada nível dele\.$/, 'Heroes of level $1 or more can adopt someone starting out (up to level $2). In the same party and close by, the apprentice gains 30% more experience, and the master gets gold and experience for each of their levels.'],
  [/^Nos níveis 10, 20 e (\d+) há um prêmio para os dois\. No (\d+) o aprendiz se forma e ganha uma lâmina\.$/, 'At levels 10, 20 and $1 there is a prize for both. At $2 the apprentice graduates and receives a blade.'],
  [/^(.+) · (\d+) níveis juntos(.*)$/, '$1 · $2 levels together$3'],
  [/^🧒 Seus aprendizes · (\d+)\/(\d+)$/, '🧒 Your apprentices · $1/$2'],
  [/^🎓 (\d+) formados$/, '🎓 $1 graduated'],
  [/^Peça a um amigo de nível (\d+) ou mais para abrir esta tela e convidar você\.$/, 'Ask a friend of level $1 or more to open this screen and invite you.'],
  [/^🏠 Casa de (.+)$/, '🏠 House of $1'],
  [/^❤️ (.+) deixou um coração na sua casa$/, '❤️ $1 left a heart at your house'],
  [/^(\d+) troféus · (\d+) visitas · ❤️ (\d+)$/, '$1 trophies · $2 visits · ❤️ $3'],
  [/^Nível (\d+) · (\d+) troféus · (\d+) visitas · ❤️ (\d+)$/, 'Level $1 · $2 trophies · $3 visits · ❤️ $4'],
  [/^🏠 (.+): agora é sua$/, '🏠 $1: now it is yours'],
  [/^começa em (\d+)$/, 'starts in $1'],
  [/^💀 você volta em (\d+) s$/, '💀 back in $1 s'],
  [/^💀 (.+) derrubou você\. De volta em 8 segundos$/, '💀 $1 downed you. Back in 8 seconds'],
  [/^Vence quem chegar a (\d+) pontos, ou quem tiver mais em 7 minutos\.$/, 'First to $1 points wins, or whoever leads after 7 minutes.'],
  [/^(.+) entrou na sua casa\.$/, '$1 entered your house.'],
  [/^A casa abre no nível (\d+)\.$/, 'The house opens at level $1.'],
  [/^(.+) agora é aprendiz de (.+)\.$/, '$1 is now an apprentice of $2.'],
  [/^(.+) se formou com (.+)!$/, '$1 graduated with $2!'],
  [/^O mestre precisa do nível (\d+)\.$/, 'The master needs level $1.'],
  [/^O aprendiz pode ter no máximo o nível (\d+)\.$/, 'The apprentice can be level $1 at most.'],
  [/^(.+) já tem mestre\.$/, '$1 already has a master.'],
  [/^Um mestre leva até (\d+) aprendizes\.$/, 'A master takes up to $1 apprentices.'],
  [/^\+(\d+)% de experiência$/, '+$1% experience'],
  [/^✦ Renascer \((\d+)\)$/, '✦ Rebirth ($1)'],
  [/^✦ Você renasceu\. Vida (\d+): a força das outras ficou$/, '✦ You are reborn. Life $1: the strength of the others stayed'],
  [/^Você já renasceu (\d+) vez\(es\): \+(\d+)% de vida e de ataque para sempre\.$/, 'You have been reborn $1 time(s): +$2% health and attack forever.'],
  [/^\+(\d+)% de vida e ataque \(até (\d+) vezes\)$/, '+$1% health and attack (up to $2 times)'],
  [/^(.+) renasceu pela (\d+)ª vez!$/, '$1 was reborn (life $2)!'],
  [/^Abra (\d+) espaço\(s\) na mochila: o equipamento sai do corpo\.$/, 'Free $1 bag slot(s): your equipment comes off.'],
  [/^As letras só fazem sentido a partir do nível (\d+)\.$/, 'The letters only make sense from level $1.'],
  [/^A pedra não responde\. Volte no nível (\d+)\.$/, 'The stone does not answer. Come back at level $1.'],
  [/^🏛️ Valdória cresceu: (.+)$/, '🏛️ Valdoria has grown: $1'],
  [/^Um pedestal novo na Alameda dos Caídos: (.+)\.$/, 'A new pedestal on the Avenue of the Fallen: $1.'],
  [/^(\d+) chefes · loja e forja (\d+)% mais baratas$/, '$1 bosses · shop and forge $2% cheaper'],
  [/^(\d+) chefes$/, '$1 bosses'],
  [/^Abre no nível (\d+)\.$/, 'Opens at level $1.'],
  [/^😈 (.+) está por perto$/, '😈 $1 is nearby'],
  [/^😈 (.+) lembrou de você$/, '😈 $1 remembers you'],
  [/^😈 (.+) ficou ainda mais forte$/, '😈 $1 has grown even stronger'],
  [/^😈 Ele agora tem nome: (.+)$/, '😈 It has a name now: $1'],
  [/^😈 (.+) tomou nome e aprendeu a se defender de (.+)$/, '😈 $1 took a name and learned to defend against $2'],
  [/^😈 (.+) tomou nome$/, '😈 $1 took a name'],
  [/^🐾 Companheiro: (.+)$/, '🐾 Companion: $1'],
  [/^🐾 (.+): ao seu lado\. Aperte o botão para ele atacar$/, '🐾 $1: at your side. Press the button to make it attack'],
  [/^(\S+) Mire num inimigo e aperte de novo$/, '$1 Aim at an enemy and press again'],
  [/^🌟 Talentos \((\d+)\)$/, '🌟 Talents ($1)'],
  [/^(\d+) pontos para gastar$/, '$1 points to spend'],
  [/^Cada nível acima do (\d+) dá um ponto\.$/, 'Each level above $1 gives one point.'],
  [/^Abre no nível (\d+)\. Dá para ler antes de escolher\.$/, 'Opens at level $1. You can read before choosing.'],
  [/^A especialização abre no nível (\d+)\.$/, 'Specialization opens at level $1.'],
  [/^🔒 Nv (\d+)$/, '🔒 Lv $1'],
  [/^Trocar · (\d+) 🪙$/, 'Swap · $1 🪙'],
  [/^↩️ Refazer talentos · (\d+) 🪙$/, '↩️ Reset talents · $1 🪙'],
  [/^🌟 Talentos e especialização · (\d+) para gastar$/, '🌟 Talents and specialization · $1 to spend'],
  [/^Nv (\d+) a (\d+)$/, 'Lv $1 to $2'],
  [/^🌌 Ilhas do Céu \(Nv (\d+)\)$/, '🌌 Sky Isles (Lv $1)'],
  [/^(?:🌬️ )?O vento só carrega quem tem nível (\d+)\.?$/, '🌬️ The wind only carries those of level $1'],
  [/^Seu grupo tem (\d+)\. Com menos de 4 é ensaio: o chefe tem menos vida, dá para aprender a luta, e o prêmio é pela metade\.$/, 'Your group has $1. With fewer than 4 it is a rehearsal: the boss has less health, you can learn the fight, and the reward is halved.'],
  [/^Os três primeiros de cada placar ganham ([\d, ]+) de ouro\. Faltam (\d+) dia\(s\)\.$/, 'The top three of each board earn $1 gold. $2 day(s) left.'],
  [/^Chefe da semana: (.+)$/, m => `Boss of the week: ${EN[m[1]] || m[1]}`],
  [/^⏱️ Desafio vencido em ([\d:]+)( · seu melhor tempo!)? · (\d+)º lugar$/, m => `⏱️ Challenge beaten in ${m[1]}${m[2] ? ' · your best time!' : ''} · #${m[3]}`],
  [/^🎯 O Esmagar vai cair em (.+)!$/, '🎯 The Crush will fall on $1!'], [/^🛡️ (.+) segurou o golpe! Ataquem!$/, '🛡️ $1 stopped the blow! Attack!'], [/^💥 (.+) rachou a casca! Ataquem!$/, '💥 $1 cracked the shell! Attack!'],
  [/^Você ficou em (\d+)º no Desafio da Semana \((sozinho|em grupo)\)\. Prêmio: (\d+) de ouro\.$/, m => `You placed #${m[1]} in the Weekly Challenge (${m[2] === 'sozinho' ? 'solo' : 'group'}). Reward: ${m[3]} gold.`],
  [/^🐸 Pântano Sombrio \(Nv (\d+)\)$/, '🐸 Shadow Swamp (Lv $1)'],
  [/^❤️‍🔥 O coração está aberto! (\d+) segundos: ataquem tudo!$/, '❤️‍🔥 The heart is open! $1 seconds: attack with everything!'],
  [/^Sombra de (.+)$/, 'Shadow of $1'],
  [/^(.+) leu os nomes dos afogados em voz alta na praça\.$/, '$1 read the names of the drowned aloud in the square.'],
  [/^(.+) queimou o livro do rei\.$/, "$1 burned the king's book."],
  [/^Juntar (\d+) iguais em uma (I+) · (\d+) 🪙$/, 'Join $1 equal into one $2 · $3 🪙'],
  [/^Comprar grau I · (\d+) 🪙$/, 'Buy grade I · $1 🪙'],
  [/^🪙 (\d+) · Toque numa gema e depois no item\. Cada item raro ou melhor aceita uma\.$/, '🪙 $1 · Tap a gem and then the item. Each rare or better item takes one.'],
  [/^Trocar · (\d+) 🪙$/, 'Swap · $1 🪙'], [/^Tirar · (\d+) 🪙$/, 'Remove · $1 🪙'],
  [/^(\d+) de (\d+) criaturas conhecidas\. Cada marco dá mais dano contra ela, para sempre\.$/, '$1 of $2 creatures known. Each milestone gives more damage against it, forever.'],
  [/^(.+) de dano contra essa criatura$/, '$1 damage against this creature'],
  [/^(\d+) de dano em (.+) s · (\d+) acertos · maior golpe (\d+)$/, '$1 damage in $2 s · $3 hits · biggest hit $4'],
  [/^Reações · (\d+) de (\d+)$/, 'Reactions · $1 of $2'],
  [/^(\S*) ?🌐 (\d+) no reino$/, '$1 🌐 $2 in the realm'],
  [/^🎯 (\d+) por segundo$/, '🎯 $1 per second'],
  [/^(▲ \+|▼ )(-?\d+)% contra o treino anterior$/, '$1$2% vs. the previous session'],
  [/^Nível (\d+) · (\d+) abatidos(.*)$/, 'Level $1 · $2 defeated$3'],
  [/^O jogo está folgado no seu aparelho: (\d+) quadros por segundo\. Quer um gráfico mais bonito\?$/, 'The game runs smoothly on your device: $1 frames per second. Want nicer graphics?'], [/^O jogo está pesado no seu aparelho: (\d+) quadros por segundo\. Quer deixar mais leve\?$/, 'The game is heavy for your device: $1 frames per second. Want to make it lighter?'], [/^Trocar para (.+)$/, m => `Switch to ${EN[m[1]] || m[1]}`],
  [/^\+(\d+)% de força$/, '+$1% power'], [/^Recarrega (\d+)% mais rápido$/, 'Recharges $1% faster'], [/^Custa (\d+)% menos mana$/, 'Costs $1% less mana'], [/^🔒 Abre quando você chegar ao nível (\d+)\.$/, '🔒 Opens when you reach level $1.'], [/^⚔️ (.+?) de dano(.*)$/, '⚔️ $1 damage$2'], [/^Página (\d+)$/, 'Page $1'], [/^página (\d+)$/, 'page $1'],
  [/^(.+): agora toque no espaço onde ela vai ficar\.$/, m => `${EN[m[1]] || m[1]}: now tap the slot for it.`], [/^Forma mestre: nível (\d+) da habilidade e um caminho escolhido\.$/, 'Master form: skill level $1 and a chosen path.'],
  [/^🔒 nível (\d+)$/, '🔒 level $1'], [/^(\d+) ponto\(s\)$/, '$1 point(s)'], [/^🔒 (.+): libera no nível (\d+) \(Grimório no menu\)$/, '🔒 $1: unlocks at level $2 (Grimoire in the menu)'], [/^(.+) disponível no Grimório!$/, '$1 available in the Grimoire!'],
  [/^🏆 Novo recorde! \(antes: (\d+)\)$/, '🏆 New record! (was $1)'], [/^Recorde: (\d+) · faltaram (-?\d+)$/, 'Record: $1 · $2 short'], [/^⚙️ Gráfico ajustado \(nível (\d)\)$/, '⚙️ Graphics lowered (level $1)'],
  [/^Onda (\d+) · Inimigos (\d+)$/, 'Wave $1 · Enemies $2'], [/^Onda (\d+)$/, 'Wave $1'], [/^Pontos (\d+)$/, 'Score $1'], [/^Combo x(\d+)$/, 'Combo x$1'], [/^ESTILO (.+)$/, 'STYLE $1'],
  [/^Onda (\d+) · (\d+) inimigos · (\d+) pontos$/, 'Wave $1 · $2 enemies · $3 points'], [/^\+ 💎 (\d+) cristais$/, '+ 💎 $1 crystals'], [/^💎 (\d+) cristais$/, '💎 $1 crystals'],
  [/^Mana (\d+)(\/s)? · teclado: (\d+)$/, 'Mana $1$2 · key: $3'], [/^Missão cumprida! (.*)$/, 'Mission complete! $1'], [/^Combo: (.*)$/, m => 'Combo: ' + (EN[m[1]] || m[1])], [/^Runa: (.*)$/, m => 'Rune: ' + (EN[m[1]] || m[1])],
  [/^🤝 Combo cooperativo: (.+)$/, m => '🤝 Cooperative combo: ' + (EN[m[1]] || m[1])],
  [/^🔥 FÚRIA ARCANA (\d+)s · \+50% de dano$/, '🔥 ARCANE FURY $1s · +50% damage'],
  [/^🔥 Sequência ×([\d.]+) \((\d+) acertos\)$/, '🔥 Streak ×$1 ($2 hits)'],
  [/^🌳 Talentos \(💎 (\d+)\)$/, '🌳 Talents (💎 $1)'], [/^👥 (.+) entrou no seu mundo!$/, '👥 $1 joined your world!'], [/^(\d+) FPS$/, '$1 FPS'], [/^Masmorra · andar (\d+)$/, 'Dungeon · floor $1'], [/^Andar (\d+) · salas restantes: (\d+)$/, 'Floor $1 · rooms left: $2'],
  [/^(.+) (\d+) pts · onda (\d+)$/, '$1 $2 pts · wave $3'], [/^(\d+) pts · onda (\d+)$/, '$1 pts · wave $2'],
  [/^Botão (\d+)$/, 'Button $1'], // rótulo do controle (padLabel)
  [/^CARREGADA ×([\d.]+)!$/, 'CHARGED ×$1!'], // magia carregada no máximo (ou parcial)
  [/^⭐ Nível (\d+) · (\d+)\/(\d+) XP · (\d+) ponto\(s\) de magia$/, '⭐ Level $1 · $2/$3 XP · $4 spell point(s)'],
  // a caixa de erro mostra "Erro (onde): mensagem\npilha" — o "onde" também é traduzido
  [/^Erro \((.+)\): ([\s\S]*)$/, m => 'Error (' + (EN[m[1]] || m[1]) + '): ' + m[2]],
  [/^Câmera indisponível \((.*?)\)\. Use o teclado ou toque nos ícones\.$/, m => 'Camera unavailable (' + (EN[m[1]] || m[1]) + '). Use the keyboard or tap the icons.']
];
// Parte 2 (i18n_en2.js): frases sem variável entram no dicionário; frases com ${...} viram modelos.
// Cada ${...} vira um grupo "(.*?)"; na frase em inglês, o mesmo ${...} recebe o que foi capturado.
// O pedaço capturado também é traduzido (ex.: o nome de uma poção dentro de uma frase).
const PH = /\$\{(?:[^{}]|\{[^{}]*\})*\}/g;
// modelos mais específicos (mais texto fixo) são testados primeiro: "X de Y" não pode engolir uma frase inteira
RULES.push([/^(\d+) de (\d+)$/, '$1 of $2']);
for (const [pt, en] of Object.entries(EN2).sort((a, b) => b[0].replace(PH, '').length - a[0].replace(PH, '').length)) {
  if (!pt.includes('${')) { EN[pt] ??= en; continue; }
  const vars = pt.match(PH), parts = pt.split(PH).map(p => p.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&'));
  const re = new RegExp('^' + parts.join('(.*?)') + '$', 'u');
  RULES.push([re, m => en.replace(PH, v => { const i = vars.indexOf(v); const cap = i >= 0 ? m[i + 1] : v; return translate(cap)?.trim() ?? cap; })]);
}
function translate(text) {
  const t = text.trim(); if (!t) return null;
  if (EN[t]) return text.replace(t, EN[t]);
  // ícone + texto (ex.: "⚔️ Onda 3")
  const m = t.match(/^(\p{Extended_Pictographic}️?\s+)(.+)$/u);
  if (m && EN[m[2]]) return text.replace(t, m[1] + EN[m[2]]);
  for (const [re, out] of RULES) { const r = t.match(re); if (r) return text.replace(t, typeof out === 'function' ? out(r) : t.replace(re, out)); }
  return null;
}
function walk(node) {
  if (node.nodeType === 3) { const tr = translate(node.nodeValue); if (tr && tr !== node.nodeValue) node.nodeValue = tr; return; }
  if (node.nodeType !== 1 || node.tagName === 'SCRIPT') return;
  for (const a of ['placeholder', 'title']) if (node.hasAttribute?.(a)) { const tr = translate(node.getAttribute(a)); if (tr) node.setAttribute(a, tr); }
  for (const c of node.childNodes) walk(c);
}
export const tr = s => lang.cur === 'en' ? (translate(s) ?? s) : s;
export function initI18n() {
  const pref = settings.lang || 'auto';
  lang.cur = pref === 'auto' ? (/^pt/i.test(navigator.language || 'pt') ? 'pt' : 'en') : pref;
  document.documentElement.lang = lang.cur === 'en' ? 'en' : 'pt-BR';
  $('langbtn').textContent = lang.cur === 'en' ? '🌐 Idioma: English' : '🌐 Idioma: Português';
  if (lang.cur !== 'en') return;
  walk(document.body);
  new MutationObserver(list => { for (const m of list) { if (m.type === 'characterData') walk(m.target); else m.addedNodes.forEach(walk); } })
    .observe(document.body, { subtree: true, childList: true, characterData: true });
}
export function toggleLang() { settings.lang = lang.cur === 'en' ? 'pt' : 'en'; saveSettings(); location.reload(); }
