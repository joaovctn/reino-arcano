// Luz do dia em funções puras (polimento final): os números do ciclo dia/noite
// (core/daynight.js) extraídos para poder testar e afinar sem abrir o jogo.
// A referência visual é o vídeo do jogo de magia por gestos que inspirou o Reino
// Arcano: meio-dia claro e vivo, céu azul suave, cores saturadas — por isso a
// exposição do dia é 0,70 (antes 0,62) e o sol 3,6 (antes 3,2; visual/polish pedia 3,6). A noite não muda.
import { clamp, lerp, smooth } from './math.js';

// elev: altura do sol (-1 meia-noite, 1 meio-dia). k: 0 noite, 1 dia.
export const dayFactor = elev => smooth(-.12, .18, elev);
export const duskFactor = (elev, k) => Math.max(0, 1 - Math.abs(elev) / .3) * k;
// intensidade da luz principal (sol de dia, lua de noite)
export const sunIntensity = elev => elev > -.05 ? 3.6 * smooth(-.05, .25, elev) : .5 * smooth(.05, .3, -elev);
// exposição do tone mapping: a noite continua 0,95; o dia fica mais claro (0,70)
export const exposureFor = k => lerp(.95, .70, k);
export const fogDensityFor = k => lerp(.0019, .0011, k);
// brilho dourado da neblina contra o sol (0 à noite)
export const fogSunAmount = (elev, k, dusk) => (elev > -.05 ? 1 : 0) * (.35 + dusk * 1.1) * k;
// tinta da correção de cor: noite azulada, dia neutro, entardecer dourado
export const tintFor = (k, dusk) => [lerp(.9, 1.02, k) + dusk * .05, lerp(.96, 1, k), lerp(1.12, .97, k) - dusk * .04];
