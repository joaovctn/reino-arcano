// O exército do Mago das Trevas: cada morto erguido tem uma função, e todos obedecem ao alvo que o mago escolheu.
// @imports-begin
import * as THREE from 'three';
import { groundY } from '../world/buildings.js';
import { scene } from '../core/engine.js';
import { attachGlbToGroup } from '../core/assets3d.js';
import { dust, glow } from '../fx/particles.js';
import { V, distXZ } from '../core/util.js';
import { rand, rv } from '../core/math.js';
import { enemies } from '../enemies/enemies.js';
import { later } from '../fx/classfx.js';
import { sound } from '../core/audio.js';
// @imports-end
//   Guardião  fica entre o mago e o perigo: ataca quem chega perto DELE. O golpe deixa o monstro lento.
//   Ceifador  é quem mata: vai atrás do alvo do mago. O golpe amaldiçoa (e a maldição salta quando o monstro morre).
//   Arqueiro  não sai de perto do mago e atira de longe. A flecha enfraquece o golpe do monstro.
//   Xamã      (só com a maestria) não luta: anda ao lado do mago e cura.
// O servidor aplica os efeitos e o dano (Zone.Army.cs); aqui é o corpo, o passo e a hora de bater. Os exércitos dos outros
// jogadores aparecem como "fantasmas": mesmo corpo e mesmo comportamento, sem causar dano (quem conta é o servidor do dono).
export const ROLES = {
  guard: { name: 'Guardião', icon: '🛡️', ring: '#60a5fa', h: 2.1, cd: 1.4, reach: 2.6, speed: 8.5 },
  reaper: { name: 'Ceifador', icon: '⚔️', ring: '#a855f7', h: 1.9, cd: 1.0, reach: 2.4, speed: 10.5 },
  archer: { name: 'Arqueiro de Ossos', icon: '🏹', ring: '#a3e635', h: 1.75, cd: 1.5, reach: 20, speed: 8 },
  shaman: { name: 'Xamã', icon: '💀', ring: '#2dd4bf', h: 1.75, cd: 2, reach: 0, speed: 8 },
};
export const ARMY = ['guard', 'reaper', 'archer'], ARMY_MASTER = ['guard', 'reaper', 'archer', 'shaman'];
export const army = []; // todos os mortos de pé: os meus e os fantasmas dos outros
const bone = new THREE.MeshStandardMaterial({ color: '#cfc7b4', roughness: .8 }), iron = new THREE.MeshStandardMaterial({ color: '#3b3f4a', roughness: .5, metalness: .6 }), wood = new THREE.MeshStandardMaterial({ color: '#3a2a1c', roughness: .9 });
const GEO = { pole: new THREE.CylinderGeometry(.03, .03, 2.1, 5), shield: new THREE.CylinderGeometry(.5, .5, .07, 10), boss: new THREE.SphereGeometry(.13, 8, 6), blade: new THREE.BoxGeometry(.75, .13, .025), bow: new THREE.TorusGeometry(.5, .025, 5, 12, Math.PI), orb: new THREE.SphereGeometry(.16, 10, 8), ring: new THREE.RingGeometry(.45, .72, 20).rotateX(-Math.PI / 2) };
const keep = m => { m.userData.__keepVisible = true; m.userData.__glbShared = true; return m; }; // peças divididas entre todos: ninguém descarta
function prop(role) {
  const g = new THREE.Group(); g.userData.__keepVisible = true;
  if (role === 'guard') { const s = keep(new THREE.Mesh(GEO.shield, iron)); s.rotation.x = Math.PI / 2; s.position.set(-.42, 1.15, .42); const b = keep(new THREE.Mesh(GEO.boss, bone)); b.position.set(-.42, 1.15, .47); g.add(s, b); }
  else if (role === 'reaper') { const p = keep(new THREE.Mesh(GEO.pole, wood)); p.position.set(.48, 1.25, .1); p.rotation.z = -.18; const b = keep(new THREE.Mesh(GEO.blade, new THREE.MeshStandardMaterial({ color: '#b9a7e8', emissive: '#6d28d9', emissiveIntensity: .9, metalness: .7, roughness: .3 }))); b.position.set(.3, 2.25, .1); b.rotation.z = .35; g.add(p, b); }
  else if (role === 'archer') { const b = keep(new THREE.Mesh(GEO.bow, wood)); b.position.set(-.4, 1.25, .35); b.rotation.set(0, Math.PI / 2, Math.PI / 2); g.add(b); }
  else if (role === 'shaman') { const p = keep(new THREE.Mesh(GEO.pole, wood)); p.position.set(.45, 1.1, .1); const o = keep(new THREE.Mesh(GEO.orb, new THREE.MeshBasicMaterial({ color: '#5eead4' }))); o.position.set(.45, 2.25, .1); g.add(p, o); g.userData.orb = o; }
  return g;
}
/** Ergue um morto. owner: quem manda ({x, z}, o próprio objeto vivo). hit(alvo, função): o golpe (nulo nos fantasmas). */
export function raise(role, x, z, { owner, hit = null, shoot = null, life = 35, ghost = false, tag = '' } = {}) {
  const R = ROLES[role] || ROLES.reaper, g = new THREE.Group(), y = groundY(x, z);
  const ring = new THREE.Mesh(GEO.ring, new THREE.MeshBasicMaterial({ color: R.ring, transparent: true, opacity: ghost ? .28 : .5, side: THREE.DoubleSide, depthWrite: false })); ring.position.y = .08; ring.userData.__keepVisible = true; ring.userData.__glbShared = true;
  g.add(ring, prop(role)); scene.add(g); attachGlbToGroup(g, 'mob_skeleton', { targetHeight: R.h });
  g.position.set(x, y - 2, z); dust(V(x, y, z), 10, 1.2, 2.4); // sai de dentro da terra
  for (let i = 0; i < 12; i++) glow.add(x + rv(.6), y + .1, z + rv(.6), rv(1), rand(1, 4), rv(1), rand(.5, 1), .24, .04, [1.5, .4, 2.4], [.2, 0, .4], 1, 1, 0);
  const sk = { g, pos: V(x, y, z), role, R, life, atkCd: .9, rise: .9, owner, hit, shoot, ghost, tag, slot: army.filter(a => a.owner === owner).length };
  army.push(sk); return sk;
}
export function dismiss(sk) { const i = army.indexOf(sk); if (i >= 0) army.splice(i, 1); sk.g.__glbAnim?.dispose?.(); sk.g.traverse(o => { if (o.isMesh && !o.userData.__glbShared) { o.geometry?.dispose?.(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m?.dispose?.()); } }); scene.remove(sk.g); }
/** Manda embora os mortos de um dono (ou só os de uma marca: 'army' é o exército, 'pact' os do pacto). */
export function dismissOf(owner, tag = null) { for (const sk of army.filter(a => a.owner === owner && (tag === null || a.tag === tag))) dismiss(sk); }
export const armyOf = owner => army.filter(a => a.owner === owner);

function nearest(from, r, ok = null) { let best = null, bd = r; for (const e of enemies) { if (!e.alive || ok && !ok(e)) continue; const d = distXZ(from, e.pos); if (d < bd) { bd = d; best = e; } } return best; }
/** A cada quadro. focus: o alvo que o mago escolheu (só vale para os mortos dele). */
export function updateArmy(dt, mine, focus) {
  for (let i = army.length - 1; i >= 0; i--) {
    const sk = army[i], R = sk.R, own = sk.owner; sk.life -= dt; if (sk.atkCd > 0) sk.atkCd -= dt;
    if (sk.life <= 0 || !own) { dismiss(sk); continue; }
    if (sk.rise > 0) { sk.rise -= dt; sk.g.position.y = sk.pos.y - 2 * Math.max(0, sk.rise / .9) ** 1.5; continue; }
    const f = sk.owner === mine && focus?.alive && distXZ(own, focus.pos) < 45 ? focus : null;
    // cada função escolhe o alvo do seu jeito
    const target = sk.role === 'shaman' ? null : sk.role === 'guard' ? nearest(own, 13) || f : sk.role === 'archer' ? f || nearest(own, 22) : f || nearest(sk.pos, 28);
    const a = sk.slot * 2.1 + .6, home = sk.role === 'archer' ? 4.2 : sk.role === 'shaman' ? 2.4 : 3;
    const stay = sk.role === 'archer' || sk.role === 'shaman' || !target; // arqueiro e xamã não largam o mago
    const gx = stay ? own.x + Math.cos(a) * home : target.pos.x, gz = stay ? own.z + Math.sin(a) * home : target.pos.z;
    const dx = gx - sk.pos.x, dz = gz - sk.pos.z, dist = Math.hypot(dx, dz), far = target ? distXZ(sk.pos, target.pos) : 1e9;
    if (sk.role === 'shaman') { if (sk.atkCd <= 0) { sk.atkCd = R.cd; for (let k = 0; k < 5; k++) glow.add(own.x + rv(.5), sk.pos.y + .3, own.z + rv(.5), rv(.3), rand(1.5, 3), rv(.3), rand(.5, .9), .2, .04, [.5, 3, 2.6], [0, .3, .3], 1, 1, 0); } }
    else if (target && far <= R.reach) {
      sk.g.rotation.y = Math.atan2(target.pos.x - sk.pos.x, target.pos.z - sk.pos.z);
      if (sk.atkCd <= 0) {
        sk.atkCd = R.cd; sk.g.__glbAnim?.play('attack', .1, true);
        if (sk.role === 'archer') { const from = sk.pos.clone().setY(sk.pos.y + 1.4), d = target.pos.clone().setY(target.pos.y + 1).sub(from).normalize(); sk.shoot?.(from, d); const t = target; later(Math.min(.35, far / 62), () => { if (t.alive) sk.hit?.(t, sk.role); }); }
        else { if (!sk.ghost) sound.swordHit?.(); sk.hit?.(target, sk.role); }
      }
      if (sk.role !== 'archer' || dist < 1.2) continue;
    }
    if (dist > (stay ? 1.2 : 1.4) && !(sk.role !== 'archer' && target && far <= R.reach)) {
      const spd = (target && !stay ? R.speed : 7.5) * Math.min(1, dist / 1.5 + .4);
      sk.pos.x += dx / dist * spd * dt; sk.pos.z += dz / dist * spd * dt; sk.pos.y = groundY(sk.pos.x, sk.pos.z); sk.g.position.copy(sk.pos);
      if (!(sk.role === 'archer' && target && far <= R.reach)) sk.g.rotation.y = Math.atan2(dx, dz); sk.g.__glbAnim?.play(target && !stay ? 'run' : 'walk', .15);
    } else if (!(target && far <= R.reach)) sk.g.__glbAnim?.play('idle', .2);
    const orb = sk.g.children[1]?.userData.orb; if (orb) orb.position.y = 2.25 + Math.sin(performance.now() / 400) * .06;
  }
}
