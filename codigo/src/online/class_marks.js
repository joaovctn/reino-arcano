// A cara de cada classe no corpo do herói e no chão (o Mago das Trevas tem a sombra, em magic/army.js e looks.js).
// @imports-begin
import * as THREE from 'three';
import { V } from '../core/util.js';
import { player, stats } from '../state.js';
import { groundY } from '../world/buildings.js';
import { heroAvatar } from '../core/assets3d.js';
import { HEAT, heatColor, heatGlow, heatHit, heatNow } from './marks_calc.js';
import { glow, sparks } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { online } from './state.js';
import { decal } from '../fx/classfx.js';
import { scene } from '../core/engine.js';
// @imports-end
// Guerreiro: o ferro que esquenta. Só desenho: nenhuma regra muda aqui.
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), now = () => performance.now() / 1000;
const me = () => V(player.x, groundY(player.x, player.z), player.z);

// ───────── Guerreiro ─────────
let heat = { v: 0, at: 0 }, steam = 0, emberRig = null;
// brasa por dentro da armadura: uma mancha de luz presa no osso, forte no meio e sumindo na borda (não vira uma bola recortada)
const EMBER_GEO = new THREE.SphereGeometry(1, 16, 12);
const emberMat = () => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color() }, k: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec3 n, v; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
  fragmentShader: 'uniform vec3 c; uniform float k; varying vec3 n, v; void main(){ float f = pow(max(dot(normalize(n), normalize(v)), 0.), 2.4); gl_FragColor = vec4(c * f * k, 1.); }' });
// peito e os dois ombros. [osso, raio x/y/z em metros, quanto sobe do osso]
const EMBERS = [['Spine2', [.27, .36, .22], -.17], ['LeftArm', [.13, .13, .13], 0], ['RightArm', [.13, .13, .13], 0]];
function embers(v, dt) {
  const a = heroAvatar(), b = a?.__armRig?.b; if (emberRig && emberRig.root !== b?.Spine2) { for (const m of emberRig.list) m.removeFromParent(); emberRig.mat.dispose(); emberRig = null; }
  const k = heatGlow(v); if (!(k > 0) || !a?.visible || !b?.Spine2 || !b.Head) { if (emberRig) for (const m of emberRig.list) m.visible = false; return; }
  if (!emberRig) {
    a.updateMatrixWorld(true); const mat = emberMat(), list = [], size = _p.setFromMatrixPosition(b.Head.matrixWorld).distanceTo(_s.setFromMatrixPosition(b.Hips.matrixWorld)) / .56; // escala do herói (cabeça a quadril)
    for (const [bone, r, up] of EMBERS) { const B = b[bone]; if (!B) continue; const ws = B.getWorldScale(_s).x || 1, m = new THREE.Mesh(EMBER_GEO, mat), p = _p.setFromMatrixPosition(B.matrixWorld); p.y += up * size; m.position.copy(B.worldToLocal(p)); m.scale.set(r[0], r[1], r[2]).multiplyScalar(size / ws); m.userData.__keepVisible = true; m.userData.__glbShared = true; m.renderOrder = 4; B.add(m); list.push(m); }
    emberRig = { root: b.Spine2, list, mat };
  }
  const pulse = v >= HEAT.min ? 1 + .18 * Math.sin(now() * 7) : 1; emberRig.mat.uniforms.c.value.setRGB(...heatColor(v).map(x => x / 4.6)); emberRig.mat.uniforms.k.value = k * 1.05 * pulse; for (const m of emberRig.list) m.visible = true;
  // fagulhas sobem dos ombros: poucas com o ferro morno, muitas com ele em brasa
  if (Math.random() < dt * (3 + v * 16)) { const m = emberRig.list[1 + (Math.random() < .5 ? 0 : 1)] || emberRig.list[0]; m.getWorldPosition(_p); glow.add(_p.x + rv(.12), _p.y + rand(0, .15), _p.z + rv(.12), rv(.35), rand(.7, 1.9), rv(.35), rand(.4, .8), .09, .015, heatColor(v), [.5, .05, 0], 1, 1, 0); }
}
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

/** Avisos do servidor que mudam o desenho da classe. */
export function marksEvent(k, a, b, c, d, e, others, mobs) {
  if (k !== 'sign') return; const foe = mobs.get(b), mine = c === online.pid;
  if (a === 'venge') { const o = mine ? null : others.get(c); if (mine) vent(me(), true); else if (o?.g) vent(o.g.position, false); }
  else if (a === 'cover') { const o = others.get(b); if (o?.g) dome(o.g.position.clone()); }
  else if (a === 'covered') dome(me());
  else if (a === 'chain' && foe && (d === 'terremoto' || d === 'esmagar' || d === 'investida')) { decal('crack', foe.pos.clone(), 3.4, 3, '#ff6a1a'); for (let i = 0; i < 14; i++) glow.add(foe.pos.x + rv(1.6), foe.pos.y + .15, foe.pos.z + rv(1.6), rv(.6), rand(1.5, 4.5), rv(.6), rand(.5, 1), .16, .03, [4, 1.4, .25], [.6, .05, 0], 1, 1, 0); } // o chão racha em brasa, não só poeira
}
export function marksFrame(dt) {
  const cls = online.me?.cls, dead = online.dead;
  if (cls === 'warrior' || emberRig) embers(cls === 'warrior' && !dead ? heatNow(heat, now()) : 0, dt);
  if (steam > 0) { steam -= dt; if (!dead && Math.random() < dt * 26) glow.add(player.x + rv(.35), groundY(player.x, player.z) + rand(.9, 1.8), player.z + rv(.35), rv(.25), rand(.8, 1.8), rv(.25), rand(.7, 1.3), .1, .5, [.42, .42, .46], [.1, .1, .12], .55, .6, 0); } // vapor: a armadura esfria fumegando
  for (let i = domes.length - 1; i >= 0; i--) { const o = domes[i]; o.t += dt; const u = o.t / .5; if (u >= 1) { scene.remove(o.m); o.m.material.dispose(); domes.splice(i, 1); continue; } o.m.scale.setScalar(.6 + 1 * Math.min(1, u * 3)); o.m.material.uniforms.k.value = 1 - u * u; }
}
export const marksState = () => ({ heat: heatNow(heat, now()), embers: emberRig ? emberRig.list.filter(m => m.visible).length : 0, glow: emberRig?.mat.uniforms.k.value || 0, steam, domes: domes.length });
