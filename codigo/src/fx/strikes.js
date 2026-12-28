// Golpes de corpo inteiro (v75): qual movimento cada ataque usa e em que ritmo.
// @imports-begin
import { RAW, STRIKE_N } from './strikes_data.js';
// @imports-end
// POR QUE EXISTE: os golpes antigos eram 4 ou 5 poses escritas à mão só para os braços, e a mão PARAVA em cada pose.
// Aqui o movimento vem de animação feita por animador (KayKit, CC0) e mexe quadril, tronco, cabeça, pés e braços juntos.
// COMO FUNCIONA: "map" liga o tempo do golpe (0..1) ao quadro da animação. A preparação e a recuperação são esticadas e o corte
// é comprimido: é esse contraste de velocidade que dá peso. "hit" é o instante em que a lâmina passa; o dano usa o mesmo número.
export const STRIKES = {
  swing0: { clip: 'diagonal', dur: .66, hit: .27, step: 4.5, map: [[0, 1], [.17, 9.5], [.27, 12.6], [.36, 15], [1, 30]] },
  swing1: { clip: 'horizontal', dur: .66, hit: .27, step: 4.5, map: [[0, 14], [.17, 11], [.27, 8], [.37, 5.5], [1, 1]] },
  swing2: { clip: 'chop2', dur: .86, hit: .29, step: 7, two: 1, lift: .2, map: [[0, 4], [.2, 18], [.29, 24.6], [.35, 26.5], [.62, 31], [1, 49]] },
  // segunda volta do combo: estocada e meia-lua, para a luta não repetir sempre os mesmos três golpes
  swing3: { clip: 'stab', dur: .62, hit: .27, step: 6, map: [[0, 1], [.17, 9.4], [.27, 12.2], [.36, 14], [1, 48]] },
  swing4: { clip: 'slice2', dur: .7, hit: .27, step: 5, two: 1, map: [[0, 1], [.17, 9.4], [.27, 11.8], [.36, 14], [1, 33]] },
  'sword_shield:swing4': { clip: 'bash', dur: .64, hit: .28, step: 5, map: [[0, 4], [.18, 11], [.28, 13.2], [.4, 16], [1, 32]] },
  'sword_shield:swing2': { clip: 'chop', dur: .8, hit: .3, step: 7, lift: .14, map: [[0, 1], [.21, 13], [.3, 17.4], [.36, 19.5], [1, 32]] },
  dual0: { clip: 'dchop', dur: .74, hit: .25, hit2: .5, step: 4.5, map: [[0, 3], [.15, 12], [.25, 15.5], [.34, 19], [.44, 24], [.54, 27], [1, 38]] },
  dual1: { clip: 'dstab', dur: .66, hit: .27, step: 5, map: [[0, 1], [.18, 9.5], [.27, 12], [.34, 14], [1, 48]] },
  dual2: { clip: 'dslice', dur: .9, hit: .28, hit2: .42, step: 7, map: [[0, 2], [.18, 14.5], [.28, 18], [.38, 22], [.48, 25], [1, 35]] },
  // machado: pesado, gira o corpo inteiro. A volta usa o mesmo corte ao contrário
  'axe_2h:swing0': { clip: 'slice2', dur: .86, hit: .3, step: 5, two: 1, map: [[0, 1], [.2, 9.2], [.3, 12], [.4, 14.6], [1, 33]] },
  'axe_2h:swing1': { clip: 'slice2', dur: .86, hit: .3, step: 5, two: 1, map: [[0, 20], [.2, 15.5], [.3, 12], [.4, 9.2], [1, 1]] },
  'axe_2h:swing2': { clip: 'chop2', dur: 1.02, hit: .33, step: 7, two: 1, lift: .32, map: [[0, 2], [.23, 17], [.33, 24.8], [.39, 27], [.68, 31], [1, 49]] },
  'axe_2h:swing3': { clip: 'slice2', dur: .92, hit: .34, step: 4, two: 1, map: [[0, 3], [.22, 9.8], [.34, 12], [.62, 13.6], [1, 33]] },
  'axe_2h:swing4': { clip: 'chop2', dur: .9, hit: .3, step: 6, two: 1, lift: .18, map: [[0, 6], [.2, 18], [.3, 24.6], [.36, 26.5], [.64, 31], [1, 49]] },
  // lança: estocadas longas e secas; o fecho varre em volta
  'spear:swing0': { clip: 'stab2', dur: .66, hit: .26, step: 5, two: 1, map: [[0, 3], [.16, 9.2], [.26, 12.4], [.36, 14.4], [1, 48]] },
  'spear:swing1': { clip: 'stab2', dur: .62, hit: .25, step: 5, two: 1, map: [[0, 7], [.14, 9], [.25, 12.8], [.36, 15], [1, 48]] },
  'spear:swing2': { clip: 'slice2', dur: .9, hit: .3, step: 4, two: 1, map: [[0, 2], [.18, 9.4], [.3, 12], [.6, 14], [1, 33]] },
  'spear:swing3': { clip: 'stab2', dur: .72, hit: .24, hit2: .44, step: 6, two: 1, map: [[0, 5], [.14, 9.2], [.24, 12.6], [.33, 10.2], [.44, 13.4], [.54, 15], [1, 48]] },
  'spear:swing4': { clip: 'stab2', dur: .72, hit: .24, hit2: .44, step: 6, two: 1, map: [[0, 5], [.14, 9.2], [.24, 12.6], [.33, 10.2], [.44, 13.4], [.54, 15], [1, 48]] },
  'spear:charge': { clip: 'stab2', dur: .72, hit: .47, two: 1, map: [[0, 1], [.2, 7], [.4, 9.8], [.49, 12.6], [.6, 14], [1, 48]] },
  // montante: cortes de corpo inteiro que puxam o quadril; a volta aproveita o peso
  'greatsword:swing0': { clip: 'slice2', dur: .84, hit: .3, step: 6, two: 1, lift: .10, map: [[0, 1], [.2, 9], [.3, 12], [.4, 15], [1, 33]] },
  'greatsword:swing1': { clip: 'chop2', dur: .86, hit: .3, step: 5, two: 1, lift: .16, map: [[0, 5], [.2, 18], [.3, 24.6], [.37, 26.6], [.62, 31], [1, 49]] },
  'greatsword:swing2': { clip: 'slice2', dur: 1, hit: .33, step: 7, two: 1, map: [[0, 2], [.22, 9.4], [.33, 12], [.64, 14], [1, 33]] },
  'greatsword:swing3': { clip: 'slice2', dur: .84, hit: .3, step: 5, two: 1, map: [[0, 20], [.2, 15.5], [.3, 12], [.4, 9], [1, 1]] },
  'greatsword:swing4': { clip: 'stab2', dur: .8, hit: .29, step: 8, two: 1, map: [[0, 2], [.19, 9], [.29, 12.6], [.44, 14.6], [1, 48]] },
  // martelo: tudo desce de cima, com a pausa de quem levanta peso
  'hammer:swing0': { clip: 'chop2', dur: 1, hit: .36, step: 5, two: 1, lift: .26, map: [[0, 3], [.27, 17.4], [.36, 24.8], [.41, 26.8], [.7, 30], [1, 49]] },
  'hammer:swing1': { clip: 'slice2', dur: .98, hit: .34, step: 5, two: 1, map: [[0, 21], [.25, 16], [.34, 12], [.44, 9], [1, 1]] },
  'hammer:swing2': { clip: 'chop2', dur: 1.2, hit: .39, step: 8, two: 1, lift: .42, map: [[0, 1], [.31, 16.6], [.39, 25], [.44, 27], [.74, 30], [1, 49]] },
  'hammer:swing3': { clip: 'chop2', dur: .96, hit: .34, step: 6, two: 1, lift: .20, map: [[0, 6], [.25, 18], [.34, 24.8], [.4, 26.8], [.68, 30.6], [1, 49]] },
  'hammer:swing4': { clip: 'slice2', dur: .98, hit: .34, step: 4, two: 1, map: [[0, 1], [.25, 9], [.34, 12], [.62, 14], [1, 33]] },
  // lâmina curva: preparo curtíssimo, corte num piscar e pose segurada no fim
  'katana:swing0': { clip: 'horizontal', dur: .52, hit: .2, step: 7, map: [[0, 13], [.12, 11], [.2, 8], [.27, 5.4], [.6, 3.6], [1, 1]] },
  'katana:swing1': { clip: 'diagonal', dur: .52, hit: .2, step: 5, two: 1, map: [[0, 7], [.12, 9.8], [.2, 12.6], [.27, 15.2], [.6, 18], [1, 30]] },
  'katana:swing2': { clip: 'slice2', dur: .74, hit: .34, step: 10, two: 1, map: [[0, 7], [.27, 9.2], [.34, 12], [.41, 15], [.72, 18], [1, 33]] },
  'katana:swing3': { clip: 'diagonal', dur: .52, hit: .2, step: 6, map: [[0, 16], [.12, 14.6], [.2, 12.4], [.27, 9.8], [.6, 8], [1, 1]] },
  'katana:swing4': { clip: 'stab', dur: .54, hit: .2, step: 8, map: [[0, 6], [.12, 9.4], [.2, 12.4], [.3, 14], [1, 48]] },
  // foice: meia-lua larga, volta, e a ceifa de cima para dentro
  'scythe:swing0': { clip: 'slice2', dur: .82, hit: .3, step: 4, two: 1, map: [[0, 1], [.2, 9.2], [.3, 12], [.42, 15], [1, 33]] },
  'scythe:swing1': { clip: 'slice2', dur: .8, hit: .3, step: 4, two: 1, map: [[0, 21], [.2, 15.6], [.3, 12], [.42, 9], [1, 1]] },
  'scythe:swing2': { clip: 'chop2', dur: .98, hit: .32, step: 6, two: 1, lift: .26, map: [[0, 3], [.22, 17.4], [.32, 24.8], [.38, 26.8], [.66, 31], [1, 49]] },
  // lâmina arcana: esgrima leve, uma mão
  'spellblade:swing0': { clip: 'diagonal', dur: .58, hit: .24, step: 5, map: [[0, 4], [.15, 9.6], [.24, 12.6], [.33, 15], [1, 30]] },
  'spellblade:swing1': { clip: 'horizontal', dur: .56, hit: .24, step: 5, map: [[0, 14], [.15, 11], [.24, 8], [.33, 5.5], [1, 1]] },
  'spellblade:swing2': { clip: 'stab', dur: .62, hit: .25, step: 8, map: [[0, 3], [.16, 9.4], [.25, 12.4], [.36, 14], [1, 48]] },
  // adagas de arremesso: direita, esquerda cruzada e as duas juntas
  knife0: { clip: 'throw', dur: .4, hit: .3, map: [[0, 12], [.2, 17], [.3, 21.4], [.44, 25], [1, 41]] },
  knife1: { clip: 'horizontal', dur: .38, hit: .28, map: [[0, 13], [.17, 11], [.28, 8], [.4, 5.4], [1, 1]] },
  knife2: { clip: 'dstab', dur: .46, hit: .3, map: [[0, 5], [.2, 9.6], [.3, 12], [.4, 14], [1, 48]] },
  // varinha e adaga ritual: estalo de punho
  flick0: { clip: 'diagonal', dur: .36, hit: .26, map: [[0, 8], [.15, 10], [.26, 12.6], [.38, 14.6], [1, 30]] },
  flick1: { clip: 'horizontal', dur: .36, hit: .26, map: [[0, 12], [.15, 10.6], [.26, 8], [.38, 6], [1, 1]] },
  flick2: { clip: 'stab', dur: .4, hit: .28, map: [[0, 7], [.17, 9.6], [.28, 12.4], [.4, 14], [1, 48]] },
  charge: { clip: 'stab', dur: .72, hit: .47, map: [[0, 1], [.2, 7], [.4, 9.6], [.49, 12.6], [.6, 14], [1, 48]] },
  slam: { clip: 'chop2', dur: .95, hit: .35, two: 1, lift: .34, map: [[0, 1], [.24, 17], [.35, 25], [.42, 27], [.7, 31], [1, 49]] },
  'sword_shield:guard': { clip: 'block', dur: .8, hit: .2, map: [[0, 1], [.25, 9], [.8, 14], [1, 20]] },
  bash: { clip: 'bash', dur: .6, hit: .3, step: 6, map: [[0, 4], [.18, 11], [.3, 13.6], [.42, 16], [1, 32]] },
  cast: { clip: 'throw', dur: .6, hit: .5, map: [[0, 2], [.36, 15.5], [.5, 21.4], [.6, 24], [1, 41]] },
  cast1: { clip: 'diagonal', dur: .6, hit: .5, map: [[0, 1], [.36, 9.4], [.5, 12.8], [.6, 15], [1, 30]] },
  lance: { clip: 'throw', dur: .6, hit: .37, map: [[0, 9], [.25, 16.4], [.37, 21.4], [.48, 24], [1, 41]] },
  staffcast: { clip: 'shoot', dur: .55, hit: .2, map: [[0, 3], [.1, 5.6], [.2, 8.6], [.36, 11], [1, 28]] },
  staff1: { clip: 'diagonal', dur: .6, hit: .22, map: [[0, 6], [.11, 9.8], [.22, 12.8], [.33, 15], [1, 30]] },
  staff2: { clip: 'chop2', dur: .7, hit: .24, two: 1, map: [[0, 14], [.12, 20], [.24, 25], [.32, 26.6], [.65, 31], [1, 49]] },
  raise: { clip: 'raising', dur: 1, hit: .32, map: [[0, 0], [.14, 5], [.36, 14], [.72, 40], [1, 60]] },
  channel: { clip: 'long', dur: .95, hit: .4, map: [[0, 1], [.2, 9], [.6, 38], [.72, 47], [.85, 56], [1, 74]] }
};
// corpo reagindo: não são ataques, mas usam o mesmo motor. hold = fica na última pose · flat = sem o pulinho cômico do original · air = no ar
Object.assign(STRIKES, {
  hurt: { clip: 'hit', dur: .42, hit: .25, map: [[0, 0], [.25, 5], [1, 20]] },
  hurt2: { clip: 'hit2', dur: .62, hit: .2, map: [[0, 0], [.2, 6], [1, 26]] },
  die: { clip: 'die', dur: .95, hit: .5, hold: 1, flat: 1, map: [[0, 0], [.22, 4], [.62, 13], [.8, 16], [1, 24]] },
  jump: { clip: 'jump', dur: 1.2, hit: .5, hold: 1, air: 1, map: [[0, 0], [1, 32]] }
});
// Gestos do Mago: cada magia com o corpo dela. O efeito nasce no clique, então o gesto já começa no meio da preparação.
Object.assign(STRIKES, {
  mraise: { clip: 'raising', dur: .85, hit: .2, map: [[0, 2], [.2, 11], [.34, 16], [.62, 34], [1, 60]] },
  mpush: { clip: 'stab2', dur: .62, hit: .22, two: 1, map: [[0, 5], [.12, 9.6], [.22, 12.4], [.36, 15], [1, 48]] },
  msweep: { clip: 'slice2', dur: .72, hit: .2, two: 1, map: [[0, 6], [.1, 9.6], [.2, 12], [.32, 14.4], [1, 33]] },
  mcut: { clip: 'horizontal', dur: .6, hit: .2, map: [[0, 13], [.1, 10.6], [.2, 8], [.32, 5.6], [1, 1]] }
});
const GESTURE = { meteor: 'mraise', cataclysm: 'mraise', singularity: 'mraise', rockfall: 'mraise', pillar: 'mraise', heal: 'mraise', storm: 'mraise', wave: 'mpush', ice: 'mpush', blink: 'staffcast', quake: 'staff2', spikes: 'staff2', roots: 'staff2', rune: 'staff2', tornado: 'msweep', horizon: 'msweep' };
// n: quantas magias já saíram, para a mesma magia repetida não sair duas vezes igual
export const castGesture = (id, n = 0) => GESTURE[id] || ['staff1', 'mcut', 'staffcast'][n % 3];
export const strikeOf = (move, style) => STRIKES[style + ':' + move] || STRIKES[move] || null;
// duração e instante do impacto em segundos: quem causa o dano pergunta aqui, para a pancada e a lâmina nunca se separarem
export const strikeTime = (move, style, mul = 1) => { const s = strikeOf(move, style); return s ? { dur: s.dur * mul, hit: s.dur * s.hit * mul, step: s.step || 0 } : null; };

const cache = {};
export function clipData(name) {
  if (cache[name]) return cache[name]; const s = atob(RAW[name]), n = s.length / 2, out = new Float32Array(n);
  for (let i = 0; i < n; i++) { let q = s.charCodeAt(i * 2) | s.charCodeAt(i * 2 + 1) << 8; if (q > 32767) q -= 65536; out[i] = q / 8000; }
  return cache[name] = out;
}
const smooth = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
// curva que passa pelos pontos sem dar tranco nem voltar atrás (Hermite monotônica)
export function mapTime(map, u) {
  const n = map.length; if (u <= map[0][0]) return map[0][1]; if (u >= map[n - 1][0]) return map[n - 1][1]; let i = 0; while (u > map[i + 1][0]) i++;
  const sl = k => (map[k + 1][1] - map[k][1]) / (map[k + 1][0] - map[k][0]), tan = k => { if (k === 0) return sl(0); if (k === n - 1) return 0; const a = sl(k - 1), b = sl(k); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const h = map[i + 1][0] - map[i][0], t = (u - map[i][0]) / h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * map[i][1] + (t3 - 2 * t2 + t) * h * tan(i) + (3 * t2 - 2 * t3) * map[i + 1][1] + (t3 - t2) * h * tan(i + 1);
}
export function sampleStrike(def, u, out) {
  const N = STRIKE_N, d = clipData(def.clip), last = d.length / N - 1, f = Math.max(0, Math.min(last, mapTime(def.map, u))), i = Math.min(last - 1, Math.floor(f)), q = f - i, b = i * N, a = Math.max(0, i - 1) * N, c = b + N, e = Math.min(last, i + 2) * N;
  // curva entre quadros (Catmull-Rom): em linha reta, a mão fazia uma quina a cada quadro da animação original
  const q2 = q * q, q3 = q2 * q, wa = -.5 * q3 + q2 - .5 * q, wb = 1.5 * q3 - 2.5 * q2 + 1, wc = -1.5 * q3 + 2 * q2 + .5 * q, we = .5 * q3 - .5 * q2;
  for (let k = 0; k < N; k++) out[k] = d[a + k] * wa + d[b + k] * wb + d[c + k] * wc + d[e + k] * we; return out;
}
// erguida extra na preparação (o personagem original tem cabeça grande e não levanta a arma acima dela)
export const liftAt = (def, u) => !def.lift || u >= def.hit ? 0 : def.lift * smooth(u / (def.hit * .6)) * (1 - smooth((u - def.hit * .74) / (def.hit * .26)));
// o rastro da lâmina só existe durante o corte: antes e depois a arma está só se ajeitando
export const cutting = (def, u) => (u > def.hit - .1 && u < def.hit + .1) || (def.hit2 && u > def.hit2 - .1 && u < def.hit2 + .08) || false;
// quanto o golpe manda no corpo: entra rápido, sai devagar
export const holdWeight = u => smooth(u / .12);
export const strikeWeight = u => smooth(u / .12) * (1 - smooth((u - .62) / .38));
