// O que a luta deixa para os olhos: o monstro morre do jeito que foi morto, a parte quebrada do chefe cai no chão e o herói
// @imports-begin
import * as THREE from 'three';
import { V, distXZ } from '../core/util.js';
import { player } from '../state.js';
import { dust, glow, sparks } from '../fx/particles.js';
import { rand, rv } from '../core/math.js';
import { decal } from '../fx/classfx.js';
import { sound } from '../core/audio.js';
import { camera, scene } from '../core/engine.js';
import { groundY } from '../world/buildings.js';
import { hasEffect } from './fight_hud.js';
import { eloState } from './elo.js';
import { online } from './state.js';
import { heroAvatar } from '../core/assets3d.js';
// @imports-end
// mostra no corpo quando está com um poder armado. Tudo com brasas e marcas que já existiam: nenhuma camada grande na tela.
const ends = [], debris = [], broken = new Map();
const horn = new THREE.ConeGeometry(.22, 1.1, 6), plate = new THREE.BoxGeometry(.9, .7, .12), junk = new THREE.MeshStandardMaterial({ color: '#3f3a36', roughness: .7, metalness: .4 });

/** Chamado quando o monstro cai. e.fx são os efeitos que ele tinha: 1 gelo, 2 veneno, 4 fogo, 8 maldição. */
export function deathLook(e) {
  const f = e.fx | 0, p = e.pos, h = e.height || 2, r = Math.max(.8, (e.radius || .7) * 1.6); if (distXZ(p, player) > 70) return;
  if (f & 1) { // congelado: estilhaça
    e.g.visible = false; for (let i = 0; i < 3; i++) sparks(V(p.x + rv(r * .4), p.y + h * (.3 + i * .25), p.z + rv(r * .4)), 14, [1.6, 2.8, 4], 9, .7); decal('ice', p.clone(), r * 1.6, 5, '#bfe6ff'); sound.shield?.();
  } else if (f & 4) { ends.push({ g: e.g, t: 1.4, how: 'ash', p: p.clone(), h, r }); decal('crack', p.clone(), r * 1.5, 6, '#ff7a2a'); } // queimado: encolhe em cinza e brasa
  else if (f & 8) { ends.push({ g: e.g, t: 1.3, how: 'shade', p: p.clone(), h, r }); decal('vortex', p.clone(), r * 1.4, 3, '#8b3fd6'); }      // amaldiçoado: desfaz em sombra
  else if (f & 2) { ends.push({ g: e.g, t: 1.6, how: 'rot', p: p.clone(), h, r }); decal('mark', p.clone(), r * 1.5, 6, '#7bbf3a'); }             // envenenado: poça que borbulha
  broken.delete(e.netId);
}
/** Parte do chefe quebrada (0 arma, 1 couraça): um pedaço voa e a ferida fica acesa até o fim da luta. */
export function partLook(e, which) {
  broken.set(e.netId, (broken.get(e.netId) || 0) | (which ? 2 : 1)); const yaw = e.g.rotation.y, s = which ? -1 : 1, h = e.height || 3, sc = Math.max(1, h / 3);
  const m = new THREE.Mesh(which ? plate : horn, junk); m.scale.setScalar(sc); m.position.set(e.pos.x + Math.sin(yaw) * s * (e.radius || 1), e.pos.y + h * .7, e.pos.z + Math.cos(yaw) * s * (e.radius || 1)); scene.add(m);
  debris.push({ m, v: V(Math.sin(yaw) * s * 5 + rv(3), 9, Math.cos(yaw) * s * 5 + rv(3)), spin: V(rv(8), rv(8), rv(8)), t: 9, rest: false });
}
const AURA = { vinganca: [[4, 1.4, .3], [.6, .1, 0]], sobrecarga: [[2.2, 1.2, 4.2], [.3, .1, .6]], perfeita: [[4, 3.4, .8], [.6, .5, 0]], elo: [[4.2, 3.2, .7], [.7, .5, 0]] };
/** A cada quadro. mobs: os monstros vivos por id (para a ferida acesa do chefe). */
export function looksFrame(dt, now, mobs) {
  for (let i = ends.length - 1; i >= 0; i--) {
    const c = ends[i]; c.t -= dt; const g = c.g, k = Math.max(.02, 1 - dt * (c.how === 'rot' ? .5 : 1.5));
    if (c.how === 'ash') { g.scale.multiplyScalar(k); if (Math.random() < dt * 30) glow.add(c.p.x + rv(c.r * .5), c.p.y + rand(.1, c.h * .6), c.p.z + rv(c.r * .5), rv(.5), rand(1.2, 3), rv(.5), rand(.6, 1.2), .16, .03, Math.random() < .5 ? [4, 1.6, .3] : [.35, .33, .32], [.3, .1, 0], 1, 1, 0); }
    else if (c.how === 'shade') { g.scale.x *= k; g.scale.z *= k; g.scale.y *= 1 + dt * .5; if (Math.random() < dt * 34) glow.add(c.p.x + rv(c.r * .4), c.p.y + rand(.2, c.h), c.p.z + rv(c.r * .4), rv(.3), rand(2, 4.5), rv(.3), rand(.5, .9), .2, .04, [1.6, .4, 2.8], [.2, 0, .4], 1, 1, 0); }
    else if (Math.random() < dt * 12) glow.add(c.p.x + rv(c.r), c.p.y + .15, c.p.z + rv(c.r), 0, rand(.4, 1), 0, rand(.4, .8), .16, .03, [.9, 2.2, .3], [.1, .3, 0], 1, 1, 0);
    if (c.t <= 0) { if (c.how !== 'rot') g.visible = false; ends.splice(i, 1); }
  }
  for (let i = debris.length - 1; i >= 0; i--) {
    const d = debris[i]; d.t -= dt; if (!d.rest) { d.v.y -= 26 * dt; d.m.position.addScaledVector(d.v, dt); d.m.rotation.x += d.spin.x * dt; d.m.rotation.y += d.spin.y * dt; d.m.rotation.z += d.spin.z * dt; const gy = groundY(d.m.position.x, d.m.position.z) + .15; if (d.m.position.y <= gy && d.v.y < 0) { d.m.position.y = gy; d.rest = true; dust(d.m.position.clone(), 6, 1, 1.8); } }
    if (d.t <= 0) { scene.remove(d.m); debris.splice(i, 1); }
  }
  for (const [id, bits] of broken) { // a ferida do chefe solta brasa: quem chega depois vê qual lado já quebrou
    const e = mobs.get(id); if (!e?.alive) { broken.delete(id); continue; } if (Math.random() > dt * 10) continue; const yaw = e.g.rotation.y, h = e.height || 3, r = e.radius || 1;
    for (const [bit, s] of [[1, 1], [2, -1]]) if (bits & bit) glow.add(e.pos.x + Math.sin(yaw) * s * r + rv(.3), e.pos.y + h * rand(.45, .8), e.pos.z + Math.cos(yaw) * s * r + rv(.3), rv(.4), rand(.6, 1.6), rv(.4), rand(.5, .9), .18, .03, [4, 1.2, .4], [.6, .05, 0], 1, 1, 0);
  }
  // o poder armado aparece no corpo do herói
  const on = hasEffect('vinganca') ? 'vinganca' : hasEffect('sobrecarga') ? 'sobrecarga' : hasEffect('perfeita') ? 'perfeita' : eloState().v >= 100 ? 'elo' : null;
  if (on && !online.dead && Math.random() < dt * 22) { const [c0, c1] = AURA[on], a = now / 260 + Math.random() * 6.28, rr = on === 'elo' ? .9 : rand(.3, .7), y = groundY(player.x, player.z); glow.add(player.x + Math.cos(a) * rr, y + (on === 'elo' ? .15 : rand(.2, 1.9)), player.z + Math.sin(a) * rr, Math.cos(a) * .3, on === 'elo' ? rand(.6, 1.4) : rand(1, 2.4), Math.sin(a) * .3, rand(.4, .8), .18, .03, c0, c1, 1, 1, 0); }
  // exército de pé: os olhos do Mago das Trevas acendem (dois pontos de luz presos no osso da cabeça, com um fio de rastro quando ele anda)
  const army = hasEffect('exercito'); eyesOf(heroEyes, heroAvatar(), (army || !!eyeAsk) && !online.dead, dt, army ? '#8a2be2' : eyeAsk || undefined);
}
const _h = new THREE.Vector3(), _f = new THREE.Vector3(), _u = new THREE.Vector3(), _l = new THREE.Vector3(), _s = new THREE.Vector3();
export const EYE = { fwd: .14, up: .13, side: .03 }; // medidos do osso da cabeça do herói: frente do rosto, altura e meia distância entre os olhos (em metros, herói de 1,86 m)
const EYE_GEO = new THREE.SphereGeometry(1, 10, 8), EYE_CORE = new THREE.MeshBasicMaterial({ color: '#ecd2ff', toneMapped: false, depthTest: false, transparent: true }), EYE_HALO = new THREE.MeshBasicMaterial({ color: '#8a2be2', transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false });
/** v173: uma conta de olho pronta, para aquecer o shader dela ao entrar no mundo (online/feel.js). Antes ele era compilado no meio da luta, na primeira vez que os olhos acendiam. */
export const eyeWarm = () => { const m = new THREE.Mesh(EYE_GEO, EYE_CORE); m.scale.setScalar(.01); m.frustumCulled = false; return m; };
const heroEyes = { rig: null }; // rig = { bone, g, halo }: os dois olhos ficam presos no osso da cabeça (não atrasam quando ele corre) e são refeitos se o herói trocar de corpo
let eyeAsk = null; /** Outra classe pede olhos acesos (cor), ou null para apagar. O exército do Mago das Trevas tem a vez dele. */
export function setEyeGlow(color) { eyeAsk = color; }
/** Olhos acesos em qualquer corpo (o herói ou outro jogador). `st` guarda o que foi preso nos ossos daquele corpo. */
export function eyesOf(st, a, on, dt, color = '#8a2be2') {
  const b = a?.__armRig?.b; if (st.rig && st.rig.bone !== b?.Head) eyesDrop(st);
  if (!on || !a?.visible || !b?.Head || !b.headfront) { if (st.rig) st.rig.g.visible = false; return; }
  if (!st.rig) {
    a.updateMatrixWorld(true); const head = b.Head, top = head.children.find(c => /HeadTop/.test(c.name)), g = new THREE.Group(), halo = EYE_HALO.clone();
    _h.setFromMatrixPosition(head.matrixWorld); _f.setFromMatrixPosition(b.headfront.matrixWorld).sub(_h); const k = _f.length() / .2; if (!(k > .2)) return; // k: escala do herói
    if (top) _u.setFromMatrixPosition(top.matrixWorld).sub(_h).normalize(); else _u.set(0, 1, 0); _f.addScaledVector(_u, -_f.dot(_u)).normalize(); _l.crossVectors(_u, _f).normalize(); const ws = head.getWorldScale(_s).x || 1;
    for (const s of [-1, 1]) { const p = new THREE.Vector3().copy(_h).addScaledVector(_f, EYE.fwd * k).addScaledVector(_u, EYE.up * k).addScaledVector(_l, EYE.side * s * k); head.worldToLocal(p); for (const [mat, r] of [[halo, .017], [EYE_CORE, .007]]) { const m = new THREE.Mesh(EYE_GEO, mat); m.position.copy(p); m.scale.setScalar(r * k / ws); m.userData.__keepVisible = true; m.userData.__glbShared = true; m.renderOrder = mat === EYE_CORE ? 51 : 50; g.add(m); } }
    head.add(g); st.rig = { bone: head, g, halo };
  }
  // a luz atravessa a viseira do elmo (senão sumia atrás dela), então só aparece para quem olha o rosto de frente: de costas não vaza pela nuca
  b.Head.getWorldPosition(_h); b.headfront.getWorldPosition(_f).sub(_h).normalize(); st.rig.g.visible = _u.copy(camera.position).sub(_h).normalize().dot(_f) > .3; st.rig.halo.color.set(color);
  if (Math.random() < dt * 7) { st.rig.g.children[Math.random() < .5 ? 1 : 3].getWorldPosition(_h); glow.add(_h.x, _h.y, _h.z, rv(.05), rand(.15, .4), rv(.05), rand(.3, .5), .05, .01, [2, .6, 3.4], [.2, 0, .5], 1, 1, 0); } // um fiapo de luz sobe de vez em quando
}
export function eyesDrop(st) { if (!st.rig) return; st.rig.g.removeFromParent(); st.rig.halo.dispose(); st.rig = null; }
export function clearLooks() { ends.length = 0; for (const d of debris) scene.remove(d.m); debris.length = 0; broken.clear(); eyeAsk = null; eyesDrop(heroEyes); }
export const looksState = () => ({ ends: ends.length, debris: debris.length, broken: [...broken] });
