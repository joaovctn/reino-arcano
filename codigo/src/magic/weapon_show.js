// Cada arma do guerreiro com o próprio golpe: o desenho no ar, no chão e em quem apanha. O som correspondente está em core/sfx_pack.js.
// @imports-begin
import * as THREE from 'three';
import { V } from '../core/util.js';
import { addActor } from './supreme.js';
import { groundY } from '../world/buildings.js';
import { crescent, decal, later } from '../fx/classfx.js';
import { shockRing, spike } from '../fx/spellfx.js';
import { dust, sparks } from '../fx/particles.js';
import { S } from '../state.js';
// @imports-end
const cone = (() => { let g = null; return () => g ||= new THREE.ConeGeometry(1, 1, 18, 6, true).translate(0, -.5, 0).rotateX(Math.PI / 2); })(); // ponta na origem, abre para trás
const streakM = c => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(c) }, u: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 q; void main(){ q = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 c; uniform float u; varying vec3 q; float h(float n){ return fract(sin(n * 91.7) * 43758.5); } void main(){ float a = atan(q.y, q.x) * 3.0, k = h(floor(a * 3.)), z = -q.z, s = smoothstep(k * .5, k * .5 + .12, z) * (1. - smoothstep(k * .5 + .3, k * .5 + .5, z)); gl_FragColor = vec4((c + (1. - smoothstep(0., .3, z))) * s * (1. - u) * 1.5, 1.); }' });
export function thrust(p, yaw, { len = 4.4, r = .55, color = '#ffd9a8', life = .24, y = 1.25 } = {}) {
  const m = new THREE.Mesh(cone(), streakM(color)), g = new THREE.Group(), f = V(-Math.sin(yaw), 0, -Math.cos(yaw)); m.userData.keep = true; g.add(m); g.rotation.y = yaw + Math.PI;
  addActor(g, life, u => { const k = 1 - (1 - u) ** 3; m.material.uniforms.u.value = u; m.scale.set(r * (1 + u * .8), r * (1 + u * .8), len * (.55 + k * .45)); g.position.set(p.x + f.x * len * (.45 + k * .6), p.y + y, p.z + f.z * len * (.45 + k * .6)); });
}
const HOT = [3.4, 2.3, 1.2];
// step: 0, 1 e 2 (o pesado). alt: a segunda volta do combo
export function strikeShow(style, step, alt, p, yaw, { color = '#ffd9a8', r = 1, mine = false } = {}) {
  const f = V(-Math.sin(yaw), 0, -Math.cos(yaw)), at = k => { const x = p.x + f.x * k, z = p.z + f.z * k; return V(x, groundY(x, z), z); };
  if (style === 'axe_2h') {
    if (step === 2) { const q = at(2.6); crescent(p, yaw, { r: 3.1 * r, color, tilt: Math.PI / 2, life: .26 }); decal('crack', q, 5.4, 3, '#ff9a4a'); shockRing(q, HOT, .6, 5.6, .35, .3); dust(q, 12, 3.4, 4); sparks(q.clone().setY(q.y + .3), 12, HOT, 9, .5); for (let i = 1; i < 4; i++) later(i * .05, () => { const k = at(2.2 + i * 1.2); spike(k.x, k.z, .3 + i * .12, .4, .9); dust(k, 3, 1.2, 2); }); if (mine) S.shake = Math.max(S.shake, .5); }
    else { crescent(p, yaw, { r: 3 * r, color, tilt: alt ? .08 : [.5, -.18][step], flip: step === 1, life: .28 }); crescent(p, yaw, { r: 2.4 * r, color: '#8a2a1a', tilt: alt ? .08 : [.5, -.18][step], flip: step === 1, life: .34, y: 1.05 }); if (alt) { crescent(p, yaw + Math.PI, { r: 3 * r, color, tilt: -.08, life: .3 }); dust(p, 7, 2.4, 1.6); } }
  } else if (style === 'spear') {
    if (step === 2) { crescent(p, yaw, { r: 3.9 * r, color, tilt: -.06, life: .3 }); crescent(p, yaw + Math.PI, { r: 3.5 * r, color, tilt: .06, life: .34 }); dust(p, 8, 3, 1.4); shockRing(p, HOT, 1, 6, .3, .7); }
    else { thrust(p, yaw, { len: 5.2 * r, color }); if (alt) later(.13, () => thrust(p, yaw + .07, { len: 5.6 * r, color, r: .4, y: 1.45 })); }
  } else if (style === 'greatsword') {
    if (step === 2) { for (const [y, k] of [[0, 0], [Math.PI, .05]]) later(k, () => crescent(p, yaw + y, { r: 4.2 * r, color, tilt: -.05, life: .34 })); shockRing(p, HOT, 1, 6.4, .34, .4); dust(p, 5, 2.2, 1.6); }
    else if (alt && step === 1) thrust(p, yaw, { len: 4.6 * r, r: .85, color }); else { crescent(p, yaw, { r: 3.7 * r, color, tilt: alt ? -.22 : [.42, Math.PI / 2][step], flip: alt, life: .28 }); crescent(p, yaw, { r: 3 * r, color: '#6f86a8', tilt: alt ? -.22 : [.42, Math.PI / 2][step], flip: alt, life: .36, y: 1.08 }); if (step === 1) { const q = at(3); decal('crack', q, 3.2, 1.6, '#ffb060'); dust(q, 6, 2, 2.4); } }
  } else if (style === 'hammer') { // cada batida afunda o chão; a pesada levanta pedra em leque
    if (alt && step === 1) { crescent(p, yaw, { r: 2.8 * r, color: '#c8b08a', tilt: .04, life: .34 }); crescent(p, yaw + Math.PI, { r: 2.8 * r, color: '#c8b08a', tilt: -.04, life: .38 }); dust(p, 8, 2.8, 1.6); }
    else if (step === 1) { crescent(p, yaw, { r: 2.7 * r, color: '#c8b08a', tilt: -.2, flip: true, life: .3 }); dust(at(2), 5, 2, 2); }
    else { const big = step === 2, q = at(2.3); decal('crack', q, big ? 5 : 3.2, big ? 1.9 : 1.1, '#ff8a3a'); shockRing(q, [2.8, 2, 1.1], .5, big ? 7.5 : 4, big ? .45 : .3, .25); dust(q, big ? 7 : 4, big ? 2.4 : 1.6, big ? 4 : 2.6); if (big) for (const a of [-.5, 0, .5]) for (let i = 1; i < 4; i++) later(i * .06, () => { const x = q.x - Math.sin(yaw + a) * i * 1.25, z = q.z - Math.cos(yaw + a) * i * 1.25; spike(x, z, .28 + i * .13, .5, .9); }); if (mine) S.shake = Math.max(S.shake, big ? .7 : .28); }
  } else if (style === 'katana') { // um risco só, finíssimo; o terceiro cruza e termina num clarão
    const tl = alt ? -.45 : [.12, .8][step] ?? 0; if (step === 2) { crescent(p, yaw, { r: 3.6 * r, color: '#ffffff', tilt: .5, life: .2 }); later(.05, () => crescent(p, yaw, { r: 3.6 * r, color: '#ff9ab0', tilt: -.5, flip: true, life: .26 })); thrust(p, yaw, { len: 4.4, r: .3, color: '#ffd0d8', life: .2 }); sparks(at(2.6).setY(p.y + 1.2), 10, [3, 1.6, 1.9], 9, .35); } else if (alt && step === 1) thrust(p, yaw, { len: 4 * r, r: .3, color: '#ffe6ea', life: .18 }); else crescent(p, yaw, { r: 3 * r, color: '#fff0f2', tilt: tl, flip: step === 1 || alt, life: .15 });
  } else if (style === 'scythe') {
    const c2 = '#3d1a5c'; if (step === 2) { crescent(p, yaw, { r: 3.8 * r, color, tilt: Math.PI / 2, life: .32 }); crescent(p, yaw, { r: 3.2 * r, color: c2, tilt: 1.25, life: .4 }); const q = at(2.7); decal('vortex', q, 3.4, 1.1, '#3f8a4a'); shockRing(q, [.8, 2.4, .8], 5, .6, .4, .3); dust(q, 6, 2, 2.6); }
    else { crescent(p, yaw, { r: 3.9 * r, color, tilt: step ? -.12 : .16, flip: step === 1, life: .34 }); crescent(p, yaw, { r: 3.3 * r, color: c2, tilt: step ? -.12 : .16, flip: step === 1, life: .44, y: 1.05 }); }
  } else if (style === 'spellblade') {
    if (step === 2) { thrust(p, yaw, { len: 4.6, r: .6, color, life: .26 }); shockRing(at(3), [.9, 2, 3.4], .3, 3, .3, 1); sparks(at(3).setY(p.y + 1.2), 9, [1, 2.2, 3.6], 8, .35); } else { crescent(p, yaw, { r: 2.9 * r, color, tilt: step ? -.12 : .7, flip: step === 1, life: .24 }); crescent(p, yaw, { r: 2.4 * r, color: '#b48cff', tilt: step ? -.05 : .62, flip: step === 1, life: .32, y: 1.12 }); }
  } else if (style === 'sword_shield' && alt && step === 1) thrust(p, yaw, { len: 2.4, r: 1.1, color: '#ffe0a0' });
  else if (style === 'dual_sword' && step === 2) { crescent(p, yaw, { r: 2.6 * r, color, tilt: .75, life: .22 }); crescent(p, yaw, { r: 2.6 * r, color, tilt: -.75, flip: true, life: .26 }); }
  else if (!(alt && step === 0)) crescent(p, yaw, { r: (step === 2 ? 2.5 : 2.1) * r, color, tilt: [.62, -.12, Math.PI / 2][step], flip: step === 1 && !alt, life: .2 });
  else thrust(p, yaw, { len: 3, r: .36, color });
}
