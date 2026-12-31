// Braços, armas e armadura do herói (v59.8).
// @imports-begin
import * as THREE from 'three';
import { cutting, holdWeight, liftAt, sampleStrike, strikeOf, strikeWeight } from './strikes.js';
import { STRIKE_N } from './strikes_data.js';
import { GRIP2, POLE } from './polearms.js';
import { metalGear } from './gearmat.js';
import { armorId, capeMat, cloakId, gloveId, paintBody } from './outfit_mats.js';
import { ARMOR_ART, COLLAR_ART, GEAR_TINT, GLOVE_ART, Kit3, matsFor } from './ornaments.js';
import { skinKit } from './weapon_skins.js';
import { LEG_FAM, LEG_TINT, footArt, kneeArt, legFam, shinArt, thighArt } from './leg_art.js';
// @imports-end
// POR QUE EXISTE: os personagens .glb só têm 5 animações (parado, andar, correr, soco e morte), e a arma era
// presa ao osso da mão com ângulos fixos. Resultado: espada deitada na cintura, arco furando o ombro e o
// mesmo soco para todo ataque.
// COMO FUNCIONA (roda depois da animação normal, só na parte de cima do corpo):
//   1. cada estilo de arma tem uma POSE escrita no espaço do personagem (x = esquerda, y = cima, z = frente):
//      onde fica cada punho e para onde aponta o polegar — é o polegar que diz como a mão segura um cabo;
//   2. "cinemática inversa" de dois ossos: dado o punho, a lei dos cossenos diz onde o cotovelo tem de estar;
//   3. os golpes são listas de quadros-chave (tempo → pose); entre eles a pose é interpolada;
//   4. a arma é desenhada no punho JÁ na direção pedida pela pose. Por isso ela nunca fica torta.
// As pernas continuam com a animação original: dá para correr e bater ao mesmo tempo.

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, M4 = THREE.Matrix4, _tmpE = new THREE.Euler();
const UP = new V3(0, 1, 0), FRONT = new V3(0, 0, 1), LEFT = new V3(1, 0, 0);
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const FIELDS = ['r', 'rt', 'l', 'lt', 's', 'b']; // punho dir., polegar dir., punho esq., polegar esq., [torção, inclinação, escudo], corpo [giro do quadril, quanto agacha, quanto avança, abertura dos pés]
const P = (r, rt, l, lt, s = [0, 0, 0]) => ({ r, rt: norm(rt), l, lt: norm(lt), s, b: [0, 0, 0, 0] });

// ---------- poses de descanso ----------
const REST = {
  sword_1h: P([-.36, .98, .20], [.10, .62, .78], [.34, .93, .06], [-.25, .1, 1], [-.18, .03, 0]),
  dual_sword: P([-.38, 1.0, .22], [.22, .60, .78], [.38, 1.0, .26], [-.22, .60, .78], [0, .06, 0]),
  sword_shield: P([-.38, 1.0, .12], [-.02, .70, .70], [.20, 1.16, .36], [-.3, 1, .1], [-.30, .05, .15]),
  axe_2h: P([-.36, 1.02, .16], [.16, .86, -.42], [.34, .93, .06], [-.25, .1, 1], [-.14, .05, 0]),
  spear: P([-.40, 1.02, .12], [.04, .94, .30], [.34, .93, .06], [-.25, .1, 1], [-.18, .03, 0]),
  greatsword: P([-.13, 1.02, .37], [-.34, .90, .24], [-.07, .85, .32], [-.34, .90, .24], [-.30, .05, 0]),
  hammer: P([-.33, 1.12, .24], [-.42, .60, -.68], [.34, .93, .06], [-.25, .1, 1], [-.10, .06, 0]),
  katana: P([-.35, .95, .02], [-.10, -.22, -.97], [-.02, 1.02, .30], [-.6, .3, .7], [-.42, .06, 0]),
  scythe: P([-.36, 1.00, .22], [.10, .97, -.16], [.33, .95, .08], [-.25, .1, 1], [-.12, .05, 0]),
  spellblade: P([-.37, 1.02, .24], [-.16, .52, .84], [.33, 1.06, .24], [-.6, .5, .6], [-.22, .04, 0]),
  knives: P([-.36, 1.02, .28], [.30, .30, .90], [.36, 1.02, .28], [-.30, .30, .90], [0, .10, 0]),
  longbow: P([-.33, .95, .08], [.2, .1, 1], [.37, 1.06, .20], [-.16, .92, .36], [.10, .02, 0]),
  crossbow: P([-.17, 1.10, .24], [.42, .26, .87], [.05, 1.18, .50], [.62, .70, -.2], [-.18, .04, 0]),
  wand: P([-.34, 1.08, .30], [.06, .55, .83], [.34, .95, .06], [-.25, .1, 1], [-.14, .02, 0]),
  astral: P([-.19, 1.14, .38], [-1, .10, .1], [.19, 1.14, .38], [1, .10, .1], [0, .04, 0]),
  skullstaff: P([-.38, 1.14, .20], [-.05, 1, .12], [.34, .95, .06], [-.25, .1, 1], [0, .04, 0]),
  athame: P([-.35, 1.02, .24], [.35, -.30, .88], [.24, 1.10, .34], [1, .1, .1], [-.12, .06, 0]),
  bow: P([-.33, .95, .08], [.2, .1, 1], [.36, 1.0, .20], [-.30, .80, .52], [.10, .02, 0]),
  grimoire_orb: P([-.33, 1.14, .32], [-1, .05, .1], [.24, 1.10, .34], [1, .1, .1], [0, .05, 0]),
  staff: P([-.37, 1.16, .20], [-.06, 1, .10], [.34, .93, .04], [-.25, .1, 1], [0, .02, 0])
};
// Quanto cada braço obedece à animação de corrida [direita, esquerda]. O resto fica com a pose da arma.
// Antes era 0 para todos: as pernas corriam e as mãos ficavam congeladas na frente do corpo.
const PUMP = { sword_1h: [.72, 1], dual_sword: [.8, .8], sword_shield: [.75, .45], axe_2h: [.4, 1], spear: [.6, 1], bow: [.95, .6], grimoire_orb: [.6, .35], staff: [.5, .95],
  greatsword: [.4, 1], hammer: [.35, 1], katana: [.45, .9], scythe: [.45, 1], spellblade: [.6, 1], knives: [.85, .85], longbow: [.95, .5], crossbow: [.12, .12], wand: [.8, 1], astral: [.15, .15], skullstaff: [.5, .95], athame: [.8, .35] };
const DRAWS = new Set(['bow', 'longbow']), AIMS = new Set(['crossbow']);
const RUN = { // correndo: a arma acompanha o corpo em vez de ficar apontada para a frente
  sword_1h: P([-.40, .98, .04], [-.22, .72, .55], [.32, 1.02, .16], [-.25, .3, 1], [-.10, .10, 0]),
  dual_sword: P([-.44, .98, -.02], [-.55, .25, .60], [.44, .98, -.02], [.55, .25, .60], [0, .16, 0]),
  sword_shield: P([-.42, .98, .02], [-.24, .72, .50], [.24, 1.12, .30], [-.3, 1, .1], [-.16, .10, .15]),
  axe_2h: P([-.38, 1.06, .10], [.14, .80, -.55], [.32, 1.02, .16], [-.25, .3, 1], [-.10, .12, 0]),
  spear: P([-.42, .96, .02], [.05, .46, .88], [.32, 1.02, .16], [-.25, .3, 1], [-.10, .10, 0]),
  greatsword: P([-.36, 1.08, .12], [.12, .78, -.60], [.32, 1.02, .16], [-.25, .3, 1], [-.10, .14, 0]),
  hammer: P([-.36, 1.10, .14], [-.04, .70, -.70], [.32, 1.02, .16], [-.25, .3, 1], [-.08, .16, 0]),
  katana: P([-.40, .94, -.08], [-.20, -.10, -.97], [.30, 1.02, .16], [-.25, .3, 1], [-.12, .20, 0]),
  scythe: P([-.38, 1.06, .10], [.30, .70, -.62], [.32, 1.02, .16], [-.25, .3, 1], [-.10, .12, 0]),
  spellblade: P([-.41, .97, .02], [-.35, .45, -.70], [.32, 1.02, .16], [-.25, .3, 1], [-.10, .14, 0]),
  knives: P([-.42, .98, .02], [-.10, -.20, -.95], [.42, .98, .02], [.10, -.20, -.95], [0, .20, 0]),
  longbow: P([-.30, 1.02, .12], [.2, .3, 1], [.38, 1.02, .16], [-.12, .60, .78], [.05, .10, 0]),
  crossbow: P([-.20, 1.10, .22], [.60, .50, .55], [.10, 1.24, .42], [.62, .70, -.2], [-.12, .10, 0]),
  wand: P([-.38, 1.02, .16], [-.05, .60, .78], [.32, 1.02, .16], [-.25, .3, 1], [-.08, .08, 0]),
  astral: P([-.22, 1.12, .32], [-1, .10, .1], [.22, 1.12, .32], [1, .10, .1], [0, .10, 0]),
  skullstaff: P([-.38, 1.10, .14], [-.10, 1, .42], [.32, 1.0, .10], [-.25, .3, 1], [0, .10, 0]),
  athame: P([-.38, 1.00, .08], [.10, -.45, -.85], [.25, 1.08, .28], [1, .1, .1], [0, .14, 0]),
  bow: P([-.30, 1.02, .12], [.2, .3, 1], [.38, 1.0, .16], [-.12, .45, .85], [.05, .10, 0]),
  grimoire_orb: P([-.35, 1.12, .24], [-1, .05, .1], [.25, 1.08, .28], [1, .1, .1], [0, .10, 0]),
  staff: P([-.38, 1.10, .14], [-.10, 1, .42], [.32, 1.0, .10], [-.25, .3, 1], [0, .08, 0])
};

// ---------- golpes: [tempo 0..1, mudanças em relação ao descanso] ----------
const swing = {
  // 1º golpe: diagonal, de cima da direita para baixo da esquerda
  0: [[0, {}], [.16, { r: [-.34, 1.68, -.02], rt: [-.35, .75, -.60], s: [-.75, -.05, 0] }], [.34, { r: [-.16, 1.52, .46], rt: [-.12, .62, .80], s: [-.2, .1, 0] }],
    [.48, { r: [.10, 1.22, .55], rt: [.42, -.08, .92], s: [.35, .16, 0] }], [.64, { r: [.30, .98, .36], rt: [.90, -.42, .20], s: [.7, .18, 0] }], [.80, { r: [.28, .98, .34], rt: [.88, -.40, .16], s: [.62, .14, 0] }], [1, {}]],
  // 2º golpe: volta na horizontal, da esquerda para a direita
  1: [[0, {}], [.18, { r: [.26, 1.34, .32], rt: [.92, .30, -.18], s: [.72, .05, 0] }], [.36, { r: [.06, 1.32, .56], rt: [.55, .12, .86], s: [.25, .10, 0] }],
    [.50, { r: [-.26, 1.28, .52], rt: [-.45, .06, .90], s: [-.3, .10, 0] }], [.66, { r: [-.52, 1.22, .20], rt: [-.96, .10, .05], s: [-.72, .05, 0] }], [.82, { r: [-.50, 1.20, .18], rt: [-.94, .12, .05], s: [-.6, .04, 0] }], [1, {}]],
  // 3º golpe: de cima para baixo com as duas mãos no cabo
  2: [[0, {}], [.22, { r: [-.08, 1.86, .06], rt: [0, .25, -.95], l: [.06, 1.80, .10], lt: [0, .25, -.95], s: [0, -.24, 0] }], [.40, { r: [-.06, 1.62, .50], rt: [0, .70, .70], l: [.06, 1.54, .46], lt: [0, .70, .70], s: [0, .10, 0] }],
    [.52, { r: [-.05, 1.12, .60], rt: [0, -.16, .98], l: [.05, 1.10, .50], lt: [0, -.16, .98], s: [0, .36, 0] }], [.78, { r: [-.05, .98, .52], rt: [0, -.36, .93], l: [.05, .99, .42], lt: [0, -.36, .93], s: [0, .38, 0] }], [1, {}]]
};
const MOVES = {
  swing0: swing[0], swing1: swing[1], swing2: swing[2],
  // duas espadas: a esquerda responde logo depois da direita
  dual0: [[0, {}], [.14, { r: [-.36, 1.68, -.02], rt: [-.35, .75, -.6], l: [.42, 1.15, .10], lt: [.6, .6, .2], s: [-.6, 0, 0] }], [.36, { r: [.08, 1.25, .55], rt: [.45, -.05, .9], l: [.36, 1.68, .0], lt: [.35, .75, -.6], s: [.35, .1, 0] }],
    [.62, { r: [.22, 1.0, .32], rt: [.9, -.4, .2], l: [-.06, 1.22, .56], lt: [-.45, -.05, .9], s: [-.3, .15, 0] }], [.78, { r: [-.2, 1.0, .3], rt: [.4, .1, .9], l: [-.22, 1.0, .34], lt: [-.9, -.4, .2], s: [-.45, .15, 0] }], [1, {}]],
  dual1: [[0, {}], [.18, { r: [.18, 1.32, .30], rt: [.92, .25, 0], l: [-.18, 1.40, .32], lt: [-.92, .25, 0], s: [0, .12, 0] }], [.46, { r: [-.26, 1.32, .52], rt: [-.45, .08, .9], l: [.26, 1.36, .52], lt: [.45, .08, .9], s: [0, .05, 0] }],
    [.66, { r: [-.54, 1.26, .12], rt: [-.96, .15, 0], l: [.54, 1.28, .12], lt: [.96, .15, 0], s: [0, -.08, 0] }], [1, {}]],
  dual2: [[0, {}], [.24, { r: [-.20, 1.88, .02], rt: [-.1, .3, -.95], l: [.20, 1.88, .02], lt: [.1, .3, -.95], s: [0, -.24, 0] }], [.50, { r: [-.14, 1.14, .58], rt: [.05, -.15, .98], l: [.14, 1.14, .58], lt: [-.05, -.15, .98], s: [0, .36, 0] }],
    [.78, { r: [-.16, .98, .48], rt: [0, -.4, .92], l: [.16, .98, .48], lt: [0, -.4, .92], s: [0, .36, 0] }], [1, {}]],
  // planando: braços abertos segurando o pano, cabeça erguida
  soar: [[0, {}], [.2, { r: [-.78, 1.42, -.02], rt: [-.2, .3, .9], l: [.78, 1.42, -.02], lt: [.2, .3, .9], s: [0, -.22, 0] }], [.8, { r: [-.78, 1.42, -.02], rt: [-.2, .3, .9], l: [.78, 1.42, -.02], lt: [.2, .3, .9], s: [0, -.22, 0] }], [1, {}]],
  roll: [[0, {}], [.2, { r: [-.22, 1.12, .34], rt: [.5, .5, .7], l: [.22, 1.12, .34], lt: [-.5, .5, .7], s: [0, .2, 0] }], [.8, { r: [-.22, 1.12, .34], rt: [.5, .5, .7], l: [.22, 1.12, .34], lt: [-.5, .5, .7], s: [0, .2, 0] }], [1, {}]],
  charge: [[0, {}], [.18, { r: [-.40, 1.24, -.10], rt: [.10, .10, 1], s: [-.55, .28, .1] }], [.55, { r: [-.36, 1.26, .02], rt: [.10, .06, 1], s: [-.45, .30, .1] }], [.70, { r: [-.10, 1.34, .66], rt: [.04, .02, 1], s: [.35, .26, .1] }], [.86, { r: [-.10, 1.32, .64], rt: [.04, 0, 1], s: [.3, .2, .1] }], [1, {}]],
  spin: [[0, {}], [.10, { r: [-.50, 1.24, .22], rt: [-.95, .02, .25], l: [.46, 1.26, .10], lt: [.95, .05, .1], s: [-.3, .1, 0], b: [0, .13, 0, .7] }], [.90, { r: [-.52, 1.20, .16], rt: [-.98, -.05, .1], l: [.48, 1.24, .06], lt: [.98, 0, .05], s: [-.2, .1, 0], b: [0, .13, 0, .7] }], [1, {}]],
  slam: [[0, {}], [.36, { r: [-.07, 1.92, -.02], rt: [0, .05, -1], l: [.07, 1.86, .02], lt: [0, .05, -1], s: [0, -.3, 0] }], [.52, { r: [-.05, 1.05, .56], rt: [0, -.72, .70], l: [.05, 1.14, .52], lt: [0, -.72, .70], s: [0, .42, 0] }],
    [.84, { r: [-.05, .98, .52], rt: [0, -.80, .60], l: [.05, 1.08, .48], lt: [0, -.80, .60], s: [0, .45, 0] }], [1, {}]],
  shout: [[0, {}], [.22, { r: [-.26, 1.90, .10], rt: [-.05, 1, .05], l: [.42, 1.30, .22], lt: [.2, .9, .4], s: [0, -.2, .05], b: [0, .10, -.04, .9] }], [.75, { r: [-.26, 1.92, .10], rt: [-.05, 1, .05], l: [.44, 1.30, .20], lt: [.2, .9, .4], s: [0, -.22, .05], b: [0, .10, -.04, .9] }], [1, {}]],
  guard: [[0, {}], [.18, { r: [-.16, 1.30, .42], rt: [.85, .5, .1], l: [.14, 1.36, .46], lt: [-.2, 1, 0], s: [0, .12, .3], b: [0, .13, .02, 1] }], [.8, { r: [-.16, 1.30, .42], rt: [.85, .5, .1], l: [.14, 1.36, .46], lt: [-.2, 1, 0], s: [0, .12, .3], b: [0, .13, .02, 1] }], [1, {}]],
  // arco: 0 → 0,7 soltou a corda; a mão direita recua e o arco balança para a frente
  shot: [[0, { r: [-.17, 1.56, .10], rt: [.1, .9, .3], l: [.13, 1.52, .66], lt: [.06, 1, .02], s: [-.36, 0, 0], b: [-.5, .07, -.03, 1] }], [.09, { r: [-.44, 1.58, -.24], rt: [-.5, .8, .1], l: [.15, 1.55, .69], lt: [.02, .97, .22], s: [-.52, -.10, 0], b: [-.58, .05, -.10, 1] }], [.30, { r: [-.50, 1.46, -.22], rt: [-.6, .7, .3], l: [.15, 1.43, .66], lt: [.02, .82, .56], s: [-.44, .02, 0], b: [-.54, .09, -.06, 1] }], [.62, { r: [-.42, 1.16, .02], rt: [-.2, .5, .8], l: [.22, 1.22, .52], lt: [-.05, .85, .5], s: [-.25, .06, 0], b: [-.3, .06, 0, .8] }], [1, {}]],
  rain: [[0, { r: [-.10, 1.52, .14], rt: [.1, .8, -.3], l: [.16, 1.82, .48], lt: [.05, .68, -.70], s: [-.32, -.30, 0], b: [-.45, .12, -.08, 1.2] }], [.09, { r: [-.42, 1.38, -.26], rt: [-.5, .7, -.3], l: [.16, 1.88, .50], lt: [.05, .74, -.62], s: [-.48, -.40, 0], b: [-.55, .10, -.14, 1.2] }], [.4, { r: [-.46, 1.28, -.18], rt: [-.4, .8, 0], l: [.18, 1.78, .52], lt: [.05, .8, -.50], s: [-.42, -.26, 0], b: [-.5, .14, -.08, 1.2] }], [.72, { r: [-.40, 1.10, .04], rt: [-.1, .5, .8], l: [.24, 1.40, .50], lt: [0, .95, 0], s: [-.2, 0, 0], b: [-.25, .07, 0, .8] }], [1, {}]],
  // besta: 0 → já disparou; o coice sobe a ponta, a mão esquerda volta para armar
  xshot: [[0, { r: [-.14, 1.44, .22], rt: [.05, .02, 1], l: [.03, 1.44, .52], lt: [.75, .65, .05], s: [-.30, .04, 0], b: [-.38, .06, 0, 1] }], [.12, { r: [-.17, 1.47, .12], rt: [.05, .26, .97], l: [.02, 1.52, .42], lt: [.75, .65, .05], s: [-.38, -.10, 0], b: [-.44, .05, -.08, 1] }], [.34, { r: [-.16, 1.36, .20], rt: [.12, -.18, .98], l: [.03, 1.30, .46], lt: [.75, .65, .05], s: [-.28, .10, 0], b: [-.36, .08, -.02, 1] }], [.58, { r: [-.17, 1.24, .24], rt: [.2, -.34, .92], l: [-.05, 1.20, .28], lt: [.75, .65, .05], s: [-.22, .18, 0], b: [-.25, .08, 0, 1] }], [1, {}]],
  // esfera astral: junta as duas mãos no peito e empurra o orbe
  orbpush: [[0, {}], [.26, { r: [-.17, 1.26, .20], rt: [-.9, .35, .1], l: [.17, 1.26, .20], lt: [.9, .35, .1], s: [0, -.12, 0], b: [0, .08, -.07, 1] }], [.44, { r: [-.15, 1.40, .68], rt: [-.7, .7, .1], l: [.15, 1.40, .68], lt: [.7, .7, .1], s: [0, .20, 0], b: [0, .10, .08, 1] }], [.70, { r: [-.17, 1.38, .64], rt: [-.7, .7, .1], l: [.17, 1.38, .64], lt: [.7, .7, .1], s: [0, .16, 0], b: [0, .09, .06, 1] }], [1, {}]],
  // erguer os mortos: a arma fica em pé ao lado do corpo e a mão livre sobe devagar, palma para cima, chamando
  command: [[0, {}], [.18, { l: [.30, .95, .42], lt: [.2, .9, .4], r: [-.40, 1.10, .08], rt: [-.15, 1, .1], s: [0, .10, 0] }], [.5, { l: [.24, 1.50, .56], lt: [.1, 1, .2], r: [-.42, 1.12, .04], rt: [-.15, 1, .05], s: [0, -.14, 0] }], [.85, { l: [.24, 1.52, .56], lt: [.1, 1, .2], r: [-.42, 1.12, .04], rt: [-.15, 1, .05], s: [0, -.14, 0] }], [1, {}]],
  // magia negra
  cast: [[0, {}], [.30, { r: [-.30, 1.40, .10], rt: [-.9, .4, .1], s: [-.42, 0, 0] }], [.50, { r: [-.10, 1.46, .66], rt: [-.8, .6, .1], s: [.32, .12, 0] }], [.75, { r: [-.10, 1.46, .66], rt: [-.8, .6, .1], s: [.3, .1, 0] }], [1, {}]],
  channel: [[0, {}], [.2, { r: [-.18, 1.48, .60], rt: [-1, .2, 0], l: [.24, 1.20, .40], lt: [1, .1, .1], s: [.15, .05, 0] }], [.7, { r: [-.24, 1.34, .42], rt: [-1, .1, 0], l: [.24, 1.22, .38], lt: [1, .1, .1], s: [0, -.08, 0] }], [1, {}]],
  raise: [[0, {}], [.25, { r: [-.34, .90, .46], rt: [-1, 0, 0], s: [0, .3, 0] }], [.65, { r: [-.32, 1.76, .34], rt: [-1, .1, 0], l: [.28, 1.30, .36], lt: [1, .1, .1], s: [0, -.16, 0] }], [.85, { r: [-.32, 1.78, .32], rt: [-1, .1, 0], l: [.28, 1.30, .36], lt: [1, .1, .1], s: [0, -.16, 0] }], [1, {}]],
  // cajado: ergue e empurra para a frente
  staffcast: [[0, {}], [.25, { r: [-.34, 1.52, .12], rt: [-.12, 1, -.22], s: [-.32, -.05, 0] }], [.5, { r: [-.20, 1.40, .58], rt: [.04, .86, .52], l: [.22, 1.30, .46], lt: [-.2, .8, .5], s: [.18, .12, 0] }], [.78, { r: [-.20, 1.40, .56], rt: [.04, .88, .48], l: [.22, 1.30, .44], lt: [-.2, .8, .5], s: [.16, .1, 0] }], [1, {}]],
  // gestos (ui/gestures.js): sem efeito no combate
  g_saudar: [[0, {}], [.18, { l: [.46, 1.72, .22], lt: [-.2, .3, -1], s: [.1, 0, 0] }], [.34, { l: [.58, 1.70, .20], lt: [-.2, .3, -1], s: [.1, 0, 0] }], [.5, { l: [.40, 1.74, .22], lt: [-.2, .3, -1], s: [.1, 0, 0] }], [.66, { l: [.58, 1.70, .20], lt: [-.2, .3, -1], s: [.1, 0, 0] }], [.82, { l: [.44, 1.72, .22], lt: [-.2, .3, -1], s: [.1, 0, 0] }], [1, {}]],
  g_vitoria: [[0, {}], [.16, { r: [-.24, 1.96, .10], rt: [0, 1, 0], l: [.34, 1.92, .08], lt: [0, 1, 0], s: [0, -.22, 0] }], [.4, { r: [-.24, 1.84, .14], rt: [0, 1, .1], l: [.34, 1.82, .12], lt: [0, 1, .1], s: [0, -.12, 0] }], [.6, { r: [-.24, 1.98, .08], rt: [0, 1, 0], l: [.34, 1.94, .06], lt: [0, 1, 0], s: [0, -.24, 0] }], [.84, { r: [-.24, 1.96, .10], rt: [0, 1, 0], l: [.34, 1.92, .08], lt: [0, 1, 0], s: [0, -.22, 0] }], [1, {}]],
  g_provocar: [[0, {}], [.18, { l: [.22, 1.36, .56], lt: [1, .2, 0], s: [.2, -.1, 0] }], [.34, { l: [.20, 1.52, .36], lt: [1, .2, 0], s: [.2, -.12, 0] }], [.5, { l: [.22, 1.34, .58], lt: [1, .2, 0], s: [.2, -.1, 0] }], [.66, { l: [.20, 1.52, .36], lt: [1, .2, 0], s: [.2, -.12, 0] }], [.84, { l: [.22, 1.36, .54], lt: [1, .2, 0], s: [.2, -.1, 0] }], [1, {}]],
  g_reverencia: [[0, {}], [.3, { r: [-.46, .96, .02], rt: [-.6, .5, .4], l: [.06, 1.22, .30], lt: [-.4, 1, .1], s: [0, .62, 0] }], [.72, { r: [-.48, .96, 0], rt: [-.6, .5, .4], l: [.06, 1.20, .30], lt: [-.4, 1, .1], s: [0, .66, 0] }], [1, {}]],
  g_apontar: [[0, {}], [.2, { l: [.16, 1.50, .70], lt: [-.2, 1, 0], s: [-.34, .06, 0] }], [.8, { l: [.16, 1.50, .70], lt: [-.2, 1, 0], s: [-.34, .06, 0] }], [1, {}]],
  g_jurar: [[0, {}], [.2, { r: [-.08, 1.36, .34], rt: [.2, 1, 0], l: [.02, 1.40, .30], lt: [-1, .3, 0], s: [0, .08, 0] }], [.84, { r: [-.08, 1.36, .34], rt: [.2, 1, 0], l: [.02, 1.40, .30], lt: [-1, .3, 0], s: [0, .10, 0] }], [1, {}]],
  g_luto: [[0, {}], [.24, { r: [-.12, 1.06, .34], rt: [.3, -.9, .2], l: [.10, 1.08, .34], lt: [-.3, -.9, .2], s: [0, .40, 0] }], [.88, { r: [-.12, 1.04, .34], rt: [.3, -.9, .2], l: [.10, 1.06, .34], lt: [-.3, -.9, .2], s: [0, .44, 0] }], [1, {}]],
  g_rir: [[0, {}], [.14, { l: [.12, 1.16, .32], lt: [-.6, .8, 0], s: [0, -.20, 0] }], [.28, { l: [.12, 1.14, .32], lt: [-.6, .8, 0], s: [0, -.06, 0] }], [.42, { l: [.12, 1.16, .32], lt: [-.6, .8, 0], s: [0, -.22, 0] }], [.56, { l: [.12, 1.14, .32], lt: [-.6, .8, 0], s: [0, -.06, 0] }], [.7, { l: [.12, 1.16, .32], lt: [-.6, .8, 0], s: [0, -.20, 0] }], [.86, { l: [.12, 1.14, .32], lt: [-.6, .8, 0], s: [0, -.08, 0] }], [1, {}]]
};
export const MOVE_NAMES = Object.keys(MOVES);
export const REST_STYLES = Object.keys(REST);

const lerp = (a, b, k) => a + (b - a) * k, clamp01 = x => Math.max(0, Math.min(1, x));
// ⚠️ pura: devolve a pose (números) de um estilo em um instante. Testada no Node.
export function samplePose(style, st = {}) {
  const base = REST[style] || REST.staff, run = RUN[style] || RUN.staff, k = Math.max(0, Math.min(1, ((st.speed || 0) - 2) / 9));
  const out = {}; for (const f of FIELDS) out[f] = base[f].map((v, i) => lerp(v, run[f][i], k));
  // respiração parado; balanço dos braços andando
  const ph = st.phase || 0, bob = (st.speed || 0) > .8 ? .022 + .02 * k : .008, sw = (st.speed || 0) > .8 ? .03 + .05 * k : 0;
  out.r[1] += Math.sin(ph * 2) * bob; out.l[1] += Math.sin(ph * 2 + .5) * bob; out.r[2] += Math.sin(ph) * sw; out.l[2] -= Math.sin(ph) * sw;
  const keys = MOVES[st.move];
  if (keys) {
    const u = Math.max(0, Math.min(1, st.u || 0)); let i = 0; while (i < keys.length - 2 && u > keys[i + 1][0]) i++;
    const [t0, a] = keys[i], [t1, b] = keys[i + 1]; let q = (u - t0) / Math.max(1e-4, t1 - t0); q = Math.max(0, Math.min(1, q)); // a mão passa pelas poses do meio sem parar (Catmull-Rom); só descansa na primeira, na última e quando duas poses vizinhas são quase iguais
    const h = t1 - t0, z = keys[i - 1], y = keys[i + 2], q2 = q * q, q3 = q2 * q;
    for (const f of FIELDS) { const O = out[f], A = a[f] || O, B = b[f] || O, Z = z && (z[1][f] || O), Y = y && (y[1][f] || O);
      out[f] = O.map((_, n) => { const d = B[n] - A[n], m = (v0, v1) => v0 * v1 <= 0 ? 0 : Math.sign(v0) * Math.min(Math.abs(v0 + v1) / 2, 3 * Math.min(Math.abs(v0), Math.abs(v1))), s1 = d / h, ma = Z ? m((A[n] - Z[n]) / (t0 - z[0]), s1) : 0, mb = Y ? m(s1, (Y[n] - B[n]) / (y[0] - t1)) : 0;
        return (2 * q3 - 3 * q2 + 1) * A[n] + (q3 - 2 * q2 + q) * h * ma + (3 * q2 - 2 * q3) * B[n] + (q3 - q2) * h * mb; }); }
  } else if (st.draw > 0 && AIMS.has(style)) { // besta: sobe ao ombro e mira pela linha do virote
    const a = Math.min(1, st.draw * 1.8), T = { r: [-.14, 1.44, .22], rt: [.05, .02, 1], l: [.03, 1.44, .52], lt: [.75, .65, .05], s: [-.30, .04, 0], b: [-.38, .06, 0, 1] }; for (const f of FIELDS) out[f] = out[f].map((v, n) => lerp(v, T[f][n], a));
  } else if (st.draw > 0 && DRAWS.has(style)) { // puxando a corda
    const d = Math.min(1, st.draw), a = Math.min(1, d * 2.6), pull = Math.max(0, (d - .3) / .7);
    const T = { r: [lerp(.06, -.17, pull), 1.54, lerp(.50, .10, pull)], rt: [.1, .9, .3], l: [.13, 1.52, .66], lt: [.06, 1, .02], s: [-.36, 0, 0], b: [-.5, .04 + .05 * pull, -.05 * pull, 1] };
    for (const f of FIELDS) out[f] = out[f].map((v, n) => lerp(v, T[f][n], a));
  }
  out.rt = norm(out.rt); out.lt = norm(out.lt);
  return out;
}

// ---------- modelos feitos aqui: arco recurvo, flecha, ombreiras, braçadeiras e capa ----------
const std = (color, metalness, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: 1.1, ...extra });
// tubo de seção achatada ao longo de uma curva (as lâminas do arco são largas no meio e finas na ponta)
export function limbGeo(pts, w0, w1, t0, t1) {
  const curve = new THREE.CatmullRomCurve3(pts), n = 14, pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, p = curve.getPoint(u), tan = curve.getTangent(u), nrm = new V3(1, 0, 0), bi = tan.clone().cross(nrm).normalize(), w = lerp(w0, w1, u), t = lerp(t0, t1, u);
    for (const [a, b] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) pos.push(p.x + nrm.x * w * a + bi.x * t * b, p.y + bi.y * t * b, p.z + bi.z * t * b);
    if (i < n) for (let s = 0; s < 4; s++) { const A = i * 4 + s, B = i * 4 + (s + 1) % 4; idx.push(A, B, A + 4, B, B + 4, A + 4); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}
export const TIP = { y: .74, z: -.13 };
export function buildBow(tier = 0) {
  const g = new THREE.Group(), K = skinKit({}), wood = K.steel || std(['#4a2f1a', '#3b2a22', '#2c2430', '#20242e', '#16171f'][Math.min(4, tier)], .08 + tier * .1, .55), metal = K.gold || std('#a8895a', .85, .34), wrap = std('#1b1310', 0, .9);
  for (const s of [1, -1]) {
    const m = new THREE.Mesh(limbGeo([new V3(0, s * .07, 0), new V3(0, s * .24, .045), new V3(0, s * .48, .0), new V3(0, s * .66, -.12), new V3(0, s * .75, -.115), new V3(0, s * .80, -.06)], .021, .010, .013, .006), wood); m.castShadow = true; g.add(m);
    const nock = new THREE.Mesh(new THREE.ConeGeometry(.013, .05, 6), metal); nock.position.set(0, s * .81, -.045); nock.rotation.x = s > 0 ? .7 : Math.PI - .7; g.add(nock);
    const band = new THREE.Mesh(new THREE.TorusGeometry(.021, .006, 6, 12).rotateX(Math.PI / 2), metal); band.position.set(0, s * .10, .008); g.add(band);
  }
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(.021, .021, .17, 10), wrap); g.add(grip);
  const cordM = new THREE.MeshBasicMaterial({ color: '#d9d2c0' }); g.userData.cord = [0, 1].map(() => { const c = new THREE.Mesh(new THREE.CylinderGeometry(.0035, .0035, 1, 4).translate(0, .5, 0), cordM); g.add(c); return c; });
  return g;
}
const arrowParts = () => {
  const m = { shaft: std('#6b4a2b', 0, .7), tip: std('#c9d1da', .9, .28), fl: std('#7a1f1f', 0, .9, { side: THREE.DoubleSide }) };
  const fl = new THREE.BufferGeometry(); fl.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .02, 0, 0, .17, .034, 0, .015, 0, 0, .17, .034, 0, .115, .034, 0, .015], 3)); fl.computeVertexNormals();
  return { shaft: new THREE.CylinderGeometry(.0065, .0065, .78, 6).rotateX(Math.PI / 2).translate(0, 0, .39), tip: new THREE.ConeGeometry(.017, .075, 4).rotateX(Math.PI / 2).translate(0, 0, .815), fl, m };
};
let AP = null;
// flecha de verdade: encaixe em z = 0, ponta de aço em z = 0,85 e três penas
export function buildArrow() {
  AP ||= arrowParts(); const g = new THREE.Group(); g.add(new THREE.Mesh(AP.shaft, AP.m.shaft), new THREE.Mesh(AP.tip, AP.m.tip));
  for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(AP.fl, AP.m.fl); f.rotation.z = i * 2.094 + .52; g.add(f); }
  g.traverse(o => { if (o.isMesh) o.userData.__glbShared = true; }); return g;
}
const CW = 7, CH = 9;
function buildCape(cloak) {
  const geo = new THREE.PlaneGeometry(1, 1, CW - 1, CH - 1); geo.attributes.position.setUsage(THREE.DynamicDrawUsage);
  const m = new THREE.Mesh(geo, capeMat(cloak)); m.castShadow = true; m.frustumCulled = false; return m;
}

// ---------- o esqueleto ----------
const _qa = new Q4(), _qb = new Q4(), _bh = new Q4(), _bt = new Q4(), _bi = new Q4(), NOB = [0, 0, 0, 0], _s0 = new Q4(), _s1 = new Q4(), _s2 = new Q4();
const _m = new M4(), _m2 = new M4(), _q = new Q4(), _q2 = new Q4(), _gq = new Q4(), _s = new V3();
const v = Array.from({ length: 16 }, () => new V3());
const basis = (x, y, z, out) => out.setFromRotationMatrix(_m.makeBasis(x, y, z));
// quaternion que leva os eixos (a = polegar, f = dedos) locais para os do mundo
function frameQuat(up, fwd, out) { const z = v[13].copy(fwd).addScaledVector(up, -fwd.dot(up)); if (z.lengthSq() < 1e-5) z.set(up.y, up.z, up.x).addScaledVector(up, -v[13].dot(up)); z.normalize(); const x = v[14].crossVectors(up, z).normalize(); return basis(x, up, z, out); }

export class ArmRig {
  constructor(group, inst, style = 'staff') {
    this.group = group; this.inst = inst; this.style = style; this.b = {}; this.items = []; this.extra = []; this.phase = 0; this.trail = []; this.tip = new V3(); this.base = new V3(); this.st = { speed: 0 }; this.cape = null; this.ok = false;
    let skinned = null; inst.traverse(o => { if (o.isSkinnedMesh) skinned ||= o; });
    if (!skinned) return;
    const bones = skinned.skeleton.bones, find = n => bones.find(b => b.name.replace(/^mixamorig:?/, '') === n), bind = {};
    for (const n of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Head', 'headfront', 'LeftArm', 'LeftForeArm', 'LeftHand', 'LeftHandMiddle4', 'RightArm', 'RightForeArm', 'RightHand', 'RightHandMiddle4', 'LeftLeg', 'RightLeg', 'LeftUpLeg', 'RightUpLeg', 'LeftFoot', 'RightFoot']) {
      const b = find(n); if (!b) return; this.b[n] = b; bind[n] = skinned.skeleton.boneInverses[bones.indexOf(b)].clone().invert();
    }
    const at = n => new V3().setFromMatrixPosition(bind[n]);
    const up = at('Head').sub(at('Hips')).normalize(), front = at('headfront').sub(at('Head')); front.addScaledVector(up, -front.dot(up)).normalize(); const left = new V3().crossVectors(up, front).normalize();
    this.bindQ = {}; const axes = new Q4().setFromRotationMatrix(new M4().makeBasis(left, up, front)); // eixos do personagem na pose de fábrica
    for (const n in bind) { bind[n].decompose(v[0], _q, _s); this.bindQ[n] = _q.clone().invert().multiply(axes); } // leva um vetor "do personagem" para dentro do osso
    this.hand = {};
    for (const S of ['Left', 'Right']) { const f = this.b[S + 'HandMiddle4'].position.clone().normalize(), t = FRONT.clone().applyQuaternion(this.bindQ[S + 'Hand']); t.addScaledVector(f, -t.dot(f)).normalize(); this.hand[S] = new Q4().copy(frameQuat(t, f, _q2)).invert(); }
    this.marks = this.measure(skinned); this.chest = at('Spine2').applyMatrix4(this.marks.M); this.cur = samplePose(style); this.ok = true;
    this.legs = ['Left', 'Right'].map(S => ({ a: find(S + 'UpLeg'), b: find(S + 'Leg'), c: find(S + 'Foot'), p: new V3(), q: new Q4(), dy: 0 })); if (this.legs.some(l => !l.a || !l.b || !l.c)) this.legs = null;
  }
  // prende um objeto num osso, descrito nos eixos do personagem (metros)
  bindTo(bone, obj, off, rot = null) {
    const b = this.b[bone]; b.updateWorldMatrix(true, false); b.getWorldScale(_s); const k = 1 / Math.max(1e-4, _s.x);
    obj.position.copy(off).applyQuaternion(this.bindQ[bone]).multiplyScalar(k); obj.quaternion.copy(this.bindQ[bone]); if (rot) obj.quaternion.multiply(_q.setFromEuler(rot)); obj.scale.multiplyScalar(k); b.add(obj); this.extra.push(obj);
  }
  clear(list) { for (const o of list) { (o.obj || o).parent?.remove(o.obj || o); (o.obj || o).traverse(m => { if (m.isMesh && m.userData.__own) { m.geometry.dispose(); } }); } list.length = 0; }
  // modelo .glb da arma → eixo longo em +Y, com o cabo na origem
  addItem(kind, hand, tpl, opt = {}) {
    if (this.dead) return null; let obj = tpl; if (opt.glb) {
      const box = new THREE.Box3().setFromObject(tpl), c = box.getCenter(new V3()), sz = box.getSize(new V3()); tpl.position.sub(c); obj = new THREE.Group(); const turn = new THREE.Group(); turn.add(tpl); obj.add(turn);
      if (opt.rot) turn.rotation.set(...opt.rot); if (opt.off) turn.position.set(...opt.off); this.sz = sz;
    }
    obj.userData.__glbWeapon = true; obj.scale.setScalar(opt.scale || 1); obj.traverse(o => { if (o.isMesh) o.castShadow = true; }); this.group.add(obj);
    this.items.push({ kind, hand, obj, len: opt.len || 0, base: opt.base || .16, out: opt.out || 0 }); return obj;
  }
  // medidas do manequim (fx/outfit_mats.js): leva a malha, na pose de fábrica, para um espaço igual nas quatro classes
  measure(skinned) {
    const S = skinned.skeleton, at = n => { const i = S.bones.findIndex(b => b.name.replace(/^mixamorig:?/, '') === n); return i < 0 ? null : new V3().setFromMatrixPosition(S.boneInverses[i].clone().invert()); }, H = at('Hips'), D = at('Head'), F = at('headfront'), up = D.clone().sub(H), inv = up.length() / .62; up.normalize(); const fr = F.sub(D); fr.addScaledVector(up, -fr.dot(up)).normalize(); const lf = new V3().crossVectors(up, fr), k = 1 / inv;
    const M = new M4().set(lf.x * k, lf.y * k, lf.z * k, -lf.dot(H) * k, up.x * k, up.y * k, up.z * k, -up.dot(H) * k, fr.x * k, fr.y * k, fr.z * k, -fr.dot(H) * k, 0, 0, 0, 1), q = n => at(n).applyMatrix4(M), head = S.bones.findIndex(b => b.name.replace(/^mixamorig:?/, '') === 'Head'), P = skinned.geometry.attributes.position, J = skinned.geometry.attributes.skinIndex, W = skinned.geometry.attributes.skinWeight, l = [[], [], []], t = new V3();
    for (let i = 0; i < P.count; i++) { let w = 0; for (let c = 0; c < 4; c++) if (J.getComponent(i, c) === head) w += W.getComponent(i, c); if (w < .6) continue; t.fromBufferAttribute(P, i).applyMatrix4(M); if (t.y < .72) continue; l[0].push(Math.abs(t.x)); l[1].push(t.y - .62); l[2].push(t.z); } for (const a of l) a.sort((x, y) => x - y); const c = (a, u) => a[Math.min(a.length - 1, a.length * u | 0)] || 0;
    // cintura e peito de verdade: o mago é largo de túnica, o arqueiro é fino. Cinto e emblema se ajustam a isso
    const Arm = ['LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand', 'Head'].map(n => S.bones.findIndex(b => b.name.replace(/^mixamorig:?/, '') === n)), box = (y0, y1, xm) => { const xs = [], zs = []; for (let i = 0; i < P.count; i++) { let bad = 0; for (let c = 0; c < 4; c++) if (Arm.includes(J.getComponent(i, c))) bad += W.getComponent(i, c); if (bad > .3) continue; t.fromBufferAttribute(P, i).applyMatrix4(M); if (t.y < y0 || t.y > y1 || Math.abs(t.x) > .3 || t.z < -.24) continue; xs.push(Math.abs(t.x)); if (Math.abs(t.x) < xm) zs.push(t.z); } xs.sort((a, b) => a - b); zs.sort((a, b) => a - b); return { w: c(xs, .93) || .185, f: c(zs, .95) || .155, b: c(zs, .06) || -.14 }; }, mid = n => q('Left' + n).add(q('Right' + n).multiply(new V3(-1, 1, 1))).multiplyScalar(.5), kn = mid('Leg'), an = mid('Foot');
    let sk = 0; for (let i = 0; i < P.count; i++) { t.fromBufferAttribute(P, i).applyMatrix4(M); if (t.y < -.6 && t.y > -1 && Math.abs(t.x) < .022) sk++; }
    // o osso da perna nem sempre passa pelo meio dela (no arqueiro fica na frente): mede o meio pela malha
    const midZ = (y, x) => { let a = 9, b = -9; for (let i = 0; i < P.count; i++) { t.fromBufferAttribute(P, i).applyMatrix4(M); if (Math.abs(t.y - y) > .045 || Math.abs(Math.abs(t.x) - x) > .10) continue; a = Math.min(a, t.z); b = Math.max(b, t.z); } return a > b ? null : (a + b) / 2; }, kneeZ = kn.z; if (sk <= 4) { kn.z += ((midZ(kn.y - .02, kn.x) ?? kn.z) - kn.z) * .5; /* metade: a barra do casaco atrás do joelho puxa a conta */ const h = kn.y + (an.y - kn.y) * .75, zz = midZ(h, an.x); if (zz !== null) an.z = kn.z + (zz - kn.z) / .75; }
    return { M, inv, head, legZ: kn.z - kneeZ, skirt: sk > 4 ? 1 : 0, fore: ['Left', 'Right'].map(s => q(s + 'Hand').sub(q(s + 'ForeArm'))), thigh: q('LeftLeg').sub(q('LeftUpLeg')), foot: this.toes(P, M, (q('LeftFoot').y + q('RightFoot').y) / 2, (q('LeftFoot').z + q('RightFoot').z) / 2), waist: box(-.05, .09, .10), bust: box(.33, .47, .09), K: new THREE.Vector4(kn.x, kn.z, an.x, an.z), H: { w: Math.max(.10, c(l[0], .985)), top: Math.max(.24, c(l[1], .97)), f: Math.max(.12, c(l[2], .98)), b: Math.min(-.08, c(l[2], .02)) }, X: new THREE.Vector4((q('LeftArm').x - q('RightArm').x) / 2 * .98, (q('LeftForeArm').x - q('RightForeArm').x) / 2, (q('LeftHand').x - q('RightHand').x) / 2, (q('LeftHandMiddle4').x - q('RightHandMiddle4').x) / 2), Y: new THREE.Vector4((q('LeftLeg').y + q('RightLeg').y) / 2, (q('LeftFoot').y + q('RightFoot').y) / 2, .62, .62 + Math.max(.24, c(l[1], .97))) };
  }
  // onde fica a ponta do pé, contada a partir do tornozelo
  toes(P, M, ay, az) { const t = new V3(); let y = 9, z = -9; for (let i = 0; i < P.count; i++) { t.fromBufferAttribute(P, i).applyMatrix4(M); if (t.y > ay + .02 || Math.abs(t.x) > .28) continue; y = Math.min(y, t.y - ay); z = Math.max(z, t.z - az); } return { y: y > 1 ? -.08 : y, z: z < 0 ? .16 : z }; }
  // peça de volume no osso, medida no manequim
  hang(bone, kit) { if (!Object.keys(kit.g).length) return; const g = kit.done(), k = this.unit ||= v[0].setFromMatrixPosition(this.b.Head.matrixWorld).distanceTo(v[1].setFromMatrixPosition(this.b.Hips.matrixWorld)) / .62; const B = bone === 'Hips' ? [this.marks.waist, .185, .155, .155] : bone === 'Spine2' ? [this.marks.bust, 0, .163, .130] : null; if (B) { const w = B[0], sz = (w.f - w.b + .02) / (B[2] + B[3]); for (const c of g.children) { c.scale.set(B[1] ? (w.w + .012) / B[1] : 1, 1, sz); c.position.z = w.f + .010 - B[2] * sz; } } g.scale.setScalar(k); this.bindTo(bone, g, new V3()); return g; }
  dress({ armor, gloves, cloak, legs, boots, noHelm } = {}) { this.isFar = false; // peças vestidas por cima do modelo: pintura do corpo + volumes + capa, cada item com a sua
    if (this.dead) return; this.clear(this.extra); this.helm = null; if (this.cape) { this.group.remove(this.cape); this.cape.geometry.dispose(); this.cape.material.dispose(); this.cape = null; }
    if (this.marks) paintBody(this, this.inst, armor, gloves, !noHelm, legs, boots); this.inst.updateMatrixWorld(true);
    const A = ARMOR_ART[armorId(armor)], G = GLOVE_ART[gloveId(gloves)], kit = m => new Kit3(m), H = this.marks?.H;
    if (A && H) { const m = matsFor(armor, 'a', GEAR_TINT[armorId(armor)]), one = (b, f, ...a) => { if (!f) return; const k = kit(m); f(k, ...a); return this.hang(b, k); }; one('Spine2', A.chest); one('Hips', A.hip); if (!noHelm) this.helm = one('Head', A.helm, H); for (const [S, s] of [['Left', 1], ['Right', -1]]) { one(S + 'Arm', A.arm, s); if (!this.marks.skirt && !legs) one(S + 'Leg', A.knee, s); } }
    const M = this.marks, lean = (x, y, z, w = 1, back = 0) => s => new THREE.Matrix4().set(w, s * x / y, 0, 0, 0, 1, 0, 0, 0, z / y, w, back, 0, 0, 0, 1), piece = /* o osso da perna desce inclinado: as peças descem com ele */ (it, f) => { const m = matsFor(it, 'p', LEG_TINT[legFam(it)]), F = LEG_FAM[legFam(it)]; for (const [S, s] of [['Left', 1], ['Right', -1]]) f(S, s, F, (b, g, z = 1, tilt = null) => { const k = kit(m); g(k); if (tilt) for (const l of Object.values(k.g)) for (const q of l) q.applyMatrix4(tilt(s)); this.hang(b, k)?.scale.multiplyScalar(z); }); };
    if (legs && M && !M.skirt) piece(legs, (S, s, F, put) => { put(S + 'UpLeg', k => thighArt(k, s, F), 1, lean(M.thigh.x, M.thigh.y, M.thigh.z + M.legZ, 1.22)); put(S + 'Leg', k => kneeArt(k, s, F), 1, lean(0, 1, 0, 1, M.legZ + .004)); });
    if (boots && M) piece(boots, (S, s, F, put) => { const sh = M.Y.y - M.Y.x; put(S + 'Leg', k => shinArt(k, s, F, sh * (M.skirt ? .54 : F.top), M.skirt), 1, lean(M.K.z - M.K.x, sh, M.K.w - M.K.y, 1, M.legZ)); put(S + 'Foot', k => footArt(k, s, F, { y: M.foot.y / 1.35, z: M.foot.z / 1.35 }), 1.35); });
    if (G) { const m = matsFor(gloves, 'g', GEAR_TINT[gloveId(gloves)]); for (const [S, s] of [['Left', 1], ['Right', -1]]) { // o que passa do pulso para trás é do antebraço: dobra com ele
      const k = kit(m), f = kit(m), d = this.marks.fore[s > 0 ? 0 : 1]; G(k, s); for (const [n, l] of Object.entries(k.g)) { const keep = []; for (const g of l) { g.computeBoundingBox(); if ((g.boundingBox.min.x + g.boundingBox.max.x) * .5 * s < -.07) (f.g[n] ||= []).push(g.translate(d.x, d.y, d.z)); else keep.push(g); } if (keep.length) k.g[n] = keep; else delete k.g[n]; } this.hang(S + 'Hand', k); this.hang(S + 'ForeArm', f); } }
    if (cloak) { const id = cloakId(cloak); this.cape = buildCape(cloak); this.cape.visible = false; this.cape.userData.__glbWeapon = true; this.group.add(this.cape); const f = COLLAR_ART[id]; if (f) { const k = kit(matsFor(cloak, 'c', GEAR_TINT[id])); f(k); this.hang('Spine2', k); } } // a capa só aparece depois do primeiro passo do pano
    for (const o of this.extra) o.userData.__glbWeapon = true;
  }
  // longe da câmera ninguém vê fivela: some com os volumes e fica a pintura
  far(on) { if (this.isFar === on) return; this.isFar = on; for (const o of this.extra) o.visible = !on || o === this.helm; }
  swingBone(bone, from, to) { // gira o osso (no mundo) para que "from" aponte para "to"
    _q.setFromUnitVectors(from, to); bone.getWorldQuaternion(_q2); _q.multiply(_q2); bone.parent.getWorldQuaternion(_q2).invert(); bone.quaternion.copy(_q2.multiply(_q)); bone.updateMatrixWorld(true);
  }
  // aplica um giro escrito nos eixos do personagem (F[o..o+3]) com peso w; "base" é a orientação do osso-pai já girado
  turnQ(bone, F, o, w, base, quat = null) {
    if (w < .002) return; const q = _qa.set(F[o], F[o + 1], F[o + 2], F[o + 3]).normalize(); if (w < 1) q.copy(_qb.identity().slerp(q, w)); q.premultiply(base).multiply(_qb.copy(base).invert());
    if (quat) { quat.premultiply(q); return; } bone.getWorldQuaternion(_q2); q.multiply(_q2); bone.parent.getWorldQuaternion(_q2).invert(); bone.quaternion.copy(_q2.multiply(q)); bone.updateMatrixWorld(true);
  }
  // escolhe o quadro do golpe e o peso dele; um golpe novo nasce da pose em que o anterior estava, sem voltar ao descanso
  strike(dt, st) {
    const def = strikeOf(st.move, this.style), F = this.F ||= new Float32Array(STRIKE_N), G = this.G ||= new Float32Array(STRIKE_N), P = this.P ||= new Float32Array(STRIKE_N), u = st.uRaw ?? st.u ?? 0;
    this.still = (this.still ?? 1) + (((((st.speed || 0) < 2.2 || st.air) && st.foot !== null) ? 1 : 0) - (this.still ?? 1)) * (1 - Math.exp(-dt * 12)); this.W ||= 0;
    this.cut = !!def && cutting(def, u); if (!def) { this.def = null; this.W = Math.max(0, this.W - dt / .14); return; }
    if (def !== this.def || u < this.lastU - .02) { P.set(F); this.W0 = this.W; this.mix = this.W > .05 ? 0 : 1; this.def = def; } this.lastU = u; this.mix = Math.min(1, this.mix + dt / .09);
    sampleStrike(def, u, G); if (def.air) { G[35] = 0; G[38] = .40; G[48] = .19; } if (def.flat) { G[35] = Math.min(0, G[35]) * 1.24; G[38] *= .35; G[48] *= .35; } const x = this.mix * this.mix * (3 - 2 * this.mix); for (let i = 0; i < STRIKE_N; i++) F[i] = P[i] + (G[i] - P[i]) * x; this.W = Math.max((def.hold ? holdWeight(def.air ? 1 : u) : strikeWeight(u)) * (def.air ? .85 : 1), (this.W0 || 0) * (1 - x));
  }
  // onde a animação de corrida quer o punho e o cotovelo; a ponta da arma inclina junto com o vaivém
  clipArm(S, p, th, w) {
    const h = this.group.worldToLocal(v[0].setFromMatrixPosition(this.b[S + 'Hand'].matrixWorld)), e = this.group.worldToLocal(v[1].setFromMatrixPosition(this.b[S + 'ForeArm'].matrixWorld)), a = this.group.worldToLocal(v[2].setFromMatrixPosition(this.b[S + 'Arm'].matrixWorld)), mid = v[3].copy(a).add(h).multiplyScalar(.5);
    const q = [lerp(p[0], h.x, w), lerp(p[1], h.y, w), lerp(p[2], h.z, w)], tilt = (h.z - a.z) * .8 * w, c = Math.cos(tilt), s = Math.sin(tilt), y = th[1], z = th[2]; th[1] = y * c + z * s; th[2] = z * c - y * s; const o = e.sub(mid); return { p: q, e: [o.x, o.y, o.z] };
  }
  // punho pedido pelo golpe, medido a partir do ombro de verdade (que já girou com o tronco)
  reach(S, o, out) { const a = v[0].setFromMatrixPosition(this.b[S + 'Arm'].matrixWorld), b = v[1].setFromMatrixPosition(this.b[S + 'ForeArm'].matrixWorld), c = v[2].setFromMatrixPosition(this.b[S + 'Hand'].matrixWorld), L = a.distanceTo(b) + b.distanceTo(c), F = this.F; this.group.worldToLocal(a); out[0] = a.x + F[o] * L; out[1] = a.y + F[o + 1] * L; out[2] = a.z + F[o + 2] * L; return out; }
  turnBone(bone, axis, ang) { if (Math.abs(ang) < 1e-4) return; _q.setFromAxisAngle(axis, ang); bone.getWorldQuaternion(_q2); _q.multiply(_q2); bone.parent.getWorldQuaternion(_q2).invert(); bone.quaternion.copy(_q2.multiply(_q)); bone.updateMatrixWorld(true); }
  arm(S, p, th, el = null, ew = 0) {
    const A = this.b[S + 'Arm'], B = this.b[S + 'ForeArm'], C = this.b[S + 'Hand'], g = this.group, side = S === 'Left' ? 1 : -1;
    const a = v[0].setFromMatrixPosition(A.matrixWorld), b = v[1].setFromMatrixPosition(B.matrixWorld), c = v[2].setFromMatrixPosition(C.matrixWorld);
    const la = a.distanceTo(b), lb = b.distanceTo(c), t = g.localToWorld(v[3].set(...p)), d = v[4].copy(t).sub(a); let L = d.length(); const max = (la + lb) * .985; if (L > max) { L = max; } L = Math.max(L, Math.abs(la - lb) + .05); d.normalize(); t.copy(a).addScaledVector(d, L);
    // cotovelo: para baixo, para fora e um pouco para trás
    const pole = v[5].set(side * .55, -.80, -.42); if (el) pole.lerp(v[7].set(...el).normalize(), ew); pole.applyQuaternion(_gq); pole.addScaledVector(d, -pole.dot(d)).normalize();
    const x = (la * la - lb * lb + L * L) / (2 * L), h = Math.sqrt(Math.max(0, la * la - x * x)), e = v[6].copy(a).addScaledVector(d, x).addScaledVector(pole, h);
    this.swingBone(A, v[7].copy(b).sub(a).normalize(), v[8].copy(e).sub(a).normalize());
    b.setFromMatrixPosition(B.matrixWorld); c.setFromMatrixPosition(C.matrixWorld);
    this.swingBone(B, v[7].copy(c).sub(b).normalize(), v[8].copy(t).sub(b).normalize());
    // mão: polegar na direção da pose, dedos seguindo o antebraço
    const thumb = v[9].set(...th).applyQuaternion(_gq), fore = v[10].copy(t).sub(b).normalize(), q = frameQuat(thumb, fore, _q).multiply(this.hand[S]);
    // parte da torção do punho passa para o antebraço, senão a pele do pulso "torce como papel de bala"
    C.parent.getWorldQuaternion(_q2).invert(); C.quaternion.copy(_q2.multiply(q)); C.updateMatrixWorld(true);
  }
  // montado: coxas abertas em volta do lombo, joelho dobrado, canela descendo até o estribo e o tronco indo com o galope
  ride(st, yaw) {
    const H = this.b.Hips, L = this.legs, lean = st.lean || 0; for (const l of L) l.c.getWorldQuaternion(l.q); this.turnBone(H, v[15].copy(LEFT).applyAxisAngle(UP, yaw).applyQuaternion(_gq), lean * .55); this.turnBone(this.b.Spine1, v[15].copy(LEFT).applyQuaternion(_gq), lean * .5); this.turnBone(this.b.Head, v[15].copy(LEFT).applyQuaternion(_gq), -lean * .75);
    for (const [i, l] of L.entries()) {
      const sd = i ? -1 : 1, dir = (x, y, z, o) => o.set(sd * x, y, z).normalize().applyAxisAngle(UP, yaw).applyQuaternion(_gq), a = v[0].setFromMatrixPosition(l.a.matrixWorld), b = v[1].setFromMatrixPosition(l.b.matrixWorld); this.swingBone(l.a, v[7].copy(b).sub(a).normalize(), dir(st.seat, -.62, .74, v[8]));
      b.setFromMatrixPosition(l.b.matrixWorld); const c = v[2].setFromMatrixPosition(l.c.matrixWorld); this.swingBone(l.b, v[7].copy(c).sub(b).normalize(), dir(st.seat * .10, -1, -.34, v[8])); l.b.getWorldQuaternion(_q2).invert(); l.c.quaternion.copy(_q2.multiply(l.q)); l.c.updateMatrixWorld(true);
    }
  }
  // pernas: giram para onde o herói anda sem levar o peito junto, dobram no peso do pouso e pisam no terreno de verdade.
  // A animação diz onde o pé estaria num chão plano; daqui para a frente o quadril se mexe e a perna é recalculada para o pé voltar ao lugar.
  lower(dt, st, upW) {
    const H = this.b.Hips, L = this.legs, yaw = st.legs || 0; if (!L) return;
    if (this.hipW && H.position.distanceToSquared(this.hipW) < 1e-12) H.position.copy(this.hip0); // se a animação não mexeu no quadril, a correção do quadro passado não pode somar
    (this.hip0 ||= new V3()).copy(H.position); this.hipW = null; this.turnBone(H, upW, yaw); this.turnBone(this.b.Spine, upW, -yaw); if (st.seat) { this.ride(st, yaw); return; }
    const W = this.W || 0, F = this.F, B = this.cur.b || NOB, wl = W * this.still, wb = this.still, leg = this.legLen ||= v[0].setFromMatrixPosition(L[0].a.matrixWorld).distanceTo(v[1].setFromMatrixPosition(L[0].b.matrixWorld)) + v[1].distanceTo(v[2].setFromMatrixPosition(L[0].c.matrixWorld));
    const busy = W > .01 || Math.abs(B[0]) + Math.abs(B[1]) + Math.abs(B[2]) + Math.abs(B[3]) > .01;
    const gy = this.group.position.y, foot = st.foot, k = 1 - Math.exp(-dt * 16); let low = 0;
    for (const [i, l] of L.entries()) { l.p.setFromMatrixPosition(l.c.matrixWorld); l.c.getWorldQuaternion(l.q); if (busy) { const o = i ? 37 : 47, sd = i ? -1 : 1; l.p.add(v[3].set(F[o] * leg * wl + sd * .05 * B[3] * wb, Math.max(0, F[o + 1]) * leg * wl, F[o + 2] * leg * wl + sd * .10 * B[3] * wb).applyQuaternion(_gq)); this.turnQ(null, F, o + 6, wl, _gq, l.q); } const want = foot ? Math.max(-.42, Math.min(.42, foot(l.p.x, l.p.z) - gy)) : 0; l.dy += (want - l.dy) * k; low = Math.min(low, l.dy); }
    const drop = low - (st.dip || 0) * .3 - (st.tuck || 0) * .12, lean = st.lean || 0, roll = st.roll || 0; if (!busy && !st.tuck && Math.abs(drop) + Math.abs(lean) + Math.abs(roll) + Math.abs(L[0].dy) + Math.abs(L[1].dy) < .004) return;
    const p = v[0].setFromMatrixPosition(H.matrixWorld); p.y += drop - B[1] * wb; if (busy) p.add(v[3].set(F[34] * leg * wl, F[35] * leg * wl, F[36] * leg * wl + B[2] * wb).applyQuaternion(_gq)); H.parent.worldToLocal(p); H.position.copy(p); this.hipW = p.clone(); H.updateMatrixWorld(true);
    const leftW = v[15].copy(LEFT).applyQuaternion(_gq), fwdW = v[13].copy(FRONT).applyQuaternion(_gq); this.turnBone(H, leftW, lean + (st.dip || 0) * .3); this.turnBone(H, v[14].copy(fwdW), roll); if (busy) { this.turnQ(H, F, 18, wl, _gq); this.turnBone(H, v[14].copy(upW), B[0] * wb); }
    const kneePole = i => { const o = i ? 40 : 50, q = v[5].copy(knee); if (wl > .01) q.lerp(v[14].set(F[o], F[o + 1], F[o + 2]).applyQuaternion(_gq), wl); return q.addScaledVector(v[3], -q.dot(v[3])).normalize(); };
    const knee = new V3(Math.sin(yaw), 0, Math.cos(yaw)).applyQuaternion(_gq), hipP = v[12];
    for (const [i, l] of L.entries()) {
      const t = l.p; t.y += l.dy; if (st.tuck) { hipP.setFromMatrixPosition(l.a.matrixWorld); hipP.addScaledVector(knee, .34).addScaledVector(v[11].copy(UP).applyQuaternion(_gq), -.34); t.lerp(hipP, st.tuck); }
      const a = v[0].setFromMatrixPosition(l.a.matrixWorld), b = v[1].setFromMatrixPosition(l.b.matrixWorld), c = v[2].setFromMatrixPosition(l.c.matrixWorld), la = a.distanceTo(b), lb = b.distanceTo(c), d = v[3].copy(t).sub(a); let D = d.length(); D = Math.max(Math.abs(la - lb) + .04, Math.min(D, (la + lb) * .995)); d.normalize(); const T = v[4].copy(a).addScaledVector(d, D);
      const x = (la * la - lb * lb + D * D) / (2 * D), h = Math.sqrt(Math.max(0, la * la - x * x)), pole = kneePole(i), e = v[6].copy(a).addScaledVector(d, x).addScaledVector(pole, h);
      this.swingBone(l.a, v[7].copy(b).sub(a).normalize(), v[8].copy(e).sub(a).normalize()); b.setFromMatrixPosition(l.b.matrixWorld); c.setFromMatrixPosition(l.c.matrixWorld); this.swingBone(l.b, v[7].copy(c).sub(b).normalize(), v[8].copy(T).sub(b).normalize());
      l.b.getWorldQuaternion(_q2).invert(); l.c.quaternion.copy(_q2.multiply(l.q)); l.c.updateMatrixWorld(true); // a sola continua como a animação pediu
    }
  }
  // punho fechado: ponto do cabo e eixos, no espaço do personagem
  grip(S, th, pos, quat) {
    const C = this.b[S + 'Hand']; pos.setFromMatrixPosition(C.matrixWorld); const f = v[11].setFromMatrixPosition(this.b[S + 'HandMiddle4'].matrixWorld).sub(pos).normalize(); pos.addScaledVector(f, .075); this.group.worldToLocal(pos);
    f.applyQuaternion(v.q || (v.q = new Q4()).copy(_gq).invert()); v.q = null; return frameQuat(v[12].set(...th), f, quat);
  }
  update(dt, st = this.st) {
    if (!this.ok) return; this.phase += dt * ((st.speed || 0) > .8 ? 5.5 + Math.min(9, st.speed * .45) : 1.1); st.phase = this.phase;
    const target = samplePose(this.style, st), k = 1 - Math.exp(-dt * (st.move ? 60 : st.draw > 0 ? 24 : 13)); for (const f of FIELDS) for (let i = 0; i < this.cur[f].length; i++) this.cur[f][i] = lerp(this.cur[f][i], target[f][i], dt > 0 ? k : 1);
    const c = this.cur, rt = norm(c.rt), lt = norm(c.lt); this.group.updateWorldMatrix(true, false); this.group.getWorldQuaternion(_gq); this.inst.updateMatrixWorld(true);
    const upW = v.up ||= new V3(); upW.copy(UP).applyQuaternion(_gq); this.strike(dt, st); const W = this.W, F = this.F, calm = 1 - W; this.lower(dt, st, upW); this.settle(dt); if (W > .002) this.torso(W); this.turnBone(this.b.Spine, upW, c.s[0] * .35 * calm); this.turnBone(this.b.Spine2, upW, c.s[0] * .5 * calm); this.turnBone(this.b.Head, upW, -c.s[0] * .7 * calm - c.b[0] * .9 * this.still);
    const bend = c.s[1] * calm + (st.tuck || 0) * .75 + (st.dip || 0) * .28 - (st.flinch || 0) * .3; if (Math.abs(bend) > .001) this.turnBone(this.b.Spine1, v[15].copy(LEFT).applyQuaternion(_gq), bend);
    if (st.look) this.turnBone(this.b.Head, upW, st.look); // parado, a cabeça segue a câmera
    let r = c.r, l = c.l, er = null, el = null, wL = W;
    if (W > .002) {
      const mixv = (a, b, k) => a.map((x, i) => lerp(x, b[i], k)), R = this.reach('Right', 0, []), Rt = norm([F[6], F[7], F[8]]); wL = W * (this.style === 'sword_shield' ? .45 : this.style === 'grimoire_orb' ? .3 : 1); let Lp = this.reach('Left', 9, []), Lt = norm([F[15], F[16], F[17]]);
      const lift = this.def ? liftAt(this.def, this.lastU) : 0; R[1] += lift; if (this.def?.two || this.style === 'dual_sword') Lp[1] += lift; if (lift) { Rt[2] -= lift * 1.6; const n = norm(Rt); for (let i = 0; i < 3; i++) Rt[i] = n[i]; }
      this.two = lerp(this.two || 0, this.def?.two && this.style !== 'sword_shield' ? 1 : 0, 1 - Math.exp(-dt * 18)); if (this.two > .01) { Lp = mixv(Lp, R.map((x, i) => x - Rt[i] * (POLE[this.style]?.grip ?? GRIP2[this.style] ?? .11) + (i === 0 ? .05 : 0)), this.two); Lt = norm(mixv(Lt, Rt, this.two)); } // duas mãos no mesmo cabo
      r = mixv(c.r, R, W); l = mixv(c.l, Lp, wL); const a = norm(mixv(rt, Rt, W)), b = norm(mixv(lt, Lt, wL)); for (let i = 0; i < 3; i++) { rt[i] = a[i]; lt[i] = b[i]; } er = [F[3], F[4], F[5]]; el = [F[12], F[13], F[14]];
    }
    // correndo, a mão segue o braço da própria animação: vai e volta no compasso exato das pernas
    const free = st.move && !st.soft || st.draw > 0 || st.tuck || st.foot === null || st.swim || st.seat ? 0 : clamp01(((st.speed || 0) - .7) / 2.2); this.pump = lerp(this.pump || 0, free, dt > 0 ? 1 - Math.exp(-dt * 10) : 1);
    let pr = 0, pl = 0; if (this.pump * calm > .01) { const w = PUMP[this.style] || PUMP.staff, k = this.pump * calm; pr = w[0] * k; pl = w[1] * k; const a = this.clipArm('Right', r, rt, pr), b = this.clipArm('Left', l, lt, pl); r = a.p; l = b.p; er = er && W > .02 ? er : a.e; el = el && W > .02 ? el : b.e; }
    r = this.glide('r', r, dt, .16); l = this.glide('l', l, dt, .16); this.lag(rt, 'rt', dt, st.move ? 42 : 26); this.lag(lt, 'lt', dt, st.move ? 42 : 26);
    this.arm('Right', r, rt, er, Math.max(W, pr)); this.arm('Left', l, lt, el, Math.max(wL, pl));
    for (const it of this.items) {
      const S = it.hand === 'R' ? 'Right' : 'Left'; this.grip(S, it.hand === 'R' ? rt : lt, it.obj.position, it.obj.quaternion); const o = it.obj;
      if (it.kind === 'shield') { // preso ao antebraço, sempre de frente para o inimigo
        const m = v[0].setFromMatrixPosition(this.b.LeftForeArm.matrixWorld).lerp(v[1].setFromMatrixPosition(this.b.LeftHand.matrixWorld), .62); this.group.worldToLocal(m); const n = v[2].set(.62 - c.s[2] * 2, .02, .78).normalize(); o.position.copy(m).addScaledVector(n, .245); frameQuat(v[3].set(-.12, 1, 0).normalize(), n, o.quaternion);
      } else if (it.kind === 'orb') { // flutua acima da palma
        const t = performance.now() / 1000; o.position.y += .17 + Math.sin(t * 2.1) * .018; o.quaternion.setFromEuler(_tmpE.set(0, t * .9, 0)); if (st.move) o.scale.setScalar(it.s0 * (1 + .35 * Math.sin(Math.PI * Math.min(1, st.u || 0)))); else o.scale.setScalar(it.s0 ||= o.scale.x);
      } else if (it.kind === 'book') { // aberto sobre a palma, virado para o rosto
        o.position.y += .055; frameQuat(v[3].set(0, .82, -.57), v[2].set(0, .57, .82), o.quaternion);
      } else if (it.kind === 'xbow') { // +Y aponta para onde a mão mira e +Z fica para cima, senão a besta rolava com o punho
        frameQuat(v[3].set(...rt).normalize(), v[2].set(0, 1, 0), o.quaternion); if (o.userData.bolt) o.userData.bolt.visible = !st.move;
      } else if (it.kind === 'astral') { // flutua entre as duas palmas e os anéis giram
        const t = performance.now() / 1000, q = v[2]; this.grip('Left', lt, q, _q); o.position.add(q).multiplyScalar(.5); o.position.y += .12 + Math.sin(t * 1.9) * .015; o.quaternion.setFromEuler(_tmpE.set(0, t * .5, 0)); o.userData.rings.forEach((r, i) => { r.rotation.z = t * (.9 + i * .5) * (i % 2 ? -1 : 1); }); const u = st.move ? Math.min(1, st.u || 0) : 0; o.scale.setScalar(u ? u < .42 ? 1 + u * .7 : u < .5 ? .05 : .05 + .95 * (u - .5) / .5 : 1);
      } else if (it.kind === 'bow') this.string(o, st);
      else if (it.kind === 'sword' && it.hand === 'R') { this.base.set(0, it.base, 0).applyQuaternion(o.quaternion).add(o.position); this.tip.set(it.out, it.len, 0).applyQuaternion(o.quaternion).add(o.position); this.group.localToWorld(this.base); this.group.localToWorld(this.tip); }
      else if (it.kind === 'sword') { this.base2 ||= new V3(); this.tip2 ||= new V3(); this.base2.set(0, .16, 0).applyQuaternion(o.quaternion).add(o.position); this.tip2.set(0, it.len, 0).applyQuaternion(o.quaternion).add(o.position); this.group.localToWorld(this.base2); this.group.localToWorld(this.tip2); }
    }
    if (this.cape) this.flow(dt, st);
  }
  // ---- fluidez: ninguém teleporta um braço ou um pé ----
  // Quando a pose pedida salta (troca de golpe, começo de corrida, meia-volta), guarda a diferença entre onde o corpo ESTAVA e onde
  // pediram, e desfaz essa diferença em ~0,16 s. Chama-se inércia: o movimento novo começa na hora, mas parte de onde o corpo está.
  // Só age no salto; movimento rápido e contínuo (o corte da espada) passa intacto.
  glide(key, p, dt, lim) {
    const s = (this.gl ||= {})[key] ||= { t: 9, off: [0, 0, 0], a: null, b: null }, h = Math.max(.5, dt * 60); if (!(dt > 0)) return p;
    if (s.a) { let d = 0; for (let i = 0; i < 3; i++) d += (p[i] - s.a[i] - (s.a[i] - s.b[i])) ** 2; if (Math.sqrt(d) > lim * h) { const w = this.fade(s.t); for (let i = 0; i < 3; i++) s.off[i] = s.off[i] * w + 2 * s.a[i] - s.b[i] - p[i]; s.t = 0; } } // parte de onde o corpo ESTARIA agora, no embalo que vinha
    s.b = s.a || p; s.a = p.slice(); const w = this.fade(s.t); s.t += dt; return w > .001 ? p.map((x, i) => x + s.off[i] * w) : p;
  }
  fade(t) { const x = Math.min(1, t / .16); return 1 - x * x * (3 - 2 * x); }
  // a arma tem peso: a ponta chega um instante depois do punho e passa um pouco do ponto antes de assentar
  lag(th, key, dt, f) {
    const s = (this.lg ||= {})[key] ||= { p: th.slice(), v: [0, 0, 0] }; if (!(dt > 0) || dt > .2) { s.p = th.slice(); s.v = [0, 0, 0]; return; }
    const n = Math.ceil(dt * 120), h = dt / n; for (let k = 0; k < n; k++) for (let i = 0; i < 3; i++) { s.v[i] += ((th[i] - s.p[i]) * f * f - s.v[i] * 1.35 * f) * h; s.p[i] += s.v[i] * h; }
    const q = norm(s.p); for (let i = 0; i < 3; i++) th[i] = q[i];
  }
  // a mesma inércia para quadril e pernas, em cima dos ossos já resolvidos
  settle(dt) {
    if (!this.legs || !(dt > 0)) return; const H = this.b.Hips, bones = this.sb ||= [H, ...this.legs.flatMap(l => [l.a, l.b, l.c])].map(b => ({ b, t: 9, a: new Q4(), p: new Q4(), off: new Q4(), n: 0 })), h = Math.max(.5, dt * 60); let moved = false;
    for (const s of bones) {
      const q = _s0.copy(s.b.quaternion); if (s.n > 1) { _s1.copy(s.p).invert().premultiply(s.a).multiply(s.a); if (_s1.angleTo(q) > .20 * h) { const w = this.fade(s.t); _s2.identity().slerp(s.off, w).multiply(s.a); s.off.copy(_s2).multiply(_s1.copy(q).invert()); s.t = 0; } }
      s.p.copy(s.n ? s.a : q); s.a.copy(q); s.n++; const w = this.fade(s.t); s.t += dt; if (w > .001) { s.b.quaternion.copy(_s2.identity().slerp(s.off, w).multiply(q)); moved = true; }
    }
    if (moved) H.updateMatrixWorld(true);
  }
  // quadril → cintura → peito → cabeça. Andando, o quadril fica com as pernas e o giro dele passa inteiro para a cintura.
  torso(W) {
    const F = this.F, hq = _bh.copy(_gq), wl = W * this.still, q = _bt; const add = (o, w) => { q.set(F[o], F[o + 1], F[o + 2], F[o + 3]).normalize(); hq.multiply(_bi.identity().slerp(q, w)); };
    if (wl > .002) add(18, wl); this.turnQ(this.b.Spine, F, 18, W - wl, hq); add(18, W - wl); this.turnQ(this.b.Spine, F, 22, W, hq); add(22, W); this.turnQ(this.b.Spine2, F, 26, W, hq); add(26, W); this.turnQ(this.b.Head, F, 30, W, hq);
  }
  string(bow, st) { // a corda vai até a mão que puxa; solta, volta reta
    const d = st.draw > .28 && !st.move ? 1 : 0, n = v[0]; if (d) { this.grip('Right', this.cur.rt, n, _q); bow.updateMatrix(); n.applyMatrix4(_m2.copy(bow.matrix).invert()); } else n.set(0, 0, TIP.z + .01);
    bow.userData.cord.forEach((c, i) => { const s = i ? -1 : 1, a = v[1].set(0, s * TIP.y, TIP.z + .015), dir = v[2].copy(n).sub(a), L = dir.length(); c.position.copy(a); c.scale.set(1, L, 1); c.quaternion.setFromUnitVectors(UP, dir.divideScalar(L)); });
    if (!this.nocked) { this.nocked = buildArrow(); bow.add(this.nocked); } this.nocked.visible = !!d; if (d) { this.nocked.position.copy(n); this.nocked.quaternion.setFromUnitVectors(FRONT, v[2].set(.03, .02, .06).sub(n).normalize()); }
  }
  flow(dt, st) { // capa: presa nos ombros, cai com peso e abre conforme a velocidade
    const D = this.cape.material.userData.cape || {}, cw = D.wide || 1, ride = st.seat ? 1 : 0, cl = (D.len || 1) * (1 - ride * .22), k = this.unit ||= v[0].setFromMatrixPosition(this.b.Head.matrixWorld).distanceTo(v[1].setFromMatrixPosition(this.b.Hips.matrixWorld)) / .62, back = (this.chest.z - Math.min(-.13, Math.max(-.21, this.marks.bust.b))) * k;
    const p = this.cape.geometry.attributes.position, L = this.group.worldToLocal(v[0].setFromMatrixPosition(this.b.LeftArm.matrixWorld)), R = this.group.worldToLocal(v[1].setFromMatrixPosition(this.b.RightArm.matrixWorld)), sp = Math.min(1, (st.speed || 0) / 11), C = this.group.worldToLocal(v[2].setFromMatrixPosition(this.b.Spine2.matrixWorld)), F = v[3].copy(FRONT).applyQuaternion(_q.copy(this.b.Spine2.getWorldQuaternion(_q2)).multiply(this.bindQ.Spine2)).applyQuaternion(this.group.getWorldQuaternion(_gq).invert()), nl = Math.hypot(F.x, F.z) || 1, nx = F.x / nl, nz = F.z / nl, W = Math.min(.62, Math.hypot(L.x - R.x, L.z - R.z, L.y - R.y)), hy = Math.max(.05, Math.min(.22, (L.y + R.y) / 2 - C.y)) + C.y; /* o peito manda na capa: braço armado puxa o ombro e levava a capa junto */ this.wind = lerp(this.wind || 0, sp, 1 - Math.exp(-dt * 5)); const t = performance.now() / 1000;
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const u = x / (CW - 1), w = y / (CH - 1), e2 = (u - .5) * (u - .5) * 4, wide = (u - .5) * (1.20 + w * .72) * cw, out = back * (1.02 + .10 * Math.min(1, w * 5)) - e2 * .045 * Math.max(0, 1 - w * 1.4) + w * (.30 + ride * .38 + this.wind * .85) + Math.sin(t * (2.2 + this.wind * 5) - w * 3.4 + u * 2.6) * .045 * w * (1 + this.wind * 1.6) + Math.sin(u * 20) * .03 * (.1 + w);
      const top = hy + .055;
      p.setXYZ(y * CW + x, C.x + nz * wide * W - nx * out, top - w * (1.16 - this.wind * .34) * cl, C.z - nx * wide * W - nz * out); }
    p.needsUpdate = true; this.cape.geometry.computeVertexNormals(); this.cape.visible = true;
  }
  dispose() { this.token = null; this.dead = true; this.clear(this.items); // token nulo: uma montagem que ainda espera a arma carregar não pode vestir um corpo que já saiu
    this.clear(this.extra); if (this.cape) { this.group.remove(this.cape); this.cape.geometry.dispose(); this.cape = null; } this.nocked = null; }
}
