// Contas do corte dimensional (polimento final): as regras puras do traço — sem
// tela, sem cena — para testar no Node. O resto do corte fica em magic/spells.js
// (o corte em si) e magic/power.js (o golpe perfeito).
// Um traço longo e rápido é um golpe perfeito; um traço longo ou com muitos cortes
// é um golpe grande (a encenação — pausa, runas, tinta — cresce com ele).
export const isPerfectCut = (len, width, ms) => len >= width * .6 && ms <= 300;
// lenFrac: o traço como fração da maior dimensão da tela (0..~1); cuts: coisas cortadas.
// 0,25 é o piso (qualquer corte tem alguma encenação); cada corte soma 0,2; o teto é 1.
export const slashK = (lenFrac, cuts) => Math.min(1, .25 + lenFrac * .9 + cuts * .2);
// Traço mínimo para o corte valer (70 px de ponta a ponta) e o veredicto do traço:
// 'cut' corta, 'short' é curto demais, 'not-armed' é com outra magia selecionada.
export const SLASH_MIN_PX = 70;
export const slashStroke = (d, armed) => !armed ? 'not-armed' : d <= SLASH_MIN_PX ? 'short' : 'cut';
// Margens do teste de acerto do Corte (o traço só corta o que ele cruza de verdade).
// Coisa com caixa (casa, muro) já tem colunas ao longo da largura: usa o raio
// inteiro. Coisa redonda e grande (morro) tinha só a coluna central e o raio
// inteiro de margem — um traço no céu perto do morro "cortava" o morro e chovia
// pedra. Para ela, o alcance usa no máximo 4 m e o plano tolera no máximo 6 m.
export const slashReachR = (r, boxed) => boxed ? r : Math.min(r, 4);
export const slashPlaneTol = (r, boxed) => boxed ? r + 1.5 : Math.min(r, 6) + 1.5;
