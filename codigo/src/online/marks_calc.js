// As contas da "cara" de cada classe, sem tela (testáveis). O servidor é quem manda no dano; aqui é só o que o desenho precisa saber.
// Guerreiro: o calor da armadura acompanha a Vingança. Mesma conta do servidor (Zone.Sign.cs: VengeGain, VengeMin, VengeKeep), feita aqui
// com os golpes que a tela já recebe, para o ferro esquentar desde o primeiro golpe (o servidor só avisa quando a Vingança arma, aos 25%).
export const HEAT = { gain: 2.5, min: .25, keep: 10 };
export const heatHit = (h, dmg, maxHp, now) => ({ v: Math.min(1, heatNow(h, now) + dmg / Math.max(1, maxHp) * HEAT.gain), at: now });
export const heatNow = (h, now) => h.v > 0 && now - h.at > HEAT.keep ? 0 : h.v;
const lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const DULL = [1.1, .1, .02], ORANGE = [3.2, .95, .12], WHITE = [4.6, 3.3, 1.5];
/** Ferro frio → vermelho escuro → laranja → quase branco. */
export const heatColor = v => v <= .5 ? lerp3(DULL, ORANGE, Math.max(0, v) / .5) : lerp3(ORANGE, WHITE, Math.min(1, (v - .5) / .5));
/** Quanto a brasa aparece: nada com o ferro frio, e um salto quando a Vingança arma (para dar para ler sem olhar a barra). */
export const heatGlow = v => v <= 0 ? 0 : Math.min(1, .18 + v * .6 + (v >= HEAT.min ? .22 : 0));

// Arqueiro: o tiro de longe deixa um risco no ar. A grossura segue o bônus do servidor (Zone.Sign.cs: FarFrom, FarMax: +1% por metro além de 15, até 30%).
export const FAR = { from: 15, max: .30 };
export const farBonus = d => Math.max(0, Math.min(FAR.max, (d - FAR.from) * .01));
/** Largura do risco (m) e quanto tempo ele fica no ar (s). Sem bônus, sem risco. */
export const streakOf = d => { const b = farBonus(d); return b <= 0 ? null : { w: .05 + b / FAR.max * .17, life: .7 + b / FAR.max * 1.1 }; };

// Mago: as três cores. Cada elemento acertado acende uma brasa; três diferentes em 8 s armam a Sobrecarga (Zone.Sign.cs: TrinityT).
export const TRINITY_T = 8;
export const ELEM_COLOR = { fogo: '#ff6a1a', gelo: '#9be3ff', agua: '#38bdf8', raio: '#fde047', terra: '#b07a45', vento: '#a7f3d0', planta: '#4ade80', veneno: '#84cc16', sombra: '#a855f7', luz: '#fff3c4', arcano: '#c4b5fd' };
export const elemColor = e => ELEM_COLOR[e] || ELEM_COLOR.arcano;
/** O servidor avisou: entrou o elemento `e` e agora são `count` acesos. Devolve a lista nova (mais velho primeiro), igual à dele. */
export function orbsAdd(list, e, count, now) { const l = list.filter(o => o.e !== e && now - o.t <= TRINITY_T); l.push({ e, t: now }); return l.slice(Math.max(0, l.length - Math.max(1, count))); }
/** As que ainda valem agora (a tela apaga sozinha aos 8 s; o servidor só limpa no próximo acerto). */
export const orbsNow = (list, now) => list.filter(o => now - o.t <= TRINITY_T);
