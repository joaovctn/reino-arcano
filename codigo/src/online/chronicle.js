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
  nomes: 'Está feito, e não tem volta. Vou dizer uma coisa que não digo a ninguém: eu também teria demorado para decidir.'
};
// o que já foi contado até a missão atual, na ordem da história
// quests: o catálogo do servidor { id: {name, chapter} }, que vem na ordem; now: a missão atual (sem ela, a história acabou)
export function chronicle(quests, now) { const ids = Object.keys(quests), at = now ? ids.indexOf(now) : ids.length; return ids.slice(0, Math.max(0, at)).filter(id => TALES_AFTER[id]).map(id => ({ id, name: quests[id].name, chapter: quests[id].chapter || 1, text: TALES_AFTER[id] })); }
