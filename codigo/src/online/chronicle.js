// O que o Capitão Varek conta DEPOIS de cada missão. Antes a missão acabava num número de ouro; agora ela tem desfecho,
// e os desfechos se ligam: os monstros não atacavam o reino, eles fugiam do sino. Os ids são os do servidor (WorldData.cs).
export const TALES_AFTER = {
  lobos: 'Oito lobos, e nenhum deles estava caçando. Eles corriam para longe das montanhas. Guarde isso, como eu guardei.',
  gosmas: 'A água voltou a correr limpa. No fundo do poço acharam uma moeda com o rosto de um rei que ninguém aqui conhece.',
  goblins: 'Os tambores pararam. Um prisioneiro me contou que eles não tocavam para a guerra. Tocavam para não ouvir outra coisa.',
  krag: 'Krag morreu olhando para o norte, não para você. A coroa era de lata. O medo era verdadeiro.',
  cripta: 'Os ossos voltaram à terra. Mas as lápides estavam quebradas por dentro, todas na mesma noite.',
  malakor: 'O Senhor da Cripta caiu. Antes de apagar, ele agradeceu. Passei a noite tentando entender por quê.',
  ferro: 'O fogo pegou de primeira. O ferreiro chorou e disse que era a fumaça. Ninguém o corrigiu.',
  vozes: 'Os guardas da Cripta dormiram pela primeira vez em um mês. Todos sonharam com o mesmo sino.',
  refugiados: 'Está feito. Metade da cidade acha que você acertou. A outra metade vai lembrar do seu nome por mais tempo.',
  orcs: 'A estrada está aberta. No acampamento deles achamos berços e panelas. Não era um exército. Era uma fuga.',
  fornalha: 'A montanha parou de tremer. O coração ainda bate nesta caixa, no mesmo ritmo do sino que os guardas sonharam.',
  coracao: 'Um coração que serve a alguém vale mais do que um que só bate. Foi o que eu disse a quem não gostou da sua escolha.',
  jurados: 'Dez armaduras, e nenhum corpo dentro. Eles juraram servir até a morte. Esqueceram de dizer de quem.',
  tita: 'Astério tombou. No pulso dele havia uma corda gasta, como a de um campanário.',
  fim: 'Malakor pediu que você não o deixasse voltar outra vez. Agora eu entendo por que ele agradeceu.',
  inverno: 'Os necromantes não puxavam a neve. Eles erguiam um muro com ela. Alguma coisa ia descer dos Picos.',
  pontes: 'Sem pontes, nada sobe e nada desce. Começo a achar que os trolls eram os únicos fazendo o trabalho certo.',
  vigias: 'Todas olhavam para o pico mais alto. Quando a última quebrou, eu ouvi daqui: uma badalada, e não havia vento.',
  glacius: 'Ele caiu a um passo do rio. Nas costas havia marcas de corrente. Até um Titã pode ser chamado de volta.',
  sino: 'O badalo está mudo na minha mesa. Ontem morreu um velho na cidade, e nada tocou. Foi a primeira morte tranquila em anos.',
  heroi: 'Agora você também fala baixo. É assim que eu sei que posso contar o resto. Sente. A noite é longa.',
  agua: 'O poço passou uma noite calado. Na outra, voltou a falar mais baixo, como quem percebeu que alguém escuta.',
  ventre: 'O selo é o mesmo da moeda do poço. O mesmo rosto. Alguém raspou o nome dos dois com a mesma faca.',
  bruxas: 'Elas disseram a mesma frase, todas: a água não subiu, ela foi chamada. E uma riu quando ouviu o nome Valdória.',
  raiz: 'Embaixo dos tocos havia tábuas de chamada, como as de um quartel. Riscaram nome por nome. A hidra comia os riscos.',
  guarda: 'Doze homens guardaram uma porta por duzentos anos porque ninguém veio dizer que acabou. Hoje você foi dizer.',
  trono: 'Ele caiu perguntando quem era. Você trouxe um livro molhado. Eu li a primeira página e fechei. Meu sobrenome está lá.',
  nomes: 'Está feito, e não tem volta. Vou dizer uma coisa que não digo a ninguém: eu também teria demorado para decidir.',
  vento: 'Meu pai dizia que o anel do lago era enfeite. Ele nunca chegou perto depois que escurecia. Agora eu sei que ele sabia.',
  pedras: 'Em cada pedra tinha um nome riscado por dentro. Pedreiros. Fizeram a muralha e ficaram nela.',
  asas: 'As serpes empurravam a noite para longe de nós. A gente matou doze. Espero que você saiba o que está fazendo.',
  cinzas: 'Contei as estrelas com a Íris. Faltam quarenta e uma. Ela disse que faltavam trinta na semana passada.',
  serafins: 'De noite ouvi cantarem. Baixo, desafinado, como quem reaprende. Foi a primeira noite que dormi inteira em anos.',
  azhurel: 'Olhe para cima. Não, sério. Olhe. Eu tinha esquecido que eram tantas.',
  carcaca: 'Desde que você voltou de lá eu durmo ouvindo o meu. Está tudo bem. Agora só tem um batendo aqui dentro.'
};
// o que já foi contado até a missão atual, na ordem da história
// quests: o catálogo do servidor { id: {name, chapter} }, que vem na ordem; now: a missão atual (sem ela, a história acabou)
export function chronicle(quests, now) { const ids = Object.keys(quests), at = now ? ids.indexOf(now) : ids.length; return ids.slice(0, Math.max(0, at)).filter(id => TALES_AFTER[id]).map(id => ({ id, name: quests[id].name, chapter: quests[id].chapter || 1, text: TALES_AFTER[id] })); }
// O que se vê de qualquer lugar do reino, atrás das montanhas (world/colossi.js). Ninguém em Valdória fala disso: o Capitão só conta
// depois que a missão certa foi cumprida. Cada um se liga ao fio da história: o sino que chamava de volta e os nomes que foram riscados.
export const HORIZON = [
  { id: 'espada', icon: '🗡️', name: 'A Espada do Titã', where: 'a oeste', after: 'tita', text: 'Era de Astério. Ele não a perdeu em luta: cravou ali para ficar com as duas mãos livres quando o sino chamou. Ninguém nunca conseguiu arrancar. A runa da lâmina só acende de noite, na hora em que o sino tocava.' },
  { id: 'cidadela', icon: '🏰', name: 'A Cidadela do Pico', where: 'a leste', after: 'sino', text: 'Foi lá que fundiram o sino, e é de lá que vinha a corda. A ponte não caiu: foi cortada por dentro. As janelas acesas são de quem ficou do outro lado para o badalo nunca mais voltar ao lugar.' },
  { id: 'arvore', icon: '🌳', name: 'A Árvore Morta', where: 'ao sul', after: 'raiz', text: 'Secou no dia em que riscaram o primeiro nome. A hidra que você matou era raiz dela. As pedras em volta não caem porque ainda esperam ser chamadas, e não sobrou ninguém que saiba o nome delas.' },
  { id: 'luas', icon: '🌙', name: 'As duas luas', where: 'de noite', after: 'azhurel', text: 'A menor não existia quando eu era menino. A Íris diz que ela é feita das estrelas que faltavam, juntas num lugar só. Desde que Azhurel caiu, ela diminui um pouco a cada noite. Eu parei de contar.' },
];
export const HORIZON_UNKNOWN = 'Dá para ver de qualquer lugar do reino, e em Valdória ninguém fala disso. Siga a história: o Capitão ainda vai contar.';
// o que o Capitão já pode contar: a missão `after` tem de estar para trás (now nulo: a história acabou, tudo contado)
export function horizonTold(quests, now) { const ids = Object.keys(quests), at = now ? ids.indexOf(now) : ids.length; return HORIZON.map(h => { const i = ids.indexOf(h.after); return { ...h, known: i >= 0 && i < at }; }); }
