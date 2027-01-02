// A cara de cada classe no corpo do herói e no chão (o Mago das Trevas tem a sombra, em magic/army.js e looks.js).
// @imports-begin
import * as THREE from 'three';
import { V, distXZ } from '../core/util.js';
import { player, stats } from '../state.js';
import { groundY } from '../world/buildings.js';
import { heroAvatar } from '../core/assets3d.js';
import { HEAT, TRINITY_T, elemColor, heatColor, heatGlow, heatHit, heatNow, orbsAdd, orbsNow, streakOf } from './marks_calc.js';
import { glow, sparks } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { online } from './state.js';
import { decal } from '../fx/classfx.js';
import { scene } from '../core/engine.js';
import { softTarget } from '../magic/class_skills.js';
import { effectN, hasEffect } from './fight_hud.js';
import { eyesDrop, eyesOf, setEyeGlow } from './looks.js';
import { impetoK, impetoRate } from './feel_calc.js';
// @imports-end
// Guerreiro: o ferro que esquenta. Só desenho: nenhuma regra muda aqui.
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), now = () => performance.now() / 1000;
const me = () => V(player.x, groundY(player.x, player.z), player.z);

// ───────── Guerreiro ─────────
let heat = { v: 0, at: 0 }, steam = 0; const mineMk = { ember: null, orb: null }; // o que está preso no corpo do herói; cada outro jogador tem o seu em o.mk
// brasa por dentro da armadura: uma mancha de luz presa no osso, forte no meio e sumindo na borda (não vira uma bola recortada)
const EMBER_GEO = new THREE.SphereGeometry(1, 16, 12);
const emberMat = () => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color() }, k: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec3 n, v; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
  fragmentShader: 'uniform vec3 c; uniform float k; varying vec3 n, v; void main(){ float f = pow(max(dot(normalize(n), normalize(v)), 0.), 2.4); gl_FragColor = vec4(c * f * k, 1.); }' });
// peito e os dois ombros. [osso, raio x/y/z em metros, quanto sobe do osso]
const EMBERS = [['Spine2', [.27, .36, .22], -.17], ['LeftArm', [.13, .13, .13], 0], ['RightArm', [.13, .13, .13], 0]];
function embers(st, a, v, dt) {
  const b = a?.__armRig?.b; if (st.ember && st.ember.root !== b?.Spine2) { for (const m of st.ember.list) m.removeFromParent(); st.ember.mat.dispose(); st.ember = null; }
  const k = heatGlow(v); if (!(k > 0) || !a?.visible || !b?.Spine2 || !b.Head) { if (st.ember) for (const m of st.ember.list) m.visible = false; return; }
  if (!st.ember) {
    a.updateMatrixWorld(true); const mat = emberMat(), list = [], size = _p.setFromMatrixPosition(b.Head.matrixWorld).distanceTo(_s.setFromMatrixPosition(b.Hips.matrixWorld)) / .56; // escala do herói (cabeça a quadril)
    for (const [bone, r, up] of EMBERS) { const B = b[bone]; if (!B) continue; const ws = B.getWorldScale(_s).x || 1, m = new THREE.Mesh(EMBER_GEO, mat), p = _p.setFromMatrixPosition(B.matrixWorld); p.y += up * size; m.position.copy(B.worldToLocal(p)); m.scale.set(r[0], r[1], r[2]).multiplyScalar(size / ws); m.userData.__keepVisible = true; m.userData.__glbShared = true; m.renderOrder = 4; B.add(m); list.push(m); }
    st.ember = { root: b.Spine2, list, mat };
  }
  const pulse = v >= HEAT.min ? 1 + .18 * Math.sin(now() * 7) : 1; st.ember.mat.uniforms.c.value.setRGB(...heatColor(v).map(x => x / 4.6)); st.ember.mat.uniforms.k.value = k * 1.05 * pulse; for (const m of st.ember.list) m.visible = true;
  // fagulhas sobem dos ombros: poucas com o ferro morno, muitas com ele em brasa
  if (Math.random() < dt * (3 + v * 16)) { const m = st.ember.list[1 + (Math.random() < .5 ? 0 : 1)] || st.ember.list[0]; m.getWorldPosition(_p); glow.add(_p.x + rv(.12), _p.y + rand(0, .15), _p.z + rv(.12), rv(.35), rand(.7, 1.9), rv(.35), rand(.4, .8), .09, .015, heatColor(v), [.5, .05, 0], 1, 1, 0); }
}
const emberDrop = st => { if (!st.ember) return; for (const m of st.ember.list) m.removeFromParent(); st.ember.mat.dispose(); st.ember = null; };
/** Levei um golpe: o ferro esquenta (só o Guerreiro). */
export function marksHurt(dmg) { if (online.me?.cls === 'warrior') heat = heatHit(heat, dmg, stats.maxHp, now()); }
// soltar a Vingança: o calor sai de uma vez, o chão racha em brasa e a armadura fica fumegando
function vent(pos, mine) {
  const c = heatColor(1), p = pos.clone().setY(pos.y + 1); sparks(p, 46, c, 14, .7); decal('crack', pos.clone(), 3.2, 2.6, '#ff7a1a'); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; glow.add(pos.x + Math.cos(a) * .5, pos.y + .25, pos.z + Math.sin(a) * .5, Math.cos(a) * 7, rand(.5, 2), Math.sin(a) * 7, rand(.35, .6), .3, .05, c, [.6, .08, 0], 1, 2.4, 0); }
  if (mine) { heat = { v: 0, at: 0 }; steam = 1.6; }
}
// cobrir o parceiro: um escudo de brasa acende em volta dele no instante do golpe
const DOME_GEO = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * .55), domes = [];
function dome(pos) {
  const mat = new THREE.ShaderMaterial({ uniforms: { k: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n, v; varying float h; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-m.xyz); h = position.y; gl_Position = projectionMatrix * m; }',
    fragmentShader: 'uniform float k; varying vec3 n, v; varying float h; void main(){ float rim = pow(1. - abs(dot(normalize(n), normalize(v))), 2.2); gl_FragColor = vec4(vec3(1., .42, .08) * (rim * 1.6 + .08) * k * smoothstep(-.2, .25, h), 1.); }' });
  const m = new THREE.Mesh(DOME_GEO, mat); m.position.copy(pos); m.scale.setScalar(.6); m.renderOrder = 5; scene.add(m); domes.push({ m, t: 0 }); sparks(pos.clone().setY(pos.y + 1.2), 16, [4, 1.6, .3], 7, .4);
}

// ───────── Arqueiro: o vento e o silêncio ─────────
// Mira Firme: o ar em volta dele para (a poeira desce em círculo para os pés) e um fio de luz liga o arco ao alvo.
// duas fitas finas cruzadas (uma linha de 1 ponto some na tela do celular)
const AIM_W = .022, AIM = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(36), 3)), new THREE.MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); AIM.frustumCulled = false; AIM.visible = false; AIM.userData.__keepVisible = true; let aimOn = false, aimK = 0;
function steady(on, dt) {
  if (!aimOn) { if (!on) return; scene.add(AIM); aimOn = true; }
  const t = on ? softTarget(46, .8) : null; aimK = Math.max(0, Math.min(1, aimK + (t ? dt * 3 : -dt * 5))); AIM.visible = aimK > .02; AIM.material.opacity = aimK * (.55 + .2 * Math.sin(now() * 9));
  const gy = groundY(player.x, player.z);
  if (t) { const p = AIM.geometry.attributes.position, ax = player.x, ay = gy + 1.35, az = player.z, bx = t.pos.x, by = t.pos.y + (t.height || 1.6) * .6, bz = t.pos.z, dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, sx = -dz / l * AIM_W, sz = dx / l * AIM_W; let i = 0;
    for (const [ox, oy, oz] of [[sx, 0, sz], [0, AIM_W, 0]]) for (const [x, y, z, s] of [[ax, ay, az, -1], [ax, ay, az, 1], [bx, by, bz, 1], [ax, ay, az, -1], [bx, by, bz, 1], [bx, by, bz, -1]]) p.setXYZ(i++, x + ox * s, y + oy * s, z + oz * s); p.needsUpdate = true; }
  if (on && Math.random() < dt * 16) { const a = Math.random() * 6.283, r = rand(1.6, 2.4); glow.add(player.x + Math.cos(a) * r, gy + rand(.05, .5), player.z + Math.sin(a) * r, -Math.cos(a) * .9, -.12, -Math.sin(a) * .9, rand(.9, 1.4), .07, .02, [1.5, 1.35, .9], [.3, .28, .2], .8, .4, 0); } // poeira assentando em volta dele
  if (!on && aimK <= 0) { scene.remove(AIM); aimOn = false; }
}
// Tiro longo: o risco da flecha fica no ar. Duas fitas cruzadas (aparece de qualquer ângulo), no máximo 5 ao mesmo tempo.
// v173: piscina fixa. Antes cada risco criava (e depois descartava) uma geometria e um material por tiro; agora são 5 malhas montadas uma vez e reaproveitadas.
const streaks = [], STREAK_N = 5, _sa = new THREE.Vector3(), _sb = new THREE.Vector3();
function streakSlot() {
  if (streaks.length < STREAK_N) { const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(36), 3).setUsage(THREE.DynamicDrawUsage)), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#fff4c2', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; const o = { m, t: 0, life: 0, on: false }; streaks.push(o); return o; }
  let o = streaks[0]; for (const q of streaks) { if (!q.on) return q; if (q.t / q.life > o.t / o.life) o = q; } return o; // todas em uso: a mais velha cede o lugar
}
function streak(a, b, w, life) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len = Math.hypot(dx, dy, dz); if (!(len > 1)) return; const o = streakSlot(), P = o.m.geometry.attributes.position, h = Math.hypot(dx, dz) || 1; let i = 0;
  for (let k = 0; k < 2; k++) { const ox = k ? 0 : -dz / h * w, oy = k ? w : 0, oz = k ? 0 : dx / h * w; // duas fitas cruzadas; larga no arco, fina no alvo
    P.setXYZ(i++, a.x - ox, a.y - oy, a.z - oz); P.setXYZ(i++, a.x + ox, a.y + oy, a.z + oz); P.setXYZ(i++, b.x + ox * .25, b.y + oy * .25, b.z + oz * .25); P.setXYZ(i++, a.x - ox, a.y - oy, a.z - oz); P.setXYZ(i++, b.x + ox * .25, b.y + oy * .25, b.z + oz * .25); P.setXYZ(i++, b.x - ox * .25, b.y - oy * .25, b.z - oz * .25); }
  P.needsUpdate = true; o.t = 0; o.life = life; o.on = true; o.m.material.opacity = .8; o.m.visible = true; if (!o.m.parent) scene.add(o.m);
}
/** Acertei um monstro (só o meu golpe). O Arqueiro, de longe, deixa o risco. */
export function marksHit(e) {
  if (online.me?.cls !== 'archer' || !e?.pos) return; const s = streakOf(distXZ(e.pos, player)); if (!s) return;
  streak(_sa.set(player.x, groundY(player.x, player.z) + 1.35, player.z), _sb.set(e.pos.x, e.pos.y + (e.height || 1.6) * .6, e.pos.z), s.w, s.life);
}
// Armadilha: estacas e corda escondidas no mato. Quando o monstro pisa, as estacas saltam e a corda fecha.
const traps = new Map(), STAKE = new THREE.ConeGeometry(.09, 1.1, 5).translate(0, .55, 0), ROPE = new THREE.TorusGeometry(1, .025, 5, 28).rotateX(Math.PI / 2), WOOD = new THREE.MeshStandardMaterial({ color: '#4a3524', roughness: .9 }), HEMP = new THREE.MeshStandardMaterial({ color: '#8a7a52', roughness: 1 });
function trap(id, x, z, life) {
  untrap(id); const g = new THREE.Group(), y = groundY(x, z); g.position.set(x, y, z);
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + .3, m = new THREE.Mesh(STAKE, WOOD); m.position.set(Math.cos(a) * 2.5, 0, Math.sin(a) * 2.5); m.rotation.set(Math.sin(a) * -.5, 0, Math.cos(a) * .5); m.scale.y = .22; m.userData.keep = true; g.add(m); } // deitadas para dentro, só a ponta de fora
  const rope = new THREE.Mesh(ROPE, HEMP); rope.scale.setScalar(2.5); rope.position.y = .05; rope.userData.keep = true; g.add(rope); scene.add(g); traps.set(id, { g, rope, until: now() + life, snap: -1 });
}
function untrap(id) { const o = traps.get(id); if (!o) return; scene.remove(o.g); traps.delete(id); }
// Chuva Guiada: as flechas descem acompanhando o monstro marcado
const rains = [];

// ───────── Mago: as três cores ─────────
// Três brasas giram em volta da mão do cajado. Cada elemento acertado acende uma, na cor dele; com as três, juntam-se numa só, branca: Sobrecarga pronta.
let orbs = [], over = 0, lastColors = [];
const ORB_GEO = new THREE.SphereGeometry(1, 14, 10);
// conta de luz: cheia no meio, sumindo na borda. Mistura normal (não soma luz): a cor do elemento se lê até contra neve ou céu claro
const orbMat = () => { const m = new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color('#667') }, k: { value: .5 } }, transparent: true, depthWrite: false,
  vertexShader: 'varying vec3 n, v; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
  fragmentShader: 'uniform vec3 c; uniform float k; varying vec3 n, v; void main(){ float f = max(dot(normalize(n), normalize(v)), 0.); gl_FragColor = vec4(mix(c, vec3(1.), pow(f, 6.) * .7), pow(f, 1.5) * k); }' }); m.color = m.uniforms.c.value; Object.defineProperty(m, 'opacity', { get: () => m.uniforms.k.value, set: x => { m.uniforms.k.value = x; } }); return m; };
const orbDrop = st => { if (!st.orb) return; for (const m of st.orb.list) { scene.remove(m); m.material.dispose(); } st.orb = null; };
/** Desenha as três brasas em volta da mão de um corpo. lit: elementos acesos (até 3); merged: Sobrecarga pronta. */
function orbsDraw(st, a, fx, fz, lit, merged, on, dt) {
  if (!st.orb) { if (!on) return; st.orb = { list: [0, 1, 2].map(() => { const m = new THREE.Mesh(ORB_GEO, orbMat()); m.userData.__keepVisible = true; m.renderOrder = 4; scene.add(m); return m; }), k: 0 }; }
  if (!on) return orbDrop(st);
  const t = now(), R = st.orb; R.k = Math.max(0, Math.min(1, R.k + (merged ? dt * 2.5 : -dt * 4)));
  const hand = a?.__armRig?.b?.RightHand, c = hand && a.visible ? hand.getWorldPosition(_p) : _p.set(fx, groundY(fx, fz) + 1.2, fz), k = R.k, r = .3 * (1 - k);
  R.list.forEach((m, i) => {
    const e = lit[i], ang = t * 2.2 + i * 2.094; m.position.set(c.x + Math.cos(ang) * r, c.y + .12 + Math.sin(ang * 1.3) * .06 * (1 - k) + k * .16, c.z + Math.sin(ang) * r);
    if (merged) { m.material.color.set('#ffffff'); m.material.opacity = .95; m.scale.setScalar((.05 + .04 * k) * (1 + .15 * Math.sin(t * 9))); if (Math.random() < dt * 5) glow.add(m.position.x, m.position.y, m.position.z, rv(.15), rand(.1, .5), rv(.15), rand(.25, .45), .07, .01, [3, 3, 3.4], [.3, .3, .5], 1, 1, 0); }
    else if (e) { m.material.color.set(elemColor(e)); m.material.opacity = 1; m.scale.setScalar(.055); if (Math.random() < dt * 8) glow.add(m.position.x, m.position.y, m.position.z, rv(.1), rand(.1, .4), rv(.1), rand(.25, .45), .06, .01, [...m.material.color].map(x => x * 2.5), [0, 0, 0], 1, 1, 0); }
    else { m.material.color.set('#55607a'); m.material.opacity = .5; m.scale.setScalar(.028); } // apagada: um ponto cinza, só para mostrar que o lugar existe
  });
}
function trinity(on, dt) {
  if (!on) { if (mineMk.orb) { orbDrop(mineMk); setEyeGlow(null); } return; }
  const t = now(), lit = orbsNow(orbs, t).map(o => o.e); if (over > 0 && t > over) over = 0; const merged = over > 0;
  orbsDraw(mineMk, heroAvatar(), player.x, player.z, lit, merged, true, dt);
  setEyeGlow(merged ? '#ffffff' : lit.length ? elemColor(lit[lit.length - 1]) : null); // os olhos pegam a cor do último elemento
  if (hasEffect('circulo') && Math.random() < dt * 14) glow.add(player.x + rv(.5), groundY(player.x, player.z) + .1, player.z + rv(.5), rv(.2), rand(.8, 2), rv(.2), rand(.5, .9), .08, .02, [1.8, 1.2, 3.4], [.2, .1, .5], 1, 1, 0); // dentro do círculo: a luz sobe dos pés
}
// Os outros jogadores: o servidor manda, junto com a posição de cada um, uma marca curta do que está aceso nele (Zone.Sign.cs, Lit):
// 'h0'..'h9' calor do Guerreiro, 'e' + elementos do Mago, 'o' Sobrecarga pronta, 'a' exército de pé do Mago das Trevas.
export function parseMark(mk) { const s = String(mk || ''), k = s[0]; return k === 'h' ? { heat: Math.min(1, (+s.slice(1) || 0) / 9) } : k === 'e' ? { lit: s.slice(1).split(',').filter(Boolean).slice(-3) } : k === 'o' ? { over: true } : k === 'a' ? { army: true } : {}; }
export function marksOthers(others, dt) {
  for (const o of others.values()) {
    if (!o.mark && !o.mk) continue; const M = parseMark(o.g.visible ? o.mark : ''), st = o.mk ||= { ember: null, orb: null, eyes: { rig: null } };
    if (M.heat > 0 || st.ember) embers(st, o.g, M.heat || 0, dt);
    const mage = !!(M.lit?.length || M.over); if (mage || st.orb) orbsDraw(st, o.g, o.g.position.x, o.g.position.z, M.lit || [], !!M.over, mage, dt);
    const eye = M.army ? '#8a2be2' : M.over ? '#ffffff' : M.lit?.length ? elemColor(M.lit[M.lit.length - 1]) : null; if (eye || st.eyes.rig) eyesOf(st.eyes, o.g, !!eye, dt, eye || undefined);
    if (!o.mark && !st.ember?.list.some(m => m.visible) && !st.orb) { emberDrop(st); eyesDrop(st.eyes); o.mk = null; }
  }
}
/** Um outro jogador saiu de perto: o que estava solto na cena por causa dele vai junto. */
export function marksDrop(o) { if (!o.mk) return; emberDrop(o.mk); orbDrop(o.mk); eyesDrop(o.mk.eyes); o.mk = null; }
// O Círculo ganha um desenho que gira devagar por dentro do anel (seis arcos, no sentido contrário)
const sigils = new Map();
function sigil(id, x, z, life) {
  unsigil(id); const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: '#c4b5fd', transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(4.05, 4.22, 10, 1, i / 6 * 6.283, .62).rotateX(-Math.PI / 2), mat); g.add(m); } for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(2.0, 2.1, 8, 1, i / 3 * 6.283, 1.2).rotateX(-Math.PI / 2), mat); g.add(m); }
  g.position.set(x, groundY(x, z) + .1, z); scene.add(g); sigils.set(id, { g, mat, until: now() + life });
}
function unsigil(id) { const o = sigils.get(id); if (!o) return; scene.remove(o.g); o.g.traverse(m => m.geometry?.dispose()); o.mat.dispose(); sigils.delete(id); }

/** Avisos do servidor que mudam o desenho da classe. */
export function marksEvent(k, a, b, c, d, e, others, mobs) {
  if (k === 'trap') return trap(a, b, c, d);
  if (k === 'circle') return sigil(a, b, c, d);
  if (k === 'snap') { const o = traps.get(a); if (o) { if (b) o.snap = 0; else untrap(a); } return; }
  if (k !== 'sign') return; const foe = mobs.get(b), mine = c === online.pid;
  if (a === 'venge') { const o = mine ? null : others.get(c); if (mine) vent(me(), true); else if (o?.g) vent(o.g.position, false); }
  else if (a === 'elem' && mine) { orbs = orbsAdd(orbs, d, b, now()); lastColors = orbs.map(o => elemColor(o.e)); }
  else if (a === 'trinity' && mine) { over = now() + TRINITY_T; orbs = []; }
  else if (a === 'over' && mine) { over = 0; if (foe) { const p = foe.pos.clone().setY(foe.pos.y + (foe.height || 2) * .6); for (const col of lastColors.length ? lastColors : ['#ffffff']) { const cc = new THREE.Color(col); sparks(p, 16, [cc.r * 4, cc.g * 4, cc.b * 4], 11, .6); } } } // a magia sai com as três cores misturadas
  else if (a === 'cover') { const o = others.get(b); if (o?.g) dome(o.g.position.clone()); }
  else if (a === 'covered') dome(me());
  else if (a === 'chain' && foe && d === 'guiada') rains.push({ foe, t: 0 });
  // v173: o chão que racha em brasa nas sequências do Guerreiro passou para online/feel.js (feelChain), que agora dá cara às 12 sequências
}
const IMP_C = { warrior: [[1.9, .8, .2], [.4, .05, 0]], archer: [[.6, 1.7, .7], [.08, .3, .1]], mage: [[.7, 1.2, 2], [.08, .15, .45]], dark_mage: [[1.3, .5, 1.9], [.22, 0, .4]] }; // v174: cor do ímpeto por classe (fraca de propósito: é enfeite, não clarão)
export function marksFrame(dt) {
  const cls = online.me?.cls, dead = online.dead; if (dead && (heat.v || orbs.length || over)) { heat = { v: 0, at: 0 }; orbs = []; over = 0; } // caiu: o ferro esfria e as brasas apagam
  if (cls === 'archer' || aimOn) steady(cls === 'archer' && !dead && hasEffect('firme'), dt);
  for (const o of streaks) { if (!o.on) continue; o.t += dt; const u = o.t / o.life; if (u >= 1) { o.on = false; o.m.visible = false; } else o.m.material.opacity = .8 * (1 - u) ** 1.5; }
  if (cls === 'mage' || mineMk.orb) trinity(cls === 'mage' && !dead, dt);
  for (const [id, o] of sigils) { const left = o.until - now(); if (left <= 0) { unsigil(id); continue; } o.g.rotation.y = -now() * .35; o.mat.opacity = Math.min(1, left) * (.38 + .14 * Math.sin(now() * 3)); }
  for (const [id, o] of traps) { if (o.snap >= 0) { o.snap += dt; const u = Math.min(1, o.snap / .12); for (const m of o.g.children) if (m !== o.rope) { m.scale.y = .22 + .78 * u; m.rotation.x *= 1 - u * .6; m.rotation.z *= 1 - u * .6; } o.rope.scale.setScalar(2.5 - 1.9 * u); o.rope.position.y = .05 + .7 * u; if (o.snap > 1.4) untrap(id); } else if (now() > o.until) untrap(id); }
  for (let i = rains.length - 1; i >= 0; i--) { const o = rains[i]; o.t += dt; if (o.t > 1.3 || !o.foe?.pos) { rains.splice(i, 1); continue; } o.next = (o.next ?? 0) - dt; if (o.next <= 0) { o.next = .11; const p = o.foe.pos, x = p.x + rv(1.5), z = p.z + rv(1.5); streak(_sa.set(x + 1.6, p.y + 11, z + .4), _sb.set(x, p.y + .1, z), .05, .28); sparks(V(x, p.y + .15, z), 3, [3, 2.6, 1.2], 3, .2); } /* cada flecha é um risco do céu até o pé do monstro, onde ele estiver agora */ }
  if (cls === 'warrior' || mineMk.ember) embers(mineMk, heroAvatar(), cls === 'warrior' && !dead ? heatNow(heat, now()) : 0, dt);
  const imp = dead ? 0 : effectN('impeto'); if (imp > 0 && Math.random() < dt * impetoRate(imp)) { const c = IMP_C[cls] || IMP_C.warrior, k = impetoK(imp), a = Math.random() * 6.283, r = rand(.3, .55); glow.add(player.x + Math.cos(a) * r, groundY(player.x, player.z) + rand(.25, 1.5), player.z + Math.sin(a) * r, 0, rand(.6, 1.2 + k), 0, rand(.35, .6), .045 + .035 * k, .012, c[0], c[1], .4 + .35 * k, .5, 0); } // v174: ímpeto: o brilho da classe sobe do herói, mais forte a cada ponto (pool de partículas, cores fixas)
  if (steam > 0) { steam -= dt; if (!dead && Math.random() < dt * 26) glow.add(player.x + rv(.35), groundY(player.x, player.z) + rand(.9, 1.8), player.z + rv(.35), rv(.25), rand(.8, 1.8), rv(.25), rand(.7, 1.3), .1, .5, [.42, .42, .46], [.1, .1, .12], .55, .6, 0); } // vapor: a armadura esfria fumegando
  for (let i = domes.length - 1; i >= 0; i--) { const o = domes[i]; o.t += dt; const u = o.t / .5; if (u >= 1) { scene.remove(o.m); o.m.material.dispose(); domes.splice(i, 1); continue; } o.m.scale.setScalar(.6 + 1 * Math.min(1, u * 3)); o.m.material.uniforms.k.value = 1 - u * u; }
}
/** Saiu do mundo (ou trocou de personagem): nada do desenho de classe fica para trás na cena. */
export function marksReset() {
  heat = { v: 0, at: 0 }; steam = 0; emberDrop(mineMk);
  for (const o of domes) { scene.remove(o.m); o.m.material.dispose(); } domes.length = 0;
  if (aimOn) { scene.remove(AIM); aimOn = false; } aimK = 0; AIM.visible = false;
  for (const o of streaks) { o.on = false; o.m.visible = false; scene.remove(o.m); } /* a piscina fica montada: só sai da cena */ for (const id of [...traps.keys()]) untrap(id); rains.length = 0;
  orbs = []; over = 0; lastColors = []; orbDrop(mineMk); setEyeGlow(null); for (const id of [...sigils.keys()]) unsigil(id);
}
export const marksState = () => ({ heat: heatNow(heat, now()), embers: mineMk.ember ? mineMk.ember.list.filter(m => m.visible).length : 0, glow: mineMk.ember?.mat.uniforms.k.value || 0, steam, domes: domes.length, aim: +aimK.toFixed(2), firme: hasEffect('firme'), alvo: !!softTarget(46, .8), streaks: streaks.filter(o => o.on).length, traps: [...traps.entries()].map(([id, o]) => [id, o.snap >= 0 ? 'fechada' : 'armada']), rains: rains.length, orbs: orbsNow(orbs, now()).map(o => o.e), over: over > 0, sigils: sigils.size });
