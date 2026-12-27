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
  } else if (style === 'sword_shield' && alt && step === 1) thrust(p, yaw, { len: 2.4, r: 1.1, color: '#ffe0a0' });
  else if (style === 'dual_sword' && step === 2) { crescent(p, yaw, { r: 2.6 * r, color, tilt: .75, life: .22 }); crescent(p, yaw, { r: 2.6 * r, color, tilt: -.75, flip: true, life: .26 }); }
  else if (!(alt && step === 0)) crescent(p, yaw, { r: (step === 2 ? 2.5 : 2.1) * r, color, tilt: [.62, -.12, Math.PI / 2][step], flip: step === 1 && !alt, life: .2 });
  else thrust(p, yaw, { len: 3, r: .36, color });
}
