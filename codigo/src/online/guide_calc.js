// Primeiros passos: a ordem e a condição de cada um. Puro, testado no Node. `s` é uma foto do que o jogador já fez.
export const GUIDE = [
  { id: 'andar', icon: '🚶', title: 'Ande um pouco', touch: 'Arraste o dedo no lado de andar da tela.', pc: 'Use W, A, S e D. Segure Shift para correr.', ok: s => s.walked > 8 },
  { id: 'olhar', icon: '👀', title: 'Olhe em volta', touch: 'Arraste o dedo no outro lado da tela.', pc: 'Clique no jogo e mova o mouse.', ok: s => s.turned > 1.2 },
  { id: 'falar', icon: '🗣️', title: 'Fale com o Capitão Varek', touch: 'Siga a estrela no mapa e toque em Falar.', pc: 'Siga a estrela no mapa e aperte E.', at: 'varek', ok: s => s.quest >= 0 || s.done > 0 },
  { id: 'cacar', icon: '🐺', title: 'Siga a estrela até os lobos', touch: 'Eles ficam ao sul, fora do muro. Na cidade ninguém machuca você.', pc: 'Eles ficam ao sul, fora do muro. Na cidade ninguém machuca você.', ok: s => s.foe < 26 || s.kills > 0 || s.done > 0 },
  { id: 'bater', icon: '⚔️', title: 'Ataque', touch: 'Segure o botão grande ATK olhando para o lobo.', pc: 'Clique com o botão esquerdo olhando para o lobo.', glow: '#l2atkbtn,#sp-storm', ok: s => s.basics >= 3 || s.kills > 1 || s.done > 0 },
  { id: 'tecnica', icon: '💥', title: 'Use uma técnica', touch: 'Toque em um dos botões em volta do ATK. Elas batem mais forte e gastam energia.', pc: 'Aperte 1. Técnicas batem mais forte e gastam energia.', glow: '.l2-sk-0,#sp-slash', ok: s => s.skills >= 1 || !!s.mage && s.kills >= 2 },
  { id: 'rolar', icon: '💨', title: 'Role para escapar', touch: 'Toque em 💨 quando o monstro levantar o braço.', pc: 'Aperte Q quando o monstro levantar o braço.', glow: '#dashbtn', ok: s => s.dodges >= 1 },
  { id: 'missao', icon: '🎯', title: 'Termine a missão', touch: 'O contador da missão fica no canto da tela.', pc: 'O contador da missão fica no canto da tela.', ok: s => s.quest >= s.need || s.done > 0 },
  { id: 'voltar', icon: '🏰', title: 'Volte e receba o prêmio', touch: 'Siga a estrela até o Capitão Varek.', pc: 'Siga a estrela até o Capitão Varek.', at: 'varek', ok: s => s.done > 0 },
  { id: 'vestir', icon: '🎒', title: 'Vista o que você ganhou', touch: 'Toque em ⚜️, abra a Mochila e toque em Vestir.', pc: 'Aperte B para abrir a mochila e clique em Vestir. A seta do mouse aparece sozinha.', glow: '#onlineui .on-chatbtn:last-child', ok: s => s.worn > 0 },
  { id: 'arvore', icon: '🌳', title: 'Veja como evoluir', touch: 'Toque em 🌳. Cada habilidade sobe de nível com o uso e no nível 2 você escolhe um caminho.', pc: 'Aperte K. Cada habilidade sobe de nível com o uso e no nível 2 você escolhe um caminho.', glow: '#quickbar [data-q="books"]', ok: s => s.tree > 0 },
  { id: 'trocar', only: 'mage', icon: '✏️', title: 'Escolha suas magias', touch: 'Toque em ✏️. Depois toque num espaço e na magia que vai nele.', pc: 'Aperte , (vírgula) para arrumar a barra de magias.', glow: '#mageed', ok: s => s.slots > 0 }
];
export const forMe = (g, s) => !g?.only || g.only === 'mage' && !!s.mage; // passo que só serve para uma classe
export const guideStep = (i, s) => { while (i < GUIDE.length && (!forMe(GUIDE[i], s) || GUIDE[i].ok(s))) i++; return i; }; // quem já fez o passo seguinte não repete
export const wantsGuide = (saved, me) => saved === null && !!me && me.lv <= 2 && !me.questsDone && !me.reborn; // só herói novo, e só até a pessoa fechar
