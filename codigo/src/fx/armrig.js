// Braços, armas e armadura do herói (v59.8).
// @imports-begin
import * as THREE from 'three';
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
const FIELDS = ['r', 'rt', 'l', 'lt', 's']; // punho dir., polegar dir., punho esq., polegar esq., [torção, inclinação, escudo]
const P = (r, rt, l, lt, s = [0, 0, 0]) => ({ r, rt: norm(rt), l, lt: norm(lt), s });

// ---------- poses de descanso ----------
const REST = {
  sword_1h: P([-.36, .98, .20], [.10, .62, .78], [.34, .93, .06], [-.25, .1, 1], [-.18, .03, 0]),
  dual_sword: P([-.38, 1.0, .22], [.22, .60, .78], [.38, 1.0, .26], [-.22, .60, .78], [0, .06, 0]),
  sword_shield: P([-.38, 1.0, .12], [-.02, .70, .70], [.20, 1.16, .36], [-.3, 1, .1], [-.30, .05, .15]),
  bow: P([-.33, .95, .08], [.2, .1, 1], [.36, 1.0, .20], [-.30, .80, .52], [.10, .02, 0]),
  grimoire_orb: P([-.33, 1.14, .32], [-1, .05, .1], [.24, 1.10, .34], [1, .1, .1], [0, .05, 0]),
  staff: P([-.37, 1.16, .20], [-.06, 1, .10], [.34, .93, .04], [-.25, .1, 1], [0, .02, 0])
};
const RUN = { // correndo: a arma acompanha o corpo em vez de ficar apontada para a frente
  sword_1h: P([-.40, .98, .04], [-.22, .72, .55], [.32, 1.02, .16], [-.25, .3, 1], [-.10, .10, 0]),
  dual_sword: P([-.44, .98, -.02], [-.55, .25, .60], [.44, .98, -.02], [.55, .25, .60], [0, .16, 0]),
  sword_shield: P([-.42, .98, .02], [-.24, .72, .50], [.24, 1.12, .30], [-.3, 1, .1], [-.16, .10, .15]),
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
  roll: [[0, {}], [.2, { r: [-.22, 1.12, .34], rt: [.5, .5, .7], l: [.22, 1.12, .34], lt: [-.5, .5, .7], s: [0, .2, 0] }], [.8, { r: [-.22, 1.12, .34], rt: [.5, .5, .7], l: [.22, 1.12, .34], lt: [-.5, .5, .7], s: [0, .2, 0] }], [1, {}]],
  charge: [[0, {}], [.18, { r: [-.40, 1.24, -.10], rt: [.10, .10, 1], s: [-.55, .28, .1] }], [.55, { r: [-.36, 1.26, .02], rt: [.10, .06, 1], s: [-.45, .30, .1] }], [.70, { r: [-.10, 1.34, .66], rt: [.04, .02, 1], s: [.35, .26, .1] }], [.86, { r: [-.10, 1.32, .64], rt: [.04, 0, 1], s: [.3, .2, .1] }], [1, {}]],
  spin: [[0, {}], [.10, { r: [-.50, 1.24, .22], rt: [-.95, .02, .25], l: [.46, 1.26, .10], lt: [.95, .05, .1], s: [-.3, .1, 0] }], [.90, { r: [-.52, 1.20, .16], rt: [-.98, -.05, .1], l: [.48, 1.24, .06], lt: [.98, 0, .05], s: [-.2, .1, 0] }], [1, {}]],
  slam: [[0, {}], [.36, { r: [-.07, 1.92, -.02], rt: [0, .05, -1], l: [.07, 1.86, .02], lt: [0, .05, -1], s: [0, -.3, 0] }], [.52, { r: [-.05, 1.05, .56], rt: [0, -.72, .70], l: [.05, 1.14, .52], lt: [0, -.72, .70], s: [0, .42, 0] }],
    [.84, { r: [-.05, .98, .52], rt: [0, -.80, .60], l: [.05, 1.08, .48], lt: [0, -.80, .60], s: [0, .45, 0] }], [1, {}]],
  shout: [[0, {}], [.22, { r: [-.26, 1.90, .10], rt: [-.05, 1, .05], l: [.42, 1.30, .22], lt: [.2, .9, .4], s: [0, -.2, .05] }], [.75, { r: [-.26, 1.92, .10], rt: [-.05, 1, .05], l: [.44, 1.30, .20], lt: [.2, .9, .4], s: [0, -.22, .05] }], [1, {}]],
  guard: [[0, {}], [.18, { r: [-.16, 1.30, .42], rt: [.85, .5, .1], l: [.14, 1.36, .46], lt: [-.2, 1, 0], s: [0, .12, .3] }], [.8, { r: [-.16, 1.30, .42], rt: [.85, .5, .1], l: [.14, 1.36, .46], lt: [-.2, 1, 0], s: [0, .12, .3] }], [1, {}]],
  // arco: 0 → 0,7 soltou a corda; a mão direita recua e o arco balança para a frente
  shot: [[0, { r: [-.17, 1.56, .10], rt: [.1, .9, .3], l: [.13, 1.52, .66], lt: [.06, 1, .02], s: [-.62, 0, 0] }], [.12, { r: [-.34, 1.56, -.06], rt: [-.2, .9, .3], l: [.13, 1.52, .68], lt: [.04, .98, .18], s: [-.68, 0, 0] }], [.55, { r: [-.36, 1.50, -.02], rt: [-.2, .8, .5], l: [.14, 1.50, .66], lt: [.02, .94, .30], s: [-.6, 0, 0] }], [1, {}]],
  rain: [[0, { r: [-.10, 1.50, .16], rt: [.1, .8, -.3], l: [.16, 1.78, .50], lt: [.05, .72, -.66], s: [-.5, -.24, 0] }], [.14, { r: [-.30, 1.42, -.08], rt: [-.2, .8, -.3], l: [.16, 1.80, .52], lt: [.05, .74, -.60], s: [-.55, -.26, 0] }], [.7, { r: [-.32, 1.40, -.04], rt: [-.2, .8, 0], l: [.16, 1.76, .52], lt: [.05, .8, -.50], s: [-.5, -.2, 0] }], [1, {}]],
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

const lerp = (a, b, k) => a + (b - a) * k;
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
    const [t0, a] = keys[i], [t1, b] = keys[i + 1]; let q = (u - t0) / Math.max(1e-4, t1 - t0); q = Math.max(0, Math.min(1, q)); q = q * q * (3 - 2 * q);
    for (const f of FIELDS) { const A = a[f] || out[f], B = b[f] || out[f]; out[f] = out[f].map((_, n) => lerp(A[n], B[n], q)); }
  } else if (st.draw > 0 && style === 'bow') { // puxando a corda
    const d = Math.min(1, st.draw), a = Math.min(1, d * 2.6), pull = Math.max(0, (d - .3) / .7);
    const T = { r: [lerp(.06, -.17, pull), 1.54, lerp(.50, .10, pull)], rt: [.1, .9, .3], l: [.13, 1.52, .66], lt: [.06, 1, .02], s: [-.62, 0, 0] };
    for (const f of FIELDS) out[f] = out[f].map((v, n) => lerp(v, T[f][n], a));
  }
  out.rt = norm(out.rt); out.lt = norm(out.lt);
  return out;
}

// ---------- modelos feitos aqui: arco recurvo, flecha, ombreiras, braçadeiras e capa ----------
const std = (color, metalness, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: 1.1, ...extra });
// tubo de seção achatada ao longo de uma curva (as lâminas do arco são largas no meio e finas na ponta)
function limbGeo(pts, w0, w1, t0, t1) {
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
  const g = new THREE.Group(), wood = std(['#4a2f1a', '#3b2a22', '#2c2430', '#20242e', '#16171f'][Math.min(4, tier)], .08 + tier * .1, .55), metal = std('#a8895a', .85, .34), wrap = std('#1b1310', 0, .9);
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
// lâminas de metal sobrepostas (casca de esfera achatada) com friso
function buildPauldron(tier, plate, trim, side) {
  const g = new THREE.Group(), n = 2 + (tier >= 3 ? 1 : 0), R = .092 + Math.min(4, tier) * .004;
  for (let i = 0; i < n; i++) { // cada lâmina sai de baixo da anterior e desce pelo braço
    const T = Math.PI * (.46 - i * .02), r = R - i * .007, sh = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 9, 0, Math.PI * 2, 0, T), plate); sh.scale.set(1.12, .9, 1.16); sh.position.set(side * i * .046, -i * .006, 0); sh.rotation.z = -side * i * .16; sh.castShadow = true; g.add(sh);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r * Math.sin(T), .0048, 6, 28).rotateX(Math.PI / 2), trim); rim.position.y = r * Math.cos(T); sh.add(rim);
  }
  if (tier >= 4) { const s = new THREE.Mesh(new THREE.ConeGeometry(.016, .075, 5), trim); s.position.set(side * .01, R * .9 + .025, 0); s.rotation.z = -side * .15; g.add(s); }
  return g;
}
function buildBracer(tier, plate, trim, side) { // ao longo do antebraço (eixo x na pose T)
  const g = new THREE.Group(), c = new THREE.Mesh(new THREE.CylinderGeometry(.050, .060, .17, 14, 1, true, 0, Math.PI * 2), plate); c.rotation.z = side * -Math.PI / 2; c.material.side = THREE.DoubleSide; c.castShadow = true; g.add(c);
  for (const [x, r] of [[-.083, .061], [.083, .051]]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, .006, 6, 20).rotateY(Math.PI / 2), trim); t.position.x = side * x; g.add(t); }
  if (tier >= 2) { const f = new THREE.Mesh(new THREE.ConeGeometry(.022, .15, 4), trim); f.scale.z = .5; f.rotation.z = side * Math.PI / 2; f.position.set(0, .058, 0); g.add(f); }
  return g;
}
const CW = 7, CH = 9;
function buildCape(color, tier) {
  const geo = new THREE.PlaneGeometry(1, 1, CW - 1, CH - 1); geo.attributes.position.setUsage(THREE.DynamicDrawUsage);
  const m = new THREE.Mesh(geo, std(color, .04, Math.max(.5, .86 - tier * .06), { side: THREE.DoubleSide })); m.castShadow = true; m.frustumCulled = false; return m;
}

// ---------- o esqueleto ----------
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
    for (const n of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Head', 'headfront', 'LeftArm', 'LeftForeArm', 'LeftHand', 'LeftHandMiddle4', 'RightArm', 'RightForeArm', 'RightHand', 'RightHandMiddle4']) {
      const b = find(n); if (!b) return; this.b[n] = b; bind[n] = skinned.skeleton.boneInverses[bones.indexOf(b)].clone().invert();
    }
    const at = n => new V3().setFromMatrixPosition(bind[n]);
    const up = at('Head').sub(at('Hips')).normalize(), front = at('headfront').sub(at('Head')); front.addScaledVector(up, -front.dot(up)).normalize(); const left = new V3().crossVectors(up, front).normalize();
    this.bindQ = {}; const axes = new Q4().setFromRotationMatrix(new M4().makeBasis(left, up, front)); // eixos do personagem na pose de fábrica
    for (const n in bind) { bind[n].decompose(v[0], _q, _s); this.bindQ[n] = _q.clone().invert().multiply(axes); } // leva um vetor "do personagem" para dentro do osso
    this.hand = {};
    for (const S of ['Left', 'Right']) { const f = this.b[S + 'HandMiddle4'].position.clone().normalize(), t = FRONT.clone().applyQuaternion(this.bindQ[S + 'Hand']); t.addScaledVector(f, -t.dot(f)).normalize(); this.hand[S] = new Q4().copy(frameQuat(t, f, _q2)).invert(); }
    this.cur = samplePose(style); this.ok = true;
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
    let obj = tpl; if (opt.glb) {
      const box = new THREE.Box3().setFromObject(tpl), c = box.getCenter(new V3()), sz = box.getSize(new V3()); tpl.position.sub(c); obj = new THREE.Group(); const turn = new THREE.Group(); turn.add(tpl); obj.add(turn);
      if (opt.rot) turn.rotation.set(...opt.rot); if (opt.off) turn.position.set(...opt.off); this.sz = sz;
    }
    obj.userData.__glbWeapon = true; obj.scale.setScalar(opt.scale || 1); obj.traverse(o => { if (o.isMesh) o.castShadow = true; }); this.group.add(obj);
    this.items.push({ kind, hand, obj, len: opt.len || 0 }); return obj;
  }
  dress({ armor, gloves, cloak, heavy } = {}) { // peças vestidas por cima do modelo
    this.clear(this.extra); if (this.cape) { this.group.remove(this.cape); this.cape.geometry.dispose(); this.cape = null; }
    const plate = it => std(it.plate || it.color || '#373e4c', Math.min(.95, .7 + (it.tier || 0) * .05), Math.max(.24, .46 - (it.tier || 0) * .05)), trim = it => std(it.trim || '#a8894f', .9, .32);
    if (armor && ((armor.tier || 0) >= 1 && (!heavy || armor.tier >= 3))) { const p = plate(armor), t = trim(armor); for (const [S, s] of [['Left', 1], ['Right', -1]]) this.bindTo(S + 'Arm', buildPauldron(armor.tier, p, t, s), new V3(s * .03, heavy ? .035 : .012, 0)); }
    if (gloves && !heavy) { const p = plate(gloves), t = trim(gloves); for (const [S, s] of [['Left', 1], ['Right', -1]]) this.bindTo(S + 'ForeArm', buildBracer(gloves.tier || 0, p, t, s), new V3(s * .15, 0, 0)); }
    if (cloak) { this.cape = buildCape(cloak.color || '#1b1f2e', cloak.tier || 0); this.group.add(this.cape); }
    for (const o of this.extra) o.userData.__glbWeapon = true;
  }
  swingBone(bone, from, to) { // gira o osso (no mundo) para que "from" aponte para "to"
    _q.setFromUnitVectors(from, to); bone.getWorldQuaternion(_q2); _q.multiply(_q2); bone.parent.getWorldQuaternion(_q2).invert(); bone.quaternion.copy(_q2.multiply(_q)); bone.updateMatrixWorld(true);
  }
  turnBone(bone, axis, ang) { if (Math.abs(ang) < 1e-4) return; _q.setFromAxisAngle(axis, ang); bone.getWorldQuaternion(_q2); _q.multiply(_q2); bone.parent.getWorldQuaternion(_q2).invert(); bone.quaternion.copy(_q2.multiply(_q)); bone.updateMatrixWorld(true); }
  arm(S, p, th) {
    const A = this.b[S + 'Arm'], B = this.b[S + 'ForeArm'], C = this.b[S + 'Hand'], g = this.group, side = S === 'Left' ? 1 : -1;
    const a = v[0].setFromMatrixPosition(A.matrixWorld), b = v[1].setFromMatrixPosition(B.matrixWorld), c = v[2].setFromMatrixPosition(C.matrixWorld);
    const la = a.distanceTo(b), lb = b.distanceTo(c), t = g.localToWorld(v[3].set(...p)), d = v[4].copy(t).sub(a); let L = d.length(); const max = (la + lb) * .985; if (L > max) { L = max; } L = Math.max(L, Math.abs(la - lb) + .05); d.normalize(); t.copy(a).addScaledVector(d, L);
    // cotovelo: para baixo, para fora e um pouco para trás
    const pole = v[5].set(side * .55, -.80, -.42).applyQuaternion(_gq); pole.addScaledVector(d, -pole.dot(d)).normalize();
    const x = (la * la - lb * lb + L * L) / (2 * L), h = Math.sqrt(Math.max(0, la * la - x * x)), e = v[6].copy(a).addScaledVector(d, x).addScaledVector(pole, h);
    this.swingBone(A, v[7].copy(b).sub(a).normalize(), v[8].copy(e).sub(a).normalize());
    b.setFromMatrixPosition(B.matrixWorld); c.setFromMatrixPosition(C.matrixWorld);
    this.swingBone(B, v[7].copy(c).sub(b).normalize(), v[8].copy(t).sub(b).normalize());
    // mão: polegar na direção da pose, dedos seguindo o antebraço
    const thumb = v[9].set(...th).applyQuaternion(_gq), fore = v[10].copy(t).sub(b).normalize(), q = frameQuat(thumb, fore, _q).multiply(this.hand[S]);
    // parte da torção do punho passa para o antebraço, senão a pele do pulso "torce como papel de bala"
    C.parent.getWorldQuaternion(_q2).invert(); C.quaternion.copy(_q2.multiply(q)); C.updateMatrixWorld(true);
  }
  // pernas: giram para onde o herói anda sem levar o peito junto, dobram no peso do pouso e pisam no terreno de verdade.
  // A animação diz onde o pé estaria num chão plano; daqui para a frente o quadril se mexe e a perna é recalculada para o pé voltar ao lugar.
  lower(dt, st, upW) {
    const H = this.b.Hips, L = this.legs, yaw = st.legs || 0; if (!L) return;
    if (this.hipW && H.position.distanceToSquared(this.hipW) < 1e-12) H.position.copy(this.hip0); // se a animação não mexeu no quadril, a correção do quadro passado não pode somar
    (this.hip0 ||= new V3()).copy(H.position); this.hipW = null; this.turnBone(H, upW, yaw); this.turnBone(this.b.Spine, upW, -yaw);
    const gy = this.group.position.y, foot = st.foot, k = 1 - Math.exp(-dt * 16); let low = 0;
    for (const l of L) { l.p.setFromMatrixPosition(l.c.matrixWorld); l.c.getWorldQuaternion(l.q); const want = foot ? Math.max(-.42, Math.min(.42, foot(l.p.x, l.p.z) - gy)) : 0; l.dy += (want - l.dy) * k; low = Math.min(low, l.dy); }
    const drop = low - (st.dip || 0) * .3 - (st.tuck || 0) * .12, lean = st.lean || 0, roll = st.roll || 0; if (!st.tuck && Math.abs(drop) + Math.abs(lean) + Math.abs(roll) + Math.abs(L[0].dy) + Math.abs(L[1].dy) < .004) return;
    const p = v[0].setFromMatrixPosition(H.matrixWorld); p.y += drop; H.parent.worldToLocal(p); H.position.copy(p); this.hipW = p.clone(); H.updateMatrixWorld(true);
    const leftW = v[15].copy(LEFT).applyQuaternion(_gq), fwdW = v[13].copy(FRONT).applyQuaternion(_gq); this.turnBone(H, leftW, lean + (st.dip || 0) * .3); this.turnBone(H, v[14].copy(fwdW), roll);
    const knee = new V3(Math.sin(yaw), 0, Math.cos(yaw)).applyQuaternion(_gq), hipP = v[12];
    for (const l of L) {
      const t = l.p; t.y += l.dy; if (st.tuck) { hipP.setFromMatrixPosition(l.a.matrixWorld); hipP.addScaledVector(knee, .34).addScaledVector(v[11].copy(UP).applyQuaternion(_gq), -.34); t.lerp(hipP, st.tuck); }
      const a = v[0].setFromMatrixPosition(l.a.matrixWorld), b = v[1].setFromMatrixPosition(l.b.matrixWorld), c = v[2].setFromMatrixPosition(l.c.matrixWorld), la = a.distanceTo(b), lb = b.distanceTo(c), d = v[3].copy(t).sub(a); let D = d.length(); D = Math.max(Math.abs(la - lb) + .04, Math.min(D, (la + lb) * .995)); d.normalize(); const T = v[4].copy(a).addScaledVector(d, D);
      const x = (la * la - lb * lb + D * D) / (2 * D), h = Math.sqrt(Math.max(0, la * la - x * x)), pole = v[5].copy(knee).addScaledVector(d, -knee.dot(d)).normalize(), e = v[6].copy(a).addScaledVector(d, x).addScaledVector(pole, h);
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
    const target = samplePose(this.style, st), k = 1 - Math.exp(-dt * (st.move ? 60 : st.draw > 0 ? 24 : 13)); for (const f of FIELDS) for (let i = 0; i < 3; i++) this.cur[f][i] = lerp(this.cur[f][i], target[f][i], dt > 0 ? k : 1);
    const c = this.cur, rt = norm(c.rt), lt = norm(c.lt); this.group.updateWorldMatrix(true, false); this.group.getWorldQuaternion(_gq); this.inst.updateMatrixWorld(true);
    const upW = v.up ||= new V3(); upW.copy(UP).applyQuaternion(_gq); this.lower(dt, st, upW); this.turnBone(this.b.Spine, upW, c.s[0] * .35); this.turnBone(this.b.Spine2, upW, c.s[0] * .5); this.turnBone(this.b.Head, upW, -c.s[0] * .7);
    const bend = c.s[1] + (st.tuck || 0) * .75 + (st.dip || 0) * .28 - (st.flinch || 0) * .3; if (Math.abs(bend) > .001) this.turnBone(this.b.Spine1, v[15].copy(LEFT).applyQuaternion(_gq), bend);
    if (st.look) this.turnBone(this.b.Head, upW, st.look); // parado, a cabeça segue a câmera
    this.arm('Right', c.r, rt); this.arm('Left', c.l, lt);
    for (const it of this.items) {
      const S = it.hand === 'R' ? 'Right' : 'Left'; this.grip(S, it.hand === 'R' ? rt : lt, it.obj.position, it.obj.quaternion); const o = it.obj;
      if (it.kind === 'shield') { // preso ao antebraço, sempre de frente para o inimigo
        const m = v[0].setFromMatrixPosition(this.b.LeftForeArm.matrixWorld).lerp(v[1].setFromMatrixPosition(this.b.LeftHand.matrixWorld), .62); this.group.worldToLocal(m); const n = v[2].set(.62 - c.s[2] * 2, .02, .78).normalize(); o.position.copy(m).addScaledVector(n, .245); frameQuat(v[3].set(-.12, 1, 0).normalize(), n, o.quaternion);
      } else if (it.kind === 'orb') { // flutua acima da palma
        const t = performance.now() / 1000; o.position.y += .17 + Math.sin(t * 2.1) * .018; o.quaternion.setFromEuler(_tmpE.set(0, t * .9, 0)); if (st.move) o.scale.setScalar(it.s0 * (1 + .35 * Math.sin(Math.PI * Math.min(1, st.u || 0)))); else o.scale.setScalar(it.s0 ||= o.scale.x);
      } else if (it.kind === 'book') { // aberto sobre a palma, virado para o rosto
        o.position.y += .055; frameQuat(v[3].set(0, .82, -.57), v[2].set(0, .57, .82), o.quaternion);
      } else if (it.kind === 'bow') this.string(o, st);
      else if (it.kind === 'sword' && it.hand === 'R') { this.base.set(0, .16, 0).applyQuaternion(o.quaternion).add(o.position); this.tip.set(0, it.len, 0).applyQuaternion(o.quaternion).add(o.position); this.group.localToWorld(this.base); this.group.localToWorld(this.tip); }
      else if (it.kind === 'sword') { this.base2 ||= new V3(); this.tip2 ||= new V3(); this.base2.set(0, .16, 0).applyQuaternion(o.quaternion).add(o.position); this.tip2.set(0, it.len, 0).applyQuaternion(o.quaternion).add(o.position); this.group.localToWorld(this.base2); this.group.localToWorld(this.tip2); }
    }
    if (this.cape) this.flow(dt, st);
  }
  string(bow, st) { // a corda vai até a mão que puxa; solta, volta reta
    const d = st.draw > .28 && !st.move ? 1 : 0, n = v[0]; if (d) { this.grip('Right', this.cur.rt, n, _q); bow.updateMatrix(); n.applyMatrix4(_m2.copy(bow.matrix).invert()); } else n.set(0, 0, TIP.z + .01);
    bow.userData.cord.forEach((c, i) => { const s = i ? -1 : 1, a = v[1].set(0, s * TIP.y, TIP.z + .015), dir = v[2].copy(n).sub(a), L = dir.length(); c.position.copy(a); c.scale.set(1, L, 1); c.quaternion.setFromUnitVectors(UP, dir.divideScalar(L)); });
    if (!this.nocked) { this.nocked = buildArrow(); bow.add(this.nocked); } this.nocked.visible = !!d; if (d) { this.nocked.position.copy(n); this.nocked.quaternion.setFromUnitVectors(FRONT, v[2].set(.03, .02, .06).sub(n).normalize()); }
  }
  flow(dt, st) { // capa: presa nos ombros, cai com peso e abre conforme a velocidade
    const p = this.cape.geometry.attributes.position, L = this.group.worldToLocal(v[0].setFromMatrixPosition(this.b.LeftArm.matrixWorld)), R = this.group.worldToLocal(v[1].setFromMatrixPosition(this.b.RightArm.matrixWorld)), sp = Math.min(1, (st.speed || 0) / 14); this.wind = lerp(this.wind || 0, sp, 1 - Math.exp(-dt * 5)); const t = performance.now() / 1000;
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const u = x / (CW - 1), w = y / (CH - 1), wide = (u - .5) * (1.02 + w * .85), out = .10 + .055 * Math.cos((u - .5) * 3) + w * (.20 + this.wind * .85) + Math.sin(t * (2.2 + this.wind * 5) - w * 3.4 + u * 2.6) * .045 * w * (1 + this.wind * 1.6) + Math.sin(u * 20) * .03 * (.25 + w);
      const sx = lerp(R.x, L.x, .5 + wide), sz = lerp(R.z, L.z, .5 + wide), top = lerp(R.y, L.y, u) + .055;
      p.setXYZ(y * CW + x, sx, top - w * (1.16 - this.wind * .34), sz - out); }
    p.needsUpdate = true; this.cape.geometry.computeVertexNormals();
  }
  dispose() { this.clear(this.items); this.clear(this.extra); if (this.cape) { this.group.remove(this.cape); this.cape.geometry.dispose(); this.cape = null; } this.nocked = null; }
}
