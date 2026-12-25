// Missão de classe: três passos no nível 10, uma arma lendária e um título. Só dados e contas.
// No mundo online o servidor conta (WorldData.Frost.cs, Data.Trials). O modo solo troca só o chefe, que lá não existe.
const T = (name, intro, steps, title) => ({ name, intro, steps, title });
export const TRIAL_LV = 10;
export const TRIALS = {
  warrior: T('O Juramento do Escudo', 'Todo guerreiro jura uma vez. Primeiro com os braços, depois com a coragem.', [['Apare 8 golpes', 'parry', 8], ['Derrube 6 escudeiros', 'job:escudeiro', 6], ['Vença Krag, o Rei Goblin', 'boss:krag', 1]], 'o Jurado'),
  archer: T('A Flecha que Falta', 'Faltou uma flecha no dia em que o rei caiu. Encontre a mão que não erra.', [['Use Flecha Perfurante 25 vezes', 'skill:piercing_arrow', 25], ['Derrube 6 atiradores', 'job:atirador', 6], ['Vença uma caçada de elite', 'hunt', 1]], 'Mão que Não Erra'),
  mage: T('A Página Queimada', 'Uma página do Grimório foi arrancada. O fogo que a queimou ainda não se apagou.', [['Use Meteoro 25 vezes', 'skill:meteor', 25], ['Derrube 6 curandeiros', 'job:curandeiro', 6], ['Colha 8 ervas para a tinta', 'mat:erva', 8]], 'Guardião da Página'),
  dark_mage: T('O Nome do Morto', 'Alguém enterrado em Valdória não tem nome. Só quem fala com os mortos pode devolvê-lo.', [['Use Drenar Almas 25 vezes', 'skill:soul_drain', 25], ['Derrube 10 esqueletos', 'skeleton', 10], ['Vença Malakor', 'boss:malakor', 1]], 'Voz dos Mortos')
};
// solo: qualquer chefe vale, porque Krag e Malakor só existem no mundo online
export const soloStep = s => s[1].startsWith('boss:') ? ['Vença um chefe', 'boss', 1] : s;
export const cleanTrial = r => { const s = Math.max(0, Math.min(4, Math.floor(+r?.s || 0))), n = Math.max(0, Math.min(1000, Math.floor(+r?.n || 0))); return { s, n }; };
// devolve 'step' (passou de passo), 'ready' (só falta receber), 'count' ou '' (não era o objetivo)
export function trialStep(cls, st, goal, n = 1) {
  const t = TRIALS[cls]; if (!t || st.s < 1 || st.s > 3) return ''; const s = soloStep(t.steps[st.s - 1]); if (s[1] !== goal || st.n >= s[2]) return '';
  st.n = Math.min(s[2], st.n + n); if (st.n < s[2]) return 'count'; if (st.s < 3) { st.s++; st.n = 0; return 'step'; } return 'ready';
}
