// O exército do Mago das Trevas: cada morto erguido tem uma função, e todos obedecem ao alvo que o mago escolheu.
// @imports-begin
import * as THREE from 'three';
import { groundY } from '../world/buildings.js';
import { scene } from '../core/engine.js';
import { attachGlbToGroup } from '../core/assets3d.js';
import { dust, glow, sparks } from '../fx/particles.js';
import { V, distXZ } from '../core/util.js';
import { rand, rv } from '../core/math.js';
import { enemies } from '../enemies/enemies.js';
import { crescent, decal, later } from '../fx/classfx.js';
import { sound } from '../core/audio.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// @imports-end
//   Guardião  fica entre o mago e o perigo: ataca quem chega perto DELE. O golpe deixa o monstro lento.
//   Ceifador  é quem mata: vai atrás do alvo do mago. O golpe amaldiçoa (e a maldição salta quando o monstro morre).
//   Arqueiro  não sai de perto do mago e atira de longe. A flecha enfraquece o golpe do monstro.
//   Xamã      não luta: anda ao lado do mago e cura.
// O servidor aplica os efeitos e o dano (Zone.Army.cs); aqui é o corpo, o passo e a hora de bater. Os exércitos dos outros
// jogadores aparecem como "fantasmas": mesmo corpo e mesmo comportamento, sem causar dano (quem conta é o servidor do dono).
export const ROLES = {
  guard: { name: 'Guardião', icon: '🛡️', ring: '#60a5fa', h: 2.1, cd: 1.4, reach: 2.6, speed: 8.5 },
  reaper: { name: 'Ceifador', icon: '⚔️', ring: '#a855f7', h: 1.9, cd: 1.0, reach: 2.4, speed: 10.5 },
  archer: { name: 'Arqueiro de Ossos', icon: '🏹', ring: '#a3e635', h: 1.75, cd: 1.5, reach: 20, speed: 8 },
  shaman: { name: 'Xamã', icon: '💀', ring: '#2dd4bf', h: 1.75, cd: 2, reach: 0, speed: 8 },
};
export const ARMY = ['guard', 'reaper', 'archer', 'shaman']; // os quatro sempre; a maestria dobra o tempo deles e a cura do Xamã
export const army = []; // todos os mortos de pé: os meus e os fantasmas dos outros
const RING = new THREE.RingGeometry(.5, .66, 22).rotateX(-Math.PI / 2);
// ---------- as peças de cada função ----------
// Cada peça é montada uma vez e dividida entre todos os mortos (só o corpo é de cada um). Ficam presas no OSSO da mão, do antebraço,
// das costas ou da cabeça: assim a foice desce junto com o golpe e o escudo acompanha o braço.
const MAT = {
  bone: new THREE.MeshStandardMaterial({ color: '#d6ceb8', roughness: .75 }), iron: new THREE.MeshStandardMaterial({ color: '#4a4f5c', roughness: .42, metalness: .75 }),
  wood: new THREE.MeshStandardMaterial({ color: '#3a2a1c', roughness: .9 }), edge: new THREE.MeshStandardMaterial({ color: '#cbbcf5', emissive: '#7c3aed', emissiveIntensity: 1.4, metalness: .6, roughness: .25 }),
};
const GLOW = { guard: '#7fb4ff', reaper: '#c77dff', archer: '#c6f24a', shaman: '#5eead4' }, glowMat = {}, tintMat = {};
const glowOf = role => glowMat[role] ||= new THREE.MeshBasicMaterial({ color: GLOW[role] });
const TINT = { guard: ['#aab2c4', '#000000'], reaper: ['#8f7fa8', '#1c0833'], archer: ['#e2dcc0', '#000000'], shaman: ['#b4d0c2', '#07231f'] };
function tintOf(role, base) { if (tintMat[role]) return tintMat[role]; const m = base.clone(); m.color?.set(TINT[role][0]); m.emissive?.set(TINT[role][1]); m.emissiveIntensity = 1; return tintMat[role] = m; }
const T = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1))); return g.toNonIndexed(); };
const cyl = (r0, r1, h, seg = 6) => new THREE.CylinderGeometry(r0, r1, h, seg), box = (x, y, z) => new THREE.BoxGeometry(x, y, z), ball = (r, a = 8, b = 6) => new THREE.SphereGeometry(r, a, b), cone = (r, h, seg = 6) => new THREE.ConeGeometry(r, h, seg);
// uma peça = até um desenho por material (o celular conta desenhos)
const RINGS = {}; // um material de anel por função (e um mais apagado para o exército dos outros): antes cada esqueleto criava o seu e ninguém descartava
function ringMat(role, ghost) { return RINGS[role + (ghost ? '~' : '')] ||= new THREE.MeshBasicMaterial({ color: ROLES[role].ring, transparent: true, opacity: ghost ? .22 : .38, side: THREE.DoubleSide, depthWrite: false }); }
function part(lists) { const g = new THREE.Group(); for (const [mat, geos] of lists) if (geos.length) { const m = new THREE.Mesh(mergeGeometries(geos), mat); m.userData.__keepVisible = true; m.userData.__glbShared = true; g.add(m); } g.userData.__keepVisible = true; return g; }
const SRC = {}; // moldes: [material, geometrias]. Cabo ao longo de +Y, mão na origem
function mold(name) {
  if (SRC[name]) return SRC[name];
  if (name === 'scythe') { // foice: lâmina em meia-lua com fio que brilha
    const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(.55, .16, .95, -.34); s.quadraticCurveTo(.5, -.02, 0, -.16); s.lineTo(0, 0);
    const blade = new THREE.ExtrudeGeometry(s, { depth: .022, bevelEnabled: false, curveSegments: 8 }); blade.translate(0, 1.32, -.011);
    return SRC[name] = [[MAT.wood, [T(cyl(.026, .032, 2.1), 0, .35)]], [MAT.iron, [T(cyl(.05, .05, .09, 8), 0, 1.3), T(cone(.04, .16), 0, -.78, 0, Math.PI)]], [MAT.edge, [blade.toNonIndexed()]]];
  }
  if (name === 'sword') return SRC[name] = [[MAT.iron, [T(box(.075, .86, .016), 0, .56), T(cone(.04, .12, 4), 0, 1.05), T(box(.3, .045, .05), 0, .12), T(ball(.045), 0, -.16)]], [MAT.wood, [T(cyl(.024, .024, .24), 0, -.02)]]];
  if (name === 'shield') { // disco com aro de ferro, umbo e quatro tachas de osso; a face olha para +Y
    const studs = [0, 1, 2, 3].map(i => T(ball(.045, 6, 5), Math.cos(i * Math.PI / 2 + .78) * .3, .04, Math.sin(i * Math.PI / 2 + .78) * .3));
    return SRC[name] = [[MAT.wood, [T(cyl(.46, .46, .05, 14))]], [MAT.iron, [T(new THREE.TorusGeometry(.46, .035, 5, 16), 0, 0, 0, Math.PI / 2), T(ball(.12, 10, 6), 0, .05)]], [MAT.bone, studs]];
  }
  if (name === 'bow') { // corda ao longo de +Y, barriga do arco para +Z, mão no meio do arco
    const Rr = .62, half = 1.2, arc = new THREE.TorusGeometry(Rr, .022, 5, 14, half * 2); arc.rotateZ(-half); arc.rotateY(-Math.PI / 2); arc.translate(0, 0, -Rr);
    const y = Math.sin(half) * Rr, z = Math.cos(half) * Rr - Rr;
    return SRC[name] = [[MAT.bone, [arc.toNonIndexed()]], [MAT.iron, [T(cyl(.006, .006, y * 2, 4), 0, 0, z)]]];
  }
  if (name === 'quiver') return SRC[name] = [[MAT.wood, [T(cyl(.075, .06, .5, 7))]], [MAT.bone, [0, 1, 2, 3].map(i => T(cyl(.01, .01, .34, 4), Math.cos(i * 1.6) * .03, .36, Math.sin(i * 1.6) * .03))]];
  if (name === 'staff') { // cajado torto com garra de osso segurando o orbe
    const claws = [0, 1, 2].map(i => T(cone(.03, .26, 5), Math.cos(i * 2.09) * .1, 1.42, Math.sin(i * 2.09) * .1, Math.sin(i * 2.09) * -.45, 0, Math.cos(i * 2.09) * .45));
    return SRC[name] = [[MAT.wood, [T(cyl(.026, .034, 1.5), 0, .1), T(cyl(.022, .026, .62), .04, 1.1, 0, 0, 0, -.13)]], [MAT.bone, claws], ['glow', [T(ball(.12, 10, 8), .06, 1.5)]]];
  }
  if (name === 'horns') return SRC[name] = [[MAT.bone, [T(cone(.035, .26, 5), .1, .2, 0, 0, 0, -.5), T(cone(.035, .26, 5), -.1, .2, 0, 0, 0, .5)]]];
  if (name === 'helm') return SRC[name] = [[MAT.iron, [T(new THREE.SphereGeometry(.13, 8, 5, 0, Math.PI * 2, 0, Math.PI * .55), 0, .11), T(cone(.03, .2, 4), 0, .3)]]];
  if (name === 'eyes') return SRC[name] = [['glow', [T(ball(.028, 6, 5), .042, .085, .105), T(ball(.028, 6, 5), -.042, .085, .105)]]];
  return SRC[name] = [];
}
const piece = (name, role) => part(mold(name).map(([m, g]) => [m === 'glow' ? glowOf(role) : m, g]));
const _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _w = new THREE.Quaternion(), _m = new THREE.Matrix4(), _a = V(), _b = V(), _c = V(), UP = V(0, 1, 0);
// quaternion que leva +Y a "y" e +Z o mais perto possível de "z"
function basis(y, z) { const Y = y.clone().normalize(), X = _a.crossVectors(Y, z).normalize().clone(), Z = _b.crossVectors(X, Y).normalize(); return new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(X, Y, Z)); }
// Prende "obj" no osso. off e quat são dados no espaço do boneco em pose de descanso (braços abertos, olhando para +Z, em metros):
// a conta desfaz a rotação e a escala do osso, então não importa como o modelo foi exportado.
function mount(g, bone, obj, off, quat) {
  if (!bone) return; const inv = g.getWorldQuaternion(_q).invert().multiply(bone.getWorldQuaternion(_p)).invert(), S = bone.getWorldScale(_c).x || 1;
  obj.quaternion.copy(inv).multiply(quat); obj.position.copy(off).applyQuaternion(inv).divideScalar(S); obj.scale.setScalar(1 / S); bone.add(obj);
}
// Com o braço solto ao lado do corpo, a arma aponta para a frente e para cima "tilt" radianos. side: -1 mão direita, +1 esquerda.
const grip = (side, tilt) => basis(V(-side * Math.sin(tilt), 0, Math.cos(tilt)), V(0, 1, 0));
function dress(sk, inst, anim) {
  let mesh = null; inst.traverse(o => { if (o.isSkinnedMesh && !mesh) mesh = o; }); if (!mesh?.skeleton) return; const g = sk.g, role = sk.role;
  if (mesh.material && !Array.isArray(mesh.material)) { mesh.material = tintOf(role, mesh.material); mesh.userData.__glbShared = true; } // a cor da função é dividida: ninguém descarta
  mesh.skeleton.pose(); g.updateMatrixWorld(true); const B = re => mesh.skeleton.bones.find(b => re.test(b.name) && !/Middle|End/.test(b.name));
  const RH = B(/RightHand$/), LH = B(/LeftHand$/), LF = B(/LeftForeArm$/), head = B(/Head$/), back = B(/Spine2$/);
  mount(g, head, piece('eyes', role), V(), new THREE.Quaternion());
  if (role === 'reaper') mount(g, RH, piece('scythe', role), V(-.08, 0, 0), grip(-1, 1.0));
  else if (role === 'guard') { mount(g, RH, piece('sword', role), V(-.08, 0, 0), grip(-1, .8)); mount(g, LF, piece('shield', role), V(.16, .07, .03), basis(V(0, .85, .5), V(1, 0, 0))); mount(g, head, piece('helm', role), V(), new THREE.Quaternion()); }
  else if (role === 'archer') { sk.bow = piece('bow', role); mount(g, LH, sk.bow, V(.08, 0, 0), basis(V(.75, 0, .66), V(0, 1, 0))); sk.bowRest = sk.bow.quaternion.clone(); mount(g, back, piece('quiver', role), V(-.1, .02, -.17), basis(V(.4, 1, 0), V(0, 0, 1))); }
  else if (role === 'shaman') { mount(g, RH, piece('staff', role), V(-.08, 0, 0), grip(-1, 1.35)); mount(g, head, piece('horns', role), V(), new THREE.Quaternion()); }
  sk.bones = { LA: B(/LeftArm$/), LF, RA: B(/RightArm$/), RF: B(/RightForeArm$/), LH, LU: B(/LeftUpLeg$/), LL: B(/LeftLeg$/), RU: B(/RightUpLeg$/), RL: B(/RightLeg$/), spine: B(/Spine$/), head };
  // a pose da mira entra DEPOIS da animação de cada quadro: é o único jeito de o arco não dar um golpe de espada
  if (anim?.mixer) { const up = anim.mixer.update.bind(anim.mixer); anim.mixer.update = d => { const r = up(d); if (role === 'archer') aimPose(sk); kneelPose(sk); return r; }; }
}
// aponta o osso (que cresce ao longo de +Y) para uma direção do mundo, misturando com a animação por "w"
function point(bone, dir, w) { if (!bone) return; bone.parent.getWorldQuaternion(_p).invert(); _w.setFromUnitVectors(UP, _a.copy(dir).normalize()); bone.quaternion.slerp(_p.multiply(_w), w); }
// Nascimento: uma poça de sombra sai dos pés do mago e desliza até o lugar; o morto sobe de dentro dela já de joelho, virado para o mago,
// fica um instante de cabeça baixa e se levanta. (Antes ele saía da terra, em pé, com poeira.)
export const BIRTH = { reach: .25, rise: .7, kneel: .35, stand: .3 }, BIRTH_T = BIRTH.reach + BIRTH.rise + BIRTH.kneel + BIRTH.stand, KNEEL_DROP = .25;
// a poça: miolo fechado e borda que se desfaz (alfa por vértice), para não parecer um disco recortado
const POOL = (() => { const g = mergeGeometries([new THREE.CircleGeometry(.7, 28), new THREE.RingGeometry(.7, 1, 28, 1)]), p = g.attributes.position, c = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = 1; c[i * 4 + 3] = Math.hypot(p.getX(i), p.getY(i)) > .85 ? 0 : 1; } g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g.rotateX(-Math.PI / 2); })(), DOWN = V(0, -1, 0), ease = u => u * u * (3 - 2 * u);
// um joelho no chão: a perna esquerda dobra na frente, a direita encosta o joelho; tronco e cabeça inclinam, o punho direito desce
function kneelPose(sk) {
  const w = sk.kneel, b = sk.bones; if (!(w > 0) || !b?.LU) return; const yaw = sk.g.rotation.y, d = V(Math.sin(yaw), 0, Math.cos(yaw)), D = (k, y) => V(d.x * k, y, d.z * k);
  point(b.LU, D(1, -.12), w); point(b.LL, DOWN, w); point(b.RU, D(-.1, -1), w); point(b.RL, D(-1, -.08), w);
  point(b.spine, D(.3, 1), w * .9); point(b.head, D(.75, .7), w); point(b.RA, D(.25, -1), w * .85); point(b.RF, D(.3, -1), w * .85);
}
function birth(sk, own, dt) {
  const t = BIRTH_T - sk.rise, R = sk.R, a = Math.min(1, t / BIRTH.reach), u = Math.max(0, Math.min(1, (t - BIRTH.reach) / BIRTH.rise)), up = t - BIRTH.reach - BIRTH.rise - BIRTH.kneel;
  sk.kneel = up <= 0 ? 1 : 1 - ease(Math.min(1, up / BIRTH.stand)); sk.g.visible = t >= BIRTH.reach;
  sk.g.rotation.y = Math.atan2(own.x - sk.pos.x, own.z - sk.pos.z); sk.g.position.set(sk.pos.x, sk.pos.y - R.h * KNEEL_DROP * sk.kneel - R.h * .95 * (1 - u) ** 1.6, sk.pos.z); sk.g.__glbAnim?.play('idle', .1);
  const p = sk.pool; if (p) { const e = ease(a), x = sk.from.x + (sk.pos.x - sk.from.x) * e, z = sk.from.z + (sk.pos.z - sk.from.z) * e; p.position.set(x, groundY(x, z) + .07, z); p.scale.setScalar((.4 + .9 * e) * (R.h / 1.9)); p.material.opacity = .88 * Math.min(1, sk.rise / .3); }
  if (u > 0 && u < 1 && Math.random() < dt * 22) glow.add(sk.pos.x + rv(.5), sk.pos.y + .1, sk.pos.z + rv(.5), rv(.4), rand(.8, 2.2), rv(.4), rand(.4, .8), .2, .04, [.9, .25, 1.7], [.1, 0, .25], 1, 1, 0); // fiapos subindo da poça
}
function poolAt(x, z, s, op = .88) { const m = new THREE.Mesh(POOL, new THREE.MeshBasicMaterial({ color: '#06020c', transparent: true, opacity: op, vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.userData.__keepVisible = true; m.renderOrder = 2; m.position.set(x, groundY(x, z) + .07, z); m.scale.setScalar(s); scene.add(m); return m; }
// Quando o tempo acaba, o morto não desaba: ajoelha e afunda de volta na sombra de onde veio.
export const SINK_T = 1.1;
function sink(sk) { const t = SINK_T - sk.dying, R = sk.R; sk.kneel = Math.min(1, t / .35); sk.g.position.y = sk.pos.y - R.h * KNEEL_DROP * sk.kneel - R.h * Math.max(0, (t - .3) / (SINK_T - .3)) ** 1.6; if (sk.pool) sk.pool.material.opacity = .88 * Math.min(1, t / .2, sk.dying / .25); }
// O manto: enquanto o exército está de pé, a sombra do mago fica maior e mais escura aos pés dele. É o sinal de quem manda nos mortos.
const mantles = new Map();
function updateMantles(dt) {
  const up = new Set(); for (const sk of army) if (sk.owner && sk.tag === 'army' && !sk.sacr && sk.dying <= 0) up.add(sk.owner);
  for (const o of up) if (!mantles.has(o)) mantles.set(o, poolAt(o.x, o.z, 1.6, 0));
  for (const [o, m] of mantles) { const on = up.has(o); m.material.opacity = Math.max(0, Math.min(.45, m.material.opacity + (on ? dt : -dt) * 1.2)); m.position.set(o.x, groundY(o.x, o.z) + .05, o.z); if (!on && m.material.opacity <= 0) { scene.remove(m); m.material.dispose(); mantles.delete(o); } }
}
const endBirth = sk => { sk.kneel = 0; sk.g.visible = true; sk.g.position.copy(sk.pos); if (sk.pool) { scene.remove(sk.pool); sk.pool.material.dispose(); sk.pool = null; } };
function aimPose(sk) {
  const A = sk.aim, b = sk.bones; if (!b || !sk.bow) return; if (!A) { sk.bow.quaternion.copy(sk.bowRest); return; }
  const w = Math.min(1, A.t / .18, Math.max(0, (A.end - A.t) / .2)), k = Math.max(0, Math.min(1, (A.t - .15) / .3)) * (A.t > A.rel ? Math.max(0, 1 - (A.t - A.rel) / .08) : 1); if (w <= 0) { sk.bow.quaternion.copy(sk.bowRest); return; }
  const yaw = sk.g.rotation.y, dir = V(Math.sin(yaw), .06, Math.cos(yaw)), left = V(Math.cos(yaw), 0, -Math.sin(yaw)), right = left.clone().negate();
  point(b.LA, dir.clone().addScaledVector(left, .12), w); point(b.LF, dir, w);                                           // braço do arco: reto para o alvo
  point(b.RA, right.clone().multiplyScalar(.75).addScaledVector(dir, .35 - .8 * k).setY(.12), w);                        // cotovelo vai para trás enquanto puxa
  point(b.RF, dir.clone().multiplyScalar(1 - .75 * k).addScaledVector(left, .95 * k).setY(.1), w);                        // a mão da corda chega no rosto
  if (b.LH) { b.LH.getWorldQuaternion(_p).invert(); sk.bow.quaternion.copy(sk.bowRest).slerp(_p.multiply(basis(UP, dir)), w); } // o arco fica em pé, com a barriga para o alvo
}

/** Ergue um morto. owner: quem manda ({x, z}, o próprio objeto vivo). hit(alvo, função): o golpe (nulo nos fantasmas). */
export function raise(role, x, z, { owner, hit = null, shoot = null, life = 35, ghost = false, tag = '' } = {}) {
  const R = ROLES[role] || ROLES.reaper, g = new THREE.Group(), y = groundY(x, z);
  const ring = new THREE.Mesh(RING, ringMat(ROLES[role] ? role : 'reaper', ghost)); ring.position.y = .08; ring.userData.__keepVisible = true; ring.userData.__glbShared = true;
  const sk = { g, pos: V(x, y, z), role, R, life, atkCd: .9, rise: BIRTH_T, kneel: 1, from: { x: owner?.x ?? x, z: owner?.z ?? z }, pool: null, owner, hit, shoot, ghost, tag, slot: army.filter(a => a.owner === owner && !a.sacr).length, aim: null, dying: 0 };
  g.add(ring); scene.add(g); attachGlbToGroup(g, 'mob_skeleton', { targetHeight: R.h, onReady: ({ inst, anim }) => dress(sk, inst, anim) });
  g.position.set(x, y - 3, z); g.visible = false; later(BIRTH.reach, () => decal('rune', V(x, y, z), 1.3, 1.2, R.ring)); // a runa da função acende quando a poça chega
  sk.pool = poolAt(sk.from.x, sk.from.z, .4);
  army.push(sk); return sk;
}
export function dismiss(sk) { const i = army.indexOf(sk); if (i >= 0) army.splice(i, 1); if (sk.pool) { scene.remove(sk.pool); sk.pool.material.dispose(); sk.pool = null; } sk.g.__glbAnim?.dispose?.(); sk.g.traverse(o => { if (o.isMesh && !o.userData.__glbShared) { o.geometry?.dispose?.(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m?.dispose?.()); } }); scene.remove(sk.g); }
/** Manda embora os mortos de um dono (ou só os de uma marca: 'army' é o exército, 'pact' os do pacto). */
/** Saiu do mundo: nenhum morto, poça ou manto fica na cena. */
export function dismissAll() { for (const sk of [...army]) dismiss(sk); for (const m of mantles.values()) { scene.remove(m); m.material.dispose(); } mantles.clear(); }
export function dismissOf(owner, tag = null) { for (const sk of army.filter(a => a.owner === owner && (tag === null || a.tag === tag))) dismiss(sk); }
export const armyOf = owner => army.filter(a => a.owner === owner && !a.sacr);
// Sacrifício: ao erguer um exército novo, os mortos velhos não somem. Cada um corre para o monstro mais perto e explode nele.
// É o desenho do golpe que o servidor dá (Zone.Chain.cs, Sacrifice): mesma distância (16 m do mago). Sem monstro perto não há golpe, e eles só desmancham.
export const SACR_R = 16, SACR_SPEED = 17, SACR_MAX = 1.2;
/** Devolve quantos saíram correndo para explodir. */
export function sacrifice(owner, tag = 'army') {
  let n = 0;
  for (const sk of army.filter(a => a.owner === owner && a.tag === tag && !a.sacr && a.dying <= 0)) {
    if (sk.rise > 0) { dismiss(sk); continue; } // ainda saindo da terra: some sem cena
    const target = nearest(sk.pos, 30, e => distXZ(owner, e.pos) <= SACR_R + (e.radius || .9));
    if (!target) { sk.life = 0; continue; } // ninguém para acertar: desmancha como quando o tempo acaba
    sk.sacr = { t: 0, target }; sk.aim = null; n++; sk.g.__glbAnim?.play('run', .08);
  }
  return n;
}
function blast(sk) {
  const p = sk.pos.clone().setY(sk.pos.y + 1), c = COL.reaper; sparks(p, 30, c, 12, .6); decal('vortex', sk.pos.clone(), 2.6, .9, '#2a0f45'); // a sombra se abre no chão onde ele estoura sparks(p, 14, [3, 2.4, 3.6], 7, .4); dust(sk.pos.clone(), 10, 1.6, 2.6); decal('crack', sk.pos.clone(), 2.4, 2.2, '#b46bff');
  for (let i = 0; i < 10; i++) glow.add(p.x + rv(.5), p.y + rv(.6), p.z + rv(.5), rv(5), rand(2, 7), rv(5), rand(.5, .9), .3, .05, c, [.2, 0, .4], 1, 1, 0); // lascas de osso acesas
  if (!sk.ghost) sound.shockwave?.(); dismiss(sk);
}

function nearest(from, r, ok = null) { let best = null, bd = r; for (const e of enemies) { if (!e.alive || ok && !ok(e)) continue; const d = distXZ(from, e.pos); if (d < bd) { bd = d; best = e; } } return best; }
const COL = { guard: [1.4, 2.2, 4], reaper: [2.6, .7, 4], archer: [2, 3.4, .6], shaman: [.5, 3, 2.6] };
// o golpe de cada um tem a sua cara
function strikeFx(sk, target) {
  const p = target.pos, h = (target.height || 2) * .55, yaw = sk.g.rotation.y;
  if (sk.role === 'reaper') { crescent(sk.pos, yaw + Math.PI, { r: 2.5, color: '#b46bff', tilt: .5, life: .3, y: 1.3 }); sparks(V(p.x, p.y + h, p.z), 8, COL.reaper, 6, .4); }
  else if (sk.role === 'guard') { crescent(sk.pos, yaw + Math.PI, { r: 1.9, color: '#9cc4ff', tilt: -.2, life: .24, y: 1.1 }); sparks(V(p.x, p.y + h, p.z), 10, COL.guard, 7, .35); dust(V(p.x, p.y, p.z), 4, .8, 1.6); }
  else if (sk.role === 'archer') sparks(V(p.x, p.y + h, p.z), 6, COL.archer, 5, .35);
}
/** A cada quadro. focus: o alvo que o mago escolheu (só vale para os mortos dele). */
export function updateArmy(dt, mine, focus) {
  updateMantles(dt);
  for (let i = army.length - 1; i >= 0; i--) {
    const sk = army[i], R = sk.R, own = sk.owner; sk.life -= dt; if (sk.atkCd > 0) sk.atkCd -= dt;
    if (sk.sacr) { // corre reto para o alvo, deixando rastro roxo, e explode ao chegar (ou quando o tempo acaba, para não ficar correndo atrás de quem fugiu)
      const Z = sk.sacr, q = Z.target.pos, dx = q.x - sk.pos.x, dz = q.z - sk.pos.z, d = Math.hypot(dx, dz), reach = (Z.target.radius || .9) + .6; Z.t += dt;
      if (d <= reach || Z.t >= SACR_MAX || !Z.target.alive && Z.t > .15) { blast(sk); continue; }
      const step = Math.min(d - reach * .8, SACR_SPEED * dt); sk.pos.x += dx / d * step; sk.pos.z += dz / d * step; sk.pos.y = groundY(sk.pos.x, sk.pos.z); sk.g.position.copy(sk.pos); sk.g.rotation.y = Math.atan2(dx, dz); sk.g.__glbAnim?.play('run', .08);
      // corre afundado até a cintura numa poça que vai junto: o morto já é meio sombra quando chega
      sk.pool ||= poolAt(sk.pos.x, sk.pos.z, 1.1 * (sk.R.h / 1.9)); sk.pool.position.set(sk.pos.x, sk.pos.y + .07, sk.pos.z); sk.g.position.y = sk.pos.y - sk.R.h * .5 * Math.min(1, Z.t / .15);
      glow.add(sk.pos.x + rv(.2), sk.pos.y + rand(.4, 1.6), sk.pos.z + rv(.2), rv(.5), rand(.5, 1.5), rv(.5), rand(.3, .5), .26, .04, COL.reaper, [.2, 0, .4], 1, 1, 0); continue;
    }
    if (sk.dying > 0) { sk.dying -= dt; if (sk.dying <= 0) dismiss(sk); else sink(sk); continue; } // ajoelha e afunda na sombra
    if (sk.life <= 0 || !own) { sk.dying = SINK_T; sk.aim = null; sk.g.__glbAnim?.play('idle', .15); if (sk.rise > 0) endBirth(sk); sk.rise = 0; sk.pool ||= poolAt(sk.pos.x, sk.pos.z, 1.3 * (sk.R.h / 1.9), 0); continue; }
    if (sk.rise > 0) { sk.rise -= dt; if (sk.rise > 0) birth(sk, own, dt); else endBirth(sk); continue; }
    const f = sk.owner === mine && focus?.alive && distXZ(own, focus.pos) < 45 ? focus : null;
    // cada função escolhe o alvo do seu jeito
    const target = sk.role === 'shaman' ? null : sk.role === 'guard' ? nearest(own, 13) || f : sk.role === 'archer' ? f || nearest(own, 22) : f || nearest(sk.pos, 28);
    const a = sk.slot * 2.1 + .6, home = sk.role === 'archer' ? 4.2 : sk.role === 'shaman' ? 2.4 : 3;
    const stay = sk.role === 'archer' || sk.role === 'shaman' || !target; // arqueiro e xamã não largam o mago
    const gx = stay ? own.x + Math.cos(a) * home : target.pos.x, gz = stay ? own.z + Math.sin(a) * home : target.pos.z;
    const dx = gx - sk.pos.x, dz = gz - sk.pos.z, dist = Math.hypot(dx, dz), far = target ? distXZ(sk.pos, target.pos) : 1e9;
    // o tiro do arqueiro tem tempo: ergue o arco, puxa, solta
    if (sk.aim) {
      const A = sk.aim; A.t += dt; if (A.target.alive) sk.g.rotation.y = Math.atan2(A.target.pos.x - sk.pos.x, A.target.pos.z - sk.pos.z);
      if (!A.shot && A.t >= A.rel) { A.shot = true; const t = A.target; if (t.alive) { const from = sk.pos.clone().setY(sk.pos.y + R.h * .78).add(V(Math.sin(sk.g.rotation.y) * .5, 0, Math.cos(sk.g.rotation.y) * .5)), d = t.pos.clone().setY(t.pos.y + (t.height || 2) * .55).sub(from), len = d.length(); sk.shoot?.(from, d.normalize()); later(Math.min(.4, len / 62), () => { if (t.alive) { strikeFx(sk, t); sk.hit?.(t, sk.role); } }); } }
      if (A.t >= A.end) sk.aim = null; sk.g.__glbAnim?.play('idle', .15); continue;
    }
    if (sk.role === 'shaman') {
      if (sk.atkCd <= 0) { sk.atkCd = R.cd; const o = sk.pos.clone().setY(sk.pos.y + 2.1); for (let k = 0; k <= 8; k++) { const u = k / 8; later(u * .25, () => glow.add(o.x + (own.x - o.x) * u, o.y + (sk.pos.y + 1.2 - o.y) * u + Math.sin(u * Math.PI) * .6, o.z + (own.z - o.z) * u, rv(.2), rand(.4, 1), rv(.2), rand(.4, .7), .2, .04, COL.shaman, [0, .3, .3], 1, 1, 0)); } }
    } else if (target && far <= R.reach) {
      sk.g.rotation.y = Math.atan2(target.pos.x - sk.pos.x, target.pos.z - sk.pos.z);
      if (sk.atkCd <= 0) {
        sk.atkCd = R.cd;
        if (sk.role === 'archer') { sk.aim = { t: 0, rel: .5, end: .85, target, shot: false }; continue; }
        sk.g.__glbAnim?.play('attack', .1, true); const t = target; later(.22, () => { if (!t.alive || sk.dying > 0) return; if (!sk.ghost) sound.swordHit?.(); strikeFx(sk, t); sk.hit?.(t, sk.role); }); // o dano sai quando a lâmina chega
      }
      if (sk.role !== 'archer' || dist < 1.2) continue;
    }
    if (dist > (stay ? 1.2 : 1.4) && !(sk.role !== 'archer' && target && far <= R.reach)) {
      const spd = (target && !stay ? R.speed : 7.5) * Math.min(1, dist / 1.5 + .4);
      sk.pos.x += dx / dist * spd * dt; sk.pos.z += dz / dist * spd * dt; sk.pos.y = groundY(sk.pos.x, sk.pos.z); sk.g.position.copy(sk.pos);
      if (!(sk.role === 'archer' && target && far <= R.reach)) sk.g.rotation.y = Math.atan2(dx, dz); sk.g.__glbAnim?.play(dist > 5 || target && !stay ? 'run' : 'walk', .15);
    } else if (!(target && far <= R.reach)) sk.g.__glbAnim?.play('idle', .2);
  }
}
