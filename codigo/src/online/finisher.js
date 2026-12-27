// Finalização: quando o chefe perde a postura e a técnica do herói o acerta, uma cena curta e brutal, uma por classe.
// @imports-begin
import * as THREE from 'three';
import { creatureKind } from '../core/sfx_pack.js';
import { rand, rv } from '../core/math.js';
import { V } from '../core/util.js';
import { groundY } from '../world/buildings.js';
import { addActor } from '../magic/supreme.js';
import { flashLight, glow, sparks } from '../fx/particles.js';
import { decal, later } from '../fx/classfx.js';
import { beam, shockRing } from '../fx/spellfx.js';
import { graspHand, lightArrow, skullParts } from '../magic/class_show.js';
import { S, player } from '../state.js';
import { sound } from '../core/audio.js';
import { popNumber } from '../ui/hud.js';
import { impact } from '../fx/impact.js';
import { settings } from '../core/settings.js';
import { thirdPersonOn } from '../player.js';
import { photoMode } from '../ui/photo.js';
import { heroMove } from '../magic/class_skills.js';
import { camera } from '../core/engine.js';
import { online } from './state.js';
import { novaBall } from '../magic/supreme2.js';
import { cameraReach } from '../world/things.js';
// @imports-end
// Dura 1,3 s e só acontece uma vez por queda. O herói fica intocável enquanto isso (o servidor garante em Zone.Poise.cs) e o corpo dele só
// se move no DESENHO: a posição de verdade não muda, então ninguém é teleportado nem fica preso.
const TAU = Math.PI * 2, DUR = 1.35, HIT = .56, cl = v => Math.max(0, Math.min(1, v)), ease = u => u * u * (3 - 2 * u), out = u => 1 - (1 - u) ** 3;
// do que cada corpo é feito: cor do que espirra, quanto brilha e que lascas voam
const GORE = { stone: ['#6b625a', [.5, .42, .36], 1], bone: ['#b9ab8c', [.9, .8, .6], 1], spirit: ['#8a6ad8', [1.6, 1, 3], 0], glass: ['#d8c8a0', [3, 2.4, 1.4], 1], slime: ['#5f8a2a', [.8, 1.8, .2], 0], hollow: ['#4a4650', [2, .9, .3], 1], wet: ['#2c4a3a', [.3, .7, .45], 0] };
const gore = e => GORE[creatureKind(e)] || ['#4a0a0c', [.62, .03, .04], 0];
const chipGeo = new THREE.TetrahedronGeometry(.16, 0), dropGeo = new THREE.SphereGeometry(.07, 6, 5);
// jato para o lado oposto do golpe, com gotas que caem e mancham o chão
export function spray(e, c, dir, k = 1) {
  const [hex, rgb, solid] = gore(e), n = Math.round(26 * k), geo = solid ? chipGeo : dropGeo, m = new THREE.InstancedMesh(geo, solid ? new THREE.MeshStandardMaterial({ color: hex, roughness: .8 }) : new THREE.MeshStandardMaterial({ color: hex, roughness: .25, metalness: .1 }), n), P = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), Sc = new THREE.Vector3(); m.frustumCulled = false; m.userData.keep = true;
  for (let i = 0; i < n; i++) P.push({ p: c.clone(), v: dir.clone().multiplyScalar(rand(3, 13) * k).add(V(rv(4), rand(1, 7), rv(4))), s: rand(.5, 1.6) * (e.height > 3 ? 1.6 : 1), r: rv(9), gy: groundY(c.x, c.z) }); let last = 0;
  addActor(m, 1.5, (u, t) => { const dt = Math.min(.05, t - last); last = t; for (let i = 0; i < n; i++) { const a = P[i]; if (a.p.y > a.gy + .05) { a.v.y -= 19 * dt; a.p.addScaledVector(a.v, dt); } else a.p.y = a.gy + .04; const sp = solid ? 1 : 1 + Math.min(1.6, a.v.length() * .1); Sc.set(a.s, a.s * (a.p.y > a.gy + .05 ? sp : .25), a.s).multiplyScalar(1 - cl((u - .75) * 4)); m.setMatrixAt(i, M.compose(a.p, Q.setFromEuler(E.set(a.r * t, a.r, 0)), Sc)); } m.instanceMatrix.needsUpdate = true; });
  for (let i = 0; i < 16 * k; i++) glow.add(c.x, c.y, c.z, dir.x * rand(2, 9) + rv(3), rand(0, 5), dir.z * rand(2, 9) + rv(3), rand(.3, .8), rand(.3, .8), .1, rgb, rgb.map(v => v * .3), .9, 1, 9); decal('crack', V(c.x + dir.x * 2, groundY(c.x + dir.x * 2, c.z + dir.z * 2), c.z + dir.z * 2), 3.4 * k, 4, hex);
}
const blade = () => { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.9, 3.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), core = new THREE.MeshBasicMaterial({ color: '#eaf4ff', transparent: true }); const a = new THREE.Mesh(new THREE.CylinderGeometry(0, .26, 2.6, 4).scale(1, 1, .22), m), b = new THREE.Mesh(new THREE.CylinderGeometry(0, .13, 2.4, 4).scale(1, 1, .3), core), h = new THREE.Mesh(new THREE.TorusGeometry(.24, .035, 5, 18), m); h.position.y = -1.3; h.rotation.x = Math.PI / 2; g.add(a, b, h); return g; };
const Y = new THREE.Vector3(0, 1, 0);
// o que cada classe faz com o chefe aberto. "p" é onde o herói está; "d" aponta dele para o chefe
const ACT = {
  warrior: (e, p, d, H) => { later(HIT, () => { const c = e.pos.clone().setY(e.pos.y + H * .72); spray(e, c, d, 1.2); spray(e, c, d.clone().multiplyScalar(-.3).setY(.8), .6); shockRing(e.pos, [3.4, 2, .8], 1, 9, .45, .3); decal('crack', e.pos, 7, 3.5, '#ff8a3a'); }); },
  archer: (e, p, d, H) => { const from = p.clone().setY(p.y + 1.5), c = e.pos.clone().setY(e.pos.y + H * .62), L = from.distanceTo(c) + 5, dir = c.clone().sub(from).normalize(), g = lightArrow([3.4, 2.3, .7], 4.4); g.quaternion.setFromUnitVectors(V(0, 0, 1), dir); for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 2.4; glow.add(from.x + Math.cos(a) * r, from.y + Math.sin(a) * r, from.z + Math.sin(a * 1.7) * r, -Math.cos(a) * r * 2.1, -Math.sin(a) * r * 2.1, -Math.sin(a * 1.7) * r * 2.1, .45, .3, .06, [3.2, 2.2, .7], [.6, .3, .05], 1, 0, 0); }
    addActor(g, HIT + .5, (u, t) => { const k = cl((t - HIT + .08) / .08); g.position.copy(from).addScaledVector(dir, t < HIT - .08 ? .4 - t * .5 : k * (L - 3)); g.scale.setScalar(t < HIT - .08 ? cl(t * 3) : 1.25); }); later(HIT, () => { spray(e, c, d, 1.5); shockRing(c, [3.4, 2.4, .8], .4, 5, .3, 0); }); },
  mage: (e, p, d, H) => { const c = e.pos.clone().setY(e.pos.y + H * .55), R = 3.4 + (e.radius || 1), n = 6; for (let i = 0; i < n; i++) { const g = blade(), a0 = i / n * TAU, el = (i % 2 ? .75 : .2); g.scale.setScalar(Math.max(1, H * .34)); addActor(g, HIT + .55, (u, t) => { const s = t < HIT - .07 ? 1 - ease(cl(t / .3)) * .0 : 1 - cl((t - HIT + .07) / .07) * .82, a = a0 + Math.min(t, HIT - .07) * 2.6, q = V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)); g.position.copy(c).addScaledVector(q, R * s); g.quaternion.setFromUnitVectors(Y, q.clone().negate()); g.traverse(m => { if (m.material) m.material.opacity = cl(t * 5) * cl((HIT + .55 - t) * 4); }); }); } later(HIT, () => { for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; spray(e, c, V(Math.cos(a), .3, Math.sin(a)), .45); } novaBall(c, [1.2, 1.8, 3.4], 4.4 + H * .4, .5); }); decal('rune', e.pos, 6, DUR, '#7ec8ff'); },
  dark_mage: (e, p, d, H) => { const s = Math.max(2.6, H * .95), side = V(-d.z, 0, d.x); for (const k of [-1, 1]) graspHand(e.pos.clone().addScaledVector(side, k * (1 + (e.radius || 1) * .7)), { s, life: DUR + .2, yaw: Math.atan2(-side.x * k, -side.z * k), lean: .42 }); decal('vortex', e.pos, 7, DUR + .3, '#8a35e0'); later(HIT, () => { const c = e.pos.clone().setY(e.pos.y + H * .6); spray(e, c, Y.clone(), 1.1); const g = skullParts(new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, .16, .9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true })); addActor(g, .95, u => { g.scale.setScalar(1.2 + H * .3 + u); g.position.copy(c).add(V(Math.sin(u * 9) * .3, u * 5, 0)); g.rotation.y = Math.atan2(-d.x, -d.z); g.userData.jaw.rotation.x = .5 + u * .4; g.traverse(m => { if (m.material) m.material.opacity = (1 - u) * .8; }); }); shockRing(e.pos, [1.7, .5, 3], 9, 1, .4, .4); }); }
};
export function finisher(e, mine, cls, from) {
  const p = from || V(player.x, groundY(player.x, player.z), player.z), d = V(e.pos.x - p.x, 0, e.pos.z - p.z); if (d.lengthSq() < .01) d.set(0, 0, -1); d.normalize(); const H = Math.max(1.8, e.height || 2), act = ACT[cls] || ACT.warrior; act(e, p, d, H); sound.finish?.(cls, e);
  later(HIT, () => { popNumber(e.pos.clone().add(V(0, H + 1.2, 0)), 'FINALIZAÇÃO!', mine ? '#ffb347' : '#cbd5e1'); const c = e.pos.clone().setY(e.pos.y + H * .6); sparks(c, mine ? 30 : 14, [5, 3.6, 1.6], 12); flashLight(c, '#ffb347', mine ? 460 : 200, .3); e.flash = .55; e.crushT = .7; if (mine) { S.hitStop = Math.max(S.hitStop || 0, .16); S.shake = Math.max(S.shake, 1.2); impact.darkT = Math.max(impact.darkT, .5); } });
  if (!mine || settings.calm || !thirdPersonOn() || photoMode.on || S.fin) return;
  const near = Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < 26; if (!near) return; S.shake = 0; heroMove(cls === 'warrior' ? 'slam' : cls === 'archer' ? 'shot' : cls === 'mage' ? 'mraise' : 'raise', DUR * .92); const flip = Math.random() < .5 ? 1 : -1, room = a => cameraReach(e.pos.x, e.pos.y + H * .55, e.pos.z, ...shotDir(d, a), 13), a0 = [1.02, -1.02, .6, -.6, 1.5, -1.5].map(a => a * flip).reduce((b, a) => room(a) > room(b) + .8 ? a : b); fin = { e, p, d, H, cls, t: 0, at: performance.now(), a0, // o ângulo com mais espaço: parede não entra na cena
    was: camera.position.clone() }; S.fin = finTick; document.body.classList.add('finishing');
}
// direção da câmera em volta do chefe: a = 0 é atrás do herói
const shotDir = (d, a) => [-d.x * Math.cos(a) - d.z * Math.sin(a), 0, -d.z * Math.cos(a) + d.x * Math.sin(a)];
let fin = null; const A = new THREE.Vector3(), B = new THREE.Vector3(), Q0 = new THREE.Quaternion(), QF = new THREE.Quaternion();
export function dropFinisher() { fin = null; S.fin = null; document.body.classList.remove('finishing'); }
// chamado pelo player.js depois de pôr o herói e a câmera no lugar: aqui os dois são levados para a cena e devolvidos no fim
function finTick(avatar) {
  const F = fin; if (!F) return dropFinisher(); const now = performance.now(); F.t += Math.min(.05, (now - F.at) / 1000); F.at = now; const t = F.t; if (t >= DUR || online.dead || !S.playing) return dropFinisher();
  avatar.visible = true; const { e, p, d, H, a0 } = F, side = Math.sign(a0), r = e.radius || 1, back = ease(cl((t - 1) / (DUR - 1)));
  if (F.cls === 'warrior') { // salta em cima do chefe, crava, e volta
    const dist = Math.hypot(e.pos.x - p.x, e.pos.z - p.z) - r * .8, go = ease(cl(t / HIT)) * (1 - back), up = t < HIT ? Math.sin(cl(t / HIT) * Math.PI * .8) * (H * 1.05 + 1.2) : H * .82 * (1 - cl((t - HIT) / .16) * .12) * (1 - back); avatar.position.set(p.x + d.x * dist * go, p.y + Math.max(0, up), p.z + d.z * dist * go); avatar.rotation.set(0, Math.atan2(d.x, d.z), 0); if (avatar.__contactShadow) avatar.__contactShadow.visible = up < .5;
  } else avatar.rotation.set(0, Math.atan2(d.x, d.z), 0);
  // câmera de lado, baixa, que fecha no instante do golpe; em retrato fica mais longe para caber os dois
  const mid = A.set(p.x * .2 + e.pos.x * .8, 0, p.z * .2 + e.pos.z * .8), tall = innerWidth < innerHeight, far = (2.5 + H * 1.05 + r + Math.min(2.4, Math.hypot(e.pos.x - p.x, e.pos.z - p.z) * .12)) * (tall ? 1.55 : 1) * (1 - .22 * out(cl((t - HIT + .12) / .25))), a = a0 - t * .22 * side, [sx, , sz] = shotDir(d, a), D = cameraReach(mid.x, e.pos.y + H * .55, mid.z, sx, 0, sz, far);
  B.set(mid.x + sx * D, 0, mid.z + sz * D); B.y = Math.max(groundY(B.x, B.z) + 1.15, e.pos.y + H * .5 + .3); const k = ease(cl(t / .22)) * (1 - ease(cl((t - DUR + .28) / .28))); Q0.copy(camera.quaternion); const at0 = camera.position.clone(); camera.position.lerpVectors(at0, B, k); mid.y = e.pos.y + H * .55; camera.lookAt(mid); if (t > HIT && t < HIT + .3) camera.rotateZ(side * .05 * (1 - (t - HIT) / .3)); QF.copy(camera.quaternion); camera.quaternion.slerpQuaternions(Q0, QF, k);
}
